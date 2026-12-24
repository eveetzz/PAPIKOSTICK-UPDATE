const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "../../..");
const q = require(path.join(ROOT, "src/data/questions.json"));
const r = require(path.join(ROOT, "src/data/scoringRules.json"));
const t = require(path.join(ROOT, "src/data/traits.json"));
const a = require(path.join(ROOT, "src/data/analysisRules.json"));

const byNum = {};
r.forEach((x) => {
  (byNum[x.number] = byNum[x.number] || []).push(x);
});
const esc = (s) => String(s).replace(/\|/g, "/").replace(/\n/g, " ").trim();

const lines = [];
lines.push("# Lampiran A — Tabel Scoring 90 Soal");
lines.push("");
lines.push("Di-generate otomatis dari `src/data/questions.json`, `src/data/scoringRules.json`,");
lines.push("`src/data/traits.json`, `src/data/analysisRules.json`.");
lines.push("Skrip: `docs/fixed/appendix/generate-scoring-table.js`.");
lines.push("");
lines.push("## A.1 Ringkasan");
lines.push("");
lines.push(`- Jumlah soal: **${q.length}**`);
lines.push(`- Jumlah aturan skor: **${r.length}**`);
lines.push(`- Jumlah trait: **${Object.keys(t).length}**`);
lines.push(`- Aturan label analisis: **${a.length}** (${a.map((x) => `${x.min}-${x.max} = ${x.label}`).join("; ")})`);
lines.push("");
lines.push("## A.2 Tabel soal → trait");
lines.push("");
lines.push("| No | Opsi A | Trait A | Opsi B | Trait B |");
lines.push("|---|---|---|---|---|");
for (const item of q) {
  const rs = byNum[item.number] || [];
  const ra = rs.filter((x) => x.answer === "A").map((x) => `${x.trait} (${x.code})`).join(", ") || "-";
  const rb = rs.filter((x) => x.answer === "B").map((x) => `${x.trait} (${x.code})`).join(", ") || "-";
  lines.push(`| ${item.number} | ${esc(item.A)} | ${ra} | ${esc(item.B)} | ${rb} |`);
}

lines.push("");
lines.push("## A.3 Sebaran aturan per trait");
lines.push("");
lines.push("| Trait | Kategori | Deskripsi | Jumlah aturan | Rentang interpretasi |");
lines.push("|---|---|---|---|---|");
const tally = {};
r.forEach((x) => (tally[x.trait] = (tally[x.trait] || 0) + 1));
for (const id of Object.keys(t).sort()) {
  const tr = t[id];
  const ranges = (tr.interpretations || [])
    .map((i) => `${i.min}-${typeof i.max === "number" ? i.max : "?"}`)
    .join(", ");
  lines.push(`| ${id} | ${esc(tr.category)} | ${esc(tr.description)} | ${tally[id] || 0} | ${ranges} |`);
}

lines.push("");
lines.push("## A.4 Anomali data yang terdeteksi (dibekukan di sini)");
lines.push("");
const anom = [];
for (const num of Object.keys(byNum)) {
  const rs = byNum[num];
  const hasA = rs.filter((x) => x.answer === "A").length;
  const hasB = rs.filter((x) => x.answer === "B").length;
  if (hasA === 0 || hasB === 0) {
    anom.push(`- **Soal ${num}**: ${rs.map((x) => `${x.answer} → ${x.trait} (${x.code})`).join(", ")} — tidak ada aturan untuk opsi ${hasA === 0 ? "A" : "B"}`);
  }
  if (hasA > 1 || hasB > 1) {
    anom.push(`- **Soal ${num}**: aturan ganda pada opsi yang sama — ${rs.map((x) => `${x.answer} → ${x.trait} (${x.code})`).join(", ")}`);
  }
}
for (const id of Object.keys(t)) {
  const tr = t[id];
  for (const inter of tr.interpretations || []) {
    if (typeof inter.max !== "number" || typeof inter.min !== "number") {
      anom.push(`- **Trait ${id}**: interpretasi tidak valid (field min/max hilang) → ${JSON.stringify(inter)}`);
    }
  }
}
const badRanges = [];
for (const id of Object.keys(t)) {
  const tr = t[id];
  const ints = (tr.interpretations || []).filter((i) => typeof i.min === "number" && typeof i.max === "number");
  for (let s = 0; s <= 9; s++) {
    const hit = ints.filter((i) => s >= i.min && s <= i.max);
    if (hit.length === 0) badRanges.push(`${id}: skor ${s} tidak terpetakan`);
    if (hit.length > 1) badRanges.push(`${id}: skor ${s} terpetakan ${hit.length}x`);
  }
}
if (badRanges.length) {
  anom.push("");
  anom.push("Rentang interpretasi yang tidak lengkap/tumpang tindih:");
  for (const b of badRanges) anom.push(`- ${b}`);
}
lines.push(...anom);

const out = path.join(__dirname, "scoring-table.md");
fs.writeFileSync(out, lines.join("\n") + "\n", "utf8");
console.log("wrote", out, lines.length, "lines");
