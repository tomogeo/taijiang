// 台江潮戰：配樂。全部即時合成，沒有聲音檔。
// 用法：const music = makeMusic(audioContext, 輸出節點); music.scene('home'); music.near(0～1 敵船多近); music.tide(0～1 潮位)
//
// 荷蘭這邊：〈Merck toch hoe sterck〉，1626 年 Valerius《Nederlandtsche Gedenck-clanck》，用的是〈What if a day〉的調。
//           守住時用同一本歌集的〈Wilt heden nu treden〉。兩首都是公有領域，伴奏是另外編的。
// 荷蘭鼓：  八拍裡前五拍打、後三拍停（Arbeau 1588 年記的行軍鼓，法國的紀錄，當示意）。
// 鄭軍這邊：嗩吶和鑼鼓樂句是為遊戲新寫的，不是傳統曲牌。鑼鼓刻意落在荷蘭鼓停的那三拍，像兩邊在對打。

const RATE = 32000;
const hz = n => 440 * 2 ** ((n - 69) / 12);
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- 譜 ----------
const STEP = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
// 'G4 1' = 音名 八度 拍數；b 降、# 升；- 是休止
const tune = text => text.trim().split(/\s*,\s*/).map(s => { const [name, beats] = s.split(' '), m = name.match(/^([A-G])([b#]?)(\d)$/); return {n: m ? STEP[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) + 12 * (+m[3] + 1) : 0, d: +beats}; });

const SONG = {
  A: 'G4 1,F#4 .5,G4 .5,A4 1,G4 .5,A4 .5, Bb4 1,C5 .5,Bb4 .5,A4 2, Bb4 1,A4 .5,Bb4 .5,C5 1,Bb4 .5,C5 .5, D5 1.5,D5 .5,C5 1,Bb4 1, A4 2,G4 2',
  B: 'D5 1,D5 1,C5 1,C5 1, Bb4 1,Bb4 1,A4 2, Bb4 1,C5 1,D5 1,F5 1, E5 2,D5 2',
  C: 'Bb4 1,C5 1,D5 2, A4 1,Bb4 1,C5 2, G4 1,A4 1,Bb4 1,C5 .5,Bb4 .5, A4 2,G4 2'
};
const HARMONY = {A: 'Gm D Gm D Gm F Bb Gm D Gm', B: 'Bb F Gm D Gm Bb A D', C: 'Gm Bb F F Gm Gm D Gm'};   // 每個和弦兩拍
const SUONA = {
  A: 'D5 1.5,C5 .5,D5 2, F5 1,D5 .5,C5 .5,D5 2, G5 1.5,F5 .5,F5 1,C5 1, D5 1,F5 1,D5 .5,C5 .5,Bb4 1, A4 1,D5 1,G4 2',
  B: 'F5 1.5,D5 .5,C5 1,F5 1, G5 1,F5 .5,D5 .5,D5 2, Bb4 .5,C5 .5,D5 1,F5 1,G5 1, A5 2,D5 2',
  C: 'G5 1,F5 .5,G5 .5,F5 1,D5 1, C5 1,F5 1,C5 2, D5 .5,F5 .5,D5 .5,C5 .5,Bb4 1,C5 1, D5 1,A4 1,G4 2'
};
const VICTORY = 'D5 1, D5 1.5,E5 .5,D5 1, B4 1.5,C5 .5,D5 1, C5 1.5,B4 .5,A4 1, B4 1,G4 1,D5 1, D5 1.5,E5 .5,F#5 1, G5 1.5,A5 .5,F#5 1, E5 1.5,D5 .5,E5 1, D5 2,D5 1, D5 1.5,E5 .5,F#5 1, G5 2,D5 1, D5 1.5,E5 .5,C5 .5,D5 .5, B4 1,G4 1,C5 1, C5 1.5,D5 .5,E5 .5,C5 .5, D5 1.5,C5 .5,B4 1, C5 1,A4 2, G4 2';
const VICTORY_CHORDS = 'G G D G D Em A D D G Am G C G D G';                                                 // 每小節一個

const chord = name => { const m = name.match(/^([A-G])([b#]?)(m?)$/), r = STEP[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0); return {bass: 36 + r + (r < 2 ? 12 : 0), tones: [0, m[3] ? 3 : 4, 7].map(i => { let n = 48 + r + i; while (n < 55) n += 12; while (n > 66) n -= 12; return n; }).sort((a, b) => a - b)}; };

// ---------- 編曲：每個場面先排成一張事件表 ----------
const ORDER = [['A', 0], ['A', 1], ['B', 0], ['B', 1], ['C', 0], ['C', 1]];                               // 每段唱兩次，第二次換花樣
function sheet(build) { const list = []; const add = (t, layer, kind, more) => list.push({t, layer, kind, v: .8, ...more}); const length = build(add); list.sort((a, b) => a.t - b.t); return {list, length}; }
function melody(add, layer, kind, notes, t, {up = 0, v = .8, grace = false} = {}) {
  for (const {n, d} of notes) {
    if (n) { if (grace && d >= 2) { add(t, layer, kind, {n: n + up, d: .5, v}); add(t + .5, layer, kind, {n: n + up + (n % 12 === 9 || n % 12 === 2 ? 1 : 2), d: .25, v: v * .7}); add(t + .75, layer, kind, {n: n + up, d: d - .75, v: v * .85}); } else add(t, layer, kind, {n: n + up, d, v}); }
    t += d;
  }
  return t;
}
function comp(add, style, names, t, each) {
  for (const name of names.split(' ')) {
    const {bass, tones} = chord(name), [a, b, c] = tones;
    if (style === 'slow') { add(t, 'lute', 'pluck', {n: bass, d: 2, v: .62}); [[.5, b], [1, c], [1.5, b]].forEach(([o, n]) => add(t + o, 'lute', 'pluck', {n, d: 1, v: .3})); }
    if (style === 'light') { add(t, 'lute', 'pluck', {n: bass, d: 2, v: .6}); tones.forEach((n, i) => add(t + 1 + i * .03, 'lute', 'pluck', {n, d: .9, v: .3})); }
    if (style === 'drive') { add(t, 'lute', 'pluck', {n: bass, d: 1, v: .85}); for (const [o, v] of [[.5, .34], [1, .52], [1.5, .34]]) tones.forEach((n, i) => add(t + o + i * .02, 'lute', 'pluck', {n, d: .5, v})); }
    if (style === 'waltz') { add(t, 'lute', 'pluck', {n: bass, d: 2, v: .75}); for (const o of [1, 2]) tones.forEach((n, i) => add(t + o + i * .03, 'lute', 'pluck', {n, d: 1, v: .38})); }
    add(t, 'viol', 'bow', {n: bass + 12, d: each, v: .6}); add(t, 'viol', 'bow', {n: c, d: each, v: .35});
    t += each;
  }
}
const MARCH = [[1, 2, 4, 4], [1, 4, 2, 4], [2, 1, 4, 4], [2, 4, 1, 4]];                                     // 前四拍各打幾下，第五拍雙棒
function march(add, t, k, v = .8) {
  MARCH[k % 4].forEach((hits, beat) => { for (let i = 0; i < hits; i++) add(t + beat + i / hits, 'side', 'side', {v: v * (i ? .5 : .85)}); });
  add(t + 3.95, 'side', 'side', {v: v * .5}); add(t + 4, 'side', 'side', {v});
}
function answer(add, t, k, full) {                                                                          // 鄭軍鑼鼓：補在荷蘭鼓停下的三拍
  add(t, 'drum', 'big', {v: .6});
  [[5, 1], [5.5, .6], [6, .9], [6.5, .6], [7, 1], [7.5, .75], [7.75, .6]].forEach(([o, v]) => add(t + o, 'drum', 'big', {v}));
  add(t, 'gong', 'gong', {v: .75}); [[5, 1]].forEach(([o, v]) => add(t + o, 'gong', 'gong', {v}));
  [2, 6, 7].forEach(o => add(t + o, 'gong', 'small', {v: .6})); [1, 3, 5.5, 6.5, 7.5].forEach(o => add(t + o, 'gong', 'cym', {v: o > 5 ? .7 : .35}));
  if (full) { for (let o = 1; o < 5; o += .5) add(t + o, 'drum', 'big', {v: o % 1 ? .4 : .65}); if (k % 2) for (let i = 0; i < 12; i++) add(t + 5 + i / 4, 'gong', 'cym', {v: .3 + i * .04}); }
}
function war(full) {
  return sheet(add => {
    let t = 0;
    for (const [s, again] of ORDER) {
      const notes = tune(SONG[s]);
      if (again) { melody(add, 'suona', 'reed', tune(SUONA[s]), t, {v: .8}); melody(add, 'echo', 'pluck', notes, t, {v: .85}); }   // 敵人還遠，嗩吶沒出來時，由魯特琴接手
      else melody(add, 'fife', 'pipe', notes, t, {up: 12, v: .75});
      comp(add, 'drive', HARMONY[s], t, 2);
      t += notes.reduce((sum, e) => sum + e.d, 0);
    }
    for (let k = 0; k * 8 < t; k++) { march(add, k * 8, k); answer(add, k * 8, k, full); }
    return t;
  });
}
const calm = (style, grace) => sheet(add => { let t = 0; for (const [s, again] of ORDER) { comp(add, style, HARMONY[s], t, 2); t = melody(add, 'lute', 'pluck', tune(SONG[s]), t, {v: .9, grace: grace && again}); } return t; });

const LEVELS = {lute: .9, echo: 0, viol: .5, fife: 0, side: 0, drum: 0, gong: 0, suona: 0};
const SCENES = {
  home: {bpm: 66, make: () => calm('slow', true), mix: {viol: .2}, sea: 1, gulls: 1, loud: 1.25},
  prep: {bpm: 88, make: () => calm('light', false), mix: {lute: .85, viol: .28}, sea: .7, gulls: .7, loud: 1},
  fight: {bpm: 108, make: () => war(false), mix: {fife: .38, side: 1.6, viol: .32}, sea: .35, gulls: 0, loud: 1, live: true},
  boss: {bpm: 126, make: () => war(true), mix: {fife: .38, side: 1.6, viol: .38}, sea: .3, gulls: 0, loud: 1.05, live: true, least: .85},
  win: {bpm: 104, mix: {fife: .36, side: .75, viol: .32}, sea: .5, gulls: .6, loud: 1.1, make: () => sheet(add => {
    const notes = tune(VICTORY); add(0, 'gong', 'gong', {v: .5});
    for (const [from, solo] of [[0, 0], [48, 1]]) {
      melody(add, solo ? 'lute' : 'fife', solo ? 'pluck' : 'pipe', notes, from + 2, {up: solo ? 0 : 12, v: solo ? .95 : .75});
      if (!solo) melody(add, 'lute', 'pluck', notes, from + 2, {v: .6});
      comp(add, 'waltz', VICTORY_CHORDS, from + 3, 3);
      if (!solo) for (let b = 0; b < 16; b++) { add(from + 3 + b * 3, 'side', 'side', {v: .8}); [1, 1.5, 2, 2.25, 2.5, 2.75].forEach((o, i) => { if (i < 3 || b % 4 === 3) add(from + 3 + b * 3 + o, 'side', 'side', {v: .35}); }); }
    }
    return 102;
  })},
  lose: {bpm: 54, mix: {side: .6, drum: .5, viol: .28}, sea: 1.1, gulls: 0, loud: 1.1, make: () => sheet(add => {
    for (const from of [0, 20]) { melody(add, 'lute', 'pluck', tune(SONG.C), from, {up: -12, v: .85}); comp(add, 'none', HARMONY.C, from, 2); }
    for (let t = 0; t < 40; t += 4) { add(t, 'drum', 'big', {v: .55}); add(t + 2, 'side', 'side', {v: .35}); add(t + 2.5, 'side', 'side', {v: .22}); }
    return 40;
  })}
};

export function makeMusic(C, dest) {
  // ---------- 樂器：先算成短聲音，播放時就很省 ----------
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 1073741823.5 - 1;
  const sound = (seconds, fill) => { const b = C.createBuffer(1, Math.floor(seconds * RATE), RATE); fill(b.getChannelData(0)); return b; };
  const level = (d, peak = .9) => { let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); for (let i = 0; i < d.length; i++) d[i] *= peak / m; };
  // 撥弦（Karplus-Strong）：兩條弦差一點點音高，像魯特琴的雙弦
  function string(d, f, gain) {
    const P = RATE / f - .5, M = Math.floor(P - .2), part = P - M, c = (1 - part) / (1 + part), line = new Float32Array(M), hold = .9965 - Math.max(0, f - 200) * 3e-6;
    let lp = 0; for (let i = 0; i < M; i++) { lp += (rnd() - lp) * .55; line[i] = lp; }
    const pick = Math.max(1, Math.floor(M * .17)), src = line.slice(); for (let i = 0; i < M; i++) line[i] = src[i] - src[(i + pick) % M] * .8;
    let last = 0, x1 = 0, y1 = 0, k = 0;
    for (let i = 0; i < d.length; i++) { const x = line[k], s = hold * .5 * (x + last); last = x; const y = c * s + x1 - c * y1; x1 = s; y1 = y; line[k] = y; d[i] += x * gain; if (++k === M) k = 0; }
  }
  const lutes = new Map();
  for (let n = 38; n <= 83; n += 3) lutes.set(n, sound(2.6, d => { string(d, hz(n) * 1.0009, .6); string(d, hz(n) * .9991, .5); level(d); const fade = RATE * .25; for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade; }));
  const hit = {
    side: sound(.3, d => { let lp = 0, p = 0; for (let i = 0; i < d.length; i++) { const t = i / RATE, x = rnd(); lp += (x - lp) * .35; p += (150 + 70 * Math.exp(-t * 60)) / RATE; d[i] = .75 * Math.sin(p * 6.283) * Math.exp(-t * 26) + (x - lp) * .5 * Math.exp(-t * 20) + lp * .5 * Math.exp(-t * 34); } level(d); }),
    big: sound(1.1, d => { let lp = 0, p = 0; for (let i = 0; i < d.length; i++) { const t = i / RATE; lp += (rnd() - lp) * .12; p += (72 + 42 * Math.exp(-t * 26)) / RATE; d[i] = Math.sin(p * 6.283) * Math.exp(-t * 5.2) + .5 * Math.sin(p * 6.283 * 1.59) * Math.exp(-t * 9) + .5 * Math.sin(p * 6.283 * 2.7) * Math.exp(-t * 13) + .34 * Math.sin(p * 6.283 * 4.6) * Math.exp(-t * 20) + lp * 4 * Math.exp(-t * 36); } level(d); }),
    // 大鑼敲下去音高往下滑約三個半音，小鑼往上滑約兩個半音
    gong: sound(3.4, d => { const parts = [[1, 1, 1.1], [1.47, .7, 1.4], [2.03, .62, 1.7], [2.61, .5, 2.1], [3.18, .42, 2.5], [4.07, .34, 3], [5.23, .26, 3.8], [6.71, .18, 4.6]].map(p => [...p, 0]); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / RATE, f = 178 * 2 ** (3 / 12 * Math.exp(-t * 3.2)); let s = 0; for (const q of parts) { q[3] += f * q[0] / RATE; s += q[1] * Math.sin(q[3] * 6.283) * Math.exp(-t * q[2]) * (1 - .6 * Math.exp(-t * 40 / q[0])); } lp += (rnd() - lp) * .3; d[i] = s + lp * 1.2 * Math.exp(-t * 22); } level(d); const fade = RATE * .4; for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade; }),
    small: sound(.9, d => { const parts = [[1, 1, 5], [1.52, .55, 7], [2.31, .5, 9], [3.24, .35, 12], [4.4, .25, 15]].map(p => [...p, 0]); for (let i = 0; i < d.length; i++) { const t = i / RATE, f = 392 * 2 ** (2 / 12 * (1 - Math.exp(-t * 9))); let s = 0; for (const q of parts) { q[3] += f * q[0] / RATE; s += q[1] * Math.sin(q[3] * 6.283) * Math.exp(-t * q[2]); } d[i] = s + rnd() * .3 * Math.exp(-t * 60); } level(d); }),
    cym: sound(.5, d => { const f = [2110, 2893, 3517, 4231, 5477, 6733], p = f.map(() => 0); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / RATE; let s = 0; f.forEach((h, j) => { p[j] = (p[j] + h / RATE) % 1; s += p[j] < .5 ? 1 : -1; }); const x = rnd(); lp += (x - lp) * .4; d[i] = (s * .1 + (x - lp)) * Math.exp(-t * 11); } level(d); }),
    gull: sound(2.4, d => { [[0, .42, 1], [.55, .3, .8], [.95, .26, .7], [1.3, .24, .6], [1.62, .22, .45]].forEach(([at, len, v]) => { let p = 0; for (let i = 0; i < len * RATE; i++) { const u = i / (len * RATE), f = 1050 + 900 * Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 1.4 - 250 * u; p += f / RATE; const s = Math.sin(p * 6.283) + .45 * Math.sin(p * 12.566) + .22 * Math.sin(p * 18.85); d[Math.floor(at * RATE) + i] += s * v * Math.sin(Math.PI * u) ** .7; } }); level(d); }),
    // 海浪：一波一波，十六秒接回頭
    sea: sound(16, d => { const n = d.length; let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / n, swell = .32 + .42 * (.5 - .5 * Math.cos(6.283 * 2 * t)) ** 2 + .3 * (.5 - .5 * Math.cos(6.283 * (3 * t + .3))) ** 3, x = rnd(); a += (x - a) * (.05 + .16 * swell); b += (a - b) * .5; d[i] = b * swell; } const m = RATE * .5; for (let i = 0; i < m; i++) d[i] = d[i] * i / m + d[n - m + i] * (1 - i / m); level(d); })
  };
  hit.sea.loopTail = .5;

  // ---------- 接線 ----------
  const G = (v, to) => { const g = C.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const F = (type, f, q, gain, to) => { const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; if (gain) b.gain.value = gain; b.connect(to); return b; };
  const trim = G(.6, dest), master = G(1, trim), glue = C.createDynamicsCompressor(); glue.threshold.value = -16; glue.ratio.value = 3; glue.attack.value = .01; glue.release.value = .25; glue.connect(master);
  const hall = C.createConvolver(); hall.normalize = true; hall.buffer = (() => { const n = Math.floor(C.sampleRate * 1.5), b = C.createBuffer(2, n, C.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { lp += (rnd() - lp) * (.5 - .35 * i / n); d[i] = lp * (1 - i / n) ** 2.6; } } return b; })(); hall.connect(G(.9, glue));
  const seaGain = G(0, master), seaTone = F('lowpass', 1200, .4, 0, seaGain); let seaNode = null;

  const ROOM = {lute: .3, echo: .3, viol: .35, fife: .4, side: .22, drum: .2, gong: .25, suona: .4}, PAN = {lute: 0, echo: .1, viol: -.1, fife: -.25, side: -.3, drum: .3, gong: .35, suona: .3};
  let now = null, timer = 0, near = 0, tide = 1, gullAt = 0;
  const sheets = {};
  function stage(name) {
    const sc = SCENES[name], out = G(sc.loud, glue), wet = G(sc.loud, hall), bus = {}, into = {};
    for (const k in LEVELS) {
      const g = G(0), base = sc.mix[k] ?? LEVELS[k]; bus[k] = {g, base};
      if (C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = PAN[k]; g.connect(p); p.connect(out); } else g.connect(out);
      g.connect(G(ROOM[k], wet));
      into[k] = g;
      if (k === 'suona') { const mix = G(1, g); into[k] = G(1); into[k].connect(F('bandpass', 1050, 1.1, 0, G(1.5, mix))); into[k].connect(F('bandpass', 2700, 1.6, 0, G(1.3, mix))); into[k].connect(F('highpass', 500, .5, 0, G(.16, mix))); }
      if (k === 'fife') into[k] = F('lowpass', 5200, .5, 0, g);
      if (k === 'viol') into[k] = F('lowpass', 900, .5, 0, g);
      if (k === 'lute' || k === 'echo') into[k] = F('peaking', 230, .8, 3.5, F('highshelf', 3600, 0, -5, g));
    }
    return {name, sc, out, wet, bus, into};
  }
  // 每一層多大聲：看敵船多近、潮水多高
  function targets(st) {
    const x = Math.max(near, st.sc.least || 0), r = {};
    for (const k in st.bus) r[k] = st.bus[k].base;
    if (st.sc.live) { r.drum = .9 * ease(.02, .4, x); r.gong = .75 * ease(.25, .65, x); r.suona = .3 * ease(.45, .75, x); r.echo = .95 * (1 - ease(.4, .7, x)); r.lute = .75 - .15 * x; r.fife *= 1 - .15 * x; }
    if (st.name === "win") r.gong = .3;
    r.viol *= .25 + .75 * tide;                                                                             // 退潮：低音退掉，音樂變薄
    return r;
  }
  function mix(quick) { const t = C.currentTime, k = quick ? .01 : .5; if (now) { const r = targets(now); for (const n in r) now.bus[n].g.gain.setTargetAtTime(now.bus[n].now = r[n], t, k); seaGain.gain.setTargetAtTime(now.sc.sea * (.10 + .13 * tide), t, quick ? .05 : 1.2); } seaTone.frequency.setTargetAtTime(500 + 1500 * tide, t, .8); }

  // ---------- 發聲 ----------
  function sample(buffer, to, t, v, rate = 1, stop = 0) { const s = C.createBufferSource(), g = G(v, to); s.buffer = buffer; s.playbackRate.value = rate; s.connect(g); s.start(t); if (stop) { g.gain.setValueAtTime(v, t + stop); g.gain.setTargetAtTime(0, t + stop, .09); s.stop(t + stop + .6); } }
  function play(st, e, t, beat) {
    const to = st.into[e.layer], len = (e.d || 0) * beat, j = .92 + Math.random() * .16;
    if (e.kind === 'pluck') { const n = Math.min(83, Math.max(38, 38 + Math.round((e.n - 38) / 3) * 3)); sample(lutes.get(n), to, t + Math.random() * .008, e.v * j * .8, 2 ** ((e.n - n) / 12), len + .25); }
    else if (e.kind === 'pipe' || e.kind === 'reed') {
      const reed = e.kind === 'reed', o = C.createOscillator(), g = G(0, to), f = hz(e.n), end = t + len * (reed ? .95 : .9); o.type = reed ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(f * (reed ? .93 : .985), t); o.frequency.exponentialRampToValueAtTime(f, t + (reed ? .07 : .03));
      if (len > .5) for (let u = .28, up = 1; u < len - .1; u += .09, up = -up) o.frequency.linearRampToValueAtTime(f * (1 + up * (reed ? .013 : .005)), t + u);   // 抖音
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(e.v, t + (reed ? .025 : .04)); g.gain.linearRampToValueAtTime(e.v * .8, t + Math.min(len * .5, .25)); g.gain.setTargetAtTime(0, end, .035);
      o.connect(g); o.start(t); o.stop(end + .25);
    } else if (e.kind === 'bow') { const g = G(0, to); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(e.v * .5, t + .18); g.gain.setTargetAtTime(0, t + len - .1, .12); for (const det of [-5, 5]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(e.n); o.detune.value = det; o.connect(g); o.start(t); o.stop(t + len + .6); } }
    else sample(hit[e.kind], to, t, e.v * j * (e.kind === 'big' ? 1 : .8), .985 + Math.random() * .03);
  }
  function tick(ahead = .3) {
    if (!now) return; const T = C.currentTime, {sc, sheet: {list, length}} = now, beat = 60 / sc.bpm;
    for (;;) {
      const e = list[now.i], t = now.t0 + (now.loop * length + e.t) * beat; if (t > T + ahead) break;
      if (t > T - .04 && now.bus[e.layer].now > .012) play(now, e, Math.max(t, T), beat);
      if (++now.i === list.length) { now.i = 0; now.loop++; }
    }
    if (sc.gulls && T > gullAt) { if (gullAt) sample(hit.gull, seaGain, T + .1, sc.gulls * (.35 + Math.random() * .3), .85 + Math.random() * .4); gullAt = T + 7 + Math.random() * 13; }
  }
  function scene(name) {
    if (now && now.name === name) return; const T = C.currentTime, old = now;
    if (old) { for (const g of [old.out, old.wet]) g.gain.setTargetAtTime(0, T, name === 'lose' ? .5 : .28); setTimeout(() => { old.out.disconnect(); old.wet.disconnect(); }, 5000); }
    if (!name) { now = null; seaGain.gain.setTargetAtTime(0, T, .4); return; }
    if (!seaNode) { seaNode = C.createBufferSource(); seaNode.buffer = hit.sea; seaNode.loop = true; seaNode.loopEnd = 16 - hit.sea.loopTail; seaNode.connect(seaTone); seaNode.start(); }
    now = stage(name); now.sheet = sheets[name] ||= SCENES[name].make(); now.i = 0; now.loop = 0; now.t0 = T + (old ? .45 : .12); mix(true);
    if (name === 'fight' || name === 'boss') { const loud = G(name === 'boss' ? .8 : .6, glue); sample(hit.gong, loud, T + .02, .8, name === 'boss' ? .84 : 1); sample(hit.big, loud, T + .02, 1); if (name === 'boss') [.15, .27, .37].forEach((o, i) => sample(hit.big, loud, T + o, .6 + i * .12)); }
    tick();
  }
  return {
    scene, tick, SCENES, lutes, solo: null, get stage() { return now; }, get name() { return now ? now.name : ''; },
    near(v) { near = +v || 0; mix(); }, tide(v) { tide = +v || 0; mix(); },
    volume(v) { master.gain.setTargetAtTime(v, C.currentTime, .05); },
    run() { if (!timer) timer = setInterval(tick, 60); }, halt() { clearInterval(timer); timer = 0; }
  };
}
