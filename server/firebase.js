import { initializeApp, cert } from "firebase-admin/app";
import serviceAccount from "./newImportService.json" with { type: "json" };

if (
  !serviceAccount.project_id ||
  !serviceAccount.client_email ||
  !serviceAccount.private_key
) {
  throw new Error("server/newImportService.json tidak valid");
}

initializeApp({ credential: cert(serviceAccount) });
