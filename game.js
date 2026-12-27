// 台江潮戰：畫面、操作與介面。規則都在 core.js
import * as C from './core.js';
import {makeWorld, loadArt, WATER_HIGH, WATER_LOW} from './world.js';
import {makeFx} from './fx.js';
import {play, unlock, setMute, setLevel, audio} from './sound.js';
import {makeMusic} from './music.js';
import {makeSky} from './sky.js';
import {makeEnding} from './ending.js';
import {makeTitle} from './title.js';
import {makeTeach} from './teach.js';

const {SLOTS, ANCHOR, PLACE, ARMS, FOES, CARDS, LEVEL, AIM, LANE, ROUTES, WALKS, at} = C;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = {get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* 無痕模式存不了就算了 */ } }};

const art = await loadArt(done => { $('loadText').textContent = `正在畫海圖 ${Math.round(done * 100)}%`; }).catch(() => { $('loadText').textContent = '圖沒有載完，請檢查網路，再重新整理一次。'; throw Error('art'); });
const world = makeWorld($('scene'), art), {THREE, scene, cam} = world, skyAt = makeSky(world);
const fx = makeFx(THREE, scene);
const pen = $('overlay').getContext('2d');
const PLACES = [['台江內海', 470, 275, 24], ['熱蘭遮城', 880, 755, 19], ['赤崁', 735, 175, 18], ['外海', 850, 960, 22]];   // 地名（古地圖像素座標）
const nth = n => { const d = '零一二三四五六七八九', t = n / 10 | 0; return n < 11 ? n < 10 ? d[n] : '十' : (t > 1 ? d[t] : '') + '十' + (n % 10 ? d[n % 10] : ''); };   // 12 → 十二
const isBoat = i => SLOTS[i].k === 'boat';

let S = null, mode = 'menu', level = store.get('tj-level') || 'easy', selected = -1, halted = false, speed = 1, W = innerWidth, H = innerHeight;
let shownTide = 1, overTimer = 0, cardTimer = 0, hurtTimer = 0, toastTimer = 0, bannerTimer = 0, historyFrom = 'menu';
const seen = new Set();                    // 每種提示一場只出現一次

// ---------- 小提示 ----------
function toast(text, seconds = 3) { $('toast').textContent = text; $('toast').hidden = false; toastTimer = seconds; }
function once(key, text) { if (!seen.has(key)) { seen.add(key); toast(text, 5); } }
function banner(small, big) { $('bannerSmall').textContent = small; $('bannerBig').textContent = big; $('banner').hidden = false; bannerTimer = 2.4; }

// ---------- 鏡頭 ----------
const goal = {az: -Math.PI / 2, el: .9, d: 400, x: 0, y: 10}, view = {...goal};
let homeD = 400;
const fingers = new Map(), glide = {x: 0, y: 0};
function home() { glide.x = glide.y = 0; const turns = Math.round((view.az + Math.PI / 2) / (2 * Math.PI)); view.az -= turns * 2 * Math.PI; goal.az = -Math.PI / 2; goal.el = W < H ? 1.02 : .86; goal.d = homeD; goal.x = W < H ? -3 : 4; goal.y = W < H ? 18 : H < 460 ? 30 : 12; }
function limitView() { goal.el = clamp(goal.el, .6, 1.45); goal.d = clamp(goal.d, 90, homeD * 1.15); goal.x = clamp(goal.x, -120, 120); goal.y = clamp(goal.y, -100, 115); }
function aimCamera(v) { const c = Math.cos(v.el) * v.d; cam.position.set(v.x + Math.cos(v.az) * c, v.y + Math.sin(v.az) * c, Math.sin(v.el) * v.d); cam.lookAt(v.x, v.y, 0); cam.updateMatrixWorld(); skyAt(v.el); }
let greeting = [];                         // 從主頁飛進戰場後，畫面上要寫的字
function moveCamera(dt) {
  // 手指按著的時候完全跟手；放開、按按鈕時才用緩衝
  if (fingers.size) title.stop();
  if (title.frame(dt, mode === 'ask' ? 'story' : mode)) { if (mode === 'play' && !title.flying && !teach.on) banner(...greeting); return; }
  const k = calm || fingers.size ? 1 : 1 - Math.exp(-dt * 11);
  if (!fingers.size && glide.x * glide.x + glide.y * glide.y > 4) { goal.x += glide.x * dt; goal.y += glide.y * dt; const f = Math.exp(-dt * 6); glide.x *= f; glide.y *= f; limitView(); }
  for (const key in goal) view[key] += (goal[key] - view[key]) * k;
  aimCamera(view);
}
// 螢幕上的一點，對到海面上的哪裡
const eye = new THREE.Vector3();
function groundAt(px, py) {
  eye.set(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(cam).sub(cam.position);
  const t = eye.z < -1e-6 ? Math.min(-cam.position.z / eye.z, goal.d * 4 / eye.length()) : goal.d * 4 / eye.length();
  return [cam.position.x + eye.x * t, cam.position.y + eye.y * t];
}
// 移動、縮放、旋轉共用：手指下的那個地點，永遠留在手指下
function gesture(fromX, fromY, toX, toY, zoom = 1, turn = 0) {
  aimCamera(goal); const a = groundAt(fromX, fromY);
  goal.d /= zoom; goal.az += turn; limitView();
  aimCamera(goal); const b = groundAt(toX, toY);
  goal.x += a[0] - b[0]; goal.y += a[1] - b[1]; limitView(); aimCamera(view);
}
const vec = new THREE.Vector3();
function project(x, y, z) { vec.set(x, y, z).project(cam); return [(vec.x + 1) / 2 * W, (1 - vec.y) / 2 * H, vec.z]; }

function resize() {
  W = innerWidth; H = innerHeight;
  const portrait = W < H, fov = portrait ? 56 : 42, aspect = W / H, old = homeD;
  const tan = Math.tan(fov * Math.PI / 360);
  homeD = clamp(Math.max((portrait ? 126 : 128) / (tan * aspect), portrait ? 250 : H < 460 ? 320 : 285), 250, 640);
  world.resize(W, H, fov); world.setFar(Math.max(1, homeD / 330));
  const o = $('overlay'); o.width = W * devicePixelRatio; o.height = H * devicePixelRatio;
  if (Math.abs(goal.d - old) < 2) home();
  shiftView();
}
// 面板打開時，把戰場中心移到沒被遮住的地方
function shiftView() { const p = mode === 'end' ? $(mode) : $('panel'), open = !p.hidden, wide = W > H, left = p !== $('panel'); if (open && wide && left) { cam.setViewOffset(W, H, -p.offsetWidth / 2, 0, W, H); return; } cam.setViewOffset(W, H, open && wide ? p.offsetWidth / 2 : 0, open && !wide ? p.offsetHeight / 2 : 0, W, H); }

// ---------- 場上的模型 ----------
const BIG = 1.55;                         // 沙洲、退潮砲位放大幾倍，手機全景才認得出武器
const slotViews = SLOTS.map((p, i) => {
  const base = new THREE.Group();
  base.add(isBoat(i) ? world.unit('boat') : world.unit('base_' + p.k));
  if (!isBoat(i)) base.children[0].scale.setScalar(BIG);
  scene.add(base);
  return {base, arm: null, name: '', x: null, y: null, turn: 0};
});
const SIZE = {launch: 1.12, fire: 1.25, gunboat: 1, cruiser: 1, flagship: 1.1, squad: 1.35};
const sinking = [];                       // 正在沉下去的船
const foeViews = new Map(), shotViews = [], zoneViews = [], arrows = [], wrecks = [];
const ring = new THREE.Mesh(new THREE.RingGeometry(.985, 1, 72), new THREE.MeshBasicMaterial({color: 0xffd9a0, transparent: true, opacity: .95, depthWrite: false, depthTest: false, side: THREE.DoubleSide}));
const disc = new THREE.Mesh(new THREE.CircleGeometry(.985, 72), new THREE.MeshBasicMaterial({color: 0xfff3c8, transparent: true, opacity: .13, depthWrite: false, depthTest: false}));
ring.renderOrder = disc.renderOrder = 3; scene.add(ring, disc);
for (let i = 0; i < 2; i++) { const w = world.unit('wreck'); w.scale.setScalar(1.05); w.visible = false; scene.add(w); const [x, y] = C.M(...(i ? [618, 735] : [255, 700])); w.position.set(x, y, -2.2); w.rotation.set(.5, .1, i ? .2 : .1); wrecks.push(w); }
const arrowShape = new THREE.Shape([[2.6, 0], [-1.8, 2.1], [-.7, 0], [-1.8, -2.1]].map(p => new THREE.Vector2(...p)));
for (let l = 0; l < 3; l++) for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape), new THREE.MeshBasicMaterial({color: 0xff8a4a, transparent: true, opacity: .9, depthWrite: false})); m.renderOrder = 4; m.scale.setScalar(1.25); scene.add(m); arrows.push({m, l, i}); }

