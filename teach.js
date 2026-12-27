// 台江潮戰：新手教學。直接在第一波裡帶著做，每一步等玩家自己做完才往下
// 第一波換成固定的教學波：大熕船走鹿耳門，開戰後退潮，剛好卡在淺灘上
const WAVE = {th: 'steel', tide: 1, turn: 13, spring: 0, q: [{t: 0, type: 'cruiser', l: 0}, {t: 3, type: 'launch', l: 0}, {t: 5.5, type: 'launch', l: 0}, {t: 8, type: 'launch', l: 0}]};
const NORTH = [6, 7, 5];                                                          // 鹿耳門旁邊的沙洲砲位
const HAND = '<svg viewBox="0 0 48 60" width="48" height="60" aria-hidden="true"><path d="M17 27V7.5a5 5 0 0 1 10 0V24l13 3.2c3.6.9 5.6 4 5.1 7.7l-1.6 11.4C42.6 53 38 57 31.600 57H26c-4.600 0-7.700-1.800-10.300-5.400L4.800 36.600c-3-4.300 2.300-9 6.300-5.700Z" fill="#fff6e2" stroke="#33200f" stroke-width="3" stroke-linejoin="round"/></svg>';

export function makeTeach({C, state, slotAt, lane, lookingAt, home, close}) {
  const $ = id => document.getElementById(id), hand = $('hand'), halo = $('halo');
  hand.innerHTML = HAND;
  let step = -1, level = '', looked = false, stranded = false, wait = 0, bob = 0;
  const free = () => NORTH.find(i => !state().tw[i]) ?? NORTH[0], has = a => state().tw.some(t => t && t.a === a);
  const buildButton = () => $('body').querySelector('.main'), pickButton = a => $('body').querySelector(`[data-arm=${a}]`);
  // 蓋武器：先指砲位，再指要選的武器，最後指「蓋」
  const guide = a => () => { const at = lookingAt(); if (at.slot < 0 || state().tw[at.slot]) return {slot: free()}; const b = pickButton(a); return {el: b && b.getAttribute('aria-pressed') !== 'true' ? b : buildButton()}; };
  const STEPS = [
    {say: '先蓋一座<b>重砲</b>，專打大船。點發亮的「＋」。', open: '選「重砲」，再按下面的紅色按鈕。', aim: guide('cannon'), done: () => has('cannon')},
    {say: '點右上角的<b>潮水</b>，看水什麼時候會變。', open: '開戰後會退潮。大船退潮時會卡在鹿耳門。看完按「關閉」。', aim: () => ({el: lookingAt().tide ? $('closePanel') : $('tide')}), see: () => lookingAt().tide, done: () => looked && !lookingAt().any},
    {say: '點<b>鹿耳門</b>的牌子，看誰會來。', open: '大熕船交給重砲，舢舨要靠火槍隊。看完按「關閉」。', aim: () => ({el: lookingAt().lane === 0 ? $('closePanel') : lane(0)}), see: () => lookingAt().lane === 0, done: () => looked && !lookingAt().any},
    {say: '再蓋一隊<b>火槍隊</b>，專打小船和敵兵。', open: '選「火槍隊」，再按下面的紅色按鈕。', aim: guide('bolt'), done: () => has('bolt')},
    {say: '布置好了，按<b>開戰</b>。軍費有剩也可以再蓋。', aim: () => ({el: lookingAt().any ? $('closePanel') : $('fight')}), done: () => state().ph === 'fight'},
    {say: '武器會自動開火。等潮水退下去……', aim: () => null, done: () => stranded},
    {say: '<b>大船擱淺了！</b>現在重砲打它，傷害是 2.5 倍。', aim: () => null, done: () => state().ph !== 'fight'}
  ];
  const text = (html, i) => { if ($('coachText').dataset.key === i) return; $('coachText').dataset.key = i; $('coachText').innerHTML = html; };
  function go(i) { step = i; looked = false; wait = 0; if (i) close(); if (i < 5) home(); $('coachStep').textContent = i < 5 ? `教學 ${i + 1}／5` : '教學'; $('fight').disabled = i < 4; }
  function stop() { if (level) { state().level = level; level = ''; } step = -1; $('coach').hidden = hand.hidden = halo.hidden = true; $('fight').disabled = false; delete document.body.dataset.teach; }
  $('coachSkip').onclick = stop;
  return {
    get on() { return step >= 0; }, stop,
    // 開局後呼叫：換成教學波。這一波照輕鬆難度算，打完就回到玩家選的難度
    begin() { const S = state(); S.wave = {...WAVE, q: WAVE.q.map(e => ({...e}))}; S.tide = 1; level = S.level; S.level = 'easy'; stranded = false; document.body.dataset.teach = 1; go(0); },
    event(e) { if (e.e === 'ground') stranded = true; },
    frame(dt, visible, W, H, calm) {
      if (step < 0) return;
      $('coach').hidden = !visible; hand.hidden = halo.hidden = true; if (!visible) return;
      const s = STEPS[step]; if (s.see && s.see()) looked = true;
      if (s.done() && (wait += dt) > .25) { if (step + 1 < STEPS.length) go(step + 1); else stop(); return; }
      const inside = s.open && (s.see ? s.see() : lookingAt().slot >= 0 && !state().tw[lookingAt().slot]);
      text(inside ? s.open : s.say, step + (inside ? 'b' : 'a'));
      const t = s.aim(); if (!t || s.done()) return;
      let x, y, w, h;
      if (t.el) { const r = t.el.getBoundingClientRect(); if (!r.width) return; [x, y, w, h] = [r.left + r.width / 2, r.top + r.height / 2, r.width + 10, r.height + 10]; if (y > H - 6) t.el.scrollIntoView({block: 'nearest'}); }
      else { const [X, Y, z] = slotAt(t.slot); if (z > 1) return; [x, y, w, h] = [X, Y, 46, 46]; }
      x = Math.min(W - 8, Math.max(8, x)); y = Math.min(H - 8, Math.max(8, y));
      bob += dt; const k = calm ? 0 : Math.sin(bob * 5) * 4, low = y + h / 2 + 62 > H;    // 下面放不下就從上面指
      halo.hidden = hand.hidden = false; halo.style.cssText = `width:${w}px;height:${h}px;border-radius:${t.el ? 10 : 50}px;transform:translate(${x - w / 2}px,${y - h / 2}px)`;
      const hx = Math.min(W - 50, Math.max(2, x + Math.min(w * .22, 60) - 22));
      hand.style.transform = low ? `translate(${hx}px,${y - h / 2 - 50 - k}px) scaleY(-1)` : `translate(${hx}px,${y + h * .28 + k}px)`;
    }
  };
}
