// 色名データを作る： node shared/color-names/build/build.mjs <color-name-lists のパッケージ> <color-name-list のパッケージ>
//   例）npm pack color-name-lists@3.34.0 color-name-list@14.86.0 して展開した package/ ディレクトリを渡す
// 出力：shared/color-names/colors-ja.json（和名）、colors-en.json（英名）
// 使うのは出典とライセンスがはっきりしたリストだけ（README の表を参照）。
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..");
const [listsPkg, namesPkg] = process.argv.slice(2);
if (!listsPkg || !namesPkg) { console.error("usage: build.mjs <color-name-lists/package> <color-name-list/package>"); process.exit(1); }

const lists = JSON.parse(readFileSync(join(listsPkg, "dist/colorlists.json"), "utf8"));
const names = JSON.parse(readFileSync(join(namesPkg, "dist/colornames.json"), "utf8"));
const listsVer = JSON.parse(readFileSync(join(listsPkg, "package.json"), "utf8")).version;
const namesVer = JSON.parse(readFileSync(join(namesPkg, "package.json"), "utf8")).version;

const hex6 = (h) => String(h || "").replace(/^#/, "").toLowerCase();
const okHex = (h) => /^[0-9a-f]{6}$/.test(h);

// ローマ字（ヘボン式）→ひらがな：かな検索用の読み（k）。長音記号は「う」で書く（ō→おう）
const KANA = { a:"あ",i:"い",u:"う",e:"え",o:"お",ka:"か",ki:"き",ku:"く",ke:"け",ko:"こ",sa:"さ",shi:"し",su:"す",se:"せ",so:"そ",
  ta:"た",chi:"ち",tsu:"つ",te:"て",to:"と",na:"な",ni:"に",nu:"ぬ",ne:"ね",no:"の",ha:"は",hi:"ひ",fu:"ふ",he:"へ",ho:"ほ",
  ma:"ま",mi:"み",mu:"む",me:"め",mo:"も",ya:"や",yu:"ゆ",yo:"よ",ra:"ら",ri:"り",ru:"る",re:"れ",ro:"ろ",wa:"わ",wo:"を",
  ga:"が",gi:"ぎ",gu:"ぐ",ge:"げ",go:"ご",za:"ざ",ji:"じ",zu:"ず",ze:"ぜ",zo:"ぞ",da:"だ",de:"で",do:"ど",
  ba:"ば",bi:"び",bu:"ぶ",be:"べ",bo:"ぼ",pa:"ぱ",pi:"ぴ",pu:"ぷ",pe:"ぺ",po:"ぽ",
  kya:"きゃ",kyu:"きゅ",kyo:"きょ",sha:"しゃ",shu:"しゅ",sho:"しょ",cha:"ちゃ",chu:"ちゅ",cho:"ちょ",nya:"にゃ",nyu:"にゅ",nyo:"にょ",
  hya:"ひゃ",hyu:"ひゅ",hyo:"ひょ",mya:"みゃ",myu:"みゅ",myo:"みょ",rya:"りゃ",ryu:"りゅ",ryo:"りょ",gya:"ぎゃ",gyu:"ぎゅ",gyo:"ぎょ",
  ja:"じゃ",ju:"じゅ",jo:"じょ",bya:"びゃ",byu:"びゅ",byo:"びょ",pya:"ぴゃ",pyu:"ぴゅ",pyo:"ぴょ" };
function romajiToKana(romaji) {
  return String(romaji || "").split(/\s+or\s+|\//).map((part) => {
    let s = part.toLowerCase().replace(/ā/g, "aa").replace(/ī/g, "ii").replace(/ū/g, "uu").replace(/ē/g, "ee").replace(/ō/g, "ou").replace(/-/g, "");
    let out = "";
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "'" || ch === "’" || ch === " ") { i++; continue; }
      if (ch === "n" && (i + 1 >= s.length || !/[aiueoy]/.test(s[i + 1]))) { out += "ん"; i++; continue; }
      if (ch === s[i + 1] && /[bcdfghjkmprstwz]/.test(ch)) { out += "っ"; i++; continue; }
      if (ch === "t" && s.startsWith("tch", i)) { out += "っ"; i++; continue; }
      let hit = false;
      for (const len of [3, 2, 1]) {
        const k = KANA[s.slice(i, i + len)];
        if (k) { out += k; i += len; hit = true; break; }
      }
      if (!hit) return "";
    }
    return out;
  }).filter(Boolean).join(" ");
}

// 和名
const JA_SOURCES = [
  { key: "wpjp", list: "japaneseTraditional", title: "Wikipedia「Traditional colors of Japan」", license: "CC BY-SA", url: "https://en.wikipedia.org/wiki/Traditional_colors_of_Japan" }
];
const ja = [];
const seenJa = new Set();
for (const src of JA_SOURCES) {
  for (const c of lists.lists[src.list]) {
    const h = hex6(c.hex);
    const k = c.name + "|" + h;
    if (!okHex(h) || seenJa.has(k)) continue;
    seenJa.add(k);
    const r = (c.meta && c.meta.romanized) || "";
    ja.push({ n: c.name, h, k: romajiToKana(r), r, e: (c.meta && c.meta["english translation"]) || "", s: src.key });
  }
}

