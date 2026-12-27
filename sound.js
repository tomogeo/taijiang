// 台江潮戰：音效（真實錄音版）
// 所有聲音剪在同一個 sfx.mp3 裡，下面的表記每一段從第幾秒開始、多長。來源與授權見「錄音來源.txt」。
// 接法：import {play, unlock, setMute, setLevel} from './sound.js'；第一次點畫面時呼叫 unlock()，之後 play(名稱, {pan 左右 -1~1, near 遠近 0~1})
const FILE = new URL('./sfx.mp3', import.meta.url).href, MARK = .05;   // MARK：檔案開頭 0.05 秒處有一個很短的記號，用來校正各家瀏覽器解壓縮後的時間差

// 名稱: [同時最多幾個, 最短間隔(秒), [[開始, 長度], …每個版本]]
const BOOK = {
  cannon:[3,0.08,[[0.1,1.862],[2.082,1.741],[3.943,2.291],[6.353,1.743]]],
  musket:[5,0.05,[[8.217,0.649],[8.986,0.563],[9.669,0.621],[10.410,0.484],[11.014,0.634],[11.768,0.473]]],
  far:[3,0.12,[[12.361,1.37],[13.851,1.365],[15.336,1.383]]],
  throw:[3,0.08,[[16.840,0.522],[17.481,0.519],[18.120,0.253]]],
  fire:[3,0.1,[[18.494,2.785],[21.399,2.114],[23.633,2.884]]],
  hit:[4,0.05,[[26.637,0.465],[27.221,0.569],[27.910,0.463],[28.493,0.419]]],
  splash:[4,0.07,[[29.032,1.232],[30.383,1.161],[31.664,1.061],[32.845,1.209]]],
  wreck:[3,0.1,[[34.174,1.684],[35.978,1.683]]],
  sink:[1,1,[[37.781,3.721]]],
  boom:[1,0.3,[[41.621,2.702]]],
  wall:[3,0.07,[[44.444,1.185],[45.749,0.847],[46.716,0.762],[47.598,1.018]]],
  stun:[3,0.1,[[48.736,0.924],[49.780,0.92]]],
  ground:[2,0.5,[[50.820,2.446],[53.386,2.447]]],
  chain:[2,0.3,[[55.953,1.319],[57.392,1.318]]],
  alarm:[1,1.2,[[58.830,2.557]]],
  fall:[2,0.1,[[61.508,0.348],[61.976,0.386],[62.482,0.394]]],
  flagship:[1,3,[[62.996,5.2]]],
  tideIn:[1,2,[[68.316,4.536]]],
  tideOut:[1,2,[[72.972,4.384]]],
  build:[2,0.15,[[77.476,0.662],[78.258,0.609]]],
  up:[2,0.15,[[78.987,0.861]]],
  coin:[2,0.1,[[79.968,0.564],[80.652,0.66]]],
  sail:[2,0.3,[[81.432,1.641],[83.193,1.652]]],
  tap:[2,0.03,[[84.964,0.14],[85.224,0.14]]],
  drum:[1,0.5,[[85.484,1.874]]],
  gong:[1,0.5,[[87.478,3.691]]],
  lose:[1,2,[[91.289,4.127]]]
};

let bytes = null, sheet = null, shift = 0, C = null, out, muted = false, level = 1;
const getBytes = () => bytes = bytes || fetch(FILE).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(e => { bytes = null; throw e; });
const decode = K => getBytes().then(b => new Promise((ok, no) => { const p = K.decodeAudioData(b.slice(0), ok, no); if (p && p.catch) p.catch(no); }));
async function load() {
  if (sheet) return;
  const K = window.OfflineAudioContext || window.webkitOfflineAudioContext, b = await decode(new K(1, 1, 32000));
  const d = b.getChannelData(0), n = Math.min(d.length, b.sampleRate * .098 | 0); let at = 0, top = 0;
  for (let i = 0; i < n; i++) if (Math.abs(d[i]) > top) { top = Math.abs(d[i]); at = i; }
  shift = top > .2 ? at / b.sampleRate - MARK : 0; sheet = b;
}
export let baked = load().catch(e => console.warn('音效還沒載到，點畫面時再試', e));

// ---------- 播放 ----------
const gain = () => muted ? 0 : .95 * level, live = {}, last = {}, turn = {};
export const audio = () => ({C, out});
export const setMute = m => { muted = m; if (out) out.gain.value = gain(); }, setLevel = v => { level = v; if (out) out.gain.value = gain(); };
export function unlock() {
  if (!C) { const K = window.AudioContext || window.webkitAudioContext; if (!K) return; C = new K(); out = C.createGain(); const cp = C.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; cp.attack.value = .004; cp.release.value = .18; const top = C.createWaveShaper(); top.curve = new Float32Array(1025).map((_, i) => { const x = (i / 512 - 1) * 2, a = Math.abs(x); return Math.sign(x) * (a < .7 ? a : .7 + .28 * Math.tanh((a - .7) / .28)); });   // 最後一關：太大聲時圓滑地壓住，不會破音
    const half = C.createGain(); half.gain.value = .5; out.connect(cp); cp.connect(half); half.connect(top); top.connect(C.destination); out.gain.value = gain(); }
  if (C.state === 'suspended') C.resume();
  if (!sheet && !bytes) baked = load().catch(() => {});
}
// where：{pan 左右 -1 到 1, near 遠近，1 是平常的距離、越大越近}
export function play(name, where) {
  const row = BOOK[name]; if (!C || C.state !== 'running' || !sheet || !row || muted || !level) return false;
  const [most, gap, set] = row, now = C.currentTime, on = live[name] = (live[name] || []).filter(v => v.end > now);
  if (now - (last[name] ?? -9) < gap) return false; last[name] = now;
  if (on.length >= most) { const old = on.shift(); old.g.gain.setTargetAtTime(0, now, .03); }          // 太多一起響時，讓最早的先收掉
  const i = turn[name] = ((turn[name] ?? -1) + 1 + (set.length > 2 && Math.random() < .5 ? 1 : 0)) % set.length, [from, len] = set[i];   // 不連續用同一個版本
  const n = C.createBufferSource(), g = C.createGain(), {pan = 0, near = 1} = where || {}, rate = where ? .94 + Math.random() * .12 : 1; n.buffer = sheet; n.playbackRate.value = rate;
  g.gain.value = Math.min(1.25, Math.max(.35, near)) * (where ? .88 + Math.random() * .2 : 1) / (1 + on.length * .18);
  let node = n; if (where && near < .85) { const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500 + 9000 * near * near; node.connect(f); node = f; }   // 遠的聲音比較悶
  node.connect(g); if (where && C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = Math.max(-.75, Math.min(.75, pan)); g.connect(p); p.connect(out); } else g.connect(out);
  n.start(0, Math.max(0, from + shift - .004), len + .03); on.push({g, end: now + len / rate}); return true;
}
export const NAMES = Object.keys(BOOK);
