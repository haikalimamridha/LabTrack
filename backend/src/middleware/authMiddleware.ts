
import type { NextFunction, Request, Response } from "express";
import { auth } from "../config/firebase.js";

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Token autentikasi tidak ditemukan.",
      });
      return;
    }

    const token = authorization.split(" ")[1];

    if (!token) {
      res.status(401).json({
        success: false,
        message: "Token tidak valid.",
      });
      return;
    }

    const decodedToken = await auth.verifyIdToken(token);

    // UID hasil verifikasi Firebase disimpan di res.locals.
    res.locals.uid = decodedToken.uid;

    next();
  } catch (error) {
    console.error("Autentikasi gagal:", error);

    res.status(401).json({
      success: false,
      message: "Sesi login tidak valid atau sudah kedaluwarsa.",
    });
  }
}
