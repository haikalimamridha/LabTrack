
import { getApp } from '@react-native-firebase/app';
import { getAuth } from '@react-native-firebase/auth';
import { getFirestore } from '@react-native-firebase/firestore';

// Menggunakan Firebase default app yang sudah dikonfigurasi secara native.
const app = getApp();

export const auth = getAuth(app);
export const firestore = getFirestore(app);
