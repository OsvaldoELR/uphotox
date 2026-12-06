
import { APP, admin, userClient, sleep, waitFor, check, fail, finish, logs, browser, pick } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+reserva-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const makeStudio = async (owner, name, extra = {}) => {
  const { data: studio } = await admin.from("studios").insert({ name, owner_id: owner.id, ...extra }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  return studio;
};

let S; let C;
try {
  const owner = await makeUser("duena");
  const studio = await makeStudio(owner, `Estudio Reserva ${stamp}`, { whatsapp: "17865550000" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stageRows } = await admin.from("board_stages").insert(["Agendado", "Solicitud recibida"].map((name, i) => ({ board_id: board.id, studio_id: studio.id, name, position: (i + 1) * 1024, notify_client: false }))).select("id, name");
  const entry = stageRows.find((s) => s.name === "Solicitud recibida");
  const types = {};
  for (const [i, name] of ["Smash Cake", "Embarazadas", "Navidad", "Bodas"].entries()) {
    const { data } = await admin.from("session_types").insert({ studio_id: studio.id, name, position: i + 1, archived_at: name === "Bodas" ? new Date().toISOString() : null }).select("id").single();
    types[name] = data.id;
  }
  const { data: p1 } = await admin.from("packages").insert({ studio_id: studio.id, session_type_id: types["Smash Cake"], name: "12 fotos + libro 6x6", price: 485, photo_count: 12, description: "Pastel incluido.\nPuede traer 2 vestuarios." }).select("id").single();
  await admin.from("package_products").insert({ studio_id: studio.id, package_id: p1.id, kind: "book", size_short: 6, size_long: 6 });
  const { data: p2 } = await admin.from("packages").insert({ studio_id: studio.id, session_type_id: types["Smash Cake"], name: "20 fotos + libro 8x8", price: 625, photo_count: 20 }).select("id").single();
  const { data: pEmb } = await admin.from("packages").insert({ studio_id: studio.id, session_type_id: types.Embarazadas, name: "12 fotos editadas", price: 375, photo_count: 12 }).select("id").single();
  const { data: deco } = await admin.from("extras").insert({ studio_id: studio.id, session_type_id: types["Smash Cake"], name: "Decoración personalizada", price: 200 }).select("id").single();
  const { data: makeup } = await admin.from("extras").insert({ studio_id: studio.id, session_type_id: null, name: "Maquillaje", price: 180, position: 2 }).select("id").single();
  const existingEmail = `delivered+reserva-ana-${stamp}@resend.dev`;
  const { data: known } = await admin.from("clients").insert({ studio_id: studio.id, full_name: "Ana Conocida", email: existingEmail }).select("id").single();

  // --- Owner creates the form -------------------------------------------------------
  S = await browser("owner");
  await S.go(`${APP}/sign-in`, 8000);
  await S.type("#email", owner.email); await S.type("#password", owner.password);
  await S.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  await S.go(`${APP}/ajustes`, 9000);
  let text = await S.text();
  check("Ajustes: «Formulario de reserva», not created", text.toUpperCase().includes("TODAVÍA SIN FORMULARIO"));
  check("the «Formulario de reserva» card opens the page", (await S.click('a[href="/ajustes/formulario"]')) === "ok");
  await sleep(6000);
  check("form page", (await S.evaluate("location.pathname")) === "/ajustes/formulario");
  check("creates it", (await S.exact("Crear formulario")) === "ok");
  await sleep(5000);
  const { data: form } = await admin.from("booking_forms").select("*").eq("studio_id", studio.id).single();
  check("form created off, on the first board, address from the name", form && !form.enabled && form.board_id === board.id && form.slug === `estudio-reserva-${stamp}`, JSON.stringify(form && { slug: form.slug, enabled: form.enabled, board: form.board_id }));
  const { data: qs } = await admin.from("booking_questions").select("label, session_type_id, kind, role, required").eq("form_id", form.id).order("id");
  const per = (id) => qs.filter((q) => q.session_type_id === id).map((q) => q.label);
  check("suggested questions per type (archived type skipped)", per(types["Smash Cake"]).length === 3 && per(types.Embarazadas).length === 2 && per(types.Navidad).length === 1 && per(types.Bodas).length === 0 && per(null).length === 3, JSON.stringify(qs.map((q) => `${q.session_type_id ?? "común"}: ${q.label}`)));
  check("Smash Cake's name question gives the title", qs.some((q) => q.session_type_id === types["Smash Cake"] && q.role === "title" && q.label === "¿Cómo se llama el bebé?"));
  text = await S.text();
  const shownLink = await S.evaluate(`[...document.querySelectorAll("input")].map((i) => i.value).find((v) => v.includes("/reservar/"))`);
  check("page shows the link and the questions", shownLink?.endsWith(`/reservar/${form.slug}`) && text.includes("¿Cómo se llama el bebé?"), shownLink);

  // --- Public page while off ------------------------------------------------------------
  C = await browser("client", { width: 390, height: 844, mobile: true });
  await C.go(`${APP}/reservar/${form.slug}`, 7000);
  check("off: the client sees «Reservas cerradas»", (await C.text()).toUpperCase().includes("RESERVAS CERRADAS"));
  const headers = C.responses.get(`/reservar/${form.slug}`) ?? {};
  check("booking page without COEP (Turnstile can load)", !Object.keys(headers).some((h) => h.toLowerCase() === "cross-origin-embedder-policy"), JSON.stringify(Object.keys(headers).filter((h) => h.toLowerCase().startsWith("cross-origin"))));
  await C.go(`${APP}/reservar/${form.slug}?vista=previa`, 6000);
  check("«?vista=previa» does nothing for a stranger", (await C.text()).toUpperCase().includes("RESERVAS CERRADAS"));
  await S.go(`${APP}/reservar/${form.slug}?vista=previa`, 7000);
  text = await S.text();
  check("the owner previews it", text.includes("Vista previa.") && text.includes("Smash Cake"));
  await C.go(`${APP}/reservar/no-existe-${stamp}`, 5000);
  check("unknown address", (await C.text()).toUpperCase().includes("ESTE FORMULARIO NO EXISTE"));

  // --- Owner sets it up --------------------------------------------------------------------
  await S.go(`${APP}/ajustes/formulario`, 8000);
  console.log("  stage on screen:", await pick(S, "#booking-stage", "Solicitud recibida"));
  await S.type("#booking-title", "Reserva tu sesión de fotos");
  await S.type("#booking-intro", "Elige tu sesión y te escribimos por WhatsApp.");
  await S.evaluate(`document.querySelector("#booking-slug").form.requestSubmit(); true`); await sleep(4000);
  check("consent question: «Para todas las sesiones» tab", (await S.exact("Para todas las sesiones")) === "ok"); await sleep(800);
  check("«Añadir pregunta»", (await S.press("Añadir pregunta")) === "ok"); await sleep(1200);
  await S.type("#question-label", "Acepto la política de cancelación");
  console.log("  kind on screen:", await pick(S, "#question-kind", "Casilla de aceptación"));
  await S.type("#question-help", "Se pide un depósito para reservar la fecha.");
  await S.evaluate(`document.querySelector("#question-label").form.requestSubmit(); true`); await sleep(3500);
  const { data: consent } = await admin.from("booking_questions").select("kind, required, position").eq("form_id", form.id).eq("label", "Acepto la política de cancelación").maybeSingle();
  check("consent question saved, required, last", consent?.kind === "consent" && consent.required && consent.position === 4, JSON.stringify(consent));
  check("switch on", (await S.click("#booking-enabled")) === "ok"); await sleep(4000);
  const { data: saved } = await admin.from("booking_forms").select("enabled, stage_id, title, intro").eq("id", form.id).single();
  check("form on, entry stage and texts saved", saved.enabled && saved.stage_id === entry.id && saved.title === "Reserva tu sesión de fotos" && saved.intro?.startsWith("Elige"), JSON.stringify(saved));
  await S.shot("booking-01-ajustes.png");

  // «Guardar en la ficha»: a birth-date question for Smash Cake fills the
  // client's «Fechas importantes» (the child's name comes from the title).
  const { data: bornQ } = await admin.from("booking_questions").insert({ studio_id: studio.id, form_id: form.id, session_type_id: types["Smash Cake"], label: "¿Cuándo nació?", kind: "date", fills: "birth_date", position: 50 }).select("id").single();
  await S.go(`${APP}/ajustes/formulario`, 8000);
  await S.evaluate(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith("Smash Cake"))?.click(); true`); await sleep(800);
  check("editor: the question says where it goes («Ficha: Fecha de nacimiento»)", (await S.evaluate(`[...document.querySelectorAll("[data-question-fills]")].map((e) => e.textContent).join("|")`)).includes("Ficha: Fecha de nacimiento"));
  await S.click(`[aria-label="Editar «¿Cuándo nació?»"]`); await sleep(1200);
  check("dialog: «Guardar en la ficha del cliente» shows it", (await S.evaluate(`document.querySelector("#question-fills")?.textContent ?? ""`)).includes("Fecha de nacimiento"));
  await S.evaluate(`document.querySelector("#question-label").form.requestSubmit(); true`); await sleep(3000);
  check("saving the dialog keeps it", (await admin.from("booking_questions").select("fills").eq("id", bornQ.id).single()).data.fills === "birth_date");
  const { error: badFill } = await admin.from("booking_questions").update({ fills: "birth_date", kind: "text" }).eq("id", bornQ.id);
  check("database: a birth date needs a date answer", Boolean(badFill));

  // --- Client books Smash Cake -----------------------------------------------------------
  await C.go(`${APP}/reservar/${form.slug}`, 7000);
  text = await C.text();
  check("public page: studio, title, intro", text.includes(`Estudio Reserva ${stamp}`.toUpperCase()) || text.includes(`Estudio Reserva ${stamp}`));
  check("… title and intro", text.toUpperCase().includes("RESERVA TU SESIÓN DE FOTOS") && text.includes("Elige tu sesión y te escribimos"));
  check("step bar shows all four steps before choosing", (await C.evaluate(`document.querySelectorAll('ol[aria-label="Pasos"] li').length`)) === 4);
  check("types offered (archived hidden), with prices", text.includes("Smash Cake") && text.includes("Desde $485") && text.includes("$375") && text.includes("Navidad") && !text.includes("Bodas"));
  await C.shot("booking-02-sesion.png");
  await C.exact("Continuar"); await sleep(600);
  check("no type → asks for it", (await C.text()).includes("Elige el tipo de sesión."));
  await C.press("Smash Cake"); await C.exact("Continuar"); await sleep(1200);
  await C.exact("Continuar"); await sleep(600);
  text = await C.text();
  if (!(text.indexOf("12 fotos + libro 6x6") < text.indexOf("20 fotos + libro 8x8") && text.includes("Elige un paquete."))) console.log("  DEBUG package step:", text.slice(0, 1500));
  check("package step: both packages, cheapest first, and extras", text.indexOf("12 fotos + libro 6x6") < text.indexOf("20 fotos + libro 8x8") && text.includes("Decoración personalizada") && text.includes("Maquillaje") && text.includes("Elige un paquete."));
  await C.press("12 fotos + libro 6x6");
  await C.click(`#extra-${deco.id}`); await sleep(500);
  text = await C.text();
  check("total = package + extra", text.includes("$685"), text.match(/TOTAL\s*\$\d+/i)?.[0]);
  await C.shot("booking-03-paquete.png");
  await C.exact("Continuar"); await sleep(1200);
  await C.exact("Continuar"); await sleep(600);
  text = await C.text();
  check("details: own questions first, then common; required ones flagged", text.indexOf("¿Cómo se llama el bebé?") < text.indexOf("¿Cómo nos conociste?") && (text.match(/Responde esta pregunta\./g) ?? []).length === 2 && text.includes("Marca la casilla para continuar."));
  const qId = async (label) => (await admin.from("booking_questions").select("id").eq("form_id", form.id).eq("label", label).single()).data.id;
  await C.type(`#q-${await qId("¿Cómo se llama el bebé?")}`, "Mateo"); await sleep(300);
  check("answering hides that question's problem", ((await C.text()).match(/Responde esta pregunta./g) ?? []).length === 1);
  await C.type(`#q-${await qId("¿Cuándo cumple un año?")}`, "2026-12-06");
  await C.type(`#q-${await qId("¿Qué temática quieres para la decoración?")}`, "Safari, tonos verdes");
  await C.type(`#q-${bornQ.id}`, "2025-12-06");
  await C.press("Instagram");
  await C.click(`#q-${await qId("Acepto la política de cancelación")}`); await sleep(400);
  await C.shot("booking-04-detalles.png");
  await C.exact("Continuar"); await sleep(1200);
  text = await C.text();
  check("contact step", text.toUpperCase().includes("TUS DATOS") && text.toUpperCase().includes("WHATSAPP"));
  await C.exact("Enviar reserva"); await sleep(600);
  text = await C.text();
  check("contact required", text.includes("Escribe tu nombre.") && text.includes("Escribe tu WhatsApp.") && text.includes("Escribe tu correo."));
  await C.type("#booking-name", "Ana   Prueba");
  await C.type("#booking-phone", "786 555 0101");
  await C.type("#booking-email", existingEmail.toUpperCase());
  await C.shot("booking-05-datos.png");
  await C.exact("Enviar reserva"); await sleep(6000);
  text = await C.text();
  check("«¡Reserva recibida!»", text.toUpperCase().includes("¡RESERVA RECIBIDA!") && text.includes("Gracias, Ana."));
  check("summary on the thanks screen", text.includes("12 fotos + libro 6x6 · $485") && text.includes("+ Decoración personalizada · $200"));
  const wa = await C.evaluate(`[...document.querySelectorAll("a")].find((a) => a.textContent.includes("WhatsApp"))?.href`);
  check("WhatsApp to the studio with the booking", wa?.startsWith("https://wa.me/17865550000?text=") && decodeURIComponent(wa).includes("Acabo de enviar mi reserva de Smash Cake (12 fotos + libro 6x6)"), wa);
  await C.shot("booking-06-recibida.png");

  await sleep(4000);
  const { data: cards } = await admin.from("cards").select("id, title, stage_id, source, external_id, client_id, session_type_id, package_id, notes, card_extras(extra_id)").eq("studio_id", studio.id);
  const card = cards[0];
  check("one card, in «Solicitud recibida», from the form", cards.length === 1 && card.stage_id === entry.id && card.source === "form" && card.external_id?.startsWith("form:"), JSON.stringify(cards.map((c) => ({ t: c.title, s: c.stage_id, src: c.source }))));
  check("title «Mateo · Smash Cake»", card?.title === "Mateo · Smash Cake", card?.title);
  check("type, package and extra set", card?.session_type_id === types["Smash Cake"] && card.package_id === p1.id && card.card_extras.length === 1 && card.card_extras[0].extra_id === deco.id);
  check("notes", card?.notes?.includes("Sesión: Smash Cake") && card.notes.includes("Extras: Decoración personalizada - $200") && card.notes.includes("• ¿Cuándo cumple un año?: 6 de diciembre de 2026") && card.notes.includes("• Acepto la política de cancelación: Aceptado") && card.notes.includes("Recibido por el formulario de reserva"), card?.notes);
  const { data: client } = await admin.from("clients").select("id, full_name, email, phone").eq("id", card.client_id).single();
  check("existing client reused by email (any case), phone filled in, name kept", client.id === known.id && client.phone === "+17865550101" && client.full_name === "Ana Conocida", JSON.stringify(client));
  const { data: subs } = await admin.from("booking_submissions").select("answers").eq("card_id", card.id);
  check("answers kept in booking_submissions", subs?.length === 1 && subs[0].answers.length === 6 && subs[0].answers[0].answer === "Mateo", JSON.stringify(subs?.[0]?.answers?.map((a) => a.answer)));
  const people = await waitFor(async () => (await admin.from("client_people").select("name, relation, birth_date").eq("client_id", client.id)).data?.length ? (await admin.from("client_people").select("name, relation, birth_date").eq("client_id", client.id)).data : null);
  check("«Fechas importantes» filled by the booking: Mateo, born 6 dec 2025", people?.length === 1 && people[0].name === "Mateo" && people[0].relation === "child" && people[0].birth_date === "2025-12-06", JSON.stringify(people));
  const { data: events } = await admin.from("card_events").select("kind, detail").eq("card_id", card.id).order("id");
  check("history: created + «Nueva reserva» emailed to the owner", events.some((e) => e.kind === "created") && events.some((e) => e.kind === "email_sent" && e.detail === `Equipo ${owner.email}`), JSON.stringify(events));
  const { data: formAfter } = await admin.from("booking_forms").select("last_received_at").eq("id", form.id).single();
  check("last booking time recorded", Boolean(formAfter.last_received_at));

  // The card on the board.
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${card.id}`, 9000);
  text = await S.text();
  check("card opens with its package, no suggestion to apply", text.includes("12 fotos + libro 6x6") && !text.includes("Leído en las notas"));

  // --- Second booking: a type without packages, new client ----------------------------------
  await C.go(`${APP}/reservar/${form.slug}`, 7000);
  await C.press("Navidad"); await C.exact("Continuar"); await sleep(1200);
  text = await C.text();
  check("no packages: only the extras for every type, nothing required", text.toUpperCase().includes("EXTRAS (OPCIONAL)") && text.includes("Maquillaje") && !text.includes("Decoración personalizada") && !text.toUpperCase().includes("ELIGE TU PAQUETE"));
  await C.exact("Continuar"); await sleep(1200);
  text = await C.text();
  check("… then the details", text.includes("¿Quiénes saldrán en las fotos?"));
  await C.type(`#q-${await qId("¿Quiénes saldrán en las fotos?")}`, "Los abuelos y los nietos");
  await C.click(`#q-${await qId("Acepto la política de cancelación")}`); await sleep(300);
  await C.exact("Continuar"); await sleep(1000);
  await C.type("#booking-name", "Luis Nuevo");
  await C.type("#booking-phone", "+34 612 34 56 78");
  await C.type("#booking-email", "luis@gamil");
  await C.exact("Enviar reserva"); await sleep(800);
  check("bad email caught in the browser", (await C.text()).includes("Revisa el correo"));
  await C.type("#booking-email", `delivered+reserva-luis-${stamp}@resend.dev`);
  await C.exact("Enviar reserva"); await sleep(6000);
  check("second booking received", (await C.text()).toUpperCase().includes("¡RESERVA RECIBIDA!"));
  const { data: second } = await admin.from("cards").select("title, package_id, session_type_id, client:clients(full_name, phone)").eq("studio_id", studio.id).eq("session_type_id", types.Navidad).maybeSingle();
  check("Navidad card: client's name as title, no package, new client with Spanish number", second?.title === "Luis Nuevo · Navidad" && second.package_id === null && second.client?.phone === "+34612345678", JSON.stringify(second));

  // --- Spam guards ------------------------------------------------------------------------------
  await C.go(`${APP}/reservar/${form.slug}`, 7000);
  await C.press("Embarazadas"); await C.exact("Continuar"); await sleep(800);
  await C.press("12 fotos editadas"); await C.exact("Continuar"); await sleep(800);
  await C.type(`#q-${await qId("¿De cuántas semanas estás?")}`, "30");
  await C.click(`#q-${await qId("Acepto la política de cancelación")}`); await sleep(300);
  await C.exact("Continuar"); await sleep(800);
  await C.type("#booking-name", "Robot");
  await C.type("#booking-phone", "786 555 0199");
  await C.type("#booking-email", `delivered+reserva-bot-${stamp}@resend.dev`);
  await C.type("#booking-website", "http://spam.example");
  await C.exact("Enviar reserva"); await sleep(5000);
  const { count: afterBot } = await admin.from("cards").select("id", { count: "exact", head: true }).eq("studio_id", studio.id);
  check("honeypot: the bot sees success, nothing is created", (await C.text()).toUpperCase().includes("¡RESERVA RECIBIDA!") && afterBot === 2, `cards ${afterBot}`);

  const entryFor = (id, extra = {}) => ({ submission_id: id, client_name: "Directa", email: null, phone: "+17865550111", title: "Directa · Embarazadas", notes: "x", session_type_id: types.Embarazadas, package_id: pEmb.id, extra_ids: [], answers: [], ...extra });
  const sid = crypto.randomUUID();
  const first = await admin.rpc("submit_booking", { target_form_id: form.id, entry: entryFor(sid) });
  const again = await admin.rpc("submit_booking", { target_form_id: form.id, entry: entryFor(sid) });
  check("same submission twice: one card", first.data?.duplicate === false && again.data?.duplicate === true && again.data.card_id === first.data.card_id, JSON.stringify([first.data, again.data, first.error?.message]));
  const wrong = await admin.rpc("submit_booking", { target_form_id: form.id, entry: entryFor(crypto.randomUUID(), { package_id: p1.id }) });
  check("database refuses a package of another type", wrong.error?.code === "23503", wrong.error?.code);
  const { data: otherOwnerStudioExtra } = { data: null };
  void otherOwnerStudioExtra;
  const anon = await userClient();
  const anonCall = await anon.rpc("submit_booking", { target_form_id: form.id, entry: entryFor(crypto.randomUUID()) });
  check("anonymous visitors cannot call submit_booking directly", Boolean(anonCall.error), anonCall.error?.code);
  const anonRead = await anon.from("booking_forms").select("id");
  check("…nor read forms", Boolean(anonRead.error) || (anonRead.data ?? []).length === 0, anonRead.error?.code);

  // Rate limit: 20 in ten minutes.
  const rows = Array.from({ length: 20 }, () => ({ studio_id: studio.id, form_id: form.id, card_id: card.id, answers: [] }));
  await admin.from("booking_submissions").insert(rows);
  await C.go(`${APP}/reservar/${form.slug}`, 7000);
  await C.press("Embarazadas"); await C.exact("Continuar"); await sleep(800);
  await C.press("12 fotos editadas"); await C.exact("Continuar"); await sleep(800);
  await C.type(`#q-${await qId("¿De cuántas semanas estás?")}`, "28");
  await C.click(`#q-${await qId("Acepto la política de cancelación")}`); await sleep(300);
  await C.exact("Continuar"); await sleep(800);
  await C.type("#booking-name", "Muchas Reservas");
  await C.type("#booking-phone", "786 555 0122");
  await C.type("#booking-email", `delivered+reserva-limite-${stamp}@resend.dev`);
  await C.exact("Enviar reserva"); await sleep(5000);
  check("rate limit message", (await C.text()).includes("Hemos recibido muchas reservas en pocos minutos"));
  await admin.from("booking_submissions").delete().eq("card_id", card.id).eq("answers", "[]");

  // Switched off and paused.
  await admin.from("booking_forms").update({ enabled: false }).eq("id", form.id);
  const off = await admin.rpc("submit_booking", { target_form_id: form.id, entry: entryFor(crypto.randomUUID()) });
  check("off: the database refuses bookings", off.error?.code === "P0002", off.error?.code);
  await admin.from("booking_forms").update({ enabled: true }).eq("id", form.id);
  await admin.from("studios").update({ suspended_at: new Date().toISOString() }).eq("id", studio.id);
  await C.go(`${APP}/reservar/${form.slug}`, 6000);
  check("paused studio: closed", (await C.text()).toUpperCase().includes("RESERVAS CERRADAS"));
  const paused = await admin.rpc("submit_booking", { target_form_id: form.id, entry: entryFor(crypto.randomUUID()) });
  check("paused: the database refuses bookings", paused.error?.code === "P0002", paused.error?.code);
  await admin.from("studios").update({ suspended_at: null }).eq("id", studio.id);

  // --- RLS ----------------------------------------------------------------------------------------
  const helper = await makeUser("ayudante");
  await admin.from("studio_members").insert({ user_id: helper.id, studio_id: studio.id, role: "assistant", permissions: ["boards.view", "cards.edit"] });
  const H = await userClient(helper.email, helper.password);
  const { data: hForm } = await H.from("booking_forms").select("id");
  check("member sees the form", hForm?.length === 1);
  const { data: hUpdate } = await H.from("booking_forms").update({ enabled: false }).eq("id", form.id).select("id");
  check("member without settings.manage cannot change it", (hUpdate ?? []).length === 0);
  const { error: hInsert } = await H.from("booking_questions").insert({ studio_id: studio.id, form_id: form.id, label: "Intrusa", kind: "text" });
  check("…nor add questions", Boolean(hInsert), hInsert?.code);
  const { data: hSubs } = await H.from("booking_submissions").select("id");
  check("member sees the answers of cards they see", (hSubs ?? []).length >= 2, String(hSubs?.length));
  const { error: hLast } = await H.from("booking_forms").update({ last_received_at: null }).eq("id", form.id);
  check("nobody but the server writes last_received_at", Boolean(hLast), hLast?.code);

  const other = await makeUser("otro");
  await makeStudio(other, `Otro Estudio ${stamp}`);
  const O = await userClient(other.email, other.password);
  const [{ data: oForms }, { data: oQs }, { data: oSubs }] = await Promise.all([O.from("booking_forms").select("id"), O.from("booking_questions").select("id"), O.from("booking_submissions").select("id")]);
  check("another studio sees none of it", [oForms, oQs, oSubs].every((r) => (r ?? []).length === 0));
  const ownerClient = await userClient(owner.email, owner.password);
  const { data: otherSlug, error: slugErr } = await O.from("booking_forms").insert({ studio_id: (await O.from("studio_members").select("studio_id").single()).data.studio_id, slug: form.slug }).select("id");
  check("an address already used by another studio is refused", Boolean(slugErr) && !otherSlug, slugErr?.code);
  void ownerClient;
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close(); C?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
