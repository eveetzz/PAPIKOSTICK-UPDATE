import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import admin from "firebase-admin";
import { env } from "./env.js";

let app = null;

const readServiceAccount = () => {
  if (env.serviceAccountPath) {
    const absolute = resolve(process.cwd(), env.serviceAccountPath);
    return JSON.parse(readFileSync(absolute, "utf8"));
  }
  if (env.projectId && env.clientEmail && env.privateKey) {
    return {
      projectId: env.projectId,
      clientEmail: env.clientEmail,
      privateKey: env.privateKey.replace(/\\n/g, "\n"),
    };
  }
  return null;
};

const getApp = () => {
  if (app) return app;

  const credential = readServiceAccount();
  if (!credential) {
    throw new Error(
      "Kredensial Firebase Admin belum diatur. Isi FIREBASE_SERVICE_ACCOUNT_PATH atau tiga variabel FIREBASE_*.",
    );
  }

  app = admin.apps.length
    ? admin.app()
    : admin.initializeApp({
        credential: admin.credential.cert(credential),
      });

  return app;
};

export const getAuth = () => admin.auth(getApp());
export const getDb = () => admin.firestore(getApp());
export const getFieldValue = () => admin.firestore.FieldValue;
export const getTimestamp = () => admin.firestore.Timestamp;