const waterZ = () => WATER_LOW + (WATER_HIGH - WATER_LOW) * shownTide;
function drawSlots(dt, time) {
  SLOTS.forEach((_, i) => {
    const v = slotViews[i], p = C.pos(S, i), t = S.tw[i];
    if (v.x === null) { v.x = p.x; v.y = p.y; }
    const dx = p.x - v.x, dy = p.y - v.y, k = Math.min(1, dt * 2.2);
    v.x += dx * k; v.y += dy * k;
    const boat = isBoat(i), stuck = boat && C.wet(S, i), ground = world.height(p.x, p.y), z = boat ? waterZ() + (stuck ? .5 : calm ? 0 : Math.sin(time * 1.3 + i) * .15) : p.k === 'wall' ? p.z : p.k === 'tide' ? (C.has(S, 'stilts') ? 1.3 : -.35) - 1.6 * BIG : ground - .05;
    const deck = boat ? 2.38 : p.k === 'wall' ? 0 : p.k === 'tide' ? 1.6 * BIG : .6 * BIG;   // 砲台面有多高
    v.base.position.set(v.x, v.y, z);
    v.base.visible = boat || p.k !== 'tide' || !['menu', 'story', 'ask'].includes(mode);
    if (boat) { v.base.rotation.z = -.75; v.base.rotation.x = stuck ? .14 : 0; }
    if ((t ? t.a : '') !== v.name) { if (v.arm) scene.remove(v.arm); v.name = t ? t.a : ''; v.arm = t ? world.unit(t.a) : null; if (v.arm) { scene.add(v.arm); v.arm.userData.shade.visible = !boat; } }
    if (v.arm) {
      v.turn += Math.atan2(Math.sin(t.yaw - v.turn), Math.cos(t.yaw - v.turn)) * Math.min(1, dt * 9);
      v.arm.scale.setScalar((boat ? .85 : p.k === 'wall' ? 1.36 : BIG * 1.18) + t.lv * (boat ? .03 : .06));
      v.arm.position.set(v.x + (boat ? Math.cos(-.75) * 2.2 : 0), v.y + (boat ? Math.sin(-.75) * 2.2 : 0), z + deck); v.arm.userData.deck = z + deck + .06; v.arm.rotation.z = v.turn;
    }
  });
}
function drawFoes(time, dt) {
  for (const [id, v] of foeViews) if (!S.foes.some(e => e.id === id)) { foeViews.delete(id); if (v.sinks && sinking.length < 8) sinking.push({g: v.g, t: 0, side: id % 2 ? 1 : -1}); else scene.remove(v.g); }
  for (let i = sinking.length; i--;) { const s = sinking[i]; s.t += dt; s.g.rotation.x += s.side * dt * .38; s.g.rotation.y -= dt * .1; s.g.position.z -= dt * (1 + s.t * 2.6); if (s.t > 2.6) { scene.remove(s.g); sinking.splice(i, 1); } }
  for (const e of S.foes) {
    let v = foeViews.get(e.id);
    if (!v) {
      const g = world.unit(e.type); g.scale.setScalar(SIZE[e.type]);
      const raft = e.type === 'squad' ? world.unit('launch') : null; if (raft) { raft.scale.setScalar(.8); g.add(raft); }
      v = {g, raft, turn: e.h, puff: 0, sinks: e.type !== 'squad' && e.type !== 'launch'}; scene.add(g); foeViews.set(e.id, v);
    }
    if (e.ch && !v.snag) sound('chain', e.x, e.y); v.snag = e.ch;      // 剛被攔船索纏住
    v.turn += Math.atan2(Math.sin(e.h - v.turn), Math.cos(e.h - v.turn)) * .12;
    v.g.rotation.z = v.turn;
    if (e.type === 'squad') { const afloat = e.l === 2 ? e.x > C.FERRY[0] && e.x < C.FERRY[1] : e.l === 0 && e.d < 14; v.raft.visible = afloat; v.g.children[0].visible = v.g.children[1].visible = !afloat; v.g.position.set(e.x, e.y, (afloat ? waterZ() : world.height(e.x, e.y) + .1) + (calm ? 0 : Math.abs(Math.sin(time * 7 + e.id)) * .25)); }
    else { v.g.position.set(e.x, e.y, waterZ() + (e.ag ? .5 : calm ? 0 : Math.sin(time * 1.5 + e.id) * .18)); v.g.rotation.x += ((e.ag ? .34 : 0) - v.g.rotation.x) * .08; }
    if (e.burn > 0 || e.type === 'fire') { v.puff -= 1; if (v.puff < 0) { v.puff = 3; fx.fire(e.x, e.y, 3, 1.5); if (Math.random() < .4) fx.smoke(e.x, e.y, 5, 1, .22, .3); } }
  }
}
const shotGeo = new THREE.IcosahedronGeometry(1, 2), zoneGeo = new THREE.CircleGeometry(1, 28);
const SHOT = {cannon: [0x1c1714, .8], bolt: [0xffd98a, .4], oil: [0xff7a2a, .95], foe: [0x1c1714, .75]};
function drawShots() {
  while (shotViews.length < S.shots.length) { const m = new THREE.Mesh(shotGeo, new THREE.MeshBasicMaterial()); scene.add(m); shotViews.push(m); }
  shotViews.forEach((m, i) => { const b = S.shots[i]; m.visible = !!b; if (!b) return; const u = b.t / b.T, arc = b.k === 'bolt' ? .6 : b.k === 'oil' ? 15 : 8, [color, size] = SHOT[b.k]; m.material.color.setHex(color); m.scale.setScalar(size); m.position.set(b.x0 + (b.x - b.x0) * u, b.y0 + (b.y - b.y0) * u, b.z0 + (b.z - b.z0) * u + arc * 4 * u * (1 - u)); });
  while (zoneViews.length < S.zones.length) { const m = new THREE.Mesh(zoneGeo, new THREE.MeshBasicMaterial({color: 0xe0521c, transparent: true, opacity: .38, depthWrite: false})); m.renderOrder = 2; scene.add(m); zoneViews.push(m); }
  zoneViews.forEach((m, i) => { const z = S.zones[i]; m.visible = !!z; if (!z) return; m.position.set(z.x, z.y, Math.max(waterZ(), world.height(z.x, z.y)) + .5); m.scale.setScalar(z.r); if (!halted && Math.random() < .5) { const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * z.r; fx.fire(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, 1.6, 1.6); } });
}
function drawGuides(time) {
  const prep = S.ph === 'prep' && mode === 'play', used = prep ? C.forecast(S) : {};
  for (const a of arrows) {
    a.m.visible = !!used[a.l]; if (!a.m.visible) continue;
    const sea = ROUTES[a.l].L, land = a.l === 2 ? WALKS[2].L : 0, d = (a.i / 9 * (sea + land) + (calm ? 0 : time * 12)) % (sea + land), onLand = d > sea, [x, y, h] = at(onLand ? WALKS[2] : ROUTES[a.l], onLand ? d - sea : d);
    a.m.position.set(x, y, Math.max(0, world.height(x, y)) + .5); a.m.rotation.z = h;
  }
  wrecks.forEach((w, l) => { w.visible = S.block === l && !S.floated; });
  const on = selected >= 0 && mode === 'play'; ring.visible = disc.visible = on;
  if (on) { const t = S.tw[selected], p = C.pos(S, selected), r = C.stat(S, t || {i: selected, a: previewArm, lv: 1, fork: -1}).range; for (const m of [ring, disc]) { m.position.set(p.x, p.y, 1.9); m.scale.setScalar(r); } }
}

