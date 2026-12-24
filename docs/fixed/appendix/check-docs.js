const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".md")) files.push(p);
  }
})(root);

let problems = 0;
for (const f of files) {
  const text = fs.readFileSync(f, "utf8");
  const rel = path.relative(root, f);
  const bad = [];
  if (/\uFFFD/.test(text)) bad.push("U+FFFD replacement char");
  if (/Ã[\u0080-\u00BF]|â€|Â\u00A0/.test(text)) bad.push("mojibake sequence");
  if (/[ \t]+$/m.test(text)) bad.push("trailing whitespace");
  if (!text.endsWith("\n")) bad.push("no trailing newline");
  // markdown link check (relative links only)
  const linkRe = /\]\((\.\/[^)#]+)\)/g;
  let m;
  while ((m = linkRe.exec(text))) {
    const target = path.join(path.dirname(f), m[1]);
    if (!fs.existsSync(target)) bad.push("broken link: " + m[1]);
  }
  console.log((bad.length ? "FAIL " : "ok   ") + rel + (bad.length ? " -> " + bad.join("; ") : ""));
  if (bad.length) problems += 1;
}
console.log("\nfiles:", files.length, "problems:", problems);
