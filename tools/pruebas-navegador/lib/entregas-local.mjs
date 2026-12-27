// «Descargar todas» on this computer: servidor.mjs points the app to this
// address, and pruebas/entrega-descargas.mjs runs the ZIP service there
// (services/entregas in Cloudflare's local runtime).
export const LOCAL_ZIP_PORT = 3997;
export const LOCAL_ZIP_URL = `http://127.0.0.1:${LOCAL_ZIP_PORT}`;
export const LOCAL_ZIP_TOKEN = "entregas-solo-para-pruebas-locales-0123456789";
