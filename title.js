// 台江潮戰：主頁和開場。鏡頭從內海往西看，太陽在水道外的海上；按下開始後飛到平常的戰場視角
import {makeLife} from './life.js';
const HALF = Math.PI / 2;
const SHOTS = {                                                                  // az 鏡頭在目標的哪一邊，el 仰角，d 距離，x y 目標
  home: {az: HALF - .03, el: .10, d: 150, x: 46, y: -8}, homeWide: {az: HALF + .03, el: .11, d: 166, x: 27, y: -8},
  sea: {az: HALF + .10, el: .075, d: 120, x: 12, y: -62}, fort: {az: HALF - .55, el: .22, d: 74, x: 82, y: 2}, lagoon: {az: HALF + .2, el: .62, d: 235, x: 10, y: 48}
};
const LINES = [['sea', '1661 年春天，鄭\u2060成\u2060功的船隊來到台江。', '這片內海，在今天的臺南。'], ['fort', '你是熱蘭遮城的荷蘭守軍。', '城裡大約九百人，援軍還很遠。'], ['lagoon', '看準潮水，守住城堡。', '漲潮時大船進得來，退潮時會卡在淺灘上。']];
const HOLD = 5.2;                                                                // 每句停幾秒
export function makeTitle({world, view, goal, aim, fx, calm, home, unlockSound, enter, size}) {
  const {scene} = world, $ = id => document.getElementById(id), fleet = [];
  // 海上的船：只在主頁和開場出現
  for (const [name, x, y, s, turn] of [['flagship', 22, -96, 1.1, 1.9], ['cruiser', 52, -132, 1.15, 1.75], ['cruiser', -14, -122, 1.15, 1.8], ['gunboat', 34, -58, 1.15, 2.1], ['gunboat', -34, -86, 1.1, 1.7], ['gunboat', 74, -170, 1.2, 1.7]]) {
    const g = world.unit(name); g.scale.setScalar(s); scene.add(g); fleet.push({g, x, y, turn, s, name});
  }
  const life = makeLife(world, fleet), FAR = 150;                                   // 海鳥、船頭浪花；船隊從 150 外慢慢開過來
  let sail = 0;
  let from = null, to = null, t = 0, span = 1, step = -1, hold = 0, puff = 2, clock = 0;
  const wide = () => { const {W, H} = size(); return W > H; };
  const fly = (shot, seconds) => { from = {...view}; to = {...shot}; while (to.az - from.az > Math.PI) from.az += 2 * Math.PI; while (from.az - to.az > Math.PI) from.az -= 2 * Math.PI; t = 0; span = calm ? .001 : seconds; };
  function line(i) {
    step = i; hold = 0;
    if (i >= LINES.length) return finish();
    const [shot, big, small] = LINES[i]; fly(SHOTS[shot], i ? 2.6 : 2.2);
    $('storyBig').textContent = big; $('storySmall').textContent = small; $('storyDots').textContent = `${i + 1}／${LINES.length}`;
    $('storyText').style.animation = 'none'; void $('storyText').offsetWidth; $('storyText').style.animation = '';
  }
  function finish() { step = -1; enter(); }
  return {
    open() { step = -1; to = null; sail = 0; Object.assign(view, wide() ? SHOTS.homeWide : SHOTS.home); Object.assign(goal, view); fleet.forEach(f => f.g.visible = true); },
    story() { fleet.forEach(f => f.g.visible = true); line(0); }, next() { if (step >= 0) line(step + 1); }, skip() { if (step >= 0) finish(); },
    // 飛到戰場：從西下的太陽繞回平常的視角
    dive() { home(); fly({...goal}, 2.4); },
    get flying() { return !!to; }, stop() { if (to) { Object.assign(view, goal); to = null; } fleet.forEach(f => f.g.visible = false); },
    // 回傳 true 表示鏡頭由這裡控制
    frame(dt, mode) {
      clock += dt; const show = mode === 'menu' || mode === 'story'; life.show(show); sail += dt;
      if (show) fleet.forEach(f => { f.g.userData.shade.visible = view.el > .3; });      // 貼著海面看，影子會碎成黑點
      if (show && !calm) {
        const back = FAR * Math.exp(-sail / 30), pace = back / 30;                 // 一開始快，越靠近越慢，最後只剩隨浪起伏
        fleet.forEach((f, i) => { const c = Math.cos(f.turn), q = Math.sin(f.turn), drift = Math.sin(clock * .05 + i * 2) * 3 - back; f.g.position.set(f.x + c * drift, f.y + q * drift, world.water.position.z + Math.sin(clock * 1.1 + i) * .28); f.g.rotation.set(Math.sin(clock * .9 + i) * .04, Math.sin(clock * 1.1 + i + .8) * .022, f.turn + Math.sin(clock * .21 + i) * .03); });
        life.step(dt, clock, fx, Math.min(1, .35 + pace * .4));
        if ((puff -= dt) < 0) { puff = 3.5 + Math.random() * 4; const a = [[62, 0, 9], [82, 6, 9], [22, -96, 6]][Math.floor(Math.random() * 3)]; fx.flash(a[0], a[1], a[2], -.3, a[1] > -50 ? -1 : .9, .9); }
      } else if (show) fleet.forEach(f => { f.g.position.set(f.x, f.y, world.water.position.z); f.g.rotation.z = f.turn; });
      if (to) { t += dt; const k = Math.min(1, t / span), e = k * k * (3 - 2 * k); for (const key in to) view[key] = from[key] + (to[key] - from[key]) * e; if (k === 1) { to = null; if (mode === 'play') fleet.forEach(f => f.g.visible = false); } }
      else if (!show) return false;
      if (step >= 0 && !to && (hold += dt) > HOLD && !calm) line(step + 1);
      const v = {...view}; if (show && !calm) { v.az += Math.sin(clock * .11) * .05; v.x += Math.sin(clock * .07) * 3; }
      aim(v); return true;
    }
  };
}
