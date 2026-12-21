import { auth } from "../firebase";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3001").replace(/\/$/, "");

/**
 * Call a Node API endpoint by name. Sends the Firebase ID token as a Bearer
 * token. Throws an Error with `code` and `message` from the server response.
 */
export const api = async (name, payload = {}) => {
  const user = auth.currentUser;
  if (!user) {
    const err = new Error("Harus login untuk memanggil fungsi ini");
    err.code = "unauthenticated";
    throw err;
  }

  const token = await user.getIdToken();
  let res;
  try {
    res = await fetch(`${API_URL}/api/${name}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload || {}),
    });
  } catch (e) {
    const err = new Error("Gagal terhubung ke server: " + e.message);
    err.code = "unavailable";
    throw err;
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error?.message || `Request gagal (${res.status})`);
    err.code = body.error?.code || "internal";
    err.status = res.status;
    throw err;
  }
  return body.data;
};
