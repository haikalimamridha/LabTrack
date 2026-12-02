import midtransClient from "midtrans-client";

const serverKey = process.env.MIDTRANS_SERVER_KEY;
const clientKey = process.env.MIDTRANS_CLIENT_KEY;

if (!serverKey || !clientKey) {
  throw new Error("MIDTRANS_SERVER_KEY atau MIDTRANS_CLIENT_KEY belum diatur.");
}

export const snap = new midtransClient.Snap({
  isProduction: false, // Sandbox
  serverKey,
  clientKey,
});