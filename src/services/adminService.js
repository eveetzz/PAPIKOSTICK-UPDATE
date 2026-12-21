import { auth } from "../firebase";
import { call } from "./api";

export const createUser = call("createUser");
export const editUser = call("editUser");
export const deleteUser = call("deleteUser");
export const resetProgress = call("resetProgress");
export const setReview = call("setReview");
export const sendExamEmail = call("sendExamEmail");
export const setAdminRole = call("setAdminRole");

export const refreshMyToken = () => {
  return auth.currentUser ? auth.currentUser.getIdToken(true) : Promise.resolve();
};
