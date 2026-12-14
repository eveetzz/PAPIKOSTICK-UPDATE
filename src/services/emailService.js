import { apiRequest } from "./apiClient";

/**
 * Mengirim email undangan berisi kredensial awal.
 *
 * Email dikirim dari server. Password diambil dari koleksi internal yang tidak
 * dapat dibaca klien, lalu dihapus setelah email berhasil dikirim.
 *
 * @param {string[]} selectedUsersIds
 * @param {Array<object>} usersData dipertahankan untuk kompatibilitas signature
 */
export const sendEmail = async (selectedUsersIds, usersData) => {
  try {
    if (!Array.isArray(selectedUsersIds) || selectedUsersIds.length === 0) {
      return { success: false, error: "Tidak ada pengguna yang dipilih." };
    }

    const data = await apiRequest("/candidates/invite", {
      method: "POST",
      body: { userIds: selectedUsersIds },
    });

    if (data.failed > 0) {
      const firstFailure = data.results?.find((item) => !item.success);
      return {
        success: data.sent > 0,
        error: firstFailure?.error || `${data.failed} email gagal dikirim.`,
        data,
      };
    }

    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error.message || "Gagal mengirim email.",
    };
  }
};