// 日本語版Wikipedia「色名一覧」（wikipedia-ja.tsv：TKのブラウザで表から色コード・名前・別名だけを抜き出したもの）
const WPJA = { key: "wpja", title: "日本語版Wikipedia「色名一覧」「日本の色の一覧」", license: "CC BY-SA 4.0", url: "https://ja.wikipedia.org/wiki/%E8%89%B2%E5%90%8D%E4%B8%80%E8%A6%A7" };
JA_SOURCES.push(WPJA);
const kataToHira = (s) => s.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
const hasKanji = (s) => /[\u3400-\u9fff々]/.test(s);
const isKana = (s) => /^[ぁ-ゖァ-ヺー・]+$/.test(s);
for (const line of readFileSync(join(dirname(fileURLToPath(import.meta.url)), "wikipedia-ja.tsv"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [, hex, name, alt = "", jis = ""] = line.split(/\s*¦\s*/).map((x) => x.trim());
  const h = hex6(hex);
  if (!okHex(h) || !name) continue;
  const alts = alt.split(" / ").map((x) => x.trim()).filter((x) => x && x !== "－");
  const kanji = alts.find((x) => hasKanji(x) && !/[a-z]/i.test(x));
  let n = name, k = "";
  if (/^[ぁ-ゖー・]+$/.test(name) && kanji) { n = kanji.split("・")[0]; k = name.split("・")[0]; }
  else if (isKana(name)) k = kataToHira(name.split("・")[0]);
  const rest = [name].concat(alts).filter((x) => x !== n && x !== k).join(" / ");
  const key = n + "|" + h;
  if (seenJa.has(key)) continue;
  seenJa.add(key);
  ja.push({ n, h, k: kataToHira(k).replace(/・/g, ""), r: "", e: rest, s: WPJA.key, ...(jis === "JIS" ? { j: 1 } : {}) });
}

// 英名：優先順に入れ、同じ名前（大小無視）・同じ色は1つにする
const EN_SOURCES = [
  { key: "css", list: "html", title: "CSS / HTML named colors", license: "MIT", url: "https://github.com/colorjs/color-namer" },
  { key: "xkcd", list: "xkcd", title: "XKCD color survey", license: "CC0", url: "https://xkcd.com/color/rgb/" },
  { key: "wada", list: "sanzoWadaI", title: "和田三造『配色総鑑』Vol. I（英名）", license: "CC0", url: "https://sanzo-wada.dmbk.io/" },
  { key: "werner", list: "werner", title: "Werner's Nomenclature of Colours", license: "CC0", url: "https://www.c82.net/werner/" },
  { key: "ridgway", list: "ridgway", title: "Ridgway's Color Standards and Color Nomenclature (1912)", license: "CC0", url: "https://github.com/davo/Color-Standards-and-Color-Nomenclature" },
  { key: "iscc", list: "nbsIscc", title: "ISCC-NBS Universal Color Language", license: "CC0", url: "https://web.archive.org/web/20121103030619/http://tx4.us/nbs-iscc.htm" },
  { key: "thesaurus", list: "thesaurus", title: "The Color Thesaurus", license: "CC0", url: "https://ingridsnotes.wordpress.com/2014/02/04/the-color-thesaurus/" },
  { key: "ntc", list: "ntc", title: "Name That Color (ntc.js)", license: "MIT", url: "https://github.com/colorjs/color-namer" },
  { key: "cnl", list: null, title: "Color Name List (meodai/color-names)", license: "MIT", url: "https://github.com/meodai/color-names" }
];
const en = [];
const seenEn = new Set();
EN_SOURCES.forEach((src, si) => {
  const rows = src.list ? lists.lists[src.list] : names;
  for (const c of rows) {
    const h = hex6(c.hex);
    const name = String(c.name || "").trim();
    if (!name || !okHex(h)) continue;
    const k = name.toLowerCase() + "|" + h;
    if (seenEn.has(k)) continue;
    seenEn.add(k);
    en.push([name, h, si]);
  }
});

const meta = (sources, extra) => Object.assign({
  generated: "shared/color-names/build/build.mjs",
  packages: { "color-name-lists": listsVer, "color-name-list": namesVer },
  sources: sources.map(({ key, title, license, url }) => ({ key, title, license, url }))
}, extra);

writeFileSync(join(OUT, "colors-ja.json"), JSON.stringify({ meta: meta(JA_SOURCES, { fields: "n=色名, h=色コード, k=読み（wpjp はローマ字から自動変換）, r=ローマ字, e=英訳・別名, s=出典, j=JIS慣用色名の印" }), colors: ja }));
writeFileSync(join(OUT, "colors-en.json"), JSON.stringify({ meta: meta(EN_SOURCES, { fields: "[名前, 色コード, 出典の番号（sources の順）]" }), colors: en }));
console.log("ja", ja.length, "en", en.length);
