import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyDTXKYZHsT8uGKb9PG6lyEHg1uSusYWazk",
  authDomain: "ett-s-8f430.firebaseapp.com",
  projectId: "ett-s-8f430",
  storageBucket: "ett-s-8f430.firebasestorage.app",
  messagingSenderId: "1032091244592",
  appId: "1:1032091244592:web:36cbdb5df7dfe607d4b5f5",
  measurementId: "G-D6RWH8LFWH"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const signInWithGoogle = async () => {
    try {
        const result = await signInWithPopup(auth, googleProvider);
        return result.user;
    } catch (error) {
        console.error("Error signing in with Google", error);
        throw error;
    }
};

export const logout = async () => {
    try {
        await signOut(auth);
    } catch (error) {
        console.error("Error signing out", error);
    }
};
