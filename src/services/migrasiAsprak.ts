import {
  collection,
  doc,
  getDocs,
  updateDoc,
} from "@react-native-firebase/firestore";

import { firestore } from "@/config/firebase";

/**
 * SEKALI JALAN. Mengisi `asprakUid` pada jadwal dan `asprakIds` pada sesi lama
 * yang belum punya field itu, dengan uid asprak yang menjalankannya.
 *
 * Jalankan SEBELUM men-deploy firestore.rules yang baru, lalu hapus file ini.
 * Hanya untuk data uji bersama; pada data nyata, isi sesuai asprak sebenarnya.
 */
export async function migrasiAsprakLama(uid: string) {
  let jadwal = 0;
  let sesi = 0;

  const sj = await getDocs(collection(firestore, "schedules"));
  for (const d of sj.docs) {
    if (!d.data().asprakUid) {
      await updateDoc(doc(firestore, "schedules", d.id), { asprakUid: uid });
      jadwal++;
    }
  }

  const ss = await getDocs(collection(firestore, "sessions"));
  for (const d of ss.docs) {
    const ids = d.data().asprakIds;
    if (!Array.isArray(ids) || ids.length === 0) {
      await updateDoc(doc(firestore, "sessions", d.id), { asprakIds: [uid] });
      sesi++;
    }
  }

  return { jadwal, sesi };
}
