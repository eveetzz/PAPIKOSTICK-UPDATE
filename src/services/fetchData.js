import { apiRequest } from "./apiClient";

const SESSION_KEY = "exam_session_id";

const setSessionId = (id) => {
  try {
    if (id) localStorage.setItem(SESSION_KEY, id);
  } catch {
    /* localStorage tidak tersedia */
  }
};

export const getSessionId = () => {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
};

const clearSessionId = () => {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* abaikan */
  }
};

/**
 * Memulai sesi ujian pada server.
 *
 * Durasi dan deadline ditetapkan server. Argumen lama `now` dan `deadline`
 * diterima agar pemanggil tidak perlu diubah, tetapi tidak dipakai.
 */
export const startExam = async () => {
  const data = await apiRequest("/exam-sessions", { method: "POST", body: {} });
  setSessionId(data.sessionId);
  return data;
};

/**
 * Mengirim jawaban ke server. Server menghitung skor, menyimpan hasil, dan
 * menetapkan status ujian.
 *
 * Parameter `report`, `topTraits`, dan `duration` dari klien diabaikan karena
 * server menghitung ulang dari jawaban mentah.
 */
export const saveResult = async ({ answers, status, force = false }) => {
  const sessionId = getSessionId();

  if (!sessionId) {
    throw new Error(
      "Sesi ujian tidak ditemukan. Muat ulang halaman lalu mulai tes kembali.",
    );
  }

  // Pemanggil lama mengirim status "uncompleted" saat waktu habis. Kondisi itu
  // berarti jawaban boleh tidak lengkap, jadi server diminta menerima submit.
  const forceSubmit = force || status === "uncompleted";

  const data = await apiRequest(`/exam-sessions/${sessionId}/submit`, {
    method: "POST",
    body: { force: Boolean(forceSubmit), answers },
  });

  clearSessionId();
  return data;
};

/**
 * Status ujian ditetapkan server saat submit. Fungsi dipertahankan agar
 * pemanggil lama tetap berjalan tanpa perubahan.
 */
export const updateExamStatus = async () => ({ success: true });

export const getDisplayReport = (results) => {
  return results.reduce((acc, item) => {
    const category = item.category || "Lainnya";
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(item);
    return acc;
  }, {});
};
