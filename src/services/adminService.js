import { functions, auth } from "../firebase";
import { httpsCallable } from "firebase/functions";

const call = (name) => (payload) => httpsCallable(functions, name)(payload);

export const createUser = call("createUser");
export const editUser = call("editUser");
export const deleteUser = call("deleteUser");
export const resetProgress = call("resetProgress");
export const setReview = call("setReview");
export const sendExamEmail = call("sendExamEmail");

export const refreshMyToken = () => {
  return auth.currentUser ? auth.currentUser.getIdToken(true) : Promise.resolve();
};
