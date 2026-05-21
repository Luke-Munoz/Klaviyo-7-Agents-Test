import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';

const firebaseConfig = {
  projectId: "gen-lang-client-0985837666",
  appId: "1:12881154590:web:f0ac215592dd820df5140f",
  apiKey: "AIzaSyCnx4h34COtzUgzaVoYF0WNTWAV3mg29Lw",
  authDomain: "gen-lang-client-0985837666.firebaseapp.com",
  storageBucket: "gen-lang-client-0985837666.firebasestorage.app",
  messagingSenderId: "12881154590",
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, 'ai-studio-46595b76-1166-4c92-9954-3f539e11b5fb');
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/drive.file');
provider.addScope('https://www.googleapis.com/auth/spreadsheets');
provider.addScope('https://www.googleapis.com/auth/documents');

let cachedAccessToken: string | null = null;

export const loginWithGoogle = async () => {
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  cachedAccessToken = credential?.accessToken || null;
  return { result, accessToken: cachedAccessToken };
};

export const getWorkspaceToken = () => cachedAccessToken;


export const logout = async () => {
  return await signOut(auth);
};
