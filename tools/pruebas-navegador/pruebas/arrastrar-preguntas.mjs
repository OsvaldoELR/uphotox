
import { APP, admin, sleep, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

const HANDLE = "[data-rfd-drag-handle-draggable-id]";
const stamp = Date.now();
let userId; let O; let M;
try {
  const email = `delivered+arrastrar-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data: u } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  userId = u.user.id;
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Arrastrar ${stamp}`, owner_id: userId }).select("id").single();
  await admin.from("studio_members").insert({ user_id: userId, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Solicitud", position: 1024 });
  const { data: type } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Niños y familia" }).select("id").single();
  const { data: form } = await admin.from("booking_forms").insert({ studio_id: studio.id, slug: `arrastrar-${stamp}`, enabled: true, board_id: board.id }).select("id").single();
  const labels = ["Primera pregunta", "Segunda pregunta", "Tercera pregunta", "Cuarta pregunta"];
  await admin.from("booking_questions").insert(labels.map((label, i) => ({ studio_id: studio.id, form_id: form.id, session_type_id: type.id, label, kind: "text", position: i + 1 })));
  const dbOrder = async () => (await admin.from("booking_questions").select("label, position").eq("form_id", form.id).order("position").order("id")).data.map((q) => q.label.split(" ")[0]);
  const screenOrder = (B) => B.evaluate(`[...document.querySelectorAll("${HANDLE}")].map((h) => h.closest("li").querySelector("p").textContent.split(" ")[0])`);

  // --- Mouse ---------------------------------------------------------------------
  O = await browser("owner");
  await O.go(`${APP}/sign-in`, 8000);
  await O.type("#email", email); await O.type("#password", password);
  await O.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  await O.go(`${APP}/ajustes/formulario`, 9000);
  check("each question has a drag handle", (await O.evaluate(`document.querySelectorAll("${HANDLE}").length`)) === 4);
  check("hint about the dots", (await O.text()).includes("Arrastra los puntitos para cambiar el orden."));
  check("no up/down arrows any more", (await O.evaluate(`document.querySelectorAll('[aria-label="Subir"], [aria-label="Bajar"]').length`)) === 0);
  await O.scrollTo(HANDLE); await sleep(500);
  const from = await O.center(HANDLE, 0);
  const to = await O.center(HANDLE, 2);
  await O.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: from.x, y: from.y });
  await O.send("Input.dispatchMouseEvent", { type: "mousePressed", x: from.x, y: from.y, button: "left", clickCount: 1 });
  for (let i = 1; i <= 20; i++) { await O.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: from.x, y: from.y + ((to.y - from.y + 20) * i) / 20, button: "left", buttons: 1 }); await sleep(30); }
  await sleep(300);
  await O.shot("drag-01-arrastrando.png");
  await O.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: from.x, y: to.y + 20, button: "left", clickCount: 1 });
  await sleep(400);
  check("mouse: the new order shows at once", JSON.stringify(await screenOrder(O)) === JSON.stringify(["Segunda", "Tercera", "Primera", "Cuarta"]), JSON.stringify(await screenOrder(O)));
  await sleep(3000);
  check("mouse: saved", JSON.stringify(await dbOrder()) === JSON.stringify(["Segunda", "Tercera", "Primera", "Cuarta"]), JSON.stringify(await dbOrder()));
  await O.go(`${APP}/ajustes/formulario`, 8000);
  check("after reloading, same order", JSON.stringify(await screenOrder(O)) === JSON.stringify(["Segunda", "Tercera", "Primera", "Cuarta"]));

  // --- Keyboard: last one to the top ----------------------------------------------------
  await O.evaluate(`document.querySelectorAll("${HANDLE}")[3].focus(); true`);
  await O.key(" "); await sleep(300);
  for (let i = 0; i < 3; i++) { await O.key("ArrowUp"); await sleep(300); }
  await O.key(" "); await sleep(3500);
  check("keyboard: saved", JSON.stringify(await dbOrder()) === JSON.stringify(["Cuarta", "Segunda", "Tercera", "Primera"]), JSON.stringify(await dbOrder()));

  // --- Touch (phone) -------------------------------------------------------------------
  M = await browser("phone", { width: 390, height: 844, mobile: true, touch: true });
  await M.go(`${APP}/sign-in`, 8000);
  await M.type("#email", email); await M.type("#password", password);
  await M.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  await M.go(`${APP}/ajustes/formulario`, 9000);
  await M.scrollTo(HANDLE); await sleep(500);
  const t0 = await M.center(HANDLE, 0);
  const t1 = await M.center(HANDLE, 1);
  await M.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: t0.x, y: t0.y, id: 1 }] });
  await sleep(400); // long press lifts it
  for (let i = 1; i <= 15; i++) { await M.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: t0.x, y: t0.y + ((t1.y - t0.y + 25) * i) / 15, id: 1 }] }); await sleep(40); }
  await sleep(300);
  console.log("  touch: lifted?", await M.evaluate(`document.querySelector("[data-rfd-drag-handle-context-id] ") && [...document.querySelectorAll("li")].some((li) => li.style.position === "fixed")`), JSON.stringify({ t0, t1 }));
  await M.shot("drag-03-dedo.png");
  await M.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(3500);
  check("touch: saved", JSON.stringify(await dbOrder()) === JSON.stringify(["Segunda", "Cuarta", "Tercera", "Primera"]), JSON.stringify(await dbOrder()));
  await M.shot("drag-02-movil.png");

  // --- The public form follows ------------------------------------------------------------
  await M.go(`${APP}/reservar/arrastrar-${stamp}`, 7000);
  await M.evaluate(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Niños y familia")).click(); true`); await sleep(300);
  await M.evaluate(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Continuar").click(); true`); await sleep(1500);
  const publicOrder = await M.evaluate(`[...document.querySelectorAll("form label")].map((l) => l.textContent.split(" ")[0]).filter((w) => ["Primera", "Segunda", "Tercera", "Cuarta"].includes(w))`);
  check("public form asks them in the new order", JSON.stringify(publicOrder) === JSON.stringify(["Segunda", "Cuarta", "Tercera", "Primera"]), JSON.stringify(publicOrder));
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  O?.close(); M?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  if (userId) await admin.auth.admin.deleteUser(userId);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: temp studios left: ${count}`);
  finish();
}
