/**
 * Penyusun laporan hasil dari skor mentah.
 *
 * Label diambil dari `analysisRules`, teks interpretasi dari `traits`.
 * Dimensi tanpa definisi dilewati tanpa galat.
 */

export const generateReport = (rawScores, analysisRules, traits) => {
  const report = [];
  if (!rawScores || typeof rawScores !== "object") return report;

  const rules = Array.isArray(analysisRules) ? analysisRules : [];
  const definitions = traits && typeof traits === "object" ? traits : {};

  for (const traitCode of Object.keys(rawScores)) {
    const score = rawScores[traitCode];
    const detail = definitions[traitCode];
    if (!detail) continue;

    const analysisRule = rules.find(
      (rule) => score >= rule.min && score <= rule.max,
    );

    const interpretation = Array.isArray(detail.interpretations)
      ? detail.interpretations.find(
          (item) => score >= item.min && score <= item.max,
        )
      : undefined;

    report.push({
      trait: traitCode,
      score,
      category: detail.category || "none",
      description: detail.description || "none",
      label: analysisRule ? analysisRule.label : "UNKNOWN",
      interpretation: interpretation ? interpretation.text : "-",
    });
  }

  return report;
};
