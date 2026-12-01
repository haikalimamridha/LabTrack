
import type { UserRole } from "@/context/AuthContext";

// ============================================================
// PRAKTIKAN - PENEMPATAN KE JADWAL
// ============================================================

// PRAKTIKAN - PENEMPATAN KE JADWAL
export interface PenempatanPraktikan {
  id: string;
  uid: string;
  nama: string;
  nim: string;
  mataPraktikumId: string;
  scheduleId: string;
  aktif: boolean;
  tanggalMulai?: unknown;
  tanggalSelesai?: unknown;
  ditambahkanOleh: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// ============================================================
// ASPRAK - PENUGASAN KE JADWAL
// ============================================================

export interface PenugasanAsprak {
  id: string;
  uid: string;
  nama: string;
  scheduleId: string;
  aktif: boolean;
  ditugaskanOleh: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// ============================================================
// ROLE
// ============================================================

export type Sprint4Role = Extract<
  UserRole,
  "praktikan" | "asprak" | "aslab"
>;
