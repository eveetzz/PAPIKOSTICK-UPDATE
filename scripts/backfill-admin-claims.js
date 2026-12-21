const serviceAccount = require("../newImportService.json");

const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");

const dryRun = process.argv.includes("--dry-run");

async function main() {
  if (
    !serviceAccount.project_id ||
    !serviceAccount.client_email ||
    !serviceAccount.private_key
  ) {
    throw new Error("newImportService.json tidak valid");
  }

  initializeApp({ credential: cert(serviceAccount) });

  const db = getFirestore();
  const auth = getAuth();

  const snapshot = await db
    .collection("users")
    .where("role", "==", "admin")
    .get();

  if (snapshot.empty) {
    console.log("Tidak ada user dengan role admin di Firestore.");
    return;
  }

  console.log(`Ditemukan ${snapshot.size} admin.`);

  for (const doc of snapshot.docs) {
    const email = doc.data().email || "(tanpa email)";

    // Pastikan akun Auth benar-benar ada sebelum set claim.
    try {
      await auth.getUser(doc.id);
    } catch (error) {
      console.error(
        `Lewati ${email}: akun Auth tidak ditemukan (${error.code || error.message}).`,
      );
      continue;
    }

    if (dryRun) {
      console.log(`[DRY RUN] ${email} -> uid ${doc.id}`);
      continue;
    }

    await auth.setCustomUserClaims(doc.id, { role: "admin" });
    const user = await auth.getUser(doc.id);
    console.log(`CLAIM SET: ${email} -> ${JSON.stringify(user.customClaims)}`);
  }

  if (!dryRun) {
    console.log("Selesai. Admin harus logout lalu login ulang agar claim aktif.");
  }
}

main().catch((error) => {
  console.error("Backfill gagal:", error.message);
  process.exit(1);
});
