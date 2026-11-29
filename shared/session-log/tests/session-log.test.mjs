// node --test shared/session-log/tests/session-log.test.mjs
// 成長チェッカー・ダイス解析を共通部品へ移したときの結果（expected.json）と同じになるかを確かめる。
// expected.json は移す前の2ツールを実ブラウザで動かして記録した値（HTMLの分はブラウザでしか解析できないので、ここではテキストだけ比べる）。
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
const G = require("../growth-parser.js");
const D = require("../dice-parser.js");
const EXP = JSON.parse(readFileSync(join(HERE, "expected.json"), "utf8"));
const TEXT_FIXTURES = Object.keys(EXP.growth).filter((f) => f.endsWith(".txt"));

for (const f of TEXT_FIXTURES) {
  const raw = readFileSync(join(HERE, "fixtures", f), "utf8");

  test(`growth ${f}`, () => {
    for (const [key, exp] of Object.entries(EXP.growth[f])) {
      const [mode, param] = key.split("+");
      const rolls = G.parseRolls(G.normalizeEscapedNewlines(raw));
      assert.deepEqual(rolls.map((r) => [r.character, r.skill, r.target, r.value, r.classification]), exp.rolls, key);
      const cands = G.buildGrowthCandidates(rolls, mode, param === "param");
      assert.deepEqual(cands.map((c) => [c.character, c.skill, c.reason, c.lineNo]), exp.candidates, key);
    }
  });

  test(`dice ${f}`, () => {
    for (const [key, exp] of Object.entries(EXP.dice[f])) {
      const [san, plain] = key.split("/");
      const lines = D.normalizeNewlines(D.prepareText(raw)).split("\n").map(D.cleanLine).filter(Boolean);
      const filtered = D.filterLines(lines);
      assert.equal(filtered.length, exp.filteredLines, key);
      const rolls = D.extractRollData(filtered);
      const ct = D.countCocCommandTypes(filtered);
      const detectedEdition = ct.cc > ct.ccb ? "7e" : "6e";
      assert.equal(detectedEdition, exp.detectedEdition, key);
      assert.deepEqual(rolls.map((r) => [r.character, r.value, r.target, r.outcome, r.edition]), exp.rolls, key);
      const opts = { includeSanityCritFumble: san === "san", includePlainD100CritFumble: plain === "plain", detectedEdition };
      assert.deepEqual(rolls.map((r) => D.classifyRoll(r, opts)), exp.labels, key);
      assert.deepEqual(D.getOutcomeCounts(rolls, opts), exp.counts, key);
    }
  });
}
