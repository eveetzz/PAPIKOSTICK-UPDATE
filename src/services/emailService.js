import { sendExamEmail as callSendExamEmail } from "./adminService";

/**
 * Backwards-compatible wrapper. The actual email is sent server-side by the
 * sendExamEmail callable; this module no longer holds EmailJS keys.
 */
export const sendEmail = async (selectedUsersIds) => {
  try {
    const res = await callSendExamEmail({ uids: selectedUsersIds });
    return { success: true, data: res.data };
  } catch (error) {
    return {
      success: false,
      error: error.message || "Gagal mengirim email.",
    };
  }
};
