/**
 * Pemilih tiga dimensi dominan untuk ringkasan hasil.
 * Dimensi Z, E, dan K dikecualikan.
 */

const EXCLUDED_TRAITS = ["Z", "E", "K"];

export const getTopTraits = (report) => {
  if (!Array.isArray(report) || report.length === 0) return [];

  const filtered = report.filter(
    (item) => !EXCLUDED_TRAITS.includes(String(item.trait).toUpperCase()),
  );

  return [...filtered].sort((a, b) => b.score - a.score).slice(0, 3);
};
