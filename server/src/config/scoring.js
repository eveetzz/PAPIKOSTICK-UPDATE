import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = resolve(here, "../../../shared/scoring/data");

const readJson = (name) => JSON.parse(readFileSync(resolve(dataDir, name), "utf8"));

/**
 * Data skoring dimuat sekali saat proses server mulai.
 * Sumbernya sama dengan yang dipakai aplikasi React: `shared/scoring/data`.
 */
export const scoringData = {
  questions: readJson("questions.json"),
  scoringRules: readJson("scoringRules.json"),
  traits: readJson("traits.json"),
  analysisRules: readJson("analysisRules.json"),
};

export const scoringVersion = `rules-${scoringData.scoringRules.length}-${scoringData.questions.length}`;
