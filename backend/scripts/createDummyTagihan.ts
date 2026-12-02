
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../src/config/firebase";

async function createDummyTagihan() {
  // UID praktikan untuk pengujian
  const uid = "I2cAZdsmU2St1wIoaqrvwWPDHLR2";

  // Buat ID dokumen otomatis yang berbeda setiap eksekusi
  const newRef = db.collection("tagihan").doc();

  await newRef.set({
    uid,
    sesiId: "dummy_sesi_001",
    presensiId: "dummy_presensi_001",

    jenis: "keterlambatan",
    nominal: 5000,
    status: "pending",

    midtransOrderId: null,
    midtransTransactionId: null,
    paymentUrl: null,

    tanggalTagihan: FieldValue.serverTimestamp(),
    waktuPembayaran: null,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  console.log("Dummy tagihan berhasil dibuat!");
  console.log("ID dokumen:", newRef.id);
  console.log("UID:", uid);
  console.log("Nominal: Rp5.000");
}

createDummyTagihan().catch((error) => {
  console.error("Gagal membuat dummy:", error);
  process.exit(1);
});
