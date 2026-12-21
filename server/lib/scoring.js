"use strict";

/**
 * Pure scoring helpers shared by the submitExam callable.
 * Copied and cleaned from src/utils/*.js.
 * No console output, no unused imports.
 */

const TRAITS = [
  "N", "G", "A", "L", "P", "I", "T", "V", "X", "S",
  "B", "O", "R", "D", "C", "Z", "E", "K", "F", "W",
];

function calculateScore(answers, scoringRules) {
  const finalScores = {};
  TRAITS.forEach((trait) => {
    finalScores[trait] = 0;
  });

  Object.keys(answers).forEach((questionKey) => {
    const userAnswer = String(answers[questionKey]).toUpperCase();
    const qNumInt = parseInt(questionKey, 10);

    scoringRules.forEach((rule) => {
      if (
        rule.number === qNumInt &&
        String(rule.answer).toUpperCase() === userAnswer
      ) {
        const trait = String(rule.trait).toUpperCase();
        if (finalScores[trait] !== undefined) {
          finalScores[trait] += 1;
        }
      }
    });
  });

  return finalScores;
}

function generateReport(rawScores, analysisRules, traits) {
  const report = [];

  Object.keys(rawScores).forEach((traitCode) => {
    const score = rawScores[traitCode];
    const traitDetail = traits[traitCode];

    if (!traitDetail) return;

    const analysisRule = analysisRules.find(
      (rule) => score >= rule.min && score <= rule.max,
    );
    const label = analysisRule ? analysisRule.label : "UNKNOWN";

    const interpretationData = (traitDetail.interpretations || []).find(
      (inter) => score >= inter.min && score <= inter.max,
    );
    const interpretation = interpretationData ? interpretationData.text : "-";

    report.push({
      trait: traitCode,
      score,
      category: traitDetail.category || "none",
      description: traitDetail.description || "none",
      label,
      interpretation,
    });
  });

  return report;
}

function getTopTraits(report) {
  if (!report || report.length === 0) return [];

  const excludedTraits = ["Z", "E", "K"];
  const filtered = report.filter(
    (item) => !excludedTraits.includes(String(item.trait).toUpperCase()),
  );
  const sorted = [...filtered].sort((a, b) => b.score - a.score);

  return sorted.slice(0, 3);
}

function getDuration(startMs, nowMs = Date.now()) {
  if (!startMs) {
    return { durationSeconds: 0, durationFormatted: "00:00" };
  }

  const seconds = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;

  return {
    durationSeconds: seconds,
    durationFormatted: `${minutes}:${secs < 10 ? "0" : ""}${secs}`,
  };
}

module.exports = {
  calculateScore,
  generateReport,
  getTopTraits,
  getDuration,
};