// ---------- 事件：聲音、煙火、飄字 ----------
const floats = [];
const float = (x, y, z, text, color) => floats.push({x, y, z, text, color, t: 0});
// 音效：依照發生的地方，決定從左邊還是右邊響、大聲還是小聲
function near(x, y) { const [sx, , depth] = project(x, y, 2), d = Math.hypot(cam.position.x - x, cam.position.y - y, cam.position.z); return {pan: depth > 1 ? 0 : (sx / W * 2 - 1) * .7, near: clamp(homeD / d, .45, 1.25)}; }
const sound = (name, x, y) => play(name, x === undefined ? undefined : near(x, y));
let ducked = 0;                                                                  // 大爆炸時，音樂先讓一下
const duck = seconds => { ducked = seconds; setMusic(); };
function handleEvents() {
  for (const e of S.ev) {
    if (teach.on) teach.event(e);
    if (['build', 'up', 'sell', 'sail', 'sink'].includes(e.e)) keep();
    if (e.e === 'fire') {
      const p = C.pos(S, e.i), dx = Math.cos(e.yaw), dy = Math.sin(e.yaw);
      if (e.a === 'cannon') { fx.flash(p.x + dx * 8, p.y + dy * 8, p.z + 4, dx, dy, 1.1); sound('cannon', p.x, p.y); }
      else if (e.a === 'bolt') { fx.smoke(p.x + dx * 5, p.y + dy * 5, p.z + 3, .5, .8, .4); sound('musket', p.x, p.y); }
      else sound('throw', p.x, p.y);
    } else if (e.e === 'hit') {
      if (e.k === 'cannon') { if (e.n) { fx.hit(e.x, e.y, 4, e.sp ? 2 : 1.2); sound('hit', e.x, e.y); if (e.x2) float(e.x, e.y, 10, '擱淺重擊！', '#a8321f'); } else { fx.splash(e.x, e.y, 1.3); sound('splash', e.x, e.y); } }
    } else if (e.e === 'oil') { sound('fire', e.x, e.y); fx.hit(e.x, e.y, 2, 1.4); }
    else if (e.e === 'die') { float(e.x, e.y, 7, '+' + e.g, '#1f5f5b'); if (e.type === 'squad') { sound('fall', e.x, e.y); fx.dust(e.x, e.y, 1.5, .6); } else { const big = FOES[e.type].L / 12; fx.hit(e.x, e.y, 4, big); fx.splash(e.x, e.y, big * 1.4); if (FOES[e.type].city) { sound('sink', e.x, e.y); duck(1.2); } else sound(e.type === 'fire' ? 'boom' : 'wreck', e.x, e.y); } if (S.endless && FOES[e.type].boss) toast('旗艦沉了！敵人還會再來。'); }
    else if (e.e === 'blast') { fx.hit(e.x, e.y, 3, 2.6); fx.splash(e.x, e.y, 2); sound('boom', e.x, e.y); duck(.9); }
    else if (e.e === 'foefire') { fx.flash(e.x, e.y, 6, 0, 1, .9); sound('far', e.x, e.y); }
    else if (e.e === 'stun') { const p = C.pos(S, e.i); fx.dust(p.x, p.y, 3); sound('stun', p.x, p.y); once('stun', '前線武器被打到停擺了。過幾秒會恢復。'); }
    else if (e.e === 'wallhit') { fx.dust(e.x, e.y, e.z); sound('wall', e.x, e.y); }
    else if (e.e === 'city') hurtTimer = .5;
    else if (e.e === 'leak') { fx.dust(e.x, e.y, 3); sound('alarm', e.x, e.y); duck(1.5); toast('藤牌兵衝進城堡了！'); }
    else if (e.e === 'spawn') { if (FOES[e.type].boss) { sound('flagship'); duck(3); } }
    else if (e.e === 'ground') { sound('ground', e.x, e.y); fx.dust(e.x, e.y, .5, 1.5); fx.splash(e.x, e.y, 1.8); float(e.x, e.y, 13, e.tow ? '拖上沙洲！' : '擱淺了！', '#a8321f'); if (!teach.on) e.tow ? once('tow', '攔船索把大船拖上沙洲了！它不能開砲，快集中打它。') : once('ground', '大船擱淺了，不能開砲！現在打它更痛，重砲是 2.5 倍。'); }
    else if (e.e === 'tide') { sound(e.low ? 'tideOut' : 'tideIn'); banner('', e.low ? '退潮了' : '漲潮了'); if (teach.on) continue; if (e.low) once('low', '淺灘露出來了，退潮砲位可以開火。'); else once('high', '水漲上來了，大船可以通過，退潮砲位淹水停用。'); }
    else if (e.e === 'float') { sound('splash', wrecks[e.l].position.x, wrecks[e.l].position.y); toast('大潮把沉船浮起來了，' + LANE[e.l] + '又通了！', 5); }
    else if (e.e === 'build') { const p = C.pos(S, e.i); sound('build', p.x, p.y); fx.dust(p.x, p.y, p.z, .7); }
    else if (e.e === 'up') sound('up'); else if (e.e === 'sell') sound('coin'); else if (e.e === 'sail') sound('sail'); else if (e.e === 'sink') { sound('sink', wrecks[e.l].position.x, wrecks[e.l].position.y); fx.splash(wrecks[e.l].position.x, wrecks[e.l].position.y, 2.4); }
    else if (e.e === 'wave') { sound('drum'); banner(`第 ${S.w + 1} 波`, C.THEMES[S.wave.th]); }
    else if (e.e === 'clear') { sound('gong'); cardTimer = 1.2; }
    else if (e.e === 'win') { store.set('tj-save', ''); store.set('tj-won', 1); sound('gong'); overTimer = 2.4; } else if (e.e === 'lose') { sound('lose'); overTimer = 1.8; fallen(); }
  }
  S.ev.length = 0;
}

// ---------- 面板 ----------
const button = (label, onClick, cls = '') => { const b = document.createElement('button'); b.className = cls; b.innerHTML = label; b.onclick = onClick; return b; };
const para = (html, cls = '') => { const p = document.createElement('p'); p.innerHTML = html; p.className = cls; return p; };
const rowOf = (...items) => { const r = document.createElement('div'); r.className = 'row'; r.append(...items); return r; };
let previewArm = 'cannon', panelLane = -1, tideOpen = false;
function openPanel(title) { tideOpen = false; $('panelTitle').textContent = title; $('body').replaceChildren(); $('body').scrollTop = 0; $('panel').hidden = false; document.body.dataset.panel = 1; requestAnimationFrame(shiftView); return $('body'); }
function closePanel() { tideOpen = false; selected = panelLane = -1; $('panel').hidden = true; delete document.body.dataset.panel; shiftView(); hint(); }

