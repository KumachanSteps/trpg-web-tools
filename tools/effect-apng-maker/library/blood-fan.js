// 命中点から上へ向けて、扇状（左上・真上・右上）に血が飛び散る（TK 2026-12-14、斧の振り下ろしの血しぶき）
// 血の絵は「血しぶき（下の隅から斜め）」と同じ EX の写真の血（core / all）。向きごとに引きのばして重ね、
// いちばん遠い飛沫が画面の枠の内側で止まるように長さを決める。命中点より下（地面の中）へは飛ばさない。
import { loadEx } from './ex-bridge.js';
import { clamp, smooth } from './kit.js';

const CX = 255, CY = 300, SZ = 540;
const easeOut = (x, p = 2.6) => 1 - Math.pow(1 - clamp(x), p);
function makeCanvas(w, h) { return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); }
function loadImage(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('blood image failed')); im.src = src; }); }

// 向き（上を 0、右を正、度）・幅・長さの割合・遅れ（秒）・左右反転
const LANES = [
  { aim: -58, across: 0.5, len: 0.85, d: 0.03, flip: true },
  { aim: 30, across: 0.55, len: 0.9, d: 0.015, flip: false },
  { aim: -28, across: 0.55, len: 0.95, d: 0.01, flip: false },
  { aim: 56, across: 0.5, len: 0.85, d: 0.035, flip: true },
  { aim: 2, across: 0.7, len: 1.0, d: 0, flip: false }
];

// 控えめ（TK 2026-12-14：斧のモーションに対して派手すぎない量）
export const LANES_SUBTLE = [
  { aim: -36, across: 0.42, len: 0.8, d: 0.02, flip: true, a: 0.85 },
  { aim: 34, across: 0.42, len: 0.8, d: 0.03, flip: false, a: 0.85 },
  { aim: 0, across: 0.55, len: 1.0, d: 0, flip: false }
];

export async function prepareBloodFan() {
  await loadEx();
  const D = window.TextApngVampireBloodData;
  const [all, core] = await Promise.all([loadImage(D.all), loadImage(D.core)]);
  return { all, core, tmp: makeCanvas(SZ, SZ) };
}

// sec：血が出はじめてからの秒数（約 2 秒で消える）。ox, oy：命中点（px）。margin：枠からの余白（px）
export function drawBloodFan(ctx, sec, st, { W, H, ox, oy, margin = 14, size = 1, lanes = LANES, lenMul = 1, alpha = 1 }) {
  const u = H / 540, T = 2.0;
  const fade = 1 - smooth((sec / T - 0.65) / 0.35);
  if (sec <= 0 || fade <= 0.003) return;
  const k = 1.35 * u * size;
  const tc = st.tmp.getContext('2d');
  for (const L of lanes) {
    const t = (sec - L.d) / T; if (t <= 0) continue;
    const ang = L.aim * Math.PI / 180, dx = Math.sin(ang), dy = -Math.cos(ang);
    // 命中点からその向きで枠（余白つき）に当たるまでの距離
    const toTop = dy < 0 ? (oy - margin * u) / -dy : 1e9;
    const toSide = dx > 0 ? (W - margin * u - ox) / dx : dx < 0 ? (ox - margin * u) / -dx : 1e9;
    const reachPx = Math.min(toTop, toSide) * L.len * lenMul;
    // 写真の血のいちばん遠い飛沫は中心から約 330px。中心を 0.18 だけ前へずらすぶんを差し引く
    const along = reachPx * 0.82 / (330 * k), across = L.across;
    const layers = [
      { im: st.all, R: 470 * easeOut((t - 0.03) / 0.3, 3), a: smooth((t - 0.04) / 0.12), s: 0.82 + 0.18 * easeOut((t - 0.04) / 0.4), blur: 0 },
      { im: st.core, R: 240 * easeOut(t / 0.18, 3), a: smooth(t / 0.06), s: 0.7 + 0.3 * easeOut(t / 0.3), blur: 5 * (1 - easeOut(t / 0.25)) }
    ];
    for (const l of layers) {
      if (l.R <= 0.5 || l.a <= 0.003) continue;
      tc.setTransform(1, 0, 0, 1, 0, 0); tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, SZ, SZ);
      tc.filter = l.blur > 0.3 ? `blur(${l.blur}px)` : 'none';
      tc.setTransform(l.s, 0, 0, l.s, CX - l.s * CX, CY - l.s * CY); tc.drawImage(l.im, 0, 0);
      tc.setTransform(1, 0, 0, 1, 0, 0); tc.filter = 'none';
      const SOFT = 60, g = tc.createRadialGradient(CX, CY, 0, CX, CY, l.R), edge = (l.R - SOFT) / l.R;
      if (edge > 0) { g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(edge, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); }
      else { g.addColorStop(0, `rgba(0,0,0,${clamp(l.R / SOFT)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); }
      tc.globalCompositeOperation = 'destination-in'; tc.fillStyle = g; tc.fillRect(0, 0, SZ, SZ); tc.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, oy + 16 * u); ctx.clip();
      ctx.globalAlpha *= l.a * fade * alpha * (L.a ?? 1);
      ctx.translate(ox + dx * reachPx * 0.18, oy + dy * reachPx * 0.18);
      ctx.rotate(ang);
      ctx.scale(across * k * (L.flip ? -1 : 1), along * k);
      ctx.rotate(-0.6);
      ctx.drawImage(st.tmp, -CX, -CY);
      ctx.restore();
    }
  }
}
