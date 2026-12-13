// node --test tools/coc-gm-session-monitor/tests/core.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
globalThis.window = globalThis.window || {};
const P = require("../../../shared/coc-palette/parser.js");
require("../../../shared/coc-palette/sources.js");
const S = require("../../../shared/coc-palette/schema.js");
const C = require("../js/core.js");
const FIX = join(HERE, "../../chat-palette-formatter/tests/fixtures");
const TABLES = { INITIAL_6E: P.INITIAL_6E, INITIAL_7E: P.INITIAL_7E, categorize: P.categorize };

function entry(edition, ab, extra = {}) {
  return Object.assign({ edition, abilities: ab }, extra);
}

test("GM-01 6版STR15と7版STR65: 6版の方が大きい、原値は維持", () => {
  const t = C.buildAbilityTable([entry("6e", { STR: 15 }), entry("7e", { STR: 65 })]);
  assert.equal(t.rows[0].cells.STR.text, "15");
  assert.equal(t.rows[1].cells.STR.text, "65");
  assert.equal(t.rows[1].cells.STR.sub, "13");
  assert.equal(t.rows[0].cells.STR.star, true);
  assert.notEqual(t.rows[1].cells.STR.star, true);
});

test("GM-02 7版STR63は12.6、比較で丸めない", () => {
  const t = C.buildAbilityTable([entry("6e", { STR: 13 }), entry("7e", { STR: 63 })]);
  assert.equal(t.rows[1].cells.STR.sub, "12.6");
  assert.equal(t.rows[1].cells.STR.compare, 12.6);
  assert.equal(t.rows[0].cells.STR.star, true);
});

test("合計/平均: 欠損があれば比較しない", () => {
  const full = { STR: 7, CON: 11, POW: 13, DEX: 12, APP: 13, SIZ: 13, INT: 13, EDU: 21 };
  const t = C.buildAbilityTable([entry("6e", full), entry("6e", { STR: 10 })]);
  assert.equal(t.rows[0].cells.SUM.text, "103");
  assert.equal(t.rows[0].cells.AVG.text, "12.9");
  assert.equal(t.rows[0].cells.AVG.compare, 12.875);
  assert.equal(t.rows[1].cells.SUM.compare, null);
  assert.match(t.rows[1].cells.SUM.sub, /1\/8項目/);
});

test("GM-03 技能70同士は5倍・1/5にしない", () => {
  const chars = [
    { id: "a", edition: "6e", abilities: {}, skills: [{ name: "目星", value: 70, category: "explore" }] },
    { id: "b", edition: "7e", abilities: {}, skills: [{ name: "目星", value: 70, category: "explore" }] }
  ];
  const t = C.buildSkillTable(chars, TABLES, { fill: true });
  const row = t.rows.find(r => r.key === "目星");
  assert.equal(row.cells.a.value, 70);
  assert.equal(row.cells.b.value, 70);
  assert.ok(row.cells.a.star && row.cells.b.star);
});

test("GM-04 名称差は同じ行（注記つき）、版固有・分割技能は別行で非対応", () => {
  const chars = [
    { id: "a", edition: "6e", abilities: { DEX: 12 }, skills: [{ name: "博物学", value: 40 }, { name: "マーシャルアーツ", value: 50 }, { name: "こぶし：パンチ", value: 60 }] },
    { id: "b", edition: "7e", abilities: { DEX: 60 }, skills: [{ name: "自然", value: 30 }, { name: "近接戦闘：格闘", value: 55 }] }
  ];
  const t = C.buildSkillTable(chars, TABLES, { fill: true });
  const nature = t.rows.find(r => r.key === "自然");
  assert.equal(nature.note, "6版：博物学");
  assert.equal(nature.cells.a.value, 40);
  assert.equal(nature.cells.b.value, 30);
  const ma = t.rows.find(r => r.key === "マーシャルアーツ");
  assert.equal(ma.cells.b.state, "na");
  assert.equal(ma.cells.b.text, "—");
  const fist = t.rows.find(r => r.key === "こぶし：パンチ");
  assert.equal(fist.cells.b.state, "na");
  const melee = t.rows.find(r => r.key === "近接戦闘：格闘");
  assert.equal(melee.cells.a.state, "na");
  assert.ok(!t.rows.some(r => r.key === "博物学"));
});

test("GM-05 明示0・補完・算出不能・非対応を区別", () => {
  const chars = [
    { id: "a", edition: "6e", abilities: {}, skills: [{ name: "目星", value: 0 }, { name: "威圧", value: 30 }] },
    { id: "b", edition: "7e", abilities: {}, skills: [] }
  ];
  const t = C.buildSkillTable(chars, TABLES, { fill: true });
  const eye = t.rows.find(r => r.key === "目星");
  assert.equal(eye.cells.a.state, "explicit");
  assert.equal(eye.cells.a.value, 0);
  assert.equal(eye.cells.b.state, "filled");
  assert.equal(eye.cells.b.value, 25);
  const intim = t.rows.find(r => r.key === "威圧");
  assert.equal(intim.cells.b.value, 15);
  // 回避は DEX 不明なら算出不能
  const t2 = C.buildSkillTable([{ id: "x", edition: "6e", abilities: {}, skills: [{ name: "回避", value: 40 }] }, { id: "y", edition: "6e", abilities: {}, skills: [] }], TABLES, { fill: true });
  assert.equal(t2.rows[0].cells.y.state, "unknown");
  // 補完OFFなら隠れる
  const t3 = C.buildSkillTable(chars, TABLES, { fill: false });
  assert.equal(t3.rows.find(r => r.key === "目星").cells.b.hidden, true);
});

test("回避・母国語の初期値は能力値から計算", () => {
  assert.equal(C.initialValue("回避", "6e", { DEX: 13 }, TABLES).value, 26);
  assert.equal(C.initialValue("回避", "7e", { DEX: 65 }, TABLES).value, 32);
  assert.equal(C.initialValue("母国語：日本語", "6e", { EDU: 15 }, TABLES).value, 75);
  assert.equal(C.initialValue("母国語：日本語", "7e", { EDU: 70 }, TABLES).value, 70);
  assert.equal(C.initialValue("科学：薬学", "7e", {}, TABLES).value, 1);
  assert.equal(C.initialValue("芸術/製作：写真", "7e", {}, TABLES).value, 5);
});

test("技能の検索・タグ・強調", () => {
  const chars = [
    { id: "a", edition: "6e", abilities: {}, skills: [{ name: "目星", value: 80 }, { name: "医学", value: 50 }] },
    { id: "b", edition: "7e", abilities: {}, skills: [{ name: "聞き耳", value: 60 }] }
  ];
  const q = C.buildSkillTable(chars, TABLES, { fill: true, query: "目星, 聞き耳" });
  assert.deepEqual(q.rows.map(r => r.key).sort(), ["目星", "聞き耳"].sort());
  const tag = C.buildSkillTable(chars, TABLES, { fill: true, tag: "生物知識" });
  assert.deepEqual(tag.rows.map(r => r.key), ["医学"]);
  const high = C.buildSkillTable(chars, TABLES, { fill: true, filter: "high", threshold: 70 });
  assert.deepEqual(high.rows.map(r => r.key), ["目星"]);
});

test("GM-07 基準86から18減少でSAN68が不定ライン", () => {
  const info = C.sanInfo(86, 68);
  assert.equal(info.threshold, 18);
  assert.equal(info.line, 68);
  assert.equal(info.reached, true);
  assert.equal(C.sanInfo(52, 52).threshold, 11);
  assert.equal(C.sanInfo(45, 45).threshold, 9);
  assert.equal(C.sanInfo(86, 69).reached, false);
});

test("一時的狂気の目安: 1回で5以上", () => {
  assert.equal(C.isTempInsanityDrop(50, 45), true);
  assert.equal(C.isTempInsanityDrop(50, 46), false);
});