// 點地圖打開選單時，同一下手指不能又按到剛冒出來的按鈕（例如「關閉」）
let pressed = null; document.addEventListener('pointerdown', e => { pressed = e.target; }, true);
$('panel').addEventListener('click', e => { if (e.isTrusted && e.detail && !$('panel').contains(pressed)) { e.stopPropagation(); e.preventDefault(); } }, true);
// 有圖的選項：圖是用遊戲裡的模型拍的（tools/pick.mjs）
const PICS = Object.keys(ARMS).flatMap(a => [a, a + 0, a + 1]);
setTimeout(() => PICS.forEach(n => { new Image().src = `art/pick_${n}.webp`; }), 3000);   // 先抓好，打開選單才不會空白
const pickCard = (pic, name, note, act, cost) => { const b = button(`<img src="art/pick_${pic}.webp" alt="" width="480" height="288">${cost ? `<em class="${S.gold < cost ? 'short' : ''}">${cost}</em>` : ''}<b>${name}</b><span>${note}</span>`, act, 'pick'); return b; };
function pickSlot(i) {
  selected = i; panelLane = -1;
  const t = S.tw[i], place = PLACE[SLOTS[i].k], body = openPanel(isBoat(i) ? `砲船・${ANCHOR[S.ship[i - C.N + 2]].n}` : place.n);
  if (!t) {
    body.append(para(place.d));
    const grid = document.createElement('div'); grid.className = 'grid';
    for (const a in ARMS) { const cost = C.buildCost(S, a), b = pickCard(a, ARMS[a].n, ARMS[a].job, () => { previewArm = a; pickSlot(i); }, cost); b.dataset.arm = a; b.setAttribute('aria-pressed', previewArm === a); grid.append(b); }
    const cost = C.buildCost(S, previewArm), go = button(S.gold < cost ? `軍費還差 ${cost - S.gold}` : `蓋${ARMS[previewArm].n}（${cost}）`, () => { if (C.build(S, i, previewArm)) { pickSlot(i); hint(); } }, 'main wide');
    go.disabled = S.gold < cost;
    go.classList.add('stay'); body.append(grid, para(ARMS[previewArm].d), go);
  } else {
    const A = ARMS[t.a], s = C.stat(S, t);
    $('panelTitle').textContent = `${A.n}　${t.lv} 級`;
    const hero = document.createElement('div'); hero.className = 'hero'; hero.style.backgroundImage = `url(art/pick_${t.a}${t.lv > 2 ? t.fork : ''}.webp)`; hero.innerHTML = `<b>${t.lv > 2 ? A.f[t.fork].n : A.n}</b><i role="img" aria-label="${t.lv} 級">${[1, 2, 3].map(k => `<s class="${k <= t.lv ? 'on' : ''}"></s>`).join('')}</i>`;
    body.append(hero, para(t.lv > 2 ? A.f[t.fork].d : A.d));
    const facts = document.createElement('div'); facts.className = 'facts';
    facts.innerHTML = (s.dmg ? `<span>傷害<b>${Math.round(s.dmg)}</b></span><span>每發間隔<b>${s.rate.toFixed(1)} 秒</b></span>` : `<span>減速<b>${Math.round(s.slow * 100)}%</b></span>`) + `<span>射程<b>${Math.round(s.range)}</b></span>`;
    body.append(facts);
    const cost = C.upCost(S, t), up = fork => { if (C.upgrade(S, i, fork)) pickSlot(i); };
    if (t.lv === 1) { const b = button(S.gold < cost ? `升級還差 ${cost - S.gold}` : `升到 2 級（${cost}）`, () => up(0), 'main wide'); b.disabled = S.gold < cost; body.append(b); }
    if (t.lv === 2) { body.append(para(`升到 3 級（${cost}），選一種：`)); const grid = document.createElement('div'); grid.className = 'grid'; A.f.forEach((f, k) => { const b = pickCard(t.a + k, f.n, f.d, () => up(k)); b.disabled = S.gold < cost; grid.append(b); }); body.append(grid); }
    if (t.a !== 'chain') { body.append(para('先打誰？', 'dim')); body.append(rowOf(...Object.keys(AIM).map(k => { const b = button(AIM[k], () => { t.aim = k; pickSlot(i); }); b.setAttribute('aria-pressed', t.aim === k); return b; }))); }
    body.append(button(`拆掉，退回 ${C.refund(S, t)}`, () => { C.sell(S, i); pickSlot(i); }, 'wide'));
  }
  if (isBoat(i)) body.append(para(S.ph === 'prep' ? '點地圖上的綠色牌子，可以換停泊點。' : '打完這一波，才能換停泊點。', 'dim'));
  hint();
}
function showLane(l) {
  selected = -1; panelLane = l;
  const f = C.forecast(S)[l] || {}, body = openPanel(LANE[l]), names = Object.keys(f);
  if (S.block === l) body.append(para('這條水道被沉船堵住了，敵船會改走另一條。'));
  else if (!names.length) body.append(para('這一波沒有敵人走這裡。'));
  for (const k of names) { const div = document.createElement('div'); div.className = 'foe'; div.innerHTML = `<b>${FOES[k].n} × ${f[k]}</b><span>${FOES[k].boss && S.endless ? '很耐打，每五波來一艘' : FOES[k].job}</span>`; body.append(div); }
  if (l < 2) {
    body.append(para(l === 0 ? '從北邊繞到城堡背後。這裡很淺，退潮時大船會擱淺。' : S.silt === 1 ? '直通城堡旁邊。這裡已經淤淺，退潮時大船會擱淺。' : '直通城堡旁邊。這裡水比較深，退潮時大船只會變慢，要用攔船索才能把它拖上沙洲。', 'dim'));
    if (S.ph === 'prep') { const mine = S.block === l, b = button(mine ? '收回沉船' : `沉船堵住這裡（剩 ${S.hulks} 次）`, () => { if (C.sink(S, l)) showLane(l); }, 'wide'); b.disabled = !mine && !S.hulks && S.block < 0; body.append(b); if (S.wave.spring) body.append(para('這一波有大潮。漲潮後沉船會浮起來，水道又會打開。')); }
  } else body.append(para('敵兵在沙洲北邊上岸，走過整個沙洲，再渡河到城堡。火槍隊和火罐最有效。', 'dim'));
}
function showTide() {
  selected = panelLane = -1; const w = S.wave, body = openPanel('這一波的潮水'); tideOpen = true;
  body.append(para(`<b>${w.tide ? '一開始是漲潮。' : '一開始是退潮。'}</b>${w.turn ? `開戰 ${w.turn} 秒後會${w.tide ? '退潮' : '漲潮'}。` : '整波都不會變。'}`), para('<b>漲潮：</b>大船可以走鹿耳門。退潮砲位淹水，不能用。'), para('<b>退潮：</b>大船在鹿耳門會擱淺，不能開砲，每種武器打它都更痛，重砲是 2.5 倍。在別的水道，用攔船索也能把大船拖上沙洲。'), para('退潮砲位可以用。停在淺灘的砲船也會擱淺，不能開火。'));
  if (S.silt >= 0) body.append(para(`<b>${LANE[S.silt]}已經淤淺。</b>` + (S.silt === 0 ? '大船都改走大員水道。' : '退潮時，大船在這裡也會擱淺。')));
  else if (S.w === 2) body.append(para('<b>探子回報：</b>下一波開始，有一條水道會淤淺。'));
}
$('closePanel').onclick = closePanel;
$('tide').onclick = showTide;

// ---------- 地圖上的牌子 ----------
const laneTags = LANE.map((_, l) => { const b = button('', () => { showLane(l); }, 'tag'); $('tags').append(b); return b; });
const anchorTags = ANCHOR.map((a, k) => { const b = button('停這裡', () => { if (selected >= 0 && C.sail(S, selected, k)) pickSlot(selected); }, 'tag anchor'); $('tags').append(b); return b; });
const TAG_AT = [C.M(236, 960), C.M(618, H < 460 ? 990 : 900), C.M(392, 830)];
// 沒人守：這條路線上沒有任何武器打得到
function guarded(l) { return S.tw.some(t => { if (!t || t.a === 'chain') return false; const p = C.pos(S, t.i), r = C.stat(S, t).range; return [ROUTES[l], WALKS[l]].some((route, k) => { if (l === 2 && !k) return false; for (let d = 0; d < route.L; d += 8) { const q = at(route, d); if (Math.hypot(q[0] - p.x, q[1] - p.y) < r) return true; } return false; }); }); }
let tagKey = '';
function drawTags() {
  const prep = S.ph === 'prep' && mode === 'play', f = C.forecast(S);
  const key = prep + JSON.stringify([f, S.block, S.ship, S.tw.map(t => t && t.a + t.lv), S.w]);
  if (key !== tagKey) {
    tagKey = key;
    laneTags.forEach((b, l) => { b.hidden = !prep || (!f[l] && S.block !== l && l === 2); if (b.hidden) return; const names = f[l] && Object.keys(f[l]).map(k => FOES[k].n + ' ' + f[l][k]).join('、'); b.classList.toggle('sunk', S.block === l); b.innerHTML = `<b>${LANE[l]}</b>${S.block === l ? '沉船堵住了' : names || '這波沒有敵人'}${names && !guarded(l) ? '<i>沒人守！</i>' : ''}`; });
  }
  const panel = $('panel'), right = W - (!panel.hidden && W > H ? panel.offsetWidth : 0) - 6, bottom = (!panel.hidden && W < H ? H - panel.offsetHeight : H < 460 ? H - ($('hint').offsetHeight ? $('hint').offsetHeight + 16 : 0) : H - $('bottom').offsetHeight - 16) - 6, top = $('top').offsetHeight + 16, placed = [];
  const place = (b, x, y, z) => { if (b.hidden) return; const [X, Y, depth] = project(x, y, z), w = b.offsetWidth, h = b.offsetHeight; let tx = clamp(X - w / 2, 6, right - w), ty = clamp(Y - h / 2, top, bottom - h); for (const q of placed) if (tx < q[0] + q[2] && tx + w > q[0] && ty < q[1] + q[3] && ty + h > q[1]) ty = q[1] - h - 4 > top ? q[1] - h - 4 : q[1] + q[3] + 4; placed.push([tx, ty, w, h]); b.style.transform = `translate(${tx}px,${ty}px)`; b.style.visibility = depth > 1 ? 'hidden' : ''; };
  anchorTags.forEach((b, k) => { b.hidden = !(prep && selected >= 0 && isBoat(selected) && !S.ship.includes(k)); place(b, ANCHOR[k].x, ANCHOR[k].y, 2); });
  if (selected >= 0 && isBoat(selected) && prep) laneTags.forEach(b => { b.style.visibility = 'hidden'; }); else laneTags.forEach((b, l) => place(b, ...TAG_AT[l], 2));
}

