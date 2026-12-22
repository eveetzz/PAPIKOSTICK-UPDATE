import { auth } from "../firebase";
import { apiPost, apiPatch, apiDelete } from "./api";

export const createUser = (payload) => apiPost("/users", payload);
export const editUser = ({ uid, ...rest }) => apiPatch(`/users/${uid}`, rest);
export const deleteUser = ({ uid }) => apiDelete(`/users/${uid}`);
export const resetProgress = ({ uid }) => apiPost(`/users/${uid}/reset`);
export const setReview = ({ uid, status }) => apiPatch(`/users/${uid}/review`, { status });
export const sendExamEmail = (payload) => apiPost("/emails/exam", payload);

export const refreshMyToken = () => {
  return auth.currentUser ? auth.currentUser.getIdToken(true) : Promise.resolve();
};