test("GM-08 MP回復: 1時間ずつと一括で同じ、上限遵守", () => {
  const rate = C.mpRatePerHour("6e", 13);
  let s = { mp: 5, frac: 0 };
  for (let i = 0; i < 5; i++) s = C.advanceMp(s.mp, 13, s.frac, rate, 1);
  const bulk = C.advanceMp(5, 13, 0, rate, 5);
  assert.equal(s.mp, bulk.mp);
  assert.ok(Math.abs(s.frac - bulk.frac) < 1e-9);
  assert.equal(bulk.mp, 7); // 13/24*5 = 2.708
  const full = C.advanceMp(12, 13, 0.5, rate, 10);
  assert.equal(full.mp, 13);
  assert.equal(full.frac, 0);
  assert.equal(C.mpRatePerHour("7e", 50), 1);
  assert.equal(C.advanceMp(3, 10, 0, 1, 2.5).mp, 5);
});

test("GM-11 choice: 候補なし・過大・特殊文字はエラー", () => {
  assert.equal(C.choiceCommand([], 1).ok, false);
  assert.equal(C.choiceCommand(["A", "B"], 3).ok, false);
  assert.equal(C.choiceCommand(["A,B", "C"], 1).ok, false);
  assert.equal(C.choiceCommand(["A]", "C"], 1).ok, false);
  assert.equal(C.choiceCommand(["A\nB", "C"], 1).ok, false);
  assert.equal(C.choiceCommand(["津奈木 担子", "小竹 練珠", "幟 一哲"], 1).command, "choice[津奈木 担子,小竹 練珠,幟 一哲]");
  assert.equal(C.choiceCommand(["A", "B", "C"], 2, true, "誰が気づく？").command, "Schoice2[A,B,C] 誰が気づく？");
});

test("GM-12 ダイス表: 空行除去、重複は残す", () => {
  const items = C.parseDiceTableLines("水\n\n 緑茶 \n水\n");
  assert.deepEqual(items, ["水", "緑茶", "水"]);
  assert.equal(C.diceTableText("飲み物表", items), "飲み物表\n1D3\n1:水\n2:緑茶\n3:水");
  assert.equal(C.diceTableText("x", []), "");
});

test("GM-13 チェックリスト: 見出しは分母外、個別/全体", () => {
  const items = [
    { kind: "heading", text: "導入" },
    { kind: "check", text: "a", value: true, byChar: { p1: true } },
    { kind: "choice", text: "q", options: ["A", "B"], value: "", byChar: { p1: "A", p2: "B" } }
  ];
  assert.deepEqual(C.checklistProgress(items, false, []), { done: 1, total: 2 });
  assert.deepEqual(C.checklistProgress(items, true, ["p1", "p2"]), { done: 3, total: 4 });
  assert.deepEqual(C.parseChecklistLine("質問 | A | B"), { kind: "choice", text: "質問", options: ["A", "B"] });
  assert.equal(C.parseChecklistLine("# 導入").kind, "heading");
  assert.equal(C.parseChecklistLine("鍵を見つけた").kind, "check");
});

test("取込: 連結されたこまJSONを分割", () => {
  const a = readFileSync(join(FIX, "charash-6e.json"), "utf8").trim();
  const b = readFileSync(join(FIX, "charaeno-7e.json"), "utf8").trim();
  const chunks = C.splitImportChunks(a + "\n\n" + b);
  assert.equal(chunks.length, 2);
  const chars = chunks.map(S.buildCharacter);
  assert.equal(chars[0].meta.edition, "6e");
  assert.equal(chars[1].meta.edition, "7e");
  assert.equal(C.splitImportChunks(readFileSync(join(FIX, "character-storage-sheet.txt"), "utf8")).length, 1);
});

test("卓報告: テキストとpendingImport形式", () => {
  const ps = [{ name: "津奈木 担子", pl: "朱石", edition: "6e" }, { name: "幟 一哲", edition: "7e", ho: "HO2" }];
  assert.equal(C.reportText({ scenario: "悪霊の家", kp: "K", participants: ps }), "CoC「悪霊の家」\nKP：K\n津奈木 担子（朱石）\nHO2 幟 一哲");
  const p = C.reportPendingImport({ scenario: "悪霊の家", kp: "K", participants: ps, date: "2026-11-28" }, "2026-11-28T00:00:00.000Z");
  assert.equal(p.items[0].system, "CoC 6版");
  assert.deepEqual(p.items[0].players[0], { pl: "朱石", pc: "津奈木 担子", characterUrl: "" });
  assert.equal(JSON.stringify(p).includes("SAN"), false);
});

test("幸運: パレット値、6版はPOW×5を算出扱い", () => {
  assert.deepEqual(C.resolveLuck({ edition: "6e", abilities: { POW: 13 }, skills: [] }), { value: 65, derived: true });
  assert.deepEqual(C.resolveLuck({ edition: "7e", abilities: { POW: 50 }, skills: [{ name: "幸運", value: 60 }] }), { value: 60, derived: false });
  assert.deepEqual(C.resolveLuck({ edition: "7e", abilities: { POW: 50 }, skills: [] }), { value: null, derived: false });
});

test("実データ: 6版と7版のフィクスチャで技能表が組める", () => {
  const raw = ["charash-6e.json", "charaeno-7e.json"].map(f => S.buildCharacter(readFileSync(join(FIX, f), "utf8")));
  const chars = raw.map((c, i) => ({ id: "c" + i, edition: c.meta.edition, abilities: c.abilities, skills: c.skills }));
  const t = C.buildSkillTable(chars, TABLES, { fill: true });
  assert.ok(t.rows.length > 20);
  assert.ok(!t.rows.some(r => r.key === "アイデア" || r.key === "幸運"));
  const dodge = t.rows.find(r => r.key === "回避");
  assert.equal(dodge.cells.c0.value, 60);
  assert.equal(dodge.cells.c1.value, 58);
});

test("V2-01 判定コマンド: 7版のボーナス・ペナルティ、6版は無視", () => {
  assert.equal(C.rollCommand("7e", 60, "目星", 1), "CC(1)<=60 【目星】");
  assert.equal(C.rollCommand("7e", 60, "目星", -2), "CC(-2)<=60 【目星】");
  assert.equal(C.rollCommand("7e", 60, "目星", 5), "CC(2)<=60 【目星】");
  assert.equal(C.rollCommand("7e", 60, "目星", 0), "CC<=60 【目星】");
  assert.equal(C.rollCommand("6e", 60, "目星", 1), "CCB<=60 【目星】");
});

test("V2-02 組合せ・抵抗表", () => {
  assert.equal(C.comboCommand("6e", 80, 60, "目星", "聞き耳"), "CBRB(80,60) 【目星＋聞き耳】");
  assert.equal(C.comboCommand("7e", 80, 60, "目星", "聞き耳"), "CBR(80,60) 【目星＋聞き耳】");
  assert.equal(C.comboCommand("6e", null, 60, "a", "b"), "");
  assert.equal(C.resistCommand(12, 10, "AのSTR", "BのSTR"), "RESB(12-10) 【AのSTR 対 BのSTR】");
  assert.equal(C.resistCommand(12, null, "a", "b"), "");
});

test("V2-03 コマ: 取り込んだJSONに現在値を反映（元は変えない）", () => {
  const raw = JSON.stringify({ kind: "character", data: { name: "A", status: [{ label: "HP", value: 12, max: 12 }, { label: "SAN", value: 60, max: 99 }, { label: "幸運", value: 50, max: 50 }], commands: "CCB<=60 【目星】" } });
  const base = C.parseKoma(raw);
  assert.ok(base);
  const out = C.applyKomaState(base, { hp: 9, mp: 7, san: 55, luck: 40 }, { hp: 12, mp: 13, san: 99 });
  assert.deepEqual(out.data.status, [
    { label: "HP", value: 9, max: 12 }, { label: "SAN", value: 55, max: 99 }, { label: "幸運", value: 40, max: 50 }, { label: "MP", value: 7, max: 13 }
  ]);
  assert.equal(base.data.status[0].value, 12);
  assert.equal(out.data.commands, "CCB<=60 【目星】");
  const off = C.applyKomaState(base, { hp: 9 }, {}, { current: false });
  assert.equal(off.data.status[0].value, 12);
  assert.equal(C.parseKoma("CCB<=60"), null);
});