// ---------- 覆蓋層：武器印章、血條、畫面外箭頭 ----------
function text(str, x, y, size, color, weight = 700) { pen.font = `${weight} ${size}px system-ui,"PingFang TC","Noto Sans TC",sans-serif`; pen.lineWidth = 4; pen.lineJoin = 'round'; pen.strokeStyle = '#fff6e2'; pen.strokeText(str, x, y); pen.fillStyle = color; pen.fillText(str, x, y); }
// 砲位檯面的高度（畫光圈、判斷點到哪一個）
const slotTop = i => { const v = slotViews[i], k = SLOTS[i].k; return k === 'wall' ? SLOTS[i].z : k === 'boat' ? waterZ() + 2 : v.base.position.z + (k === 'tide' ? 1.6 : .6) * BIG; };
const SPOT = {wall: '#8c3324', front: '#8a5a1e', tide: '#2f7f78', boat: '#1f4f7a'};   // 空砲位圓圈的顏色
// 擱淺的船：腳下一圈閃動的黃光；被攔船索拖住時，畫出拉緊的繩子
function stranded(e) {
  const r = FOES[e.type].L * .72, beat = calm ? 1 : .65 + .35 * Math.sin(performance.now() / 160); pen.beginPath();
  for (let k = 0; k <= 30; k++) { const a = k / 30 * Math.PI * 2, q = project(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, waterZ()); if (q[2] > 1) return; if (k) pen.lineTo(q[0], q[1]); else pen.moveTo(q[0], q[1]); }
  pen.globalAlpha = beat; pen.lineWidth = 6; pen.strokeStyle = '#2a180c90'; pen.stroke(); pen.lineWidth = 3; pen.strokeStyle = '#ffd24a'; pen.stroke(); pen.globalAlpha = 1;
  if (!(e.tow > 0 && e.tow < C.STUCK.tow)) return;
  const v = slotViews[e.by], a = project(v.x, v.y, slotTop(e.by) + 3), b = project(e.x, e.y, 3); if (a[2] > 1 || b[2] > 1) return;
  pen.beginPath(); pen.moveTo(a[0], a[1]); pen.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + Math.hypot(a[0] - b[0], a[1] - b[1]) * .06, b[0], b[1]);
  pen.lineWidth = 5; pen.strokeStyle = '#2a180cb0'; pen.stroke(); pen.lineWidth = 2.5; pen.strokeStyle = '#d9b877'; pen.stroke();
}
function drawOverlay(dt) {
  pen.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); pen.clearRect(0, 0, W, H);
  if (mode !== 'play') return;
  pen.textAlign = 'center'; pen.textBaseline = 'middle';
  if (S.ph === 'prep') for (const [name, px, py, size] of PLACES) { const [x, y, depth] = project(...C.M(px, py), 2); if (depth < 1) { pen.font = `700 ${W < 600 ? size * .8 : size}px "TJ Kai","Kaiti TC","Noto Serif TC",serif`; pen.lineWidth = 4; pen.lineJoin = 'round'; pen.strokeStyle = '#2a180cb0'; pen.strokeText(name, x, y); pen.fillStyle = '#ffeccb'; pen.fillText(name, x, y); } }
  // 砲位：空的放「＋」圓圈，蓋好的不放圓圈和字，直接看模型
  const plan = S.ph === 'prep' || halted;
  SLOTS.forEach((_, i) => {
    const p = C.pos(S, i), t = S.tw[i], v = slotViews[i], [x, y, depth] = project(v.x, v.y, slotTop(i)); if (depth > 1) return;
    const off = C.wet(S, i), picked = selected === i;
    if (picked) {
      const r = isBoat(i) ? 11 : SLOTS[i].k === 'wall' ? 6.6 : 9.2; pen.beginPath();
      for (let k = 0; k <= 28; k++) { const a = k / 28 * Math.PI * 2, q = project(v.x + Math.cos(a) * r, v.y + Math.sin(a) * r, isBoat(i) ? waterZ() : slotTop(i)); if (k) pen.lineTo(q[0], q[1]); else pen.moveTo(q[0], q[1]); }
      pen.lineWidth = 6; pen.strokeStyle = '#2a180c80'; pen.stroke(); pen.lineWidth = 3.5; pen.strokeStyle = '#ffb13d'; pen.stroke();
    }
    if (!t) {
      pen.globalAlpha = off ? .62 : 1; pen.fillStyle = SPOT[p.k]; pen.strokeStyle = '#fff6e2'; pen.lineWidth = 2.5; pen.beginPath(); pen.arc(x, y, 15, 0, 7); pen.stroke(); pen.fill();
      pen.beginPath(); pen.moveTo(x - 6, y); pen.lineTo(x + 6, y); pen.moveTo(x, y - 6); pen.lineTo(x, y + 6); pen.stroke(); pen.globalAlpha = 1;
      if (off) text(p.k === 'boat' ? '擱淺' : '淹水', x, y - 25, 13, '#1f5f5b');
      return;
    }
    const up = project(v.x, v.y, slotTop(i) + (isBoat(i) ? 14 : 8))[1] - 8;
    if (off) text(p.k === 'boat' ? '擱淺' : '淹水', x, up, 13, '#1f5f5b'); else if (t.stun > 0) text('停擺 ' + Math.ceil(t.stun), x, up, 13, '#a8321f');
    else if (plan && t.lv < 3 && S.gold >= C.upCost(S, t)) { pen.fillStyle = '#2f9a5f'; pen.strokeStyle = '#fff6e2'; pen.lineWidth = 2; pen.beginPath(); pen.moveTo(x - 6, up + 5); pen.lineTo(x + 6, up + 5); pen.lineTo(x, up - 5); pen.closePath(); pen.stroke(); pen.fill(); }   // 綠色箭頭：錢夠，可以升級
  });
  const panel = $('panel'), right = W - (!panel.hidden && W > H ? panel.offsetWidth : 0) - 14, bottom = (!panel.hidden && W < H ? H - panel.offsetHeight : H) - 14, top = 70;
  for (const e of S.foes) if (e.ag) stranded(e);
  for (const e of S.foes) {
    const D = FOES[e.type], [x, y, depth] = project(e.x, e.y, e.type === 'squad' ? 7 : D.L * .9 + 4);
    if (depth > 1 || x < 14 || x > right || y < top || y > bottom) {
      const cx = right / 2, cy = (top + bottom) / 2, a = Math.atan2(y - cy, x - cx) + (depth > 1 ? Math.PI : 0), k = Math.min(Math.abs((right / 2 - 14) / Math.cos(a)), Math.abs(((bottom - top) / 2 - 8) / Math.sin(a)));
      pen.save(); pen.translate(cx + Math.cos(a) * k, cy + Math.sin(a) * k); pen.rotate(a); pen.fillStyle = '#a8321f'; pen.strokeStyle = '#fff6e2'; pen.lineWidth = 2; pen.beginPath(); pen.moveTo(12, 0); pen.lineTo(-7, -9); pen.lineTo(-7, 9); pen.closePath(); pen.stroke(); pen.fill(); pen.restore(); continue;
    }
    const w = D.boss ? 80 : D.city ? 40 : 22, h = D.boss ? 7 : 5;
    pen.fillStyle = '#33200f'; pen.fillRect(x - w / 2 - 1.5, y - h - 1.5, w + 3, h + 3); pen.fillStyle = e.ag ? '#f2c14e' : e.type === 'squad' ? '#e0603f' : '#f08a4b'; pen.fillRect(x - w / 2, y - h, w * Math.max(0, e.hp / e.max), h);
    if (e.ag) text('擱淺', x, y - h - 13, 17, '#a8321f'); else if (e.ch) text('纏住', x, y - h - 11, 13, '#1f5f5b');
  }
  for (const f of floats) { f.t += dt; const [x, y, depth] = project(f.x, f.y, f.z + f.t * 8); if (depth > 1) continue; pen.globalAlpha = clamp(2.2 - f.t * 1.6, 0, 1); text(f.text, x, y, 16, f.color); pen.globalAlpha = 1; }
  while (floats.length && floats[0].t > 1.4) floats.shift();
}

