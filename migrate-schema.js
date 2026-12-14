/**
 * migrate-schema.js
 *
 * Menyalin STRUKTUR (schema) Firestore dari project lama ke project baru.
 * Isi dokumen TIDAK disalin. Satu placeholder doc dibuat per collection.
 * Juga membuat satu akun admin di project baru.
 *
 * Project lama : latfirebase-9a8b9   (importService.json)     -> READ ONLY
 * Project baru : tugas-akhir-papikostick (newImportService.json) -> WRITE
 *
 * Pakai:
 *   node migrate-schema.js            # dry-run, tidak menulis apa pun
 *   node migrate-schema.js --apply    # benar-benar menulis ke project baru
 */

const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const path = require("path");

const APPLY = process.argv.includes("--apply");

const OLD_KEY = path.join(__dirname, "importService.json");
const NEW_KEY = path.join(__dirname, "newImportService.json");

// --- Inisialisasi dua app yang terpisah ---
const oldApp = initializeApp(
  { credential: cert(OLD_KEY) },
  "old",
);
const newApp = initializeApp(
  { credential: cert(NEW_KEY) },
  "new",
);

const oldDb = getFirestore(oldApp);
const newDb = getFirestore(newApp);
const newAuth = getAuth(newApp);

const PLACEHOLDER_ID = "_schema_sample";

const ADMIN = {
  email: "admin@papikostick.com",
  password: "admin123",
  displayName: "Admin",
};

/**
 * Buat nilai placeholder berdasarkan tipe nilai asli.
 * Field names tetap dipertahankan, isi dikosongkan.
 */
function placeholderValue(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return 0;
  if (typeof value === "boolean") return false;
  if (typeof value === "string") return "";
  if (value instanceof Date) return null;
  if (Array.isArray(value)) return [];
  if (typeof value === "object") {
    // Firestore Timestamp / GeoPoint / DocumentReference -> null
    if (
      typeof value.toDate === "function" ||
      typeof value.toMillis === "function" ||
      typeof value.latitude === "number" ||
      value._firestore ||
      value.path !== undefined
    ) {
      return null;
    }
    // Map biasa: rekursif pertahankan struktur field
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = placeholderValue(v);
    return out;
  }
  return null;
}

/**
 * Ambil satu doc contoh dari collection, lalu ubah jadi placeholder.
 * Juga kumpulkan nama subcollection dari doc contoh tersebut.
 */
async function readCollectionSchema(collectionRef) {
  const snap = await collectionRef.limit(1).get();
  let fields = {};
  let subcollections = [];

  if (!snap.empty) {
    const sample = snap.docs[0].data();
    for (const [k, v] of Object.entries(sample)) fields[k] = placeholderValue(v);

    const subs = await snap.docs[0].ref.listCollections();
    subcollections = subs.map((s) => s.id);
  }

  return { fields, subcollections };
}

/**
 * Tulis placeholder doc ke collection di project baru.
 */
async function writePlaceholder(collectionRef, fields) {
  await collectionRef.doc(PLACEHOLDER_ID).set(fields, { merge: false });
}

async function main() {
  console.log("=== MIGRASI STRUKTUR FIRESTORE ===");
  console.log(`Mode        : ${APPLY ? "APPLY (menulis)" : "DRY-RUN (baca saja)"}`);
  console.log(`Sumber      : latfirebase-9a8b9 (READ ONLY)`);
  console.log(`Tujuan      : tugas-akhir-papikostick`);
  console.log("");

  // 1. Daftar collection dari akun lama
  const collections = await oldDb.listCollections();
  console.log(`Ditemukan ${collections.length} collection di project lama.\n`);

  const summary = [];

  for (const col of collections) {
    const { fields, subcollections } = await readCollectionSchema(col);
    const fieldNames = Object.keys(fields);
    summary.push({ name: col.id, fieldNames, subcollections });

    console.log(`# ${col.id}`);
    console.log(`  fields      : ${fieldNames.length ? fieldNames.join(", ") : "(kosong / tidak ada doc)"}`);
    console.log(`  subcollections: ${subcollections.length ? subcollections.join(", ") : "-"} `);

    if (APPLY) {
      await writePlaceholder(newDb.collection(col.id), fields);
      console.log(`  -> ditulis ke project baru: ${col.id}/${PLACEHOLDER_ID}`);

      for (const sub of subcollections) {
        const subRef = newDb
          .collection(col.id)
          .doc(PLACEHOLDER_ID)
          .collection(sub);
        const subSchema = await readCollectionSchema(col.doc(PLACEHOLDER_ID).collection(sub));
        await writePlaceholder(subRef, subSchema.fields);
        console.log(`  -> subcollection ditulis: ${col.id}/${PLACEHOLDER_ID}/${sub}/${PLACEHOLDER_ID}`);
      }
    }
    console.log("");
  }

  // 2. Buat akun admin di project baru
  console.log("=== AKUN ADMIN ===");
  console.log(`email    : ${ADMIN.email}`);
  console.log(`password : ${ADMIN.password}`);
  console.log(`role     : admin`);

  if (APPLY) {
    let uid;
    try {
      const user = await newAuth.createUser({
        email: ADMIN.email,
        password: ADMIN.password,
        displayName: ADMIN.displayName,
        emailVerified: true,
      });
      uid = user.uid;
      await newAuth.setCustomUserClaims(uid, { role: "admin" });
      console.log(`-> admin dibuat: ${uid}`);
    } catch (err) {
      if (err.code === "auth/email-already-exists") {
        const existing = await newAuth.getUserByEmail(ADMIN.email);
        uid = existing.uid;
        await newAuth.setCustomUserClaims(uid, { role: "admin" });
        console.log(`-> admin sudah ada, claims diperbarui: ${uid}`);
      } else {
        throw err;
      }
    }

    // Doc users untuk admin (struktur sesuai kode aplikasi)
    await newDb.collection("users").doc(uid).set(
      {
        email: ADMIN.email,
        displayName: ADMIN.displayName,
        role: "admin",
        examStatus: "-",
        examStartTime: null,
        examEndTime: null,
        hasReviewed: false,
        createdAt: Date.now(),
      },
      { merge: true },
    );
    console.log(`-> doc users/${uid} ditulis`);
  } else {
    console.log("(dry-run: akun admin tidak dibuat)");
  }

  console.log("");
  console.log("=== SELESAI ===");
  if (!APPLY) {
    console.log("Jalankan dengan --apply untuk benar-benar menulis ke project baru.");
  }
}

main().catch((err) => {
  console.error("MIGRASI GAGAL:", err);
  process.exit(1);
});
