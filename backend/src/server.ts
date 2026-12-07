import cors from "cors";
import "dotenv/config";
import express from "express";

import { db } from "./config/firebase.js";
import midtransWebhookRoutes from "./routes/midtransWebhookRoutes";
import notificationRoutes from "./routes/notificationRoutes";
import presensiRoutes from "./routes/presensiRoutes.js";
import tagihanRoutes from "./routes/tagihanRoutes";

const app = express();

app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3000;

// Endpoint utama.
app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "LabTrack Backend berjalan!",
  });
});

// Pemeriksaan koneksi Firebase.
app.get("/health/firebase", async (_req, res) => {
  try {
    await db.collection("users").limit(1).get();

    res.json({
      success: true,
      message: "Koneksi Firebase berhasil!",
    });
  } catch (error) {
    console.error("Firebase error:", error);

    res.status(500).json({
      success: false,
      message: "Koneksi Firebase gagal!",
    });
  }
});

// Endpoint
app.use("/api/presensi", presensiRoutes);
app.use("/api/tagihan", tagihanRoutes);
app.use("/api/midtrans/webhook", midtransWebhookRoutes);
app.use("/api/notifications", notificationRoutes);

app.listen(PORT, "0.0.0.0", () => {
  console.log(`LabTrack Backend berjalan di port ${PORT}`);
});
