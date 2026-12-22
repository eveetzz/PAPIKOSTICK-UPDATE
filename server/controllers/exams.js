"use strict";

const exams = require("../services/exam");

// uid tidak dikirim lewat URL. Semua handler mengambil uid dari context.auth.
const startExam = async (req, res, ctx) => {
  res.json({ data: await exams.startExam(req.body || {}, ctx) });
};

const requestExtraTime = async (req, res, ctx) => {
  res.json({ data: await exams.requestExtraTime(req.body || {}, ctx) });
};

const submitExam = async (req, res, ctx) => {
  res.json({ data: await exams.submitExam(req.body || {}, ctx) });
};

module.exports = { startExam, requestExtraTime, submitExam };
