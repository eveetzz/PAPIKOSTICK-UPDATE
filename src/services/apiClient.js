/**
 * Klien HTTP tunggal untuk seluruh layanan aplikasi.
 *
 * Setiap request menyertakan Firebase ID token pada header Authorization.
 * Token diambil ulang dari SDK agar selalu segar.
 */

import { auth } from "../firebase";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api/v1";

export class ApiError extends Error {
  constructor(message, { status, code, details, fieldErrors } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.fieldErrors = fieldErrors || [];
  }
}

const getToken = async () => {
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  try {
    return await currentUser.getIdToken();
  } catch {
    return null;
  }
};

/**
 * @param {string} path path relatif terhadap API_BASE_URL, diawali garis miring
 * @param {{method?:string, body?:any, query?:Record<string, any>, signal?:AbortSignal}} options
 */
export const apiRequest = async (path, options = {}) => {
  const { method = "GET", body, query, signal } = options;

  const url = new URL(`${API_BASE_URL}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const token = await getToken();
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(url.toString(), {
      method,
      headers,
      signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    throw new ApiError("Tidak dapat menghubungi server API.", {
      code: "NETWORK_ERROR",
      details: error.message,
    });
  }

  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { raw: text };
    }
  }

  if (!response.ok) {
    throw new ApiError(
      payload?.error?.message || `Permintaan gagal (${response.status}).`,
      {
        status: response.status,
        code: payload?.error?.code || "REQUEST_FAILED",
        details: payload?.error?.details,
        fieldErrors: payload?.error?.details || [],
      },
    );
  }

  // Pemanggil menerima isi `data` langsung. Bila response berhalaman, `meta`
  // ikut dikembalikan agar informasi paginasi tidak hilang.
  const data = payload?.data ?? null;
  if (payload?.meta && data && typeof data === "object" && !Array.isArray(data)) {
    return { ...data, meta: payload.meta };
  }
  return data;
};
