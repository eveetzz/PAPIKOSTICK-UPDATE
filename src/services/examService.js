import { api } from "./api";

export const startExam = (payload) => api("startExam", payload || {});
