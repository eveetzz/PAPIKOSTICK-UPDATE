import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  TRAIT_CODES,
  calculateScore,
  countAnswers,
  generateReport,
  getTopTraits,
} from "../../shared/scoring/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = resolve(here, "../../shared/scoring/data");
const readJson = (name) => JSON.parse(readFileSync(resolve(dataDir, name), "utf8"));

const questions = readJson("questions.json");
const scoringRules = readJson("scoringRules.json");
const traits = readJson("traits.json");
const analysisRules = readJson("analysisRules.json");

const answersFor = (choice, total = 90) => {
  const answers = {};
  for (let i = 1; i <= total; i += 1) answers[String(i)] = choice;
  return answers;
};

const sum = (scores) => Object.values(scores).reduce((acc, value) => acc + value, 0);

test("data soal berisi 90 nomor unik 1-90", () => {
  assert.equal(questions.length, 90);
  const numbers = new Set(questions.map((item) => item.number));
  assert.equal(numbers.size, 90);
  for (let i = 1; i <= 90; i += 1) assert.ok(numbers.has(i), `nomor ${i} hilang`);
});

test("data aturan berisi 180 entri dan 20 dimensi", () => {
  assert.equal(scoringRules.length, 180);
  assert.equal(Object.keys(traits).length, 20);
  assert.deepEqual([...TRAIT_CODES].sort(), Object.keys(traits).sort());
});

test("setiap dimensi memiliki tepat 9 aturan", () => {
  const counts = {};
  for (const rule of scoringRules) {
    counts[rule.trait] = (counts[rule.trait] || 0) + 1;
  }
  for (const [trait, count] of Object.entries(counts)) {
    assert.equal(count, 9, `dimensi ${trait} memiliki ${count} aturan`);
  }
});

test("soal 81 pilihan A menambah G dan L", () => {
  const scores = calculateScore({ 81: "A" }, scoringRules);
  assert.equal(scores.G, 1);
  assert.equal(scores.L, 1);
  assert.equal(sum(scores), 2);
});

test("soal 81 pilihan B tidak menambah dimensi apa pun", () => {
  const scores = calculateScore({ 81: "B" }, scoringRules);
  assert.equal(sum(scores), 0);
});

test("seluruh jawaban A menghasilkan total 91", () => {
  const scores = calculateScore(answersFor("A"), scoringRules);
  assert.equal(sum(scores), 91);
  assert.deepEqual(scores, {
    N: 1, G: 8, A: 4, L: 8, P: 2, I: 5, T: 6, V: 6, X: 3, S: 4,
    B: 4, O: 5, R: 3, D: 3, C: 2, Z: 6, E: 1, K: 6, F: 6, W: 8,
  });
});

test("seluruh jawaban B menghasilkan total 89", () => {
  const scores = calculateScore(answersFor("B"), scoringRules);
  assert.equal(sum(scores), 89);
});

test("jawaban kosong menghasilkan semua dimensi nol", () => {
  const scores = calculateScore({}, scoringRules);
  assert.equal(sum(scores), 0);
  assert.equal(Object.keys(scores).length, 20);
});

test("jawaban tidak valid diabaikan", () => {
  const scores = calculateScore({ 1: "C", 2: "", 3: null }, scoringRules);
  assert.equal(sum(scores), 0);
});

test("countAnswers hanya menghitung A dan B", () => {
  assert.equal(countAnswers({ 1: "A", 2: "b", 3: "C", 4: null }), 2);
});

test("generateReport menghasilkan 20 entri dengan label valid", () => {
  const scores = calculateScore(answersFor("A"), scoringRules);
  const report = generateReport(scores, analysisRules, traits);
  assert.equal(report.length, 20);
  for (const item of report) {
    assert.ok(["LOW ANALYSIS", "HIGH ANALYSIS"].includes(item.label));
    assert.equal(typeof item.interpretation, "string");
  }
});

test("getTopTraits mengecualikan Z, E, K dan maksimal tiga", () => {
  const scores = calculateScore(answersFor("A"), scoringRules);
  const report = generateReport(scores, analysisRules, traits);
  const top = getTopTraits(report);
  assert.ok(top.length <= 3);
  for (const item of top) {
    assert.ok(!["Z", "E", "K"].includes(item.trait));
  }
  const sorted = [...top].sort((a, b) => b.score - a.score);
  assert.deepEqual(top.map((i) => i.score), sorted.map((i) => i.score));
});
