import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';

import type { User } from '@react-native-firebase/auth';

import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from '@react-native-firebase/auth';

import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from '@react-native-firebase/firestore';

import { hubungkanEnrollmentPraktikan } from '@/services/penempatanPraktikanService';

import { auth, firestore } from '@/config/firebase';

export type UserRole = 'praktikan' | 'asprak' | 'aslab';

export interface UserProfile {
  uid: string;
  nama: string;
  email: string;
  nim: string;
  angkatan: string;
  jurusan: string;
  role: UserRole;
  kelasId: string | null;
}

export interface RegisterData {
  nama: string;
  email: string;
  nim: string;
  angkatan: string;
  jurusan: string;
  kelasId?: string;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  register: (data: RegisterData, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (!mounted) return;

      setUser(firebaseUser);

      if (!firebaseUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);

      const loadProfile = async () => {
        try {
          const userRef = doc(firestore, 'users', firebaseUser.uid);
          const snapshot = await getDoc(userRef);

          if (!mounted) return;

          if (snapshot.exists()) {
            const loadedProfile = snapshot.data() as UserProfile;
            setProfile(loadedProfile);
            if (loadedProfile.role === 'praktikan' && loadedProfile.nim) {
              // Retry auto-link saat login jika proses setelah registrasi sebelumnya gagal.
              void hubungkanEnrollmentPraktikan(
                loadedProfile.nim,
                loadedProfile.uid,
                loadedProfile.email,
              ).catch((error) => console.warn('Auto-link enrollment belum berhasil:', error));
            }
          } else {
            setProfile(null);
          }
        } catch (error) {
          console.error('Gagal mengambil profil:', error);

          if (mounted) setProfile(null);
        } finally {
          if (mounted) setLoading(false);
        }
      };

      void loadProfile();
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const register = async (data: RegisterData, password: string) => {
    const email = data.email.trim().toLowerCase();
    const nim = data.nim.trim();
    if (!nim) throw new Error('NIM wajib diisi.');

    // Membuat akun Firebase Authentication.
    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const uid = credential.user.uid;

    const newProfile: UserProfile = {
      uid,
      nama: data.nama.trim(),
      email,
      nim,
      angkatan: data.angkatan.trim(),
      jurusan: data.jurusan.trim(),
      role: 'praktikan',
      // Kelas tidak lagi ditentukan saat registrasi. Keanggotaan ditentukan
      // oleh enrollment per jadwal yang dicocokkan menggunakan NIM.
      kelasId: null,
    };

    // Menyimpan profil praktikan ke Firestore.
    const userRef = doc(firestore, 'users', uid);

    await setDoc(userRef, {
      ...newProfile,
      createdAt: serverTimestamp(),
    });

    // Auto-link seluruh enrollment pending yang NIM-nya cocok.
    // Kegagalan auto-link tidak membatalkan akun yang sudah berhasil dibuat;
    // proses akan dicoba kembali saat pengguna login berikutnya.
    try {
      await hubungkanEnrollmentPraktikan(nim, uid, email);
    } catch (error) {
      console.warn('Akun berhasil dibuat, tetapi auto-link enrollment tertunda:', error);
    }

    setUser(credential.user);
    setProfile(newProfile);
  };

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(
      auth,
      email.trim().toLowerCase(),
      password
    );
  };

  const logout = async () => {
    await signOut(auth);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim().toLowerCase());
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        register,
        login,
        logout,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }

  return context;
}