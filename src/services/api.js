import { auth } from "../firebase";

/**
 * Drop-in replacement for httpsCallable.
 * POST /api/<name> with the current user's ID token.
 * Resolves { data } and rejects with code "functions/xxx", matching onCall.
 */
export const call = (name) => async (data) => {
  const user = auth.currentUser;
  const token = user ? await user.getIdToken() : null;

  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`/api/${name}`, {
      method: "POST",
      headers,
      body: JSON.stringify(data || {}),
    });
  } catch (e) {
    const err = new Error("Tidak dapat terhubung ke server");
    err.code = "functions/unavailable";
    throw err;
  }

  let body;
  try {
    body = await res.json();
  } catch {
    body = {};
  }

  if (!res.ok) {
    const err = new Error(body.error?.message || `HTTP ${res.status}`);
    err.code = body.error?.code || "functions/internal";
    throw err;
  }

  return { data: body.data };
};
