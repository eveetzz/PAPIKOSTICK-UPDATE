import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { scoringVersion } from "./config/scoring.js";

const hasCredentials =
  Boolean(env.serviceAccountPath) ||
  Boolean(env.projectId && env.clientEmail && env.privateKey);

if (!hasCredentials) {
  console.warn(
    "Peringatan: kredensial Firebase Admin belum diatur. Endpoint yang menyentuh " +
      "Firebase akan gagal sampai FIREBASE_SERVICE_ACCOUNT_PATH atau tiga variabel " +
      "FIREBASE_* diisi pada server/.env.",
  );
}

const app = createApp();

app.listen(env.port, () => {
  console.log(`API PAPI Kostick berjalan di http://localhost:${env.port}/api/v1`);
  console.log(`Versi konfigurasi skoring: ${scoringVersion}`);
});
