import { apiPost } from "./api";

export const startExam = () => apiPost("/exams/start");
