import * as XLSX from "xlsx";
import { apiRequest } from "./apiClient";

/**
 * Membaca berkas XLSX di browser. Berkas tidak dikirim ke server.
 */
export const importUsers = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        resolve(XLSX.utils.sheet_to_json(ws));
      } catch {
        reject(new Error("Gagal membaca format Excel."));
      }
    };
    reader.readAsArrayBuffer(file);
  });
};

/**
 * Menandai baris yang emailnya sudah terdaftar. Pemeriksaan dilakukan server.
 */
export const checkExistingUsers = async (data) => {
  if (!data || data.length === 0) return [];

  const emailsInFile = data
    .map((item) => item.Email?.toLowerCase().trim())
    .filter(Boolean);

  if (emailsInFile.length === 0) {
    return data.map((item) => ({
      ...item,
      id: Math.random().toString(36).slice(2, 11),
      isDuplicate: false,
    }));
  }

  let existing = [];
  try {
    const result = await apiRequest("/candidates/check-duplicates", {
      method: "POST",
      body: { emails: emailsInFile },
    });
    existing = result.existing || [];
  } catch (error) {
    console.error("Gagal memeriksa duplikat:", error.message);
    existing = [];
  }

  const existingSet = new Set(existing.map((email) => email.toLowerCase().trim()));

  return data.map((item) => ({
    ...item,
    id: Math.random().toString(36).slice(2, 11),
    isDuplicate: existingSet.has(item.Email?.toLowerCase().trim()),
  }));
};

export const generateRandomPassword = (
  name = "user",
  timeStamp = Date.now(),
) => {
  const firstLetter = name
    .trim()
    .replace(/\s+/g, "")
    .substring(0, 3)
    .toLowerCase();

  const date = new Date(Number(timeStamp));
  const validDate = isNaN(date.getTime()) ? new Date() : date;

  const dateRegistered = `${validDate.getFullYear()}${String(validDate.getMonth() + 1).padStart(2, "0")}${String(validDate.getDate()).padStart(2, "0")}`;

  return `${firstLetter}${"."}${dateRegistered}`;
};
