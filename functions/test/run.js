"use strict";

/**
 * Emulator integration test for Phase 1 callables.
 * Run via: npm test (from functions/) or firebase emulators:exec.
 */

const { initializeApp } = require("firebase/app");
const { getAuth, connectAuthEmulator, signInWithEmailAndPassword, createUserWithEmailAndPassword } = require("firebase/auth");
const { getFunctions, connectFunctionsEmulator, httpsCallable } = require("firebase/functions");
const { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, updateDoc } = require("firebase/firestore");

const results = [];
const pass = (label) => results.push(`PASS: ${label}`);
const fail = (label, msg) => results.push(`FAIL: ${label} — ${msg}`);

async function expectError(fn, label, code) {
  try {
    await fn();
    fail(label, "expected error but succeeded");
  } catch (e) {
    if (!code || e.code === code || e.code === `functions/${code}` || String(e.message).includes(code)) {
      pass(label);
    } else {
      fail(label, `wrong error: ${e.code} ${e.message}`);
    }
  }
}

const PROJECT = "demo-psi";

(async () => {
  const app = initializeApp({ projectId: PROJECT, apiKey: "fake-api-key", authDomain: `${PROJECT}.firebaseapp.com` });
  const auth = getAuth(app);
  const db = getFirestore(app);
  const functions = getFunctions(app, "us-central1");

  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);

  const email = `user${Date.now()}@test.local`;
  const cred = await createUserWithEmailAndPassword(auth, email, "password123");
  const uid = cred.user.uid;
  const now = Date.now();

  // Seed user doc like startExam does (client writes examStatus directly in 1b).
  await setDoc(doc(db, "users", uid), {
    uid,
    email,
    displayName: "Test User",
    role: "user",
    examStatus: "in_progress",
    examStartTime: new Date(now - 60000),
    examEndTime: new Date(now + 10 * 60 * 1000),
    hasReviewed: false,
    createdAt: now,
  });
  pass("seed user in_progress");

  const submit = httpsCallable(functions, "submitExam");
  const extra = httpsCallable(functions, "requestExtraTime");

  const answers = {};
  for (let i = 1; i <= 90; i++) answers[i] = "a";

  // 1. incomplete answers rejected
  await expectError(() => submit({ answers: { 1: "a" } }), "submit jawaban kurang ditolak", "invalid-argument");

  // 2. request extra time
  const extraRes = await extra({});
  if (typeof extraRes.data.extraDeadline === "number") pass("requestExtraTime returns extraDeadline");
  else fail("requestExtraTime", `bad response: ${JSON.stringify(extraRes.data)}`);

  // 3. second request rejected
  await expectError(() => extra({}), "requestExtraTime kedua ditolak", "failed-precondition");

  // 4. full submit
  const submitRes = await submit({ answers });
  const returned = submitRes.data;
  if (returned.report && returned.report.length === 20 && returned.topTraits.length === 3) {
    pass("submit lengkap return report 20 + topTraits 3");
  } else {
    fail("submit lengkap", `bad response: ${JSON.stringify(returned)}`);
  }

  // 5. result written to Firestore
  const resultSnap = await getDoc(doc(db, "user_results", returned.resultId));
  if (resultSnap.exists() && resultSnap.data().uid === uid) {
    pass("user_results tersimpan di Firestore");
  } else {
    fail("user_results", "dokumen tidak ditemukan");
  }

  // 6. status updated
  const userSnap = await getDoc(doc(db, "users", uid));
  if (userSnap.data().examStatus === "completed") {
    pass("examStatus jadi completed");
  } else {
    fail("examStatus", `status: ${userSnap.data().examStatus}`);
  }

  // 7. idempotent — second submit rejected
  await expectError(() => submit({ answers }), "submit kedua ditolak (idempoten)", "failed-precondition");

  // 8. client cannot write user_results directly (rules)
  await expectError(
    () => setDoc(doc(db, "user_results", "manual_" + Date.now()), { uid, report: [] }),
    "user tulis user_results langsung ditolak rules",
    "permission-denied",
  );

  console.log(results.join("\n"));
  if (results.some((r) => r.startsWith("FAIL"))) process.exit(1);
})().catch((e) => {
  console.error("TEST ERROR:", e.message);
  console.log(results.join("\n"));
  process.exit(1);
});
