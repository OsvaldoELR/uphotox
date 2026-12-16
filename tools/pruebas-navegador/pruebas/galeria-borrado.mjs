// Galleries · the photos leave R2 60 days after the client confirms or the
// link expires (v0.36.0). Four galleries of a temporary studio, with real
// objects in R2: confirmed 61 days ago, confirmed 10 days ago, an
// unanswered link that expired 61 days ago, and a draft with an upload that
// never finished (2 days old). Before the job, the studio sees the date the
// photos will go and the client «Podrás verlas aquí hasta el …». The daily
// job (/api/cron/purge) marks the two due galleries purged and removes their
// files and the unfinished upload from R2; the recent one is untouched, the
// rows (file names, picks) stay. Then the studio sees «ya se borraron» and
// the client link «ya no está disponible». The SQL function refuses a
// gallery that is not due. Temporary studio.
import { APP, admin, env, require, sharp, check, fail, finish, logs, browser, signInAs, userClient } from "../lib/entorno.mjs";

const { AwsClient } = require("aws4fetch");
const r2 = new AwsClient({ accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY, service: "s3", region: "auto" });
const bucket = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}`;
const putObject = async (key, body) => {
  const response = await r2.fetch(`${bucket}/${key}`, { method: "PUT", body, headers: { "content-type": "image/jpeg" } });
  if (!response.ok) throw new Error(`R2 PUT ${key}: ${response.status}`);
};
const exists = async (key) => (await r2.fetch(`${bucket}/${key}`, { method: "HEAD" })).status === 200;
const removeObjects = async (keys) => {
  for (const key of keys) await r2.fetch(`${bucket}/${key}`, { method: "DELETE" }).catch(() => {});
};

const stamp = Date.now();
const DAY = 86_400_000;
const ZONE = "America/New_York";
const ago = (days) => new Date(Date.now() - days * DAY).toISOString();
const longDay = (date) => new Intl.DateTimeFormat("es", { day: "numeric", month: "long", timeZone: ZONE }).format(date);
const token = () => `${stamp}${Math.random().toString(36).slice(2)}`.padEnd(40, "x").slice(0, 40);
const runPurge = async () => {
  const response = await fetch(`${APP}/api/cron/purge`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
  return response.ok ? response.json() : { status: response.status, text: await response.text() };
};

const users = [];
const keys = [];
let S;
let C;
let studio;
try {
  if (!(env.R2_ACCOUNT_ID && env.R2_BUCKET && env.CRON_SECRET)) throw new Error("R2_* and CRON_SECRET are needed in apps/app/.env.local");
  const email = `delivered+borrado-${stamp}@resend.dev`;
  const { data: u, error } = await admin.auth.admin.createUser({ email, password: `Pw-${stamp}-9x`, email_confirm: true, user_metadata: { full_name: "Dueña Borrado" } });
  if (error) throw error;
  users.push(u.user.id);
  ({ data: studio } = await admin.from("studios").insert({ name: `Estudio Borrado ${stamp}`, owner_id: u.user.id, timezone: ZONE }).select("id").single());
  await admin.from("studio_members").insert({ user_id: u.user.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Galería", position: 1024, notify_client: false }).select("id").single();
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: "Laura Gómez", email: `delivered+borrado-cliente-${stamp}@resend.dev` }).select("id").single();
  const jpeg = await sharp({ create: { width: 600, height: 400, channels: 3, background: "#2d7dd2" } }).jpeg({ quality: 70 }).toBuffer();

  const makeGallery = async (title, fields, photos) => {
    const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: client.id, title, position: 1024 }).select("id").single();
    const { data: gallery, error: gError } = await admin.from("galleries").insert({ studio_id: studio.id, card_id: card.id, token: token(), extra_price: 15, included_count: 10, ...fields }).select("id, token").single();
    if (gError) throw gError;
    const rows = [];
    for (const [i, photo] of photos.entries()) {
      const { data: row, error: pError } = await admin.from("gallery_photos").insert({ studio_id: studio.id, gallery_id: gallery.id, file_name: `IMG_${i + 1}.jpg`, bytes: jpeg.length, width: 600, height: 400, ...photo }).select("id").single();
      if (pError) throw pError;
      const pair = [`${studio.id}/${gallery.id}/${row.id}.jpg`, `${studio.id}/${gallery.id}/${row.id}_t.jpg`];
      for (const key of pair) await putObject(key, jpeg);
      keys.push(...pair);
      rows.push({ id: row.id, keys: pair });
    }
    return { ...gallery, rows };
  };

  const uploaded = { uploaded_at: ago(70) };
  const old = await makeGallery("Sesión de octubre", { status: "submitted", sent_at: ago(75), submitted_at: ago(61), expires_at: ago(1) }, [{ ...uploaded, picked_at: ago(61) }, uploaded]);
  const recentSubmitted = ago(10);
  const recent = await makeGallery("Sesión de diciembre", { status: "submitted", sent_at: ago(15), submitted_at: recentSubmitted, expires_at: new Date(Date.now() + 45 * DAY).toISOString() }, [{ ...uploaded, picked_at: ago(10) }]);
  const expired = await makeGallery("Enlace sin respuesta", { status: "open", sent_at: ago(121), expires_at: ago(61) }, [uploaded]);
  const draft = await makeGallery("Subida a medias", {}, [{ uploaded_at: ago(3) }, { created_at: ago(2) }]);
  check("4 galleries, 6 photos, 12 objects in R2", keys.length === 12 && (await exists(old.rows[0].keys[0])), String(keys.length));

  // 1. Before the job: the date is shown to the studio and to the client.
  S = await browser("estudio", { width: 1280 });
  await signInAs(S, email);
  await S.go(`${APP}/galerias/${recent.id}`, 9000);
  const note = await S.evaluate(`document.querySelector("[data-photos-delete-date]")?.textContent ?? ""`);
  const recentDate = longDay(new Date(Date.parse(recentSubmitted) + 60 * DAY));
  check(`studio: «Las fotos se borran del almacenamiento el ${recentDate}»`, note.includes("Las fotos se borran del almacenamiento el") && note.includes(recentDate) && note.includes("60 días"), note);
  await S.go(`${APP}/galerias/${expired.id}`, 9000);
  const expiredNote = await S.evaluate(`document.querySelector("[data-photos-delete-date]")?.textContent ?? ""`);
  check("studio, expired link: the date counts from the expiry", expiredNote.includes("después de caducar"), expiredNote);
  C = await browser("cliente", { width: 420, mobile: true });
  await C.go(`${APP}/g/${recent.token}`, 9000);
  let text = await C.text();
  check(`client, after confirming: «Podrás verlas aquí hasta el ${recentDate}»`, text.includes(`Podrás verlas aquí hasta el ${recentDate}`), text.slice(0, 300));

  // 2. The daily job.
  const result = await runPurge();
  check("the daily job ran", result.galleries && result.galleries.galleries >= 2 && result.galleries.unfinished >= 1, JSON.stringify(result));
  const { data: states } = await admin.from("galleries").select("id, purged_at").in("id", [old.id, recent.id, expired.id, draft.id]);
  const purged = Object.fromEntries(states.map((g) => [g.id, Boolean(g.purged_at)]));
  check("confirmed 61 days ago and expired 61 days ago: purged", purged[old.id] && purged[expired.id], JSON.stringify(purged));
  check("confirmed 10 days ago and the draft: untouched", !purged[recent.id] && !purged[draft.id], JSON.stringify(purged));
  const { data: oldRows } = await admin.from("gallery_photos").select("id, picked_at").eq("gallery_id", old.id);
  check("the rows stay (file names and the pick)", oldRows.length === 2 && oldRows.filter((r) => r.picked_at).length === 1, JSON.stringify(oldRows));
  const { data: draftRows } = await admin.from("gallery_photos").select("id").eq("gallery_id", draft.id);
  check("the unfinished upload's row is gone, the finished one stays", draftRows.length === 1 && draftRows[0].id === draft.rows[0].id, JSON.stringify(draftRows));
  const gone = [...old.rows, ...expired.rows, draft.rows[1]].flatMap((r) => r.keys);
  const kept = [...recent.rows, draft.rows[0]].flatMap((r) => r.keys);
  const goneLeft = [];
  for (const key of gone) if (await exists(key)) goneLeft.push(key);
  const keptLeft = [];
  for (const key of kept) if (await exists(key)) keptLeft.push(key);
  check("R2: the purged galleries' files and the unfinished upload are gone", goneLeft.length === 0, goneLeft.join(", "));
  check("R2: the recent gallery's files are still there", keptLeft.length === kept.length, `${keptLeft.length}/${kept.length}`);
  const { count: queued } = await admin.from("storage_deletions").select("id", { count: "exact", head: true }).like("object_key", `${studio.id}/%`);
  check("nothing of this studio left in the deletion queue", queued === 0, String(queued));

  // 3. After: what the studio and the client see.
  await S.go(`${APP}/galerias/${old.id}`, 9000);
  text = await S.text();
  check("studio: «ya se borraron del almacenamiento», the selection is still listed", text.includes("ya se borraron del almacenamiento") && text.includes("IMG_1") && !(await S.evaluate(`Boolean(document.querySelector("[data-photos-delete-date]"))`)), text.slice(0, 400));
  await C.go(`${APP}/g/${old.token}`, 9000);
  text = await C.text();
  check("client link: «Esta galería ya no está disponible»", text.toLowerCase().includes("esta galería ya no está disponible"), text.slice(0, 300));
  await S.shot("galeria-borrado.png");

  // 4. The SQL function re-checks the dates.
  const { data: refused, error: rpcError } = await admin.rpc("purge_gallery_photos", { target: recent.id, keep_days: 60 });
  check("purge_gallery_photos refuses a gallery that is not due", !rpcError && refused === null, JSON.stringify({ refused, rpcError }));
  const owner = await userClient(email);
  const { error: memberError } = await owner.rpc("purge_gallery_photos", { target: recent.id, keep_days: 0 });
  check("the function is closed to members (even the owner)", Boolean(memberError), memberError?.message ?? "no error");
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  C?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  if (studio) {
    await admin.from("studios").delete().eq("id", studio.id);
    await removeObjects(keys);
    await admin.from("storage_deletions").delete().like("object_key", `${studio.id}/%`);
  }
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, R2 objects removed, temp studios left: ${count}`);
  finish();
}
