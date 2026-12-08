import { frameAsset } from '../../../frames.js';

// ニコニ・コモンズ素材 nc142769「【エフェクト素材】叩きつけ2」をもとに作ったコマ（960×540・27コマ）を並べたシート（frames.webp）から描く
// 作り方：/mnt/project-files/effect-apng-maker/new-assets/13-impact/blunt/ref-bat/slam.py
export default frameAsset({ src: new URL('./frames.webp?v=1', import.meta.url).href, n: 27, cols: 4, fw: 960, fh: 540 });
