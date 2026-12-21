import { auth } from "../firebase";
import { api } from "./api";

export const createUser = (payload) => api("createUser", payload);
export const editUser = (payload) => api("editUser", payload);
export const deleteUser = (payload) => api("deleteUser", payload);
export const resetProgress = (payload) => api("resetProgress", payload);
export const setReview = (payload) => api("setReview", payload);
export const sendExamEmail = (payload) => api("sendExamEmail", payload);

export const refreshMyToken = () => {
  return auth.currentUser ? auth.currentUser.getIdToken(true) : Promise.resolve();
};