// ---------- 上方資訊與提示 ----------
const set = (id, value) => { const el = $(id); if (el.textContent !== value) el.textContent = value; };
function hud() {
  document.body.dataset.ph = S.ph;
  set('hp', String(Math.ceil(S.hp))); $('hpBar').style.width = S.hp / S.max * 100 + '%'; $('hpBar').className = S.hp < 35 ? 'low' : '';
  set('gold', String(S.gold)); set('waveNo', S.endless ? `第 ${S.w + 1} 波` : `${Math.min(5, S.w + 1)} / 5`); set('waveName', S.endless ? '無盡' : '第幾波');
  const w = S.wave, turned = S.ph === 'fight' && w.turn && S.wt >= w.turn, left = Math.ceil(w.turn - (S.ph === 'fight' ? S.wt : 0));
  set('tideNow', C.low(S) ? '退潮' : '漲潮');
  set('tideNext', !w.turn || turned ? (S.ph === 'prep' ? '整波不變' : '不再變化') : S.ph === 'prep' ? `開戰 ${left} 秒後${w.tide ? '退' : '漲'}潮` : `${left} 秒後${w.tide ? '退' : '漲'}潮`);
  $('level').style.height = 22 + S.tide * 62 + '%';
  $('fight').hidden = S.ph !== 'prep'; $('halt').hidden = $('speed').hidden = S.ph !== 'fight';
}
function hint() {
  let s = '';
  if (S && S.ph === 'prep') {
    const built = S.tw.filter(Boolean).length;
    if (!built) s = '點地圖上的「＋」蓋武器。牌子上寫著敵人從哪裡來。';
    else if (S.w === 0 && built < 3 && S.gold >= 70) s = '軍費還夠，再蓋幾座，每條有敵人的路都要守。';
    else if (S.w === 0) s = '布置好了就按「開戰」。武器會自動開火。';
    else if (S.w === 1) s = '每波路線都不一樣。拆掉重蓋不用錢，先看牌子再布置。';
    else if (S.w === 2) s = '點水道的牌子，可以沉船把它堵住，讓敵船改道。';
    else if (S.w === 3) s = `${LANE[S.silt]}淤淺了。${S.silt === 0 ? '大船都改走大員水道。' : '退潮時，大船在大員水道也會擱淺。'}`;
    else if (S.w === 4) s = S.endless ? '旗艦要來了。擊沉它，後面還有敵人。' : '最後一波，旗艦要來了。擊沉它就贏。';
    else if (S.w % C.ENDLESS.boss === 4) s = '旗艦又來了，比上次更耐打。';
    else s = `敵人越來越耐打，守得越久越好。${S.silt === 0 ? '現在鹿耳門淤淺，大船都走大員水道。' : '現在大員水道淤淺，退潮時大船會擱淺。'}`;
  }
  $('hint').textContent = s; $('hint').hidden = !s || teach.on;
}

// ---------- 畫面切換 ----------
// ---------- 配樂：看現在在哪個畫面、敵人多近、潮水多高 ----------
let music = null, musicClock = 0, replaying = false;
function unlockAll() { unlock(); const {C: ctx} = audio(); if (ctx && !music) { music = makeMusic(ctx, ctx.destination); music.run(); showMute(); } tuneMusic(); }
addEventListener('pointerup', unlockAll, {once: true});   // 瀏覽器規定要先點一下才能有聲音
function tuneMusic() {
  if (!music || !S) return;
  const place = mode === 'history' || mode === 'settings' ? historyFrom : mode;
  if (ending.story) { music.scene('fight'); music.near(0); music.tide(1); return setMusic(); }   // 歷史結尾：只留橫笛和行軍鼓
  music.scene(['menu', 'story', 'ask'].includes(place) ? 'home' : S.res ? S.res : S.ph !== 'fight' ? 'prep' : S.foes.some(e => FOES[e.type].boss) ? 'boss' : 'fight');
  let near = 0; if (S.ph === 'fight') for (const e of S.foes) near = Math.max(near, clamp((250 - Math.hypot(e.x - FORT[0], e.y - FORT[1])) / 190, 0, 1));
  music.near(near); music.tide(S.tide); setMusic();
}
const setMusic = () => { if (music) music.volume(quiet ? 0 : loud.music / 80 * (mode === 'pause' ? .4 : ducked > 0 ? .55 : 1)); };
const FORT = C.M(872, 691);
function show(next) {
  mode = next; document.body.dataset.mode = next === 'cards' ? 'play' : next;
  fingers.clear(); glide.x = glide.y = 0;
  for (const id of ['menu', 'story', 'pause', 'end', 'history', 'cards', 'settings', 'ask']) $(id).hidden = id !== next;
  if (next !== 'play') $('tags').style.display = 'none'; else $('tags').style.display = '';
  shiftView(); tuneMusic();
}
// ---------- 存檔：每次布置完、每波開戰前都存一份，關掉再開可以接著玩 ----------
let snap = '';                             // 這一波開戰前的樣子，失守時從這裡重試
const pack = more => JSON.stringify({v: 1, S: {...S, ev: [], level: teach.on ? level : S.level, ...more}});
function unpack(text) { try { const d = JSON.parse(text); return d.v === 1 && Array.isArray(d.S.tw) && d.S.tw.length === C.N ? d.S : null; } catch { return null; } }
function keep() { if (S && S.live && !S.res && !teach.on && S.ph !== 'fight') store.set('tj-save', pack()); }
function fallen() { if (S.endless) return store.set('tj-save', ''); const old = unpack(snap); if (!S.live || !old) return; old.retry++; snap = JSON.stringify({v: 1, S: old}); store.set('tj-save', snap); }
function showSaved() { const old = unpack(store.get('tj-save')), b = $('goOn'); const far = Math.max(...Object.keys(LEVEL).map(k => +store.get('tj-far-' + k) || 0)), now = +store.get('tj-far-' + level) || 0; $('endless').hidden = !store.get('tj-won') && !far; $('endless').innerHTML = `<small>${now ? `最遠 ${now} 波` : '比誰守得久'}</small>無盡模式`; b.hidden = !old; if (old) b.innerHTML = `<small>${old.endless ? '無盡 ' : ''}第 ${old.w + 1} 波</small>繼續上次`; }
$('goOn').onclick = () => { const old = unpack(store.get('tj-save')); if (!old) return showSaved(); unlockAll(); begin(old, ['繼續守城', `第${nth(old.w + 1)}波`]); };
$('retry').onclick = () => { const old = unpack(snap); if (!old) return start(); begin(old, ['重新布置，再試一次', `第${nth(old.w + 1)}波`]); };
function openMenu() { keep(); teach.stop(); ending.close(); S = demo(); resetViews(); closePanel(); show('menu'); const b = store.get('tj-best'); $('best').textContent = b ? `最高分 ${b}` : ''; showSaved(); $('banner').hidden = $('toast').hidden = true; title.open(); }
function homeView() { home(); Object.assign(view, goal); }
function demo() { const s = C.fresh(7, 'normal'); s.gold = 9999; [[1, 'cannon', 3], [3, 'bolt', 2], [4, 'cannon', 2], [5, 'oil', 2], [10, 'cannon', 1], [11, 'bolt', 1]].forEach(([i, a, lv]) => { C.build(s, i, a); while (s.tw[i].lv < lv) C.upgrade(s, i, 0); }); s.ev.length = 0; return s; }
function resetViews() { for (const v of foeViews.values()) scene.remove(v.g); foeViews.clear(); for (const s of sinking) scene.remove(s.g); sinking.length = 0; fx.clear(); floats.length = 0; for (const v of slotViews) v.x = null; shownTide = S.tide; tagKey = ''; }
function start(seed = Math.random() * 1e9, lesson = false, endless = 0) {
  begin({...C.fresh(seed, level), live: 1, endless}, endless ? ['無盡模式', '守得越久越好'] : ['1661 年・台江', '守住熱蘭遮城'], lesson); if (lesson) return;
  if (matchMedia('(pointer:coarse)').matches) toast('單指移動地圖，兩指縮放和旋轉', 5);
}
function begin(state, words, lesson = false) {
  unlock(); teach.stop(); ending.close(); S = state; seen.clear(); halted = false; resetViews(); closePanel();
  const flew = ['menu', 'story', 'ask'].includes(mode) || mode === 'settings' && historyFrom === 'menu';
  if (lesson) { previewArm = 'bolt'; teach.begin(); }
  show('play'); if (flew) title.dive(); else { title.stop(); homeView(); } syncButtons(); hint();
  greeting = words; if (!title.flying && !lesson) banner(...words);
}
function syncButtons() { $('halt').setAttribute('aria-pressed', halted); $('halt').textContent = halted ? '繼續打' : '暫停布置'; $('speed').setAttribute('aria-pressed', speed > 1); }
function showCards() {
  keep(); closePanel(); show('cards'); $('cardNote').textContent = `第 ${S.w} 波結束，商館撥了軍費。選一張強化卡：`;
  $('cardRow').replaceChildren(...S.offer.map(c => button(`<b>${CARDS[c].n}</b><span>${CARDS[c].d}</span>`, () => { C.choose(S, c); keep(); sound('up'); $('toast').hidden = true; show('play'); hint(); shownTide = S.tide; }, 'card')));
}
// 失守的原因：這一波傷城堡最重的是誰、從哪裡來，下次怎麼擋
const ADVICE = {squad: '火槍隊和火罐最能擋敵兵。', fire: '火船跑得快，要靠火槍隊在遠處打沉。', gunboat: '多蓋一座重砲，趁它靠近前打沉。', cruiser: '退潮時用攔船索把它拖上沙洲，再用重砲打。', flagship: '退潮時用攔船索把它拖上沙洲，重砲集中打它。'};
function why() {
  const b = C.blame(S), n = `第${nth(S.w + 1)}波失守。`; if (!b) return n;
  const share = Math.round(b.part * 10), who = b.type === 'squad' ? `從${LANE[b.l]}上岸的藤牌兵` : `從${LANE[b.l]}來的${FOES[b.type].n}`;
  return `${n}這一波城堡受的傷，${share > 9 ? '全部' : '零一二三四五六七八九'[share] + '成'}來自${who}。${ADVICE[b.type]}`;
}
function showEnd() {
  closePanel(); show('end'); const win = S.res === 'win', n = C.stars(S), best = +(store.get('tj-best') || 0); if (!S.endless && S.score > best) store.set('tj-best', S.score);
  const farKey = 'tj-far-' + S.level, far = +store.get(farKey) || 0; if (S.endless && S.w > far) store.set(farKey, S.w);
  ending.open(win, n); $('endTitle').textContent = win ? '城堡守住了' : S.endless && S.w ? `守住${nth(S.w)}波` : '城堡失守了';
  $('endText').textContent = win ? `旗艦沉了，城防還剩 ${Math.ceil(S.hp)}。${S.retry ? '重試過的局，最多兩顆星。' : ''}` : (S.endless ? S.w > far ? `${LEVEL[S.level].n}難度的新紀錄！` : `${LEVEL[S.level].n}難度最遠守住 ${far} 波。` : '') + why();
  $('retry').hidden = win || !!S.endless || !unpack(snap); $('keepOn').hidden = !win; $('retry').textContent = `從第${nth(S.w + 1)}波重試`; $('again').className = $('retry').hidden && !win ? 'main' : 'wide';
  $('endScore').textContent = S.score; $('endSunk').textContent = S.sunk; $('endGround').textContent = S.aground;
}
const showLevel = () => { $('levelBtn').innerHTML = `<small>難度</small>${LEVEL[level].n}`; };
$('levelBtn').onclick = () => { const all = Object.keys(LEVEL); level = all[(all.indexOf(level) + 1) % all.length]; store.set('tj-level', level); showLevel(); showSaved(); }; showLevel();
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && !['fight', 'start'].includes(b.id)) sound('tap'); }, true);
$('again').onclick = $('restart').onclick = () => start(undefined, false, S.endless || 0);
$('endless').onclick = () => { unlockAll(); start(undefined, false, 1); };
$('keepOn').onclick = () => { if (C.carryOn(S)) { cardTimer = .6; begin(S, ['無盡模式', '繼續守下去']); } };
// 第一次玩：問要不要帶著玩
function ready() { if (store.get('tj-teach')) return start(); show('ask'); }
$('askYes').onclick = () => { store.set('tj-teach', 1); start(undefined, true); }; $('askNo').onclick = () => { store.set('tj-teach', 1); start(); };
$('start').onclick = () => { unlockAll(); if (store.get('tj-story')) return ready(); store.set('tj-story', 1); show('story'); title.story(); };
$('storySkip').onclick = e => { e.stopPropagation(); title.skip(); }; $('story').onclick = () => title.next(); $('replay').onclick = () => { unlockAll(); replaying = true; closePanel(); show('story'); title.story(); };
$('toMenu').onclick = $('endMenu').onclick = openMenu;
$('pauseBtn').onclick = () => show('pause'); $('resume').onclick = () => show('play');
// ---------- 設定：音量、畫質、重看 ----------
const loud = {music: +(store.get('tj-music') ?? 80), sfx: +(store.get('tj-sfx') ?? 80)};   // 0 到 100，80 是原本的大小
let quiet = store.get('tj-mute') === '1', saver = store.get('tj-saver') === '1', fullDpr = world.dpr;
function showMute() { $('mute').setAttribute('aria-pressed', quiet); $('mute').textContent = quiet ? '打開聲音' : '關閉聲音'; setMute(quiet); setLevel(loud.sfx / 80); setMusic(); }
$('mute').onclick = () => { unlockAll(); quiet = !quiet; store.set('tj-mute', quiet ? '1' : '0'); showMute(); };
for (const k of ['music', 'sfx']) {
  const bar = $(k + 'Bar'), out = $(k + 'Val'), put = () => { bar.value = loud[k]; bar.style.setProperty('--v', loud[k] + '%'); out.textContent = loud[k] ? loud[k] : '關'; };
  bar.oninput = () => { unlockAll(); loud[k] = +bar.value; store.set('tj-' + k, loud[k]); if (quiet && loud[k]) { quiet = false; store.set('tj-mute', '0'); } put(); showMute(); };
  if (k === 'sfx') bar.onchange = () => sound('cannon');   // 放開時響一聲，聽得出大小
  put();
}
function showQuality() { $('qAuto').setAttribute('aria-pressed', !saver); $('qSave').setAttribute('aria-pressed', saver); world.setDpr(saver ? Math.min(1, fullDpr) : fullDpr); resize(); }
$('qAuto').onclick = $('qSave').onclick = e => { saver = e.currentTarget === $('qSave'); store.set('tj-saver', saver ? '1' : '0'); showQuality(); };
$('settings1').onclick = $('settings2').onclick = () => { historyFrom = mode; $('again2').textContent = mode === 'menu' ? '重看新手教學' : '重看新手教學（重新開始一局）'; show('settings'); showFps(); }; $('closeSettings').onclick = () => show(historyFrom);
$('again2').onclick = () => { store.set('tj-teach', 1); start(undefined, true); };
$('history1').onclick = $('history2').onclick = () => { historyFrom = mode; show('history'); }; $('closeHistory').onclick = () => show(historyFrom);
$('home').onclick = home;
$('halt').onclick = () => { halted = !halted; syncButtons(); }; $('speed').onclick = () => { speed = speed > 1 ? 1 : 2; syncButtons(); };
$('fight').onclick = () => { if (!world.full) return toast('敵船還在路上，再等幾秒。', 3); gauge.fight = []; closePanel(); halted = false; syncButtons(); snap = pack(); store.set('tj-save', snap); C.go(S); hint(); };

