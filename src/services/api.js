import { auth } from "../firebase";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3001").replace(/\/$/, "");

/**
 * Send a REST request to the Node API. Sends the Firebase ID token as a Bearer
 * token. Throws an Error with `code` and `message` from the server response.
 */
const request = async (method, path, payload) => {
  const user = auth.currentUser;
  if (!user) {
    const err = new Error("Harus login untuk memanggil fungsi ini");
    err.code = "unauthenticated";
    throw err;
  }

  const token = await user.getIdToken();
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: payload === undefined ? undefined : JSON.stringify(payload),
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

export const apiGet = (path) => request("GET", path);
export const apiPost = (path, payload) => request("POST", path, payload);
export const apiPatch = (path, payload) => request("PATCH", path, payload);
export const apiDelete = (path) => request("DELETE", path);
