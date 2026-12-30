// 旧き印：星と瞳は TK 参考画像 2（石に刻まれ内側が燃える星）、文字の輪は参考画像 1（スタンプ）を展開・解析して筆線で描き起こし
const TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function noise1(r) { const v = Array.from({ length: 257 }, r); return x => { x = ((x % 256) + 256) % 256; const i = x | 0, f = x - i, s = f * f * (3 - 2 * f); return v[i] * (1 - s) + v[i + 1] * s; }; }
const cr = (a, b, c, d, q) => 0.5 * (2 * b + (c - a) * q + (2 * a - 5 * b + 4 * c - d) * q * q + (3 * b - a - 3 * c + d) * q * q * q);
function spline(P, step) { const o = [], at = i => P[Math.max(0, Math.min(P.length - 1, i))]; for (let i = 0; i < P.length - 1; i++) { const n = Math.max(3, Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / step | 0); for (let j = i ? 1 : 0; j <= n; j++) o.push([0, 1].map(m => cr(at(i - 1)[m], at(i)[m], at(i + 1)[m], at(i + 2)[m], j / n))); } return o; }

/* ---- 文字の輪 ---- 展開図の座標 [x 0..2400（上から時計回り）, y（100 が基線）]。2 要素だけの配列は点 */
const GLYPHS = [
  [[8,65],[22,80],[45,90],[70,88],[84,68],[94,78],[98,98],[103,122],[100,165]], [[50,72],[49,88]],
  [[139,24],[140,112]], [[162,43],[162,92],[168,108],[190,110],[218,112]], [[179,43],[180,106]], [[188,108],[198,82],[210,88],[216,110]], [[235,58],[240,85],[238,116]],
  [[291,68],[283,98],[286,130],[302,149],[331,140]],
  [[328,94],[333,112],[352,107],[354,84],[368,65],[381,77]], [[360,106],[384,110],[392,88],[403,66],[413,86],[408,104],[430,99],[448,103],[470,104],[484,92],[477,73],[488,60],[500,72],[499,100]], [[441,55],[442,100]], [[442,104],[440,130],[456,145],[468,174]], [[504,100],[516,125],[517,150],[502,167],[484,170]], [365,138],
  [[556,52],[571,50],[574,76],[557,86],[552,107],[570,110]], [559,8], [574,24],
  [[597,68],[586,95],[583,125],[592,145],[620,148],[652,143],[640,116]], [[639,58],[636,95],[642,111],[665,108],[681,98],[686,52],[703,76],[704,95],[685,97]], [682,8], [699,22],
  [[752,66],[744,92],[742,122],[752,148],[768,159],[792,147]], [[804,60],[796,90],[792,126]], [[806,140],[815,155],[835,158],[847,145]],
  [[852,92],[862,115],[885,118],[925,115],[955,112],[974,95],[970,68],[954,79],[950,104]], [[906,72],[889,60],[873,78],[872,100],[888,114]], [[918,80],[922,112]], [[974,100],[981,130],[974,160],[966,188]], [[1002,50],[1010,80],[1004,110]],
  [[1057,42],[1048,70],[1047,98],[1062,105],[1100,105],[1150,102],[1200,100],[1235,90],[1258,98],[1258,121],[1243,118],[1240,142],[1252,166],[1270,178],[1286,162],[1300,140],[1296,110],[1287,82]], [[1086,102],[1096,70],[1111,46],[1130,53],[1131,75],[1113,96]], [[1148,45],[1153,75],[1148,100]], [[1185,42],[1184,98]], [[1212,58],[1209,98]], [[1044,128],[1055,140],[1069,149]], [1187,126], [1199,146], [1219,6], [1220,26],
  [[1331,108],[1330,82],[1340,54],[1351,80],[1342,107],[1331,108],[1362,108],[1372,85],[1380,58]], [[1369,103],[1376,138],[1395,158],[1418,152],[1431,125],[1428,95],[1420,76]], [1401,36],
  [[1464,75],[1460,100],[1466,114],[1490,112],[1520,114],[1545,115],[1565,108],[1579,92],[1598,70],[1614,82],[1614,104],[1592,115]], [[1502,88],[1502,111]], [[1529,65],[1526,112]], [[1532,132],[1542,156]], [[1570,8],[1572,60],[1569,102]], [[1590,117],[1624,119],[1646,108],[1661,90],[1656,70]], [[1626,8],[1625,42]], [[1622,74],[1624,114]], [1473,34], [1488,34], [1481,8],
  [[1687,78],[1691,95],[1674,108]], [1712,55], [[1655,130],[1657,151],[1676,159],[1700,158],[1722,164],[1742,150],[1745,120],[1734,94]],
  [[1792,35],[1791,80],[1792,136]], [[1819,30],[1814,70],[1813,112],[1822,132],[1850,138],[1890,136],[1922,127],[1926,90],[1922,50]], [[1843,100],[1850,132]], [[1880,78],[1879,132]], [1860,60], [1887,36], [1904,163], [1907,183],
  [[1966,52],[1945,75],[1931,94],[1934,116],[1950,137],[1975,143],[1991,124],[2004,102],[2018,112],[2012,132],[1990,140]], [[2013,130],[2027,150],[2021,186]],
  [[2066,38],[2067,90],[2069,143]], [[2086,128],[2110,126],[2140,122],[2165,118],[2186,108],[2187,60],[2190,15]], [[2119,122],[2130,90],[2145,72],[2159,79],[2146,96],[2141,117]], [[2162,98],[2170,116]], [2142,38], [[2207,68],[2200,95],[2206,130],[2226,147],[2253,132]],
  [[2250,96],[2265,90],[2275,65],[2290,50],[2303,63],[2290,76]], [2288,116], [[2300,92],[2318,82],[2334,100],[2331,135],[2343,157],[2360,145],[2373,115],[2369,90],[2361,74]], [[2333,102],[2327,118],[2317,130]],
];
const RR = 172, KX = TAU * RR / 2400, KY = 0.315;
function ringShapes(map) { // map(x,h) へ写した筆線の多角形。幅はペン先の向き（約 40 度）で太細がつく
  const out = [];
  for (const G of GLYPHS) {
    if (typeof G[0] === 'number') { const s = 3.1, [x, y] = [G[0] * KX, (100 - G[1]) * KY]; out.push([[-s, -.3], [.2, s], [s, .3], [-.2, -s]].map(([a, b]) => map(x + a, y + b))); continue; }
    const C = spline(G.map(([x, y]) => [x * KX, (100 - y) * KY]), 0.8), L = [], R = [], N = C.length - 1;
    C.forEach(([x, y], i) => { const p = C[Math.max(0, i - 2)], q = C[Math.min(N, i + 2)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, th = Math.atan2(dy, dx);
      const e = Math.min(1, 0.45 + i / 5) * Math.min(1, 0.3 + (N - i) / 8), w = (1.35 + 1.45 * Math.abs(Math.sin(th + 0.7))) * e; L.push(map(x - dy / l * w, y + dx / l * w)); R.push(map(x + dy / l * w, y - dx / l * w)); });
    out.push(L.concat(R.reverse()));
  }
  return out;
}
/* ---- 星 ---- 参考画像の画素座標。中心 (362,488)、0.5 倍で u 単位へ。両端 t=先端（尖る）/ g=重なりの切れ目 */
const S0 = 0.52, X = ([x, y]) => [(x - 362) * S0, (y - 488) * S0];
const BARS = [
  [[[312,243],[335,300],[388,368],[442,452]], 't', 'g'], [[[462,490],[505,560],[575,638]], 'g', 't'],
  [[[312,243],[309,310],[291,404]], 't', 'g'], [[[271,436],[246,530],[236,610],[225,712]], 'g', 't'],
  [[[103,437],[200,433],[290,412],[392,410]], 't', 'g'], [[[432,403],[500,400],[597,397]], 'g', 't'],
  [[[103,437],[170,458],[236,492]], 't', 'g'], [[[272,500],[380,552],[480,592],[575,638]], 'g', 't'],
  [[[597,397],[520,432],[455,470],[372,528]], 't', 'g'], [[[350,562],[285,620],[225,712]], 'g', 't']];
const HOT = [[322,300,.8],[383,375,1],[436,447,1.2],[288,404,1.1],[277,432,1.3],[263,470,.9],[186,452,.9],[236,490,.7],[280,498,1],[350,545,1.3],[437,566,1.1],[515,592,.8],[250,632,1.2],[238,575,.6],[470,458,1.1],[535,420,.9],[432,405,.7],[395,410,.8],[500,555,.7]];
function bar([P, a, b], r, n1, W) {
  const C = spline(P.map(X), 1.2), N = C.length - 1, o = r() * 99, L = [], R = []; let len = 0; const D = C.map((c, i) => i ? len += Math.hypot(c[0] - C[i - 1][0], c[1] - C[i - 1][1]) : 0);
  const e = (d, k) => k === 't' ? Math.pow(cl(d / 34), 0.75) : 0.72 + 0.28 * cl(d / 6);
  C.forEach(([x, y], i) => { const p = C[Math.max(0, i - 2)], q = C[Math.min(N, i + 2)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, w = W * e(D[i], a) * e(len - D[i], b);
    const j = s => w * (0.84 + 0.3 * n1(o + s * 40 + D[i] * 0.16)) + (n1(o + s * 70 + D[i] * 0.9) - 0.5) * 1.3 * cl(w / 3); const jl = j(1), jr = j(2); L.push([x - dy / l * jl, y + dx / l * jl]); R.push([x + dy / l * jr, y - dx / l * jr]); });
  return { C, D, len, L, R, poly: L.concat([...R].reverse()), o };
}
// 瞳孔：TK 参考画像のような一筆の炎。うねる先端・ふくらむ腹・とがる下端（中心 (470,445) の画素座標）
const PUPIL = [[431,368],[453,379],[470,398],[475,424],[488,440],[508,454],[508,472],[494,486],[483,498],[476,518],[463,501],[446,490],[433,470],[434,448],[443,428],[449,408],[445,389]];
const path = (c, P) => { P.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); };

/* ---- 動き（2.4 秒） ---- 文字が右から左へ焼きつく → 星を一画ずつ刻む → 閉じた瞼が一本の線で刻まれ、隙間から光が漏れる → 1.0 秒、燃え上がると同時に瞳が見開く → くすぶって消える */
export const ELDER_END = 2.4;
const ORDER = [0, 1, 7, 6, 4, 5, 8, 9, 3, 2], REV = { 7: 1, 6: 1, 3: 1, 2: 1 }; // 一筆書きの順。REV は終点側から描く線
// 色：ember＝残り火の橙／blood＝血の赤（橙や黄の成分を抑え、熱い所ほど明るい赤にする。黒い溝と煙はそのまま）
const TONES = { ember: c => c, blood: c => { const m = c.match(/^rgba?\(([^)]*)\)/); if (!m) return '#160103'; const [r, g, , a = 1] = m[1].split(',').map(Number); if (r < 60) return c; const k = g / 255, q = Math.pow(k, 2.2) * 58; return `rgba(${Math.min(r, 132 + 118 * k) | 0},${2 + q | 0},${8 + q * 0.8 | 0},${a})`; } };
export function prepareElder({ w, h, seed = 1, tone = 'ember' }) {
  const tn = TONES[tone] || TONES.ember;
  const u = h / 540, cx = w / 2, cy = h * 0.51, r = rng(77), n1 = noise1(r);
  const layer = f => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.translate(cx, cy); x.scale(u, u); x.lineJoin = x.lineCap = 'round'; f(x); return c; };
  const glow = (x, b, c, f) => { x.save(); x.shadowBlur = b * u; x.shadowColor = c; f(); x.restore(); };
  const fillP = (x, P, st) => { x.beginPath(); path(x, P); x.fill(); if (st) x.stroke(); };
  const T = ringShapes((x, k) => { const a = -Math.PI / 2 + x / RR; return [Math.cos(a) * (RR + k), Math.sin(a) * (RR + k)]; });
  const ringGlow = layer(x => { x.fillStyle = x.strokeStyle = tn('rgb(226,62,24)'); x.lineWidth = 1.7; glow(x, 9, tn('rgba(255,60,25,.9)'), () => T.forEach(P => fillP(x, P, 1))); });
  const ringBody = layer(x => { x.fillStyle = tn('#120304'); T.forEach(P => fillP(x, P)); });
  const ringHot = layer(x => { x.fillStyle = tn('rgb(255,120,50)'); glow(x, 5, tn('rgba(255,90,30,1)'), () => T.forEach(P => fillP(x, P))); });
  const B = BARS.map(b => bar(b, r, n1, 8)), lid = P => bar([P, 't', 't'], r, n1, 4.6);
  B.push(lid([[270,488],[312,452],[360,434],[418,446]]), lid([[270,488],[318,499],[372,492],[418,446]]));
  const heat = (x, y) => { let k = 0; for (const [a, c, s] of HOT) { const [hx, hy] = X([a, c]); k += s * Math.exp(-((x - hx) ** 2 + (y - hy) ** 2) / 130); } return cl(k, 0, 1.4); };
  const seg = (x, b, off, i0, i1, c, lw) => { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); for (let i = i0; i <= i1; i++) { const q = cl(off + (n1(b.o + off * 9 + i * .12) - .5) * .16), px = b.L[i][0] * (1 - q) + b.R[i][0] * q, py = b.L[i][1] * (1 - q) + b.R[i][1] * q; i > i0 ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); };
  const bars = B.map(b => { const N = b.C.length - 1;
    const g = layer(x => { x.fillStyle = x.strokeStyle = tn('rgb(200,40,16)'); x.lineWidth = 1.5; for (const [bl, c] of [[26, tn('rgba(255,45,15,.75)')], [7, tn('rgba(255,80,30,.9)')]]) glow(x, bl, c, () => fillP(x, b.poly, 1)); });
    const body = layer(x => { x.fillStyle = tn('#1a0504'); fillP(x, b.poly); x.clip();
      for (let k = 0; k < N * 1.5; k++) { const i0 = r() * N | 0, i1 = Math.min(N, i0 + 5 + r() * 22 | 0), q = r(), v = r(); seg(x, b, q, i0, i1, v < .45 ? tn(`rgba(6,1,2,${.4 + r() * .4})`) : v < .85 ? tn(`rgba(${110 + r() * 60 | 0},14,8,${.2 + r() * .35})`) : tn(`rgba(235,70,25,${.25 + r() * .35})`), .35 + r() * .8); } });
    // 残り火は模様の違う 2 枚を交互に強めて、ちらちら燃えて見せる
    const hot = [0, 1].map(v => layer(x => { x.beginPath(); path(x, b.poly); x.clip();
      for (const q of [.03, .97]) for (let i = 0; i < N; i++) { const p = q < .5 ? b.L[i] : b.R[i], k = cl((.25 + heat(...p)) * (0.35 + 1.1 * n1(b.o + v * 57 + q * 30 + i * .22))); if (k < .12) continue; seg(x, b, q, i, i + 1, tn(`rgba(255,${60 + 90 * k | 0},${20 + 40 * k | 0},${k})`), 1 + 2.6 * k); if (k > .6) seg(x, b, q, i, i + 1, tn(`rgba(255,225,165,${(k - .6) * 2})`), .5 + 1.1 * k); }
      x.globalCompositeOperation = 'lighter'; for (const [a, c, s] of HOT) { const [hx, hy] = X([a, c]), R = 13 * s, gr = x.createRadialGradient(hx, hy, 0, hx, hy, R); gr.addColorStop(0, tn(`rgba(255,130,50,${.5 * s})`)); gr.addColorStop(1, tn('rgba(255,40,10,0)')); x.fillStyle = gr; x.fillRect(hx - R, hy - R, 2 * R, 2 * R); } }));
    return { b, g, body, hot }; });
  // 描き終わったあとに使う合成済みの 4 枚
  const merge = f => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); bars.slice(0, 10).forEach(q => x.drawImage(f(q), 0, 0)); return c; };
  const all = { g: merge(q => q.g), body: merge(q => q.body), hot: [merge(q => q.hot[0]), merge(q => q.hot[1])] };
  const r2 = rng(seed * 29 + 21);
  const smoke = Array.from({ length: 26 }, () => ({ x: (r2() - 0.5) * 300, b: 0.6 + r2() * 1.1, life: 0.8 + r2() * 0.5, R: 26 + r2() * 36, up: 120 + r2() * 120 }));
  const embers = Array.from({ length: 46 }, () => ({ a: r2() * TAU, d: 50 + r2() * 150, b: 0.5 + r2() * 1.1, life: 0.5 + r2() * 0.5, up: 40 + r2() * 80, s: 0.8 + r2() * 1.3, g: 100 + r2() * 80 | 0 }));
  return { tn, w, h, u, cx, cy, ringGlow, ringBody, ringHot, bars, all, smoke, embers };
}
const EA = X([270, 488]), EB = X([418, 446]), EM = [(EA[0] + EB[0]) / 2, (EA[1] + EB[1]) / 2], ETH = Math.atan2(EB[1] - EA[1], EB[0] - EA[0]), EL2 = Math.hypot(EB[0] - EA[0], EB[1] - EA[1]);
const T_OPEN = 0.93, D_OPEN = 0.1; // 瞳が見開く時刻と長さ
const CP = X([346, 465]), PS = 0.29;
export function drawElder(ctx, t, st) {
  if (t < 0 || t >= ELDER_END) return;
  const { tn, u, cx, cy, w, h, bars, all } = st, P = (s, d) => cl((t - s) / d), out = 1 - cl((t - (ELDER_END - 0.6)) / 0.6);
  const flare = t < 0.9 ? 0.75 : t < 1.0 ? 0.75 + 0.6 * (t - 0.9) / 0.1 : 1.35 - 0.45 * cl((t - 1.04) / 0.42), flick = 0.92 + 0.08 * Math.sin(t * 37) * Math.sin(t * 23);
  const ga = cl(flare * flick) * out, fl = t > .9 ? cl((flare - 0.9) / 0.45) : 0, mix = 0.5 + 0.5 * Math.sin(t * 11), img = (c, a) => { if (a <= 0) return; ctx.globalAlpha = a; ctx.drawImage(c, 0, 0); };
  ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
  // 焼けたにじみ
  const bk = (1 - Math.pow(1 - cl((t - 0.1) / 0.8), 3)) * out; if (bk > 0) { const g = ctx.createRadialGradient(cx, cy, 40 * u, cx, cy, 235 * u); g.addColorStop(0, tn(`rgba(30,2,4,${.62 * bk})`)); g.addColorStop(.75, tn(`rgba(40,4,6,${.4 * bk})`)); g.addColorStop(1, tn('rgba(40,0,5,0)')); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 235 * u, 0, TAU); ctx.fill(); }
  // 文字の輪：右から左へ。書いた直後は橙に光り、黒く焼け落ちる
  const k = P(0, 0.45), sector = (a0, a1) => { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 300 * u, -Math.PI / 2 - a0, -Math.PI / 2 - a1, true); ctx.closePath(); ctx.clip(); };
  ctx.save(); if (k < 1) sector(-0.005, Math.max(0, k * TAU - 0.005)); img(st.ringGlow, ga); img(st.ringBody, out); ctx.restore();
  for (let i = 0; i < 24; i++) { const age = t - (i / 24) * 0.45, q = age < 0 ? 0 : 1 - cl(age / 0.22), a1 = Math.min((i + 1) / 24, k); if (q <= 0 || a1 <= i / 24) continue; ctx.save(); sector(i / 24 * TAU - 0.005, a1 * TAU - 0.005); img(st.ringHot, q * .95); ctx.restore(); }
  if (fl > 0) img(st.ringHot, fl * .4 * out);
  // 星と瞼
  const prog = i => P(0.28 + ORDER.indexOf(i) * 0.036, 0.055);
  if (t >= 0.9) { img(all.g, ga); img(all.body, out); img(all.hot[0], ga * (0.45 + 0.55 * mix)); img(all.hot[1], ga * (1 - 0.55 * mix)); }
  else for (const f of ['g', 'body', 'hot']) bars.slice(0, 10).forEach((q, i) => { const kk = prog(i); if (kk <= 0) return; ctx.save();
    if (kk < 1) { const C = q.b.C, N = C.length - 1, rev = REV[i], j = Math.round((rev ? 1 - kk : kk) * N), a = C[Math.max(0, j - 2)], b = C[Math.min(N, j + 2)], th = Math.atan2(b[1] - a[1], b[0] - a[0]) + (rev ? Math.PI : 0); ctx.translate(cx + C[j][0] * u, cy + C[j][1] * u); ctx.rotate(th); ctx.beginPath(); ctx.rect(-2 * w, -w, 2 * w, 2 * w); ctx.clip(); ctx.setTransform(1, 0, 0, 1, 0, 0); }
    if (f === 'hot') { const fresh = 1 - cl((t - (0.335 + ORDER.indexOf(i) * 0.036)) / .2); img(q.hot[0], cl(ga + fresh)); img(q.hot[1], cl(ga * .7 + fresh)); } else img(q[f], f === 'g' ? ga : out); ctx.restore(); });
  if (fl > 0) { ctx.globalCompositeOperation = 'lighter'; img(all.hot[0], fl * .8 * out); img(all.g, fl * .22 * out); ctx.globalCompositeOperation = 'source-over'; }
  // 瞳：閉じた瞼を一本の線として刻み、燃え上がる瞬間に見開く（瞼は目の軸に垂直な方向へ伸縮。少し行き過ぎて戻る）
  const cut = P(0.64, 0.14), op = cl((t - T_OPEN) / D_OPEN), back = op <= 0 ? 0 : 1 + 2.4 * Math.pow(op - 1, 3) + 1.4 * Math.pow(op - 1, 2);
  const leak = op > 0 ? 0 : cl((t - 0.76) / 0.16), burst = op > 0 ? 1 - cl((t - T_OPEN - 0.05) / 0.4) : 0;
  if (cut > 0) {
    ctx.save(); ctx.translate(cx + EM[0] * u, cy + EM[1] * u); ctx.rotate(ETH); const half = EL2 / 2 * u;
    if (op > 0) { // 見開いた瞳の奥の光：黒い瞳孔を逆光で浮かせる
      const H1 = 34 * u * back; ctx.beginPath(); ctx.moveTo(-half, 0); ctx.quadraticCurveTo(-4 * u, -H1, half, 0); ctx.quadraticCurveTo(4 * u, H1, -half, 0); ctx.globalAlpha = (0.38 + 0.62 * burst) * out; const g = ctx.createRadialGradient(0, 0, 2 * u, 0, 0, half); g.addColorStop(0, tn(`rgb(255,${130 + 100 * burst | 0},${50 + 110 * burst | 0})`)); g.addColorStop(.6, tn(`rgb(${225 + 30 * burst | 0},${60 + 70 * burst | 0},20)`)); g.addColorStop(1, tn('rgb(150,20,8)')); ctx.fillStyle = g; ctx.fill(); }
    ctx.beginPath(); if (cut < 1) { ctx.rect(-half - 40 * u, -h, (half * 2 + 40 * u) * cut + 0.01, 2 * h); ctx.clip(); }
    if (op < .3) { ctx.globalAlpha = (1 - op / .3) * out; ctx.fillStyle = tn('#1a0504'); ctx.strokeStyle = tn('rgb(225,70,28)'); ctx.lineWidth = 1.6 * u; ctx.shadowBlur = 8 * u; ctx.shadowColor = tn('rgba(255,70,25,.9)'); ctx.save(); ctx.beginPath(); ctx.moveTo(-half, 0); ctx.quadraticCurveTo(0, -8 * u, half, 0); ctx.quadraticCurveTo(0, 8 * u, -half, 0); ctx.stroke(); ctx.shadowBlur = 0; ctx.fill(); ctx.restore(); ctx.shadowBlur = 0; }
    ctx.scale(1, op > 0 ? 0.2 + 0.8 * back : 0.2 + 0.05 * leak * Math.sin(t * 60)); ctx.rotate(-ETH); ctx.translate(-cx - EM[0] * u, -cy - EM[1] * u);
    for (const q of bars.slice(10)) { img(q.g, ga * 0.7); } for (const q of bars.slice(10)) { img(q.body, out); img(q.hot[0], cl(ga * (.45 + .55 * mix) + leak)); img(q.hot[1], ga * (1 - .55 * mix)); }
    ctx.restore();
    // 閉じた瞼の隙間から漏れる光
    const lk = leak + (op > 0 ? cl(1 - op / .4) : 0) * 0.6; if (lk > 0) { ctx.save(); ctx.translate(cx + EM[0] * u, cy + EM[1] * u); ctx.rotate(ETH); ctx.globalAlpha = cl(lk) * out; ctx.shadowBlur = 14 * u; ctx.shadowColor = tn('rgba(255,110,30,1)'); ctx.fillStyle = tn('rgb(255,205,130)'); const L = half * .86 * cl(lk + .2), k2 = 1.6 * u * lk; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.quadraticCurveTo(0, -k2 * 2, L, 0); ctx.quadraticCurveTo(0, k2 * 2, -L, 0); ctx.fill(); ctx.restore(); }
  }
  // 瞳孔：黒い一筆の炎。見開くと同時に細い縦線から広がり、先端だけがゆらぐ
  if (op > 0) {
    const sy = back, sx = 0.25 + 0.75 * Math.min(1, Math.pow(cl((t - T_OPEN) / 0.2), 0.7));
    const Q = PUPIL.map(([x, y]) => { const f = Math.pow(cl((470 - y) / 102), 1.5); return [cx + (CP[0] + ((x - 470) * sx + Math.sin(t * 10 + y * .03) * 8 * f) * PS) * u, cy + (CP[1] + (y - 446) * sy * PS) * u]; }), C = spline([...Q, Q[0]], 0.7 * u);
    ctx.beginPath(); path(ctx, C); ctx.globalAlpha = out; ctx.fillStyle = ctx.strokeStyle = tn(`rgb(255,${120 + 80 * burst | 0},${45 + 70 * burst | 0})`); ctx.lineWidth = (2 + 1.6 * burst) * u; ctx.shadowBlur = (9 + 9 * burst) * u; ctx.shadowColor = tn('rgba(255,80,25,1)'); ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = tn('#1a0504'); ctx.fill(); }
  ctx.globalAlpha = 1;
  for (const s of st.smoke) { const a = t - s.b; if (a < 0 || a > s.life) continue; const q = a / s.life, x = cx + s.x * u, y = cy - (40 + s.up * (1 - Math.pow(1 - q, 3))) * u, R = s.R * u * (1 + q), g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, tn(`rgba(40,30,35,${0.2 * Math.sin(q * Math.PI) * out})`)); g.addColorStop(1, tn('rgba(40,30,35,0)')); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); }
  for (const e of st.embers) { const a = t - e.b; if (a < 0 || a > e.life) continue; const q = a / e.life; ctx.fillStyle = tn(`rgba(255,${e.g},50,${(1 - q) * out})`); ctx.beginPath(); ctx.arc(cx + Math.cos(e.a) * e.d * u, cy + Math.sin(e.a) * e.d * u - e.up * q * u, e.s * u, 0, TAU); ctx.fill(); }
  ctx.restore();
}
