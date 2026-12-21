import React, { useCallback, useEffect, useRef, useState } from "react";
import { auth, db, functions } from "../firebase";
import { httpsCallable } from "firebase/functions";
import { getQuestions } from "../services/fetchJson";

import Swal from "sweetalert2";

import { FormQuestion } from "../components/exam/FormQuestion";
import { ResultScreen } from "../components/exam/ResultScreen";

import { useNavigate } from "react-router-dom";

import { doc, getDoc } from "firebase/firestore";
import { useAuth } from "../components/security/AuthGuard";

export const Quiz = () => {
  const [questions, setQuestions] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showTable, setShowTable] = useState(false);
  const [topTraits, setTopTraits] = useState([]);

  const [isExtraTime, setIsExtraTime] = useState(false);

  const { userData } = useAuth();

  const [answers, setAnswers] = useState(() => {
    const savedAnswers = localStorage.getItem("temp_answers");
    return savedAnswers ? JSON.parse(savedAnswers) : {};
  });

  const [visualDeadline, setVisualDeadline] = useState(null);
  const [actualDeadline, setActualDeadline] = useState(null);
  const [extraDeadline, setExtraDeadline] = useState(null);
  const [duration, setDuration] = useState(null);

  // ✅ Ref untuk menghindari stale closure di dalam interval
  const answersRef = useRef(answers);
  const questionsRef = useRef(questions);
  const handleSubmitRef = useRef(null);

  // ✅ Sync semua ref setiap kali state terkait berubah
  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { questionsRef.current = questions; }, [questions]);

  const navigate = useNavigate();

  useEffect(() => {
    const initTimer = async () => {
      try {
        const user = await getDoc(doc(db, "users", auth.currentUser.uid));
        const data = user.data();

        if (data && data.examEndTime) {
          const realDeadline = data.examEndTime.toMillis();

          setActualDeadline(realDeadline);

          if (data.extraDeadline) {
            const extra = data.extraDeadline.toMillis();
            setExtraDeadline(extra);
            setIsExtraTime(true);
            setVisualDeadline(extra);
          } else {
            setVisualDeadline(realDeadline);
          }
        }
      } catch (error) {
        console.error("error cant set timer", error);
      } finally {
        setLoading(false);
      }
    };
    initTimer();
  }, []);

  useEffect(() => {
    setQuestions(getQuestions());
  }, []);

  // PERINGATAN JIKA MAU TUTUP TAB
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (!result) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [result]);

  useEffect(() => {
    if (Object.keys(answers).length > 0) {
      localStorage.setItem("temp_answers", JSON.stringify(answers));
    }
  }, [answers]);

// =========================================================================
  // 🎯 1. TIMER UTAMA (Hanya butuh SATU blok ini saja, duplikatnya dibuang)
  // =========================================================================
  useEffect(() => {
    if (!actualDeadline || isExtraTime || questions.length === 0) return;

    const checkTime = setInterval(() => {
      const now = Date.now();
      if (now >= actualDeadline) {
        clearInterval(checkTime); // Langsung matikan biar gak looping!

        const allAnswered =
          Object.keys(answersRef.current).length === questions.length;

        if (allAnswered) {
          handleSubmitRef.current();
        } else {
          Swal.fire({
            title: "Waktu Habis!",
            text: "Waktu utama telah habis. Apakah Anda ingin menggunakan waktu tambahan 5 menit untuk menyelesaikan jawaban yang tersisa?",
            icon: "warning",
            confirmButtonText: "Mengerti & Lanjutkan",
            confirmButtonColor: "#3085d6",
            allowOutsideClick: false,
            allowEscapeKey: false,
          }).then(async () => {
            try {
              const requestExtra = httpsCallable(functions, "requestExtraTime");
              const res = await requestExtra({});
              const extra = res.data.extraDeadline;
              setExtraDeadline(extra);
              setIsExtraTime(true); // Mengunci timer utama ini agar berhenti total
              setVisualDeadline(extra);
            } catch (err) {
              console.error("Gagal minta waktu tambahan:", err);
              Swal.fire({
                title: "Gagal",
                text: err.message || "Tidak dapat mengambil waktu tambahan.",
                icon: "error",
              });
            }
          });
        }
      }
    }, 1000);

    return () => clearInterval(checkTime);
  }, [actualDeadline, isExtraTime, questions.length]); // Dependencies lengkap

  // =========================================================================
  // ⏱️ 2. TIMER WAKTU TAMBAHAN (Ini pengganti duplikatnya, tugasnya beda!)
  // =========================================================================
  useEffect(() => {
    if (!extraDeadline) return;

    const checkExtraTime = setInterval(() => {
      const now = Date.now();
      if (now >= extraDeadline) {
        clearInterval(checkExtraTime); // Matikan timer bonus
        Swal.fire({
          title: "Waktu Tambahan Habis!",
          text: "Waktu tambahan telah habis. Jawaban akan otomatis dikumpulkan.",
          icon: "error",
          confirmButtonText: "OK",
          confirmButtonColor: "#d33",
          allowOutsideClick: false,
          allowEscapeKey: false
        }).then(() => {
          handleSubmitRef.current({ forceSubmit: true, status: "uncompleted" });
        });
      }
    }, 1000);

    return () => clearInterval(checkExtraTime);
  }, [extraDeadline]); // ✅ Pastikan mendengarkan perubahan jumlah soal

  const handleSubmit = async (options = {}) => {
    // Guard: jika options adalah event object (dari form submit), reset ke {}
    if (options && typeof options.preventDefault === "function") {
      options.preventDefault();
      options = {};
    }

    const { forceSubmit = false } = options;

    if (!auth.currentUser) return alert("User tidak ditemukan");

    if (questionsRef.current.length === 0) {
      alert("Data soal belum siap.");
      return;
    }

    // Validasi manual: jika bukan force submit, wajib semua soal terjawab
    if (
      !forceSubmit &&
      Object.keys(answersRef.current).length !== questionsRef.current.length
    ) {
      alert("Masih ada jawaban yang kosong, harap diisi terlebih dahulu.");
      return;
    }

    try {
      setIsSaving(true);

      const submitExam = httpsCallable(functions, "submitExam");
      const res = await submitExam({
        answers: answersRef.current,
        force: forceSubmit,
      });

      const { report, topTraits: top, duration: dur } = res.data;

      localStorage.removeItem("temp_answers");

      setDuration(dur);
      setResult(report);
      setTopTraits(top);
      setShowTable(true);
    } catch (err) {
      console.error("Detail Error Submit:", err);
      Swal.fire({
        title: "Gagal menyimpan",
        text: err.message || "Terjadi kesalahan. Silakan coba lagi.",
        icon: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // ✅ Sync handleSubmit ke ref setiap render agar timer selalu pakai versi terbaru
  handleSubmitRef.current = handleSubmit;

  const handleAnswer = useCallback((questionId, choice) => {
    setAnswers((prevAnswers) => {
      if (prevAnswers[questionId] === choice) return prevAnswers;
      return {
        ...prevAnswers,
        [questionId]: choice,
      };
    });
  }, []);

  return showTable ? (
    <ResultScreen
      userData={userData}
      result={result}
      topTraits={topTraits}
      onRestart={() => {
        navigate("/Index");
      }}
    />
  ) : (
    <FormQuestion
      questions={questions}
      answers={answers}
      onAnswer={handleAnswer}
      onSubmit={handleSubmit}
      isSaving={isSaving}
      visualDeadline={visualDeadline}
    />
  );
};