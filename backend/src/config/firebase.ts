
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

import dotenv from "dotenv";
import fs from "fs";
import path from "path";

dotenv.config({
  path: path.resolve(__dirname, "../../.env"),
});

const credentialPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;

if (!credentialPath) {
  throw new Error("FIREBASE_SERVICE_ACCOUNT_PATH belum diatur di .env");
}

const absolutePath = path.resolve(process.cwd(), credentialPath);

if (!fs.existsSync(absolutePath)) {
  throw new Error(`Firebase credential tidak ditemukan: ${absolutePath}`);
}

const serviceAccount = JSON.parse(
  fs.readFileSync(absolutePath, "utf8")
);

const app =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        credential: cert(serviceAccount),
      });

export const db = getFirestore(app);
export const auth = getAuth(app);
export const messaging = getMessaging(app);
