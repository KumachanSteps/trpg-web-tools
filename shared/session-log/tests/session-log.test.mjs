// node --test shared/session-log/tests/session-log.test.mjs
// 成長チェッカー・ダイス解析を共通部品へ移したときの結果（expected.json）と同じになるかを確かめる。
// expected.json は移す前の2ツールを実ブラウザで動かして記録した値（HTMLの分はブラウザでしか解析できないので、ここではテキストだけ比べる）。
// 2026-12-02 成長側を更新：繰り返しロール（x2 … #1 #2）を #n ごとに読む、目標値は補正後（(1D100<=15) / 5+10）、
// SAN減少など SAN の付くロールと、技能名も目標値もない素の 1D100 は成長の候補にしない（HTML分も実ブラウザで再記録）。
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

// 2026-12-02 TK確認：技能名がなくても目標値のあるロールは成長の候補に残し、技能名も目標値もない素の 1D100 と SAN減少、
// 補正込みの目標値（5+10）での成功は外す
test("growth: targeted unnamed rolls stay, bare 1D100 / SAN減少 / 補正込み are excluded", () => {
  const log = [
    "[main] A: CCB<=76 (1D100<=76) > 1 > 決定的成功/スペシャル",
    "[main] A: 1D100 (1D100) > 97",
    "[main] A: 1d100 SAN減少 (1D100) > 97",
    "[main] B: x4 CCB<=5+10 【値切り】 #1 (1D100<=15) > 83 > 失敗 #2 (1D100<=15) > 56 > 失敗 #3 (1D100<=15) > 12 > 成功 #4 (1D100<=15) > 63 > 失敗",
    "[main] B: CCB<=80+30 【目星】 (1D100<=110) > 60 > 成功",
    "[main] B: CCB<=5 【値切り】 (1D100<=5) > 3 > 成功",
  ].join("\n");
  const rolls = G.parseRolls(log);
  const cands = G.buildGrowthCandidates(rolls, "critFumble", false).map((c) => [c.character, c.skill, c.target, c.value, c.reason]);
  assert.deepEqual(cands, [["A", "技能名不明", 76, 1, "critical"], ["B", "値切り", 5, 3, "initial"]]);
});

test("growth: a speaker name containing a dice command does not affect attribution", () => {
  const rebecca = "Rebecca Masih (レベッカ・マシー)";
  const log = [
    "[main] A: CCB<=60 【目星】 (1D100<=60) > 12 > 成功",
    `[main] ${rebecca}: CCB<=55 【目星】 (1D100<=55) > 53 > 成功`,
    `[main] ${rebecca}: 1D6 (1D6) > 5`,
    `[main] system: [ ${rebecca} ] HP : 15 → 10`,
    "[main] CC Research：x2 CCB<=50 【聞き耳】 #1 (1D100<=50) > 70 > 失敗 #2 (1D100<=50) > 3 > 決定的成功",
    "CCB<=50 【芸術：CC】 (1D100<=50) > 20 > 成功",
  ].join("\n");
  const rolls = G.parseRolls(log);
  assert.deepEqual(rolls.map(({ character, skill, value }) => [character, skill, value]), [
    ["A", "目星", 12],
    [rebecca, "目星", 53],
    ["CC Research", "聞き耳", 70],
    ["CC Research", "聞き耳", 3],
    ["CC Research", "芸術：CC", 20],
  ]);
  assert.deepEqual(G.buildGrowthCandidates(rolls, "rulebook", false)
    .filter((roll) => roll.skill === "目星").map((roll) => roll.character), ["A", rebecca]);
});