// ---------- 觸控與滑鼠 ----------
// 單指移動、兩指縮放和旋轉，跟手機地圖一樣。滑鼠：左鍵移動、右鍵旋轉、滾輪縮放
const canvas = $('scene'), DRAG = 10, TWIST = .2;   // 超過 10 像素才算拖曳；扭超過約 11 度才開始旋轉
let moved = 0, pinch = null, twist = 0, twisting = false, onTag = false, lastMove = 0, lastTap = {t: 0, x: 0, y: 0};
const between = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
function pinchOf() { const [a, b] = [...fingers.values()]; return {size: Math.max(24, Math.hypot(a[0] - b[0], a[1] - b[1])), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, angle: Math.atan2(b[1] - a[1], b[0] - a[0])}; }
addEventListener('pointerdown', e => {
  if (mode !== 'play' || !(e.target === canvas || $('tags').contains(e.target)) || fingers.size > 1) return;
  unlock(); glide.x = glide.y = 0;
  if (!fingers.size) { moved = 0; onTag = e.target !== canvas; Object.assign(goal, view); }   // 按下去就停住，不會繼續滑
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 2) { pinch = pinchOf(); twist = 0; twisting = false; moved += DRAG * 2; }
  if (e.target === canvas) try { canvas.setPointerCapture(e.pointerId); } catch { /* 已放開 */ }
});
addEventListener('pointermove', e => {
  const p = fingers.get(e.pointerId); if (!p || mode !== 'play') return;
  const [x0, y0] = p, dx = e.clientX - x0, dy = e.clientY - y0; p[0] = e.clientX; p[1] = e.clientY; moved += Math.hypot(dx, dy);
  if (fingers.size === 2) {
    const q = pinchOf(); let turn = between(q.angle - pinch.angle);
    if (!twisting) { twist += turn; turn = 0; twisting = Math.abs(twist) > TWIST; }
    gesture(pinch.x, pinch.y, q.x, q.y, q.size / pinch.size, turn); pinch = q; glide.x = glide.y = 0;
  } else if (moved > DRAG) {
    if (e.pointerType === 'mouse' && (e.buttons & 2 || e.shiftKey)) { goal.az -= dx / W * 3.4; goal.el += dy * .004; limitView(); }
    else { const x = goal.x, y = goal.y, dt = clamp((e.timeStamp - lastMove) / 1000, .004, .1); gesture(x0, y0, e.clientX, e.clientY); glide.x += ((goal.x - x) / dt - glide.x) * .35; glide.y += ((goal.y - y) / dt - glide.y) * .35; }
  }
  lastMove = e.timeStamp;
});
function lift(e) {
  if (!fingers.delete(e.pointerId)) return; pinch = null;
  // 停住才放手就不滑；太快也限制，不會一下衝出地圖
  const speed = Math.hypot(glide.x, glide.y), top = goal.d * .6; if (calm || fingers.size || e.timeStamp - lastMove > 70) glide.x = glide.y = 0; else if (speed > top) { glide.x *= top / speed; glide.y *= top / speed; }
  if (e.type === 'pointercancel' || fingers.size || mode !== 'play' || moved > DRAG || onTag || S.res) return;
  let best = -1, distance = 1;                                       // 點在檯面到武器頂端之間都算；拉近時範圍跟著變大
  SLOTS.forEach((_, i) => { const v = slotViews[i], z = slotTop(i), [x, y] = project(v.x, v.y, z), top_ = project(v.x, v.y, z + (isBoat(i) ? 8 : 6))[1], side = project(v.x + Math.cos(view.az + Math.PI / 2) * 6.6, v.y + Math.sin(view.az + Math.PI / 2) * 6.6, z), reach = Math.max(30, Math.hypot(side[0] - x, side[1] - y)), d = Math.hypot(x - e.clientX, clamp(e.clientY, Math.min(top_, y), Math.max(top_, y)) - e.clientY) / reach; if (d < distance) { distance = d; best = i; } });
  if (best >= 0) { lastTap.t = 0; sound('tap'); pickSlot(best); return; }
  // 在空的地方點兩下：放大那裡
  if (e.timeStamp - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 36) { lastTap.t = 0; gesture(e.clientX, e.clientY, e.clientX, e.clientY, 1.7); return; }
  lastTap = {t: e.timeStamp, x: e.clientX, y: e.clientY}; closePanel();
}
addEventListener('pointerup', lift); addEventListener('pointercancel', lift); canvas.addEventListener('contextmenu', e => e.preventDefault());
$('tags').addEventListener('click', e => { if (moved > DRAG && e.detail) { e.stopPropagation(); e.preventDefault(); } }, true);   // 從牌子上開始拖曳，不算點牌子
canvas.addEventListener('wheel', e => { if (mode !== 'play') return; e.preventDefault(); gesture(e.clientX, e.clientY, e.clientX, e.clientY, Math.exp(-clamp(e.deltaY, -120, 120) * .0016)); }, {passive: false});
// 按鈕縮放：以沒被面板遮住的畫面中心為準
const zoomBy = k => { glide.x = glide.y = 0; goal.d /= k; limitView(); };
$('zoomIn').onclick = () => zoomBy(1.4); $('zoomOut').onclick = () => zoomBy(1 / 1.4); $('turn').onclick = () => { goal.az += Math.PI / 4; };
canvas.addEventListener('webglcontextlost', () => location.reload());
document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); if (document.hidden && mode === 'play') show('pause'); const {C: ctx} = audio(); if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
addEventListener('resize', resize);

