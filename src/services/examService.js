import { functions } from "../firebase";
import { httpsCallable } from "firebase/functions";

export const startExam = (payload) =>
  httpsCallable(functions, "startExam")(payload || {});
