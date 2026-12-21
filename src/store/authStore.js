import { createContext, useContext, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  getIdTokenResult,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
  setPersistence,
  browserSessionPersistence,
} from "firebase/auth";
import { auth, db } from "../firebase";
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";

export const register = async (email, password, name) => {
  try {
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      email,
      password,
    );

    await updateProfile(userCredential.user, {
      displayName: name,
    });

    await setDoc(doc(db, "users", userCredential.user.uid), {
      email,
      displayName: name,
      role: "user", //by default
      examStatus: "-",
      examStartTime: null,
      examEndTime: null,
      createdAt: Date.now(),
    });
    return { success: true, user: userCredential.user };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const getRole = async (user, fallback = "user") => {
  if (!user) return fallback;
  try {
    const token = await user.getIdTokenResult();
    if (token.claims && token.claims.role) return token.claims.role;
  } catch (e) {
    console.warn("Gagal baca role dari claim:", e.message);
  }
  return fallback;
};

export const login = async (email, password) => {
  try {

    await setPersistence(auth, browserSessionPersistence);

    const userCredential = await signInWithEmailAndPassword(
      auth,
      email,
      password,
    );

    let fieldRole = "user";
    const snap = await getDoc(doc(db, "users", userCredential.user.uid));
    if (snap.exists() && snap.data().role) {
      fieldRole = snap.data().role;
    }
    const role = await getRole(userCredential.user, fieldRole);

    return { success: true, user: userCredential.user, role: role };
  } catch (error) {
    // return { success: false, error: error.message };
    throw error
  }
};

export const googleLogin = async () => {
  const provider = new GoogleAuthProvider();
  try {
    const result = await signInWithPopup(auth, provider);
    return { success: true, user: result.user };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const logout = async () => {
  try {
    await signOut(auth);
    localStorage.removeItem("tutorialDone");
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const checkAuth = (callback) => {
  return onAuthStateChanged(auth, async (user) => {
    if (!user) {
      callback(null, null);
      return;
    }
    try {
      const ref = await getDoc(doc(db, "users", user.uid));
      const fieldRole = ref.exists() && ref.data().role ? ref.data().role : "user";
      const role = await getRole(user, fieldRole);
      callback(user, ref, role);
    } catch (error) {
      console.error("Error fetch doc:", error);
      const role = await getRole(user, "user");
      callback(user, null, role);
    }
  });
};