// ---------- 主迴圈 ----------
// 清晰度：每 45 格量一次。跑得順就調高一點，跑不動就調低；調低沒有比較順，表示不是畫面太細，就調回來
const FINEST = Math.min(devicePixelRatio || 1, world.mobile ? 2.2 : 2);
const gauge = {list: [], best: 99, good: 0, skip: true, top: FINEST, low: null, high: null, rest: 0, fight: [], fps: 0};
function setRes(v) { world.setDpr(fullDpr = v); gauge.skip = true; gauge.good = 0; }
function measure(ms) {
  const g = gauge; if (ms > 400 || ms <= 0) return; g.list.push(ms); if (g.list.length < 45) return;
  const mean = g.list.reduce((a, b) => a + b) / 45, slow = g.list.sort((a, b) => a - b)[33]; g.list = [];      // slow：四分之三的格子都比這個快
  g.fps = 1000 / mean; if (mode === 'play' && S.ph === 'fight') g.fight.push(g.fps); if (mode === 'settings') showFps();
  if (saver) return; if (g.skip) { g.skip = false; return; } if (g.rest) g.rest--;
  const dpr = world.dpr, {low, high} = g; g.low = g.high = null;
  if (low && slow > low.slow * .92) { g.rest = 20; g.top = FINEST; return setRes(low.from); }
  if (high && slow > Math.max(18.5, g.best * 1.15)) { g.top = high.from; return setRes(high.from); }
  if (slow > 24 && !g.rest && dpr > .85) { g.top = Math.min(g.top, dpr - .05); g.low = {from: dpr, slow}; return setRes(Math.max(.8, dpr - (slow > 34 ? .4 : .2))); }
  g.best = Math.min(g.best, slow); g.good = slow <= Math.max(9, Math.min(18.5, g.best * 1.15)) ? g.good + 1 : 0;
  if (g.good >= 4 && dpr + .1 <= g.top) { g.high = {from: dpr}; setRes(Math.min(g.top, dpr + .2)); }
}
function showFps() { const f = gauge.fight; $('fps').textContent = `現在每秒 ${Math.round(gauge.fps) || '…'} 格，清晰度 ${Math.round(world.dpr / FINEST * 100)}%。` + (f.length ? `上一波戰鬥平均每秒 ${Math.round(f.reduce((a, b) => a + b) / f.length)} 格，最慢 ${Math.round(Math.min(...f))} 格。` : ''); }
let last = performance.now(), bank = 0, panelGold = 0;
function frame(now) {
  measure(now - last);
  const dt = Math.min(.1, (now - last) / 1000), time = now / 1000; last = now;
  const running = mode === 'play' && !halted, pace = S.ph === 'fight' ? speed : 1;
  if (running && S.ph === 'fight') { bank += dt * speed; while (bank >= 1 / 30) { bank -= 1 / 30; C.step(S, 1 / 30); if (S.ph !== 'fight') { bank = 0; break; } } }
  handleEvents();
  if (S.ph === 'card' && mode === 'play' && (cardTimer -= dt) <= 0) showCards();
  if (S.res && mode === 'play' && (overTimer -= dt) <= 0) showEnd();
  shownTide += (S.tide - shownTide) * Math.min(1, dt * 3); world.setTide(shownTide, S.silt);
  drawSlots(dt, time); drawFoes(time, halted && mode === 'play' ? 0 : dt); drawShots(); drawGuides(time);
  if (mode !== 'pause' && !(halted && mode === 'play')) fx.step(dt * pace, H * world.dpr, cam.fov);
  if (!calm) world.setTime(time);
  moveCamera(dt); ending.frame(dt, mode !== 'end'); world.draw(); document.body.classList.toggle('flying', title.flying && mode === 'play'); hud(); teach.frame(dt, mode === 'play' && !title.flying, W, H, calm); if ((musicClock += dt) > .3) { musicClock = 0; tuneMusic(); } drawTags(); drawOverlay(dt);
  // 開著武器面板時，軍費變了就更新按鈕
  if (selected >= 0 && S.gold !== panelGold && mode === 'play') { panelGold = S.gold; const y = $('body').scrollTop; pickSlot(selected); $('body').scrollTop = y; }
  if (ducked > 0 && (ducked -= dt) <= 0) setMusic(); if (hurtTimer > 0) hurtTimer -= dt; $('hurt').style.opacity = Math.max(0, hurtTimer) * 1.6;
  if (toastTimer > 0 && (toastTimer -= dt) <= 0) $('toast').hidden = true; if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) $('banner').hidden = true;
}
const title = makeTitle({world, view, goal, aim: aimCamera, fx, calm, home, enter: () => { if (!replaying) return ready(); replaying = false; if (historyFrom === 'menu') return openMenu(); title.stop(); show('pause'); homeView(); }, size: () => ({W, H})});
const ending = makeEnding({world, view, fx, calm, sky: skyAt, sound, tide: v => world.setTide(v, S.silt), size: () => ({W, H}), stage: on => foeViews.forEach(v => { v.g.visible = !on; }), onStory: () => tuneMusic()});
const teach = makeTeach({C, state: () => S, home, close: closePanel, lane: l => laneTags[l], slotAt: i => { const p = C.pos(S, i); return project(p.x, p.y, slotTop(i)); }, lookingAt: () => ({any: !$('panel').hidden, slot: selected, lane: panelLane, tide: tideOpen})});
showMute(); showQuality(); openMenu(); frame(performance.now());
$('load').style.opacity = 0; setTimeout(() => $('load').remove(), 600);
world.renderer.setAnimationLoop(now => { if (!saver || now - last > 30) frame(now); });   // 省電：每秒最多約 30 格
window.game = {world, ending, get S() { return S; }, get mode() { return mode; }, get music() { return music; }, get teach() { return teach; }, C, start, frame, goal, view, pickSlot, showLane, showTide, closePanel, showCards, project, set level(v) { level = v; }, stop() { world.renderer.setAnimationLoop(null); }};
window.ready = true;
(function rest() { world.loadRest().catch(() => setTimeout(rest, 3000)); })();     // 主頁出現後才載：其他船和武器、全尺寸貼圖