test("V2-04 コマ: 手入力キャラの最小コマ", () => {
  const k = C.komaFromStored({ name: "B", edition: "7e", abilities: { DEX: 60, STR: 50 }, derived: { HP: { value: 11, max: 11 }, SAN: { value: 55, max: 99 } }, skills: [{ name: "目星", value: 70 }] });
  assert.equal(k.kind, "character");
  assert.equal(k.data.initiative, 60);
  assert.equal(k.data.commands, "CC<={SAN} 【正気度ロール】\nCC<=70 【目星】");
  assert.deepEqual(k.data.status, [{ label: "HP", value: 11, max: 11 }, { label: "SAN", value: 55, max: 99 }]);
});

test("V2-05 コマ: 保管所テキストからも作れる（共通スキーマ）", () => {
  const dir = join(FIX);
  const files = readdirSync(dir).filter((f) => /\.txt$/.test(f));
  assert.ok(files.length > 0);
  const raw = readFileSync(join(dir, files[0]), "utf8");
  const k = S.toKomaJson(raw, { injectMotherTongue: true });
  assert.equal(k.kind, "character");
  const out = C.applyKomaState(k, { hp: 1, mp: 1, san: 1 }, {});
  assert.ok(out.data.status.some((s) => s.label === "SAN" && s.value === 1));
});

const JOBS = JSON.parse(readFileSync(join(HERE, "../data/occupations.json"), "utf8"));

test("OCC-01 職業検索: 283件、版・出典・カテゴリで絞る", () => {
  assert.equal(C.searchOccupations(JOBS, {}).length, 283);
  assert.equal(new Set(JOBS.map((j) => j.id)).size, 283);
  assert.equal(C.searchOccupations(JOBS, { edition: "6e" }).length, 73);
  assert.equal(C.searchOccupations(JOBS, { edition: "7e" }).length, 209);
  assert.equal(C.searchOccupations(JOBS, { edition: "pulp" }).length, 1);
  assert.equal(C.searchOccupations(JOBS, { source: "クトゥルフ2020" }).length, 84);
  // 説明もデータに入っている（TKさんの判断 2026-12-03）
  assert.ok(JOBS.filter((j) => j.description).length >= 180);
  assert.ok(C.searchOccupations(JOBS, { query: "検死" }).length > 0);
  const cat = C.searchOccupations(JOBS, { category: "医療・保険・福祉系" });
  assert.equal(cat.length, 22);
});

test("OCC-02 職業検索: 技能AND、選択肢を含めるか、名称差と小項目", () => {
  const fixed = C.searchOccupations(JOBS, { skills: ["目星", "聞き耳", "図書館"] });
  const withOpt = C.searchOccupations(JOBS, { skills: ["目星", "聞き耳", "図書館"], includeOptions: true });
  assert.ok(fixed.length > 0 && withOpt.length >= fixed.length);
  fixed.forEach((r) => assert.ok(["目星", "聞き耳", "図書館"].every((s) => r.job.skills.includes(s))));
  // 6版「薬学」で7版「科学（薬学）」の薬剤師にも当たる
  const ph = C.searchOccupations(JOBS, { skills: ["薬学"], edition: "7e" });
  assert.ok(ph.some((r) => r.job.name === "薬剤師"));
  // 「科学」で小項目つきに当たる
  assert.ok(C.searchOccupations(JOBS, { skills: ["科学"], edition: "7e" }).some((r) => r.job.name === "薬剤師"));
  assert.equal(C.occSkillMatched("科学（化学）", ["化学"]), true);
  assert.equal(C.occSkillMatched("目星", ["聞き耳"]), false);
});

test("OCC-03 職業検索: 名前・技能のキーワード", () => {
  assert.ok(C.searchOccupations(JOBS, { query: "薬剤" }).some((r) => r.job.name === "薬剤師"));
  assert.ok(C.searchOccupations(JOBS, { query: "アニマル 心理学" }).some((r) => r.job.id === "animal_therapist_2015"));
  assert.equal(C.searchOccupations(JOBS, { query: "存在しない職業xyz" }).length, 0);
});

test("OCC-04 職業検索: 選択式は各グループの選べる数を超えない", () => {
  const nurse = JOBS.find((j) => j.ruleType === "6e" && j.name === "看護師");
  assert.ok(nurse);
  const one = C.searchOccupations([nurse], { skills: ["説得"], includeOptions: true });
  assert.equal(one.length, 1);
  assert.equal(one[0].hits["説得"], "option");
  assert.equal(C.searchOccupations([nurse], { skills: ["言いくるめ", "説得"], includeOptions: true }).length, 0);
  const two = { name: "x", ruleType: "7e", skills: [], skillOptions: [{ label: "2つ", choose: 2, options: ["威圧", "説得"] }] };
  assert.equal(C.searchOccupations([two], { skills: ["威圧", "説得"], includeOptions: true }).length, 1);
});

test("LOG-01 ログ名と探索者の対応", () => {
  const pcs = [{ id: "a", name: "犬飼 一郎（鑑識課時代）" }, { id: "b", name: "猫田 花子" }, { id: "c", name: "鷹" }];
  const m = C.matchLogNames(["犬飼 一郎", "猫田", "KP", "鷹", "鷹野 三郎"], pcs);
  assert.equal(m["犬飼 一郎"], "a");
  assert.equal(m["猫田"], "b");
  assert.equal(m["KP"], undefined);
  assert.equal(m["鷹"], "c");
  assert.equal(m["鷹野 三郎"], undefined); // 1文字の「鷹」では部分一致させない
});

test("LOG-02 出目の集計（ダイス解析と同じ数え方）", () => {
  const rolls = [{ character: "A", value: 3 }, { character: "A", value: 50 }, { character: "A", value: 99 }, { character: "B", value: 40 }];
  const s = C.diceStats(rolls, ["Critical", "Fail", "Fumble", "Normal"]);
  assert.deepEqual(s.map((x) => [x.character, x.count, x.critical, x.success, x.fail, x.fumble, x.normal, x.avg, x.successRate]), [
    ["A", 3, 1, 1, 2, 1, 0, 50.7, 33.3], ["B", 1, 0, 0, 0, 0, 1, 40, null]
  ]);
});

test("LOG-03 共通部品でテスト用ログを解析できる", () => {
  const G = require("../../../shared/session-log/growth-parser.js");
  const D = require("../../../shared/session-log/dice-parser.js");
  const raw = readFileSync(join(HERE, "../../../shared/session-log/tests/fixtures/log-6e.txt"), "utf8");
  const rolls = G.parseRolls(raw);
  const cands = G.buildGrowthCandidates(rolls, "rulebook", false);
  assert.ok(cands.some((c) => c.character === "犬飼 一郎" && c.skill === "目星"));
  const res = D.analyzeText(raw);
  assert.equal(res.detectedEdition, "6e");
  assert.ok(res.rolls.length > 10);
});

test("LOG-04 エスケープされた改行：戻してからダイス側にも渡すと成長側と同じ行になる", () => {
  const G = require("../../../shared/session-log/growth-parser.js");
  const D = require("../../../shared/session-log/dice-parser.js");
  const raw = readFileSync(join(HERE, "../../../shared/session-log/tests/fixtures/log-escaped.txt"), "utf8");
  const res = D.analyzeText(G.normalizeEscapedNewlines(raw));
  assert.equal(res.rolls.length, 5);
  assert.ok(res.rolls.every((r) => r.character === "犬飼 一郎"));
});

const COLOR_JA = JSON.parse(readFileSync(join(HERE, "../../../shared/color-names/colors-ja.json"), "utf8"));
const COLOR_EN = JSON.parse(readFileSync(join(HERE, "../../../shared/color-names/colors-en.json"), "utf8"));
const COLOR_ROWS = COLOR_JA.colors.map((c) => ({ name: c.n, sub: [c.k, c.r, c.e].filter(Boolean).join(" / "), hex: "#" + c.h, lang: "ja", src: c.s }))
  .concat(COLOR_EN.colors.map((c) => ({ name: c[0], sub: "", hex: "#" + c[1], lang: "en", src: c[2] })));

