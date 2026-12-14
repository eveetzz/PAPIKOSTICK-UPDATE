/**
 * Mesin skoring PAPI Kostick — sumber tunggal.
 *
 * Dipakai oleh aplikasi React dan server Express agar aturan tidak pernah
 * berbeda antara tampilan dan hasil yang disimpan.
 *
 * Aturan khusus yang disengaja: soal 81 pilihan A menambah dua dimensi (G dan
 * L), sedangkan pilihan B tidak menambah dimensi apa pun.
 */

export const TRAIT_CODES = [
  "N",
  "G",
  "A",
  "L",
  "P",
  "I",
  "T",
  "V",
  "X",
  "S",
  "B",
  "O",
  "R",
  "D",
  "C",
  "Z",
  "E",
  "K",
  "F",
  "W",
];

const normalizeChoice = (value) => {
  if (value === undefined || value === null) return null;
  const text = String(value).trim().toUpperCase();
  return text === "A" || text === "B" ? text : null;
};

/**
 * @param {Record<string, string>} answers jawaban berkunci nomor soal
 * @param {Array<{number:number, answer:string, trait:string}>} scoringRules
 * @returns {Record<string, number>}
 */
export const calculateScore = (answers, scoringRules) => {
  const finalScores = {};
  for (const code of TRAIT_CODES) finalScores[code] = 0;

  if (!answers || typeof answers !== "object") return finalScores;
  if (!Array.isArray(scoringRules)) return finalScores;

  for (const questionKey of Object.keys(answers)) {
    const userAnswer = normalizeChoice(answers[questionKey]);
    if (!userAnswer) continue;

    const questionNumber = Number.parseInt(questionKey, 10);
    if (Number.isNaN(questionNumber)) continue;

    for (const rule of scoringRules) {
      if (rule.number !== questionNumber) continue;
      if (String(rule.answer).toUpperCase() !== userAnswer) continue;

      const trait = String(rule.trait).toUpperCase();
      if (finalScores[trait] !== undefined) finalScores[trait] += 1;
    }
  }

  return finalScores;
};

/**
 * Jumlah jawaban yang benar-benar terisi dan bernilai A atau B.
 */
export const countAnswers = (answers) => {
  if (!answers || typeof answers !== "object") return 0;
  return Object.values(answers).filter((value) => normalizeChoice(value) !== null)
    .length;
};
