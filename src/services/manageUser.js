import { db } from "../firebase";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
} from "firebase/firestore";
import { apiRequest } from "./apiClient";

const toFailure = (error) => ({
  success: false,
  error: error.message,
  message: error.message,
  fieldErrors: error.fieldErrors || [],
  status: error.status,
  code: error.code,
});

/**
 * Langganan realtime daftar pengguna.
 *
 * Pembacaan tetap memakai Firestore agar tabel admin tetap realtime tanpa
 * perubahan komponen. Penulisan seluruhnya melalui API.
 */
export const getUsers = (callback) => {
  const q = query(collection(db, "users"), orderBy("createdAt", "desc"));
  return onSnapshot(q, (snapshot) => {
    const users = snapshot.docs.map((doc) => {
      const { password, ...rest } = doc.data();
      return { id: doc.id, ...rest };
    });
    callback(users);
  });
};

export const getUserResults = (callback) => {
  const q = query(
    collection(db, "user_results"),
    orderBy("submittedAt", "desc"),
  );
  return onSnapshot(q, (snapshot) => {
    const userResults = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
    callback(userResults);
  });
};

/**
 * Membuat kandidat baru melalui API.
 * Signature dipertahankan agar pemanggil lama tidak berubah.
 */
export const addUser = async (
  name,
  email,
  password,
  role = "user",
  position,
  company,
) => {
  try {
    const data = await apiRequest("/candidates", {
      method: "POST",
      body: { name, email, password, role, position, company },
    });
    return { success: true, data };
  } catch (error) {
    return toFailure(error);
  }
};

export const editUser = async (uid, name, email, role) => {
  try {
    const data = await apiRequest(`/candidates/${uid}`, {
      method: "PATCH",
      body: { name, email, role },
    });
    return { success: true, data };
  } catch (error) {
    return toFailure(error);
  }
};

export const deleteUser = async (uid) => {
  try {
    await apiRequest(`/candidates/${uid}`, { method: "DELETE" });
    return { success: true };
  } catch (error) {
    return toFailure(error);
  }
};

export const updateStatusReview = async (uid, newStatus) => {
  try {
    await apiRequest(`/candidates/${uid}/review`, {
      method: "PATCH",
      body: { reviewed: Boolean(newStatus) },
    });
    return { success: true };
  } catch (error) {
    return toFailure(error);
  }
};

export const resetStatusUser = async (uid) => {
  try {
    await apiRequest(`/candidates/${uid}/reset`, { method: "POST" });
    return { success: true };
  } catch (error) {
    return toFailure(error);
  }
};