test("COLOR-01 色データ：形式と件数", () => {
  assert.ok(COLOR_JA.colors.length >= 900);
  assert.ok(COLOR_JA.colors.filter((c) => c.s === "wpja").length >= 700);
  assert.ok(COLOR_EN.colors.length >= 30000);
  assert.ok(COLOR_JA.colors.every((c) => /^[0-9a-f]{6}$/.test(c.h) && c.n));
  assert.ok(COLOR_EN.colors.every((c) => /^[0-9a-f]{6}$/.test(c[1]) && c[0] && COLOR_EN.meta.sources[c[2]]));
  assert.ok(COLOR_JA.meta.sources.every((s) => s.license && s.url));
});

test("COLOR-02 名前検索：和名・ローマ字・英名、完全一致が先頭", () => {
  const sakura = C.searchColors(COLOR_ROWS, { query: "桜色" });
  assert.equal(sakura[0].row.name, "桜色");
  assert.ok(C.searchColors(COLOR_ROWS, { query: "sakura", lang: "ja" }).some((r) => r.row.name === "桜色"));
  const red = C.searchColors(COLOR_ROWS, { query: "crimson", lang: "en" });
  assert.equal(red[0].row.name.toLowerCase(), "crimson");
  // 読み（ローマ字からの自動変換）でひらがな・カタカナ検索できる
  assert.ok(COLOR_JA.colors.every((c) => c.k && /^[ぁ-ゖー ]+$/.test(c.k)));
  assert.equal(COLOR_JA.colors.find((c) => c.n === "紅梅色").k, "こうばいいろ");
  assert.equal(C.searchColors(COLOR_ROWS, { query: "さくらいろ", lang: "ja" })[0].row.name, "桜色");
  assert.ok(C.searchColors(COLOR_ROWS, { query: "ヤマブキ", lang: "ja" }).some((r) => r.row.name === "山吹色"));
  // 日本語版Wikipedia「色名一覧」のカタカナ色名・慣用色名
  assert.equal(C.searchColors(COLOR_ROWS, { query: "ワインレッド", lang: "ja" })[0].row.name, "ワインレッド");
  assert.equal(C.searchColors(COLOR_ROWS, { query: "わすれなぐさいろ", lang: "ja" })[0].row.name, "勿忘草色");
});

test("COLOR-03 色コード検索：近い順、同じ色は距離0", () => {
  const r = C.searchColors(COLOR_ROWS, { query: "#dc143c" });
  assert.equal(r[0].dist, 0);
  for (let i = 1; i < 20; i++) assert.ok(r[i].dist >= r[i - 1].dist);
  assert.equal(C.parseHex("#abc").hex, "#aabbcc");
  assert.equal(C.parseHex("zzz"), null);
});

test("COLOR-04 系統・コントラスト", () => {
  const fam = (h) => C.colorFamily(C.parseHex(h));
  assert.equal(fam("#ff0000"), "red");
  assert.equal(fam("#0000ff"), "blue");
  assert.equal(fam("#ffffff"), "white");
  assert.equal(fam("#000000"), "black");
  assert.equal(fam("#808080"), "gray");
  assert.equal(fam("#00a000"), "green");
  assert.equal(fam("#ffff00"), "yellow");
  assert.equal(fam("#8b4513"), "brown");
  assert.equal(fam("#ffb6c1"), "pink");
  assert.equal(fam("#800080"), "purple");
  assert.equal(Math.round(C.contrastRatio(C.parseHex("#000"), C.parseHex("#fff"))), 21);
  const famOnly = C.searchColors(COLOR_ROWS, { family: "blue", lang: "ja" });
  assert.ok(famOnly.length > 5 && famOnly.every((r) => C.colorFamily(r.row._rgb) === "blue"));
});

