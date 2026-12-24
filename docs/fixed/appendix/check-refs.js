// Cek semua referensi `path:baris` di docs/fixed/*.md terhadap file aktual.
// Referensi boleh berupa path relatif root atau nama file saja (diselesaikan
// lewat indeks basename; bila ambigu, dianggap valid bila ada satu kandidat
// yang rentang barisnya masuk).
const fs = require("fs");
const path = require("path");

const DOCS = path.join(__dirname, "..");
const ROOT = path.resolve(__dirname, "../../..");
const SKIP_DIRS = new Set(["node_modules", "dist", ".git", "docs"]);
const IGNORE = new Set([
  "calculateScore.js", // disebut sebagai sitasi dokumen lama (file sudah tidak ada)
]);

// Indeks basename -> [path relatif root]
const byBase = new Map();
(function walk(dir, rel) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      walk(abs, r);
    } else if (/\.(js|jsx|json|rules|html|css)$/.test(e.name)) {
      if (!byBase.has(e.name)) byBase.set(e.name, []);
      byBase.get(e.name).push(r);
    }
  }
})(ROOT, "");

// Nama file yang sama di banyak folder (mis. index.js) tidak diindeks
// agar tidak menghasilkan positif palsu; pakai path lengkap untuk itu.

const lineCountCache = new Map();
function lineCount(rel) {
  if (lineCountCache.has(rel)) return lineCountCache.get(rel);
  const abs = path.join(ROOT, rel);
  let n = null;
  if (fs.existsSync(abs)) n = fs.readFileSync(abs, "utf8").split("\n").length;
  lineCountCache.set(rel, n);
  return n;
}

function candidates(name) {
  const hits = byBase.get(path.basename(name)) || [];
  if (!name.includes("/")) return hits;
  const suffix = hits.filter((h) => h.endsWith(name));
  return suffix.length ? suffix : hits;
}

const files = fs.readdirSync(DOCS).filter((f) => f.endsWith(".md"));
files.push(path.join("appendix", "scoring-table.md"));

const refRe =
  /`([A-Za-z0-9_./-]+\.(?:js|jsx|json|md|rules|html|css)):(\d+)(?:-(\d+))?((?:,\d+(?:-\d+)?)*)`/g;

let bad = 0;
let total = 0;
let ambiguousRefs = 0;
for (const f of files) {
  const text = fs.readFileSync(path.join(DOCS, f), "utf8");
  text.split("\n").forEach((line, idx) => {
    let m;
    refRe.lastIndex = 0;
    while ((m = refRe.exec(line))) {
      total += 1;
      const [, name, startStr, endStr] = m;
      if (IGNORE.has(name)) continue;
      const cands = candidates(name);
      const start = Number(startStr);
      const end = endStr ? Number(endStr) : start;
      if (cands.length === 0) {
        // rujukan dokumen: cek path apa adanya, lalu fallback docs/documentation
        const direct = fs.existsSync(path.join(ROOT, name));
        const legacy = fs.existsSync(
          path.join(ROOT, "docs", "documentation", path.basename(name)),
        );
        if (!direct && !legacy) {
          console.log(`MISSING ${f}:${idx + 1} -> ${name}`);
          bad += 1;
        }
        continue;
      }
      if (cands.length > 1) {
        ambiguousRefs += 1;
        if (process.argv.includes("--verbose")) {
          console.log(
            `AMBIG   ${f}:${idx + 1} -> ${name}:${startStr} (${cands.join(" | ")})`,
          );
        }
      }
      const ok = cands.some((c) => {
        const n = lineCount(c);
        return n !== null && start >= 1 && end <= n && end >= start;
      });
      if (!ok) {
        const detail = cands
          .map((c) => `${c}=${lineCount(c)}`)
          .join(", ");
        console.log(`RANGE   ${f}:${idx + 1} -> ${name}:${start}-${end} (${detail})`);
        bad += 1;
      }
    }
  });
}
console.log(
  `\nreferensi diperiksa: ${total}, ambigu(basename): ${ambiguousRefs}, masalah: ${bad}`,
);