test("COLOR-05 配色ジェネレーター：テーマ・固定・再現性・範囲", () => {
  assert.ok(C.PALETTE_THEMES.length >= 100);
  assert.equal(new Set(C.PALETTE_THEMES.map((t) => t.key)).size, C.PALETTE_THEMES.length);
  const groupKeys = C.PALETTE_GROUPS.map((g) => g.key);
  assert.ok(C.PALETTE_THEMES.every((t) => groupKeys.includes(t.group) && t.label && t.note), "テーマの分類・名前・説明");
  // 分類からおまかせ
  for (const seed of [1, 2, 3, 4, 5]) assert.equal(C.generatePalette({ theme: "group:wa", seed }).theme.group, "wa");
  for (const t of C.PALETTE_THEMES) {
    for (const seed of [1, 2, 3, 99]) {
      for (const count of [3, 5, 7]) {
        const p = C.generatePalette({ theme: t.key, seed, count });
        assert.equal(p.theme.key, t.key);
        assert.equal(p.colors.length, count);
        assert.ok(p.colors.every((c) => /^#[0-9a-f]{6}$/.test(c.hex)), t.key);
        assert.equal(new Set(p.colors.map((c) => c.hex)).size, count, t.key + " に同じ色が並んだ");
      }
    }
  }
  // 配色ルール：明暗差・ベース色・役割ラベル
  let narrow = 0, total = 0;
  for (const t of C.PALETTE_THEMES) {
    if (t.soft) continue;
    for (let seed = 1; seed <= 20; seed++) {
      const cs = C.generatePalette({ theme: t.key, seed, count: 5 }).colors;
      const Ls = cs.map((c) => c.L);
      total++;
      if (Math.max(...Ls) - Math.min(...Ls) < 0.45) narrow++;
      const roles = C.paletteRoles(cs);
      assert.equal(roles.filter((r) => r === "ベース").length, 1, t.key);
      assert.ok(roles.filter((r) => r === "アクセント").length <= 1, t.key);
    }
  }
  assert.ok(narrow / total < 0.02, "明暗差が小さい配色 " + narrow + "/" + total);
  // 厳選配色
  const cur = JSON.parse(readFileSync(new URL("../../../shared/color-palettes/colourlovers-top.json", import.meta.url), "utf8")).palettes;
  assert.ok(cur.length > 900);
  for (const mood of ["", ...C.CURATED_MOODS.map((m) => m.key)]) {
    for (const count of [3, 5, 7]) {
      const cp = C.generateCuratedPalette({ palettes: cur, mood, count, seed: 7 });
      assert.equal(cp.colors.length, count);
      assert.equal(new Set(cp.colors.map((c) => c.hex)).size, count, "厳選 " + mood + " " + count);
      if (mood) assert.ok(C.curatedMoods(cur[cp.curatedIndex]).includes(mood));
      if (count === 5) assert.deepEqual(cp.colors.map((c) => c.hex), cur[cp.curatedIndex]);
    }
  }
  assert.equal(C.generateCuratedPalette({ palettes: cur, seed: 7, locked: [null, "#ff0000"] }).colors[1].hex, "#ff0000");
  // 同じ seed なら同じ配色、違う seed なら違う配色
  assert.deepEqual(C.generatePalette({ seed: 5 }).colors, C.generatePalette({ seed: 5 }).colors);
  assert.notDeepEqual(C.generatePalette({ theme: "pastel", seed: 5 }).colors, C.generatePalette({ theme: "pastel", seed: 6 }).colors);
  // 固定した色はそのまま残る
  const p = C.generatePalette({ theme: "deepsea", seed: 8, locked: [null, "#ff0000", null, null, null] });
  assert.equal(p.colors[1].hex, "#ff0000");
  assert.ok(p.colors[1].locked && !p.colors[0].locked);
  // パステルは明るく、ネオンは1色目が暗い背景色
  for (const seed of [1, 2, 3]) {
    assert.ok(C.generatePalette({ theme: "pastel", seed }).colors.every((c) => c.L > 0.78));
    assert.ok(C.generatePalette({ theme: "neon", seed }).colors[0].L < 0.3);
  }
  // OKLCH の往復
  const o = C.rgbToOklch(C.parseHex("#7b2d26"));
  assert.equal(C.oklchToRgb(o.L, o.C, o.h).hex, "#7b2d26");
  // 近い色名
  const near = C.nearestColorName(COLOR_ROWS, C.parseHex("#feeeed"), "ja");
  assert.equal(near.dist, 0);
});

test("LIB-01 呪文・神話生物：ダイス式・副能力値・コマンド・取り込み", () => {
  const f = C.parseDiceFormula("(3D6+6)×5");
  assert.deepEqual([f.min, f.max, f.avg], [45, 120, 82.5]);
  assert.equal(C.parseDiceFormula("2d6 + 6").avg, 13);
  assert.equal(C.parseDiceFormula("80").fixed, true);
  for (const bad of ["abc", "3D", "(3D6", "3D6++", ""]) assert.equal(C.parseDiceFormula(bad), null, bad);
  let r = 0; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 200; i++) { const v = f.roll(rnd); assert.ok(v >= 45 && v <= 120 && v % 5 === 0); }
  // DB・ビルド
  assert.deepEqual(C.damageBonus(13, 13, "6e"), { db: "+1D4", build: null });
  assert.equal(C.damageBonus(25, 25, "6e").db, "+2D6");
  assert.equal(C.damageBonus(30, 30, "6e").db, "+3D6");
  assert.deepEqual(C.damageBonus(50, 50, "7e"), { db: "0", build: 0 });
  assert.deepEqual(C.damageBonus(150, 140, "7e"), { db: "+3D6", build: 4 });
  // 副能力値（6版・7版）
  const c6 = C.normalizeLibraryEntry("creature", { name: "A", edition: "6e", stats: { STR: "14", CON: "11", SIZ: "16", POW: "10", DEX: "12" } });
  const s6 = C.creatureStats(c6, "avg");
  assert.equal(s6.derived.HP, 14); assert.equal(s6.derived.MP, 10); assert.equal(s6.derived.DB, "+1D4");
  const c7 = C.normalizeLibraryEntry("creature", { name: "B", edition: "7e", stats: { STR: "70", CON: "55", SIZ: "80", POW: "50" }, hp: "", db: "" });
  const s7 = C.creatureStats(c7, "avg");
  assert.equal(s7.derived.HP, 13); assert.equal(s7.derived.MP, 10); assert.equal(s7.derived.DB, "+1D4"); assert.equal(s7.derived.Build, 1);
  assert.equal(C.creatureStats(Object.assign({}, c7, { hp: "40" }), "avg").derived.HP, 40);
  // 攻撃・ダメージ
  assert.deepEqual(C.parseAttackLine("触手 50% 1D6+DB つかみ"), { name: "触手", chance: 50, damage: "1D6+DB", note: "つかみ" });
  assert.equal(C.damageCommand("1D6+DB", "+1D4", "触手"), "1D6+1D4 【触手】");
  assert.equal(C.damageCommand("1D6+DB", "0", "触手"), "1D6 【触手】");
  assert.equal(C.damageCommand("1D6+DB", "-1", "触手"), "1D6-1 【触手】");
  // 正気度ロール
  const lines = C.sanCheckLines("X", "1/1D6", [{ name: "甲", san: 50, edition: "6e" }, { name: "乙", san: 40, edition: "7e" }, { name: "丙", san: null }], "6e");
  assert.deepEqual(lines, ["CCB<=50 【正気度ロール：X（1/1D6）／甲】", "CC<=40 【正気度ロール：X（1/1D6）／乙】", "1 【正気度喪失（成功）：X】", "1D6 【正気度喪失（失敗）：X】"]);
  assert.equal(C.sanCheckLines("X", "0/1D10", [], "6e").length, 1);
  // コマ
  const sample = C.normalizeLibraryEntry("creature", C.LIBRARY_SAMPLE.creatures[0]);
  const koma = C.creatureKoma(sample, C.creatureStats(sample, "avg"));
  assert.equal(koma.kind, "character");
  assert.ok(koma.data.commands.includes("CCB<=45 【絡みつく霧】"));
  assert.ok(koma.data.status.some((x) => x.label === "HP"));
  // 取り込み・検索
  const imp = C.parseLibraryImport(C.libraryExport({ creatures: [sample, { name: "" }], spells: C.LIBRARY_SAMPLE.spells }, "2026-11-30T00:00:00Z"));
  assert.equal(imp.creatures.length, 1); assert.equal(imp.spells.length, 1);
  assert.throws(() => C.parseLibraryImport(JSON.stringify({ format: "other" })));
  assert.equal(C.searchLibrary(imp.creatures, { query: "きりはみ" }).length, 1);
  assert.equal(C.searchLibrary(imp.creatures, { edition: "7e" }).length, 0);
  assert.equal(C.searchLibrary(imp.spells, { query: "霧 視界" }).length, 1);
  // 武器：技能値・DB の置き換え
  assert.equal(C.findSkillValue([{ name: "拳銃（ハンドガン）", value: 40 }], "拳銃"), 40);
  assert.equal(C.findSkillValue([{ name: "ナイフ", value: 45 }], "拳銃"), null);
  assert.equal(C.findSkillValue([{ name: "芸術：写真", value: 30 }, { name: "ナイフ", value: 45 }], "ナイフ"), 45);
  assert.equal(C.findSkillValue([{ name: "芸術：写真", value: 30 }], "芸術"), 30);
  const knife = C.normalizeLibraryEntry("weapon", C.LIBRARY_SAMPLE.weapons[0]);
  assert.deepEqual(C.weaponLines(knife, [{ name: "甲", edition: "7e", skills: [{ name: "ナイフ", value: 45 }], db: "+1D4" }, { name: "乙", edition: "6e", skills: [], db: "-1D4" }]), [
    "CC<=45 【古びた護身刀（サンプル）（ナイフ）／甲】", "1D4+2+1D4 【古びた護身刀（サンプル） ダメージ／甲】", "1D4+2-1D4 【古びた護身刀（サンプル） ダメージ／乙】"]);
  assert.deepEqual(C.weaponLines(knife, []), ["1D4+2 【古びた護身刀（サンプル） ダメージ】"]);
  // 4種類の書き出し・読み込み、配列の自動判別
  const all = C.emptyLibrary();
  for (const k of C.LIB_KINDS) all[k.list] = C.LIBRARY_SAMPLE[k.list].map((o) => C.normalizeLibraryEntry(k.key, o));
  const back = C.parseLibraryImport(C.libraryExport(all));
  for (const k of C.LIB_KINDS) assert.equal(back[k.list].length, 1, k.key);
  const arr = C.parseLibraryImport(JSON.stringify([{ name: "銃", damage: "1D10" }, { name: "本", effect: "x", cost: "" }, { name: "術", castTime: "1R" }, { name: "獣", stats: { STR: "3D6" } }]));
  assert.deepEqual(C.LIB_KINDS.map((k) => arr[k.list].length), [1, 1, 1, 1]);
});

test("LIB-02 シナリオ用テキスト：KP用・PL公開用・規則チェック", () => {
  const cr = C.normalizeLibraryEntry("creature", C.LIBRARY_SAMPLE.creatures[0]);
  const kp = C.scenarioText("creature", cr, "kp");
  const pl = C.scenarioText("creature", cr, "pl");
  assert.ok(kp.startsWith("【神話生物】霧喰み（サンプル）（6版）\n"));
  assert.ok(kp.includes("攻撃：絡みつく霧 45%（1D6+DB）") && kp.includes("出典："));
  assert.ok(kp.split("\n").length <= 9, "R8 見出し＋8行以内");
  assert.ok(!pl.includes("STR") && !pl.includes("攻撃") && !pl.includes("出典") && pl.includes("正気度ロール（0/1D6）"), "R13");
  const art = C.normalizeLibraryEntry("artifact", Object.assign({}, C.LIBRARY_SAMPLE.artifacts[0], { public: "" }));
  assert.equal(C.scenarioText("artifact", art, "pl"), "【アーティファクト】潮騒の手記（サンプル）（6版）\n種類：書物", "R14");
  const sp = C.normalizeLibraryEntry("spell", C.LIBRARY_SAMPLE.spells[0]);
  assert.ok(C.scenarioText("spell", sp, "pl").includes("効果：周囲に濃い霧"));
  for (const k of C.LIB_KINDS) assert.deepEqual(C.lintLibraryEntry(k.key, C.normalizeLibraryEntry(k.key, C.LIBRARY_SAMPLE[k.list][0])), [], k.key);
  const bad = C.normalizeLibraryEntry("spell", { name: "x", effect: "あ".repeat(121) + "「" + "い".repeat(41) + "」", source: "基本ルールブック" });
  assert.deepEqual(C.lintLibraryEntry("spell", bad).map((w) => w.rule), ["R5", "R6", "R4", "R1"]);
  assert.ok(C.SCENARIO_TEXT_RULES.rules.length >= 14);
});

test("LIB-03 神話生物のコマ：DBパラメータ参照・能力値ロール・メモ・複数体の名前", () => {
  const cr = C.normalizeLibraryEntry("creature", C.LIBRARY_SAMPLE.creatures[0]);
  const st = C.creatureStats(cr, "avg");
  const k = C.creatureKoma(cr, st, { name: "霧喰み A", abilityRolls: true, memo: "霧喰み（仮）", secret: false, invisible: true, color: "#112233" });
  assert.equal(k.data.name, "霧喰み A");
  assert.ok(k.data.commands.includes("1D6{DB} 【絡みつく霧 ダメージ】"));
  assert.ok(k.data.commands.includes("CCB<={POW}*5 【POW×5】"));
  assert.equal(k.data.params.find((p) => p.label === "DB").value, "+1D4");
  assert.equal(k.data.memo, "霧喰み（仮）");                                     // キャラ駒メモ
  assert.ok(k.data.commands.startsWith("正気度喪失: 0/1D6\n装甲: "));               // チャットパレット用メモが先頭
  assert.ok(k.data.commands.includes("呪文: 霧の呼び声（サンプル）\n\nCCB<="));
  assert.equal(k.palMemo, C.creaturePaletteMemo(cr));
  assert.ok(!JSON.stringify(k).includes("palMemo"));                            // JSON には出さない
  assert.equal(k.data.secret, false); assert.equal(k.data.invisible, true); assert.equal(k.data.color, "#112233");
  assert.equal(C.creatureKoma(cr, st, {}).data.invisible, false);
  assert.equal(C.sanAnnounce(" 0/1D6 "), "▽正気度ロール：0/1D6");
  const k7 = C.creatureKoma(Object.assign({}, cr, { edition: "7e" }), C.creatureStats(Object.assign({}, cr, { edition: "7e" }), "avg"), { abilityRolls: true, attacks: false, palMemo: "" });
  assert.ok(k7.data.commands.startsWith("CC<={STR} 【STR】") && !k7.data.commands.includes("絡みつく"));
  assert.equal(k7.data.memo, "");
  // 判定の形式を切り替え：6版の神話生物を CC<= で、7版を CCB<= で（×5 は版で決まる）
  const k6cc = C.creatureKoma(cr, st, { abilityRolls: true, dice: "CC", palMemo: "" });
  assert.ok(/^CC<=\d+ 【/.test(k6cc.data.commands) && k6cc.data.commands.includes("CC<={STR}*5 【STR×5】") && !k6cc.data.commands.includes("CCB"));
  const k7ccb = C.creatureKoma(Object.assign({}, cr, { edition: "7e" }), C.creatureStats(Object.assign({}, cr, { edition: "7e" }), "avg"), { abilityRolls: true, attacks: false, dice: "CCB", palMemo: "" });
  assert.ok(k7ccb.data.commands.startsWith("CCB<={STR} 【STR】"));
  assert.deepEqual(C.pieceNames("深きもの", 3), ["深きもの A", "深きもの B", "深きもの C"]);
  assert.deepEqual(C.pieceNames("深きもの", 1), ["深きもの"]);
});

test("LIB-04 コマ：既定のステータス（HP・MP・装甲）と手直しの往復", () => {
  const cr = C.normalizeLibraryEntry("creature", C.LIBRARY_SAMPLE.creatures[0]);
  const k = C.creatureKoma(cr, C.creatureStats(cr, "avg"), { color: "#112233" });
  assert.deepEqual(k.data.status.map((x) => x.label), ["HP", "MP", "装甲"]);
  assert.ok(!k.data.params.some((x) => x.label === "装甲"));
  for (const [a, n] of [["2", 2], ["皮膚 3", 3], ["なし", 0], ["1D6", 0], ["", 0]]) {
    const c = C.normalizeLibraryEntry("creature", { name: "x", armor: a, stats: { CON: "10", SIZ: "10" } });
    assert.equal(C.creatureKoma(c, C.creatureStats(c, "avg")).data.status.find((x) => x.label === "装甲").value, n, a);
  }
  const e = C.komaToEditable(k);
  assert.deepEqual(e.status[0], { label: "HP", value: "13", max: "13" });
  assert.equal(e.palMemo, C.creaturePaletteMemo(cr));
  assert.ok(e.commands.startsWith("CCB<=") && !e.commands.includes("正気度喪失"));
  const back = C.komaFromEditable(e, k);
  assert.deepEqual(back.errors, []);
  assert.deepEqual(back.koma, k);
  const ed = Object.assign({}, e, {
    name: "霧喰み・弱", initiative: "9",
    status: [{ label: "HP", value: "8", max: "13" }, { label: "SAN", value: "0", max: "" }, { label: "", value: "5", max: "" }],
    params: [{ label: "STR", value: "9" }, { label: "装甲メモ", value: "霧の体" }],
    commands: "CCB<=60 【絡みつく霧】\n", memo: "弱っている\n"
  });
  const r = C.komaFromEditable(ed, k);
  assert.deepEqual(r.koma.data.status, [{ label: "HP", value: 8, max: 13 }, { label: "SAN", value: 0, max: 0 }]);
  assert.deepEqual(r.koma.data.params, [{ label: "STR", value: "9" }, { label: "装甲メモ", value: "霧の体" }]);
  assert.equal(r.koma.data.commands, C.creaturePaletteMemo(cr) + "\n\nCCB<=60 【絡みつく霧】");
  assert.equal(C.komaFromEditable(Object.assign({}, ed, { palMemo: "" }), k).koma.data.commands, "CCB<=60 【絡みつく霧】");
  assert.equal(r.koma.data.initiative, 9);
  assert.equal(r.koma.data.color, "#112233");
  assert.equal(C.komaFromEditable(Object.assign({}, e, { status: [{ label: "HP", value: "たくさん", max: "" }] }), k).errors.length, 1);
});

test("OCC-05 職業の詳細：ポイントの式の既定値・コピー用テキスト", () => {
  assert.equal(C.occDefaultFormulas({ ruleType: "6e" }).points, "EDU×20");
  assert.equal(C.occDefaultFormulas({ ruleType: "7e" }).points, "");
  assert.equal(C.normalizeOccNote({ description: "  ", formula: "" }), null);
  const job = { name: "医師", ruleType: "6e", sourceShort: "クトゥルフ2015", page: "p.1", skills: ["医学", "応急手当"], skillOptions: [{ label: "1つ", options: ["ラテン語", "心理学"] }] };
  const t = C.occupationText(job, { traits: "信用 30-80" });
  assert.match(t, /^職業：医師（6版・クトゥルフ2015 p\.1）/);
  assert.ok(t.includes("職業技能ポイント：EDU×20") && !t.includes("INT") && t.includes("特記：信用 30-80"));
  assert.ok(C.occupationText(Object.assign({}, job, { ruleType: "7e" }), { formula: "EDU×2＋DEX×2" }).includes("職業技能ポイント：EDU×2＋DEX×2"));
  // 職業データに式・信用があればそれを使う（自分のメモが優先）
  const j7 = Object.assign({}, job, { ruleType: "7e", pointsFormula: "EDU×4 または EDU×2＋DEX×2", credit: "20〜50%" });
  assert.equal(C.occDefaultFormulas(j7).points, "EDU×4 または EDU×2＋DEX×2");
  const t7 = C.occupationText(j7, {});
  assert.ok(t7.includes("職業技能ポイント：EDU×4 または EDU×2＋DEX×2") && t7.includes("信用：20〜50%"));
  assert.ok(C.occupationText(j7, { formula: "EDU×4" }).includes("職業技能ポイント：EDU×4\n"));
});

test("SUP-01 サプリ情報：出目の正規化・検索・コピー用テキスト・書き出しと読み込み", () => {
  assert.equal(C.supCode("３－５"), "3-5");
  assert.equal(C.supCode("1-01"), "1-1");
  assert.equal(C.supCode("6-10"), "6-10");
  assert.equal(C.supCode("1D6=2、1D10=10"), "2-10");
  assert.equal(C.supCode("35"), "3-5");
  assert.equal(C.supCode("110"), "1-10");
  assert.equal(C.supCode("7-1"), "");
  assert.equal(C.supCode("1-11"), "");
  assert.equal(C.normalizeSupEntry("trait", { code: "1 1" }), null);              // 名前が無いものは捨てる
  const traits = [{ code: "1-10", name: "C" }, { code: "4-2", name: "B" }, { code: "1-6", name: "A" }].map(o => C.normalizeSupEntry("trait", o));
  assert.deepEqual(C.searchSupplements("trait", traits, "").map(t => t.code), ["1-6", "1-10", "4-2"]);   // 出目の数の順
  const pk = C.normalizeSupEntry("package", C.SUP_SAMPLE.packages[0]);
  assert.equal(C.searchSupplements("package", [pk], "探偵 サンプル").length, 1);    // タグも検索
  const t = C.supText("package", pk);
  assert.ok(t.startsWith("【経験パッケージ】") && t.includes("説明：") && t.includes("・正気度：1D6 減少") && !t.includes("タグ") && !t.includes("メモ"));
  const back = C.parseSupImport(C.supExport({ traits, packages: [pk] }, "2026-12-01"));
  assert.equal(back.traits.length, 3);
  assert.equal(back.packages[0].name, pk.name);
  assert.throws(() => C.parseSupImport(JSON.stringify({ format: "other" })));
});

test("WPN-01 武器：チャットパレット用の技能判定・ダメージ判定", () => {
  const w = C.weaponPalette({ name: "ナイフ", skill: "ナイフ", damage: "1D4+2+DB", edition: "6e" });
  assert.equal(w.skill, "CCB<={ナイフ} 【ナイフ】");
  assert.equal(w.damage, "1D4+2{DB} 【ナイフダメージ】");
  const g = C.weaponPalette({ name: "拳銃", skill: "拳銃", damage: "1D10", edition: "7e" });
  assert.equal(g.skill, "CC<={拳銃} 【拳銃】");
  assert.equal(g.damage, "1D10 【拳銃ダメージ】");
  assert.equal(C.weaponPalette({ name: "x", damage: "2D6×2 + DB" }).damage, "2D6*2{DB} 【xダメージ】");
  assert.equal(C.weaponPalette({ name: "x" }).skill, "");
});

test("WPN-02 武器ステータスのフラットテキスト", () => {
  assert.equal(C.weaponStatusText({ name: "警棒", chance: "25", damage: "1D6", range: "タッチ", rof: "1", ammo: "", durability: "15", malfunction: "" }),
    "武器：警棒\n成功率25｜ダメージ1D6｜射程タッチ｜\n回数1回｜装弾数-｜耐久力15｜故障-");
  assert.equal(C.weaponStatusText({ name: "38口径9㎜リボルバー", chance: "60%", damage: "1D10", range: "15m", rof: "2", ammo: "6", durability: "10", malfunction: "00" }),
    "武器：38口径9㎜リボルバー\n成功率60｜ダメージ1D10｜射程15m｜\n回数2回｜装弾数6発｜耐久力10｜故障00");
  assert.ok(C.weaponStatusText({ name: "x", rof: "1/2" }).includes("回数1/2｜"));
  const n = C.normalizeLibraryEntry("weapon", { name: "x", chance: "30", durability: "12" });
  assert.equal(n.chance, "30"); assert.equal(n.durability, "12");
});

test("LIB-05 種類のない武器配列（attacks＝攻撃回数、hit＝命中）は神話生物ではなく武器として読む", () => {
  const arr = [{
    id: "flintlock_pistol_6e", name: "フリントロック式短銃", ruleType: "6e", group: "射撃武器", category: "拳銃", skill: "拳銃",
    hit: "20", damage: "1D6+1", range: "10m", attacks: "1/4", ammo: "1", durability: "8", malfunction: "95",
    source: "クトゥルフ2015", page: "p.77-82", tags: ["射撃武器", "拳銃"], description: "説明", note: "注", ammunition: "さまざま"
  }, { name: "フォイル", ruleType: "6e", skill: "ソード", hit: "20", damage: "1D6+db", range: "タッチ", attacks: "1", ammo: "―", malfunction: "―" }];
  const d = C.parseLibraryImport(JSON.stringify(arr));
  assert.equal(d.weapons.length, 2); assert.equal(d.creatures.length, 0);
  const w = d.weapons[0];
  assert.equal(w.edition, "6e"); assert.equal(w.chance, "20"); assert.equal(w.rof, "1/4");
  assert.equal(w.source, "クトゥルフ2015 p.77-82"); assert.equal(w.memo, "説明\n\n注\n\n弾薬：さまざま");
  assert.deepEqual(w.tags, ["射撃武器", "拳銃"]);
  assert.equal(C.weaponStatusText(d.weapons[1]), "武器：フォイル\n成功率20｜ダメージ1D6+db｜射程タッチ｜\n回数1回｜装弾数-｜耐久力-｜故障-");
  // 神話生物（攻撃の行・能力値）は今までどおり神話生物
  const c = C.parseLibraryImport(JSON.stringify([{ name: "霧", stats: { STR: "3D6" }, attacks: "触手 50% 1D6" }, { name: "影", attacks: "噛みつき 40% 1D4", abilities: "x" }]));
  assert.equal(c.creatures.length, 2); assert.equal(c.weapons.length, 0);
});

test("SUP-04 種類の書いていない配列（特徴表・異才・経験パッケージ）を正しい種類で読む", () => {
  const t = C.parseSupImport(JSON.stringify([{ id: "feature_1_01", dice: "1-01", name: "A", effect: "e", source: "S", page: "p.18", tags: ["x", "y"] }]));
  assert.equal(t.traits.length, 1); assert.equal(t.traits[0].code, "1-1");
  assert.equal(t.traits[0].source, "S（p.18）"); assert.equal(t.traits[0].tags, "x、y");
  const e = C.parseSupImport(JSON.stringify([{ id: "1-10", dice1: 1, dice10: 10, label: "【1-10】B", name: "B", effect: "e", source: "異才なエントリー", tags: ["【1】"] }]));
  assert.equal(e.talents.length, 1); assert.equal(e.traits.length, 0); assert.equal(e.talents[0].code, "1-10");
  const p = C.parseSupImport(JSON.stringify([{ id: "war", name: "戦争", description: "d", notes: ["年齢：a", "正気度：b"], tags: ["戦争"] }]));
  assert.equal(p.packages.length, 1); assert.equal(p.packages[0].effects, "年齢：a\n正気度：b");
});

test("SUP-05 パルプのアーキタイプ・タレントを読む（英語名の項目・配列もそろえる）", () => {
  const a = C.parseSupImport(JSON.stringify([{ id: "a1", name: "冒険家", coreCharacteristic: "DEX", bonusSkillPoints: 100, suggestedSkills: ["登攀", "跳躍"], suggestedOccupations: ["探検家"], talentCount: 2, description: "x" }]));
  assert.equal(a.archetypes.length, 1); assert.equal(a.archetypes[0].core, "DEX"); assert.equal(a.archetypes[0].skills, "登攀、跳躍"); assert.equal(a.archetypes[0].bonus, "100");
  const t = C.parseSupImport(JSON.stringify([{ id: "t1", category: "身体", name: "頑健", effect: "e" }]));
  assert.equal(t.pulpTalents.length, 1); assert.equal(t.traits.length, 0);
  const w = C.parseSupImport(JSON.stringify({ archetypes: [{ name: "A" }], pulpTalents: [{ name: "B", category: "戦闘" }] }));
  assert.equal(w.archetypes.length, 1); assert.equal(w.pulpTalents.length, 1);
  // 既存の種類の推測は変わらない
  assert.equal(C.guessSupKind([{ dice: "1-01", name: "x", effect: "e" }]), "trait");
});

test("OCC-06 選んだ技能・専門分野・読み込んだ説明をコピー用テキストに反映する", () => {
  const det = JOBS.find((j) => j.sourceShort === "クトゥルフ2020" && j.name === "刑事");
  const t = C.occupationText(det, {}, { groups: [["変装"], ["射撃（拳銃）"], ["説得"], [""]] }, { description: "説明A", special: "特記B" });
  assert.match(t, /職業：刑事（7版・クトゥルフ2020/);
  assert.match(t, /説明：説明A/); assert.match(t, /選択（芸術／製作（演劇）または変装から1つ）：変装/); assert.match(t, /特記：特記B/);
  assert.match(t, /選択：任意のほかの技能/);
  const art = JOBS.find((j) => j.sourceShort === "クトゥルフ2020" && j.name === "工匠");
  const i = art.skills.findIndex((s) => C.occSpecialtySlot(s));
  assert.ok(i >= 0);
  assert.match(C.occupationText(art, {}, { spec: { [i]: "木工" } }), /芸術／製作（木工）/);
  const tx = C.parseOccTexts(JSON.stringify([{ id: det.id, description: "d", name: "x" }, { id: "none" }]));
  assert.deepEqual(Object.keys(tx), [det.id]);
  assert.ok(C.searchOccupations(JOBS, { query: "検索できる説明", texts: { [det.id]: { description: "検索できる説明" } } }).some((r) => r.job.id === det.id));
});

test("SKL-01 技能データ：名前・別名・専門分野つきの名前から引ける", () => {
  const SK = JSON.parse(readFileSync(join(HERE, "../data/skills.json"), "utf8")).skills;
  assert.equal(new Set(SK.map((e) => e.id)).size, SK.length);
  const name = (n) => (C.skillLookup(SK, n) || {}).name;
  assert.equal(name("目星"), "目星");
  assert.equal(name("科学（生物学）"), "生物学");
  assert.equal(name("科学：薬学"), "薬学");
  assert.equal(name("射撃：拳銃"), "射撃");
  assert.equal(name("近接戦闘（格闘）"), "近接戦闘");
  assert.equal(name("芸術／製作（演劇）"), "芸術");
  assert.equal(name("こぶし（パンチ）"), "こぶし");
  assert.equal(name("サバイバル（海）"), "サバイバル");
  assert.equal(name("ほかの言語（英語）"), "ほかの言語");
  assert.equal(C.skillLookup(SK, "存在しない技能"), null);
  const sv = C.skillLookup(SK, "砲");
  assert.match(C.skillText(sv), /【技能】砲（初期値：6版 1%）/);
  assert.match(C.skillText(sv), /専門分野の例：カノン砲/);
  assert.ok(C.searchSkills(SK, { edition: "6e" }).every((e) => e.base["6e"] !== undefined));
  assert.ok(C.searchSkills(SK, { query: "迫撃砲" }).some((e) => e.name === "砲"));
  // 職業データの技能名はほぼすべて技能データで引ける
  const jobs = JSON.parse(readFileSync(join(HERE, "../data/occupations.json"), "utf8"));
  const names = new Set(); jobs.forEach((j) => j.skills.forEach((s) => names.add(s)));
  const miss = [...names].filter((s) => !C.skillLookup(SK, s));
  assert.ok(miss.length / names.size < 0.15, miss.join(","));
});

test("LIB-09 収録データ：クトゥルフ2015の日本古来のアーティファクト18件が取り込め、規則の注意が出ない", () => {
  const text = readFileSync(join(HERE, "../data/library.json"), "utf8");
  const data = C.parseLibraryImport(text);
  assert.equal(data.artifacts.length, 18);
  assert.equal(data.weapons.length, 159);
  assert.equal(data.creatures.length, 0);
  assert.ok(data.weapons.every(w => w.skill && w.damage && w.edition === "6e"));
  const ids = new Set(data.artifacts.map(a => a.id));
  assert.equal(ids.size, 18);
  data.artifacts.forEach(a => {
    assert.equal(a.edition, "6e");
    assert.match(a.source, /^クトゥルフ2015 p\./);
    assert.deepEqual(C.lintLibraryEntry("artifact", a), [], a.name);
  });
  assert.equal(C.searchLibrary(data.artifacts, { query: "草薙剣" })[0].name, "天叢雲剣");
  assert.equal(C.searchLibrary(data.artifacts, { tag: "天下五剣" }).length, 5);
});

test("WPN-10 ダメージ欄：射程ごと・半径・DBの半分・注記を分けて、振れる式だけをコピーする", () => {
  const p = (damage) => C.weaponPalette({ name: "X", damage }).damage;
  assert.equal(p("2D6/1D6/1D3"), "2D6 【Xダメージ（近距離）】\n1D6 【Xダメージ（中距離）】\n1D3 【Xダメージ（遠距離）】");
  assert.equal(p("4D10/3m"), "4D10 【Xダメージ（半径3m）】");
  assert.equal(p("1D2+1/2db"), "1D2 【Xダメージ（＋DBの半分）】");
  assert.equal(p("2D6+燃えるために〈幸運〉"), "2D6 【Xダメージ（燃えるために〈幸運〉）】");
  assert.equal(p("1D8+1+db"), "1D8+1{DB} 【Xダメージ】");
  assert.equal(p("スタン"), "");
  assert.equal(p("2D10分間スタン"), "");
});

test("SUP-06 収録データ：パルプのアーキタイプ22件・パルプタレント40件を分類と1D10の順に並べる", () => {
  const raw = JSON.parse(readFileSync(join(HERE, "../data/library.json"), "utf8")).supplements;
  const arc = raw.archetypes.map(o => C.normalizeSupEntry("archetype", o)).filter(Boolean);
  const tal = raw.pulpTalents.map(o => C.normalizeSupEntry("pulpTalent", o)).filter(Boolean);
  assert.equal(arc.length, 22);
  assert.equal(tal.length, 40);
  assert.ok(arc.find(a => a.name === "学者").special);
  const sorted = C.searchSupplements("pulpTalent", tal, "");
  assert.deepEqual(sorted.slice(0, 2).map(t => t.name), ["鋭敏な視覚", "高速回復"]);
  assert.equal(sorted[10].name, "冷淡");
  assert.equal(sorted[39].name, "臨機応変");
});

test("MOV-01 探索者の MOV とビルド：6版は能力値を×5して7版の表に当てる", () => {
  const f = (a, e) => C.investigatorMoveBuild(a, e);
  assert.deepEqual(f({ STR: 10, DEX: 12, SIZ: 13 }, "6e"), { mov: 7, build: 0 });   // 115
  assert.deepEqual(f({ STR: 16, DEX: 12, SIZ: 13 }, "6e"), { mov: 8, build: 1 });   // 145
  assert.deepEqual(f({ STR: 14, DEX: 15, SIZ: 10 }, "6e"), { mov: 9, build: 0 });   // 120
  assert.deepEqual(f({ STR: 10, DEX: 10, SIZ: 10 }, "6e"), { mov: 8, build: 0 });
  assert.deepEqual(f({ STR: 5, DEX: 9, SIZ: 8 }, "6e"), { mov: 8, build: -1 });     // 65、DEX が SIZ 以上
  assert.deepEqual(f({ STR: 18, DEX: 9, SIZ: 18 }, "6e"), { mov: 8, build: 2 });    // 180
  assert.deepEqual(f({ STR: 60, DEX: 70, SIZ: 50 }, "7e"), { mov: 9, build: 0 });
  assert.deepEqual(f({ STR: 90, DEX: 40, SIZ: 90 }, "7e"), { mov: 8, build: 2 });
  assert.deepEqual(f({ STR: 12, DEX: 12, SIZ: 12 }, "unknown"), { mov: 8, build: 0 });
  assert.deepEqual(f({ DEX: 12 }, "6e"), { mov: null, build: null });
});
