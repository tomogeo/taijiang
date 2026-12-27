// 台江潮戰：勝敗畫面和歷史結尾。鏡頭轉向熱蘭遮城；守住時星星一顆一顆亮，失守時城上的旗子降下。
// 最後接 1662 年 2 月的真實結局：荷軍依條約舉旗、打鼓、列隊上船（條約第六條，出處見規劃筆記）
const SUN_SIDE = -Math.PI / 2;                                                    // 從外海往東看，夕陽照在城牆上
// az 鏡頭在目標的哪一邊，el 仰角，d 距離，x y z 目標；直式和橫式各一組。歷史結尾的鏡頭有起點和終點，慢慢移過去
const SHOTS = {
  win: {tall: {az: SUN_SIDE + .5, el: .3, d: 118, x: 74, y: 0, z: 9}, wide: {az: SUN_SIDE + .5, el: .24, d: 92, x: 78, y: 0, z: 9}},
  lose: {tall: {az: SUN_SIDE - .12, el: .16, d: 66, x: 63, y: -6, z: 14}, wide: {az: SUN_SIDE - .12, el: .15, d: 60, x: 68, y: -6, z: 13}}
};
const FILM = {
  gate: {sec: 9, tall: [{az: SUN_SIDE - .42, el: .10, d: 13, x: 88.6, y: -12, z: 3.1}, {az: SUN_SIDE - .62, el: .17, d: 25, x: 85.5, y: -12, z: 4.2}], wide: [{az: SUN_SIDE - .42, el: .10, d: 13, x: 87.6, y: -12, z: 3}, {az: SUN_SIDE - .62, el: .15, d: 26, x: 84, y: -12, z: 4}]},
  march: {sec: 9, follow: true, tall: [{az: SUN_SIDE - .78, el: .05, d: 9.5, x: 2.2, y: -14.9, z: 2.9}, {az: SUN_SIDE - .3, el: .09, d: 12, x: 3.4, y: -14.9, z: 2.9}], wide: [{az: SUN_SIDE - .78, el: .05, d: 9.5, x: 3, y: -14.9, z: 2.7}, {az: SUN_SIDE - .3, el: .08, d: 12.5, x: 4.6, y: -14.9, z: 2.8}]},
  sea: {sec: 10, tall: [{az: .22, el: .15, d: 29, x: 50, y: -21.5, z: 2.2}, {az: .36, el: .19, d: 33, x: 47, y: -23, z: 2.6}], wide: [{az: .24, el: .13, d: 29, x: 50, y: -22.5, z: 2.6}, {az: .38, el: .17, d: 33, x: 47, y: -24, z: 3.2}]},
  leave: {sec: 11, tall: [{az: -1.12, el: .09, d: 38, x: 57, y: -13, z: 7}, {az: -.95, el: .14, d: 52, x: 56.5, y: -12, z: 11}], wide: [{az: -1.0, el: .09, d: 38, x: 56, y: -14, z: 6.5}, {az: -.85, el: .13, d: 50, x: 55, y: -14, z: 10}]}
};
// 每句話：用哪些鏡頭 [鏡頭, 第幾秒切過去]、停幾秒、隊伍這時最少走到第幾秒
const LINES = [
  {cuts: [['gate', 0]], hold: 9, from: 0, big: '真實的歷史裡，城沒有守住。', small: '被圍大約九個月後，荷軍在 1662 年 2 月 1 日簽約投降。'},
  {cuts: [['march', 0], ['sea', 7.5]], hold: 15, from: 8.5, big: '條約准許他們\n舉著旗、打著鼓，列隊上船。', small: '火繩點著，槍也裝好彈。'},
  {cuts: [['leave', 0]], hold: 1e9, from: 23, big: '荷蘭人在大員的三十八年，\n到這裡結束。', small: '熱蘭遮城就是今天的安平古堡一帶。'}
];
const REST = 9;                                                                   // 成績停幾秒才接歷史
const KINDS = ['gun1', 'gun2', 'gun3', 'pot1', 'pot2', 'officer', 'porter', 'drum', 'flag'], FILES = [...KINDS, 'guard', 'sloop', 'oar'];
const SIZE = 1.35, PACE = 1.5, SWING = .34, BEAT = Math.PI * PACE / (2 * Math.sin(SWING) * .98 * SIZE);   // 步伐跟前進的速度對得上，腳才不會滑
// 隊伍走的路：城門→沙灘→划艇
const PATH = [[90.4, -8.4], [90.4, -11.2], [89.2, -13.6], [86, -14.6], [78, -14.9], [66, -15.2], [58, -15.6], [53.5, -16.6], [51.3, -18.8]];
// 隊形：軍官帶頭，後面旗手、鼓手，再來是扛槍的兵；隊尾有人扛行李
const ROWS = [['officer'], ['flag', 'flag'], ['drum', 'drum'], ['gun1', 'pot1'], ['gun3', 'gun2'], ['pot2', 'gun1'], ['gun2', 'gun3'], ['gun1', 'pot2'], ['pot1', 'gun2'], ['drum', 'flag'], ['gun3', 'pot1'], ['gun2', 'gun1'], ['pot2', 'gun3'], ['gun1', 'gun2'], ['porter', 'gun3'], ['pot1', 'porter'], ['porter', 'pot2'], ['gun2', 'porter']], GAP = 2.45;
const GUARDS = [[95.6, -12.3, -1.62], [100.4, -12.6, -1.5], [83.6, -12.0, -1.5], [79.0, -12.2, -1.66], [45.5, -10.5, -.95]];   // 在旁邊看的鄭軍（示意）
const SHIPS = [[14, -40, 2.7, 1.25], [-16, -66, 2.9, 1.3], [38, -98, 2.5, 1.35]];   // 海上等著的荷蘭船
const ease = k => k * k * (3 - 2 * k), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

import {unpack} from './unpack.js';
export function makeEnding({world, view, fx, calm, sky, sound, tide, size, stage, onStory}) {
  const {THREE, scene, cam} = world, $ = id => document.getElementById(id), box = $('end');
  let phase = '', step = 0, t = 0, clock = 0, from = null, to = null, fly = 0, span = 1, stars = 0, lit = 0, dropped = 0, dropping = false, cut = 0, late = 0, film = null, next = null, auto = true, shift = [0, 0], cast = null, flag = null, waiting = null;
  const at = {az: 0, el: 1, d: 300, x: 0, y: 0, z: 0};
  const shot = name => { const {W, H} = size(); return SHOTS[name][W > H ? 'wide' : 'tall']; };

  // ---------- 旗子：從烘好的城堡裡把旗面拆出來，才能單獨降下 ----------
  function splitFlag() {
    if (flag) return flag;
    let fort = null; scene.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.geometry.index && m.name === 'fort') fort = m; });
    if (!fort) return null;
    fort.updateMatrixWorld(true);
    const P = fort.geometry.attributes.position, I = fort.geometry.index, v = new THREE.Vector3(), cloth = [], rest = [];
    const inside = i => { v.fromBufferAttribute(P, i).applyMatrix4(fort.matrixWorld); return v.x > 53.95 && v.x < 60.3 && v.y > -8 && v.y < -6.6 && v.z > 20 && v.z < 24.7 ? v.x : -1; };
    for (let i = 0; i < I.count; i += 3) { const a = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], x = a.map(inside); (Math.min(...x) > 0 && Math.max(...x) > 54.15 ? cloth : rest).push(...a); }
    if (!cloth.length) return null;
    const part = list => { const g = new THREE.BufferGeometry(); for (const k in fort.geometry.attributes) g.setAttribute(k, fort.geometry.attributes[k]); g.setIndex(new THREE.BufferAttribute(new I.array.constructor(list), 1)); g.boundingSphere = fort.geometry.boundingSphere; return g; };
    const mesh = new THREE.Mesh(part(cloth), fort.material); mesh.matrixAutoUpdate = false; mesh.matrix.copy(fort.matrix); mesh.frustumCulled = false; fort.geometry = part(rest); fort.parent.add(mesh);
    return flag = {mesh, z: mesh.matrix.elements[14]};
  }
  function lower(k) { const f = splitFlag(); if (!f) return; f.mesh.matrix.elements[14] = f.z - 10.6 * k; f.mesh.matrixWorldNeedsUpdate = true; f.mesh.visible = k < 1; dropped = k; }

  // ---------- 隊伍：走路在著色器裡動，一種人一次畫完 ----------
  // 平滑的法線：同一個位置、角度差不多的面合在一起算，稜角保留
  function normals(pos, idx) {
    const n = pos.length / 3, own = new Float32Array(pos.length), at_ = new Map(), key = i => pos[i * 3].toFixed(2) + pos[i * 3 + 1].toFixed(2) + pos[i * 3 + 2].toFixed(2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), out = new Float32Array(pos.length);
    for (let i = 0; i < idx.length; i += 3) { a.fromArray(pos, idx[i] * 3); b.fromArray(pos, idx[i + 1] * 3).sub(a); c.fromArray(pos, idx[i + 2] * 3).sub(a); b.cross(c); const f = [b.x, b.y, b.z, b.length() || 1]; for (let k = 0; k < 3; k++) { const v = idx[i + k], q = key(v); for (let m = 0; m < 3; m++) own[v * 3 + m] += f[m]; at_.has(q) ? at_.get(q).push(f) : at_.set(q, [f]); } }
    for (let i = 0; i < n; i++) { a.fromArray(own, i * 3).normalize(); b.set(0, 0, 0); for (const f of at_.get(key(i)) || []) if ((a.x * f[0] + a.y * f[1] + a.z * f[2]) / f[3] > .55) b.add(c.set(f[0], f[1], f[2])); (b.lengthSq() ? b.normalize() : a).toArray(out, i * 3); }
    return new THREE.BufferAttribute(out, 3);
  }
  const LIGHT = `
void main(){
  vec3 N=normalize(nn); if(dot(N,cameraPosition-w)<0.) N=-N;
  vec3 c=texture2D(map,u).rgb*tint_; float hi=max(c.r,max(c.g,c.b)), low=min(c.r,min(c.g,c.b)); c=max(mix(vec3(dot(c,vec3(.3,.59,.11))),c,mix(1.35,1.,smoothstep(.45,.8,1.-low/max(hi,.001)))),0.);
  float d=max(dot(N,sun),0.), rim=pow(1.-abs(dot(N,normalize(cameraPosition-w))),3.);
  c*=vec3(2.6,1.75,1.08)*d+mix(vec3(1.40,.84,.52),vec3(1.42,1.02,.82),N.z*.5+.5)+vec3(.55,.30,.14)*rim; c=c*(1.+c*.12)/(1.+c*.62);   // 沙灘反光讓背光面也有顏色
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;
  // 走路：每個點知道自己是哪個部位（0 身體 1 頭 2 左腿 3 右腿 4 左手 5 右手 6 槍、旗、鼓）。who：步伐先後、步幅、個性、身體前傾
  const WALK = `uniform float time; attribute float part; attribute vec4 who;
vec2 turn(vec2 q,float a){ return vec2(q.x*cos(a)-q.y*sin(a),q.y*cos(a)+q.x*sin(a)); }
vec3 walk(vec3 p){
  float ph=time*${BEAT.toFixed(3)}+who.x, A=who.y, sn=sin(ph), cs=cos(ph);
  if(part>1.5&&part<3.5){
    float side=part<2.5?1.:-1., k=1.-smoothstep(.84,1.03,p.z), low=1.-smoothstep(.47,.60,p.z), foot=1.-smoothstep(.09,.17,p.z);
    vec2 q=vec2(p.x,p.z-.10); q=turn(q,(max(0.,sn*side)*.20-max(0.,-sn*side)*.34)*A*foot); p.x=q.x; p.z=q.y+.10;
    q=turn(vec2(p.x,p.z-.53),-(.05+max(0.,cs*side)*(.62-.60*sn*side)*1.02)*A*low); p.x=q.x; p.z=q.y+.53;
    q=turn(vec2(p.x,p.z-.98),(sn*side*${SWING.toFixed(2)}+.09)*A*k); p.x=q.x; p.z=q.y+.98;
  } else {
#ifdef FREE_R
    if(part>4.5&&part<5.5){ float b=(sn*.46+.05*sin(who.z*9.))*A*FREE_R, w_=1.-smoothstep(1.36,1.66,p.z), e=1.-smoothstep(1.16,1.34,p.z); vec2 q=turn(vec2(p.x,p.z-1.27),(max(0.,b)*.9+.12)*e); p.x=q.x; p.z=q.y+1.27; q=turn(vec2(p.x,p.z-1.62),b*w_); p.x=q.x; p.z=q.y+1.62; }
#endif
#ifdef FREE_L
    if(part>3.5&&part<4.5){ float b=-sn*.46*A*FREE_L, w_=1.-smoothstep(1.36,1.66,p.z), e=1.-smoothstep(1.16,1.34,p.z); vec2 q=turn(vec2(p.x,p.z-1.27),(max(0.,b)*.9+.12)*e); p.x=q.x; p.z=q.y+1.27; q=turn(vec2(p.x,p.z-1.62),b*w_); p.x=q.x; p.z=q.y+1.62; }
#endif
#ifdef DRUM
    if(part>3.5&&part<5.5){ float s=part<4.5?0.:3.14; p.z+=smoothstep(.18,.42,p.x)*max(0.,sin(ph*2.+s))*.12*A; }
#endif
#ifdef CLOTH
    if(part>5.5&&p.z>2.3){ float f=clamp(.34-p.x,0.,2.2); p.y+=sin(p.x*2.6+time*4.4+who.z*6.)*.17*min(f,1.); p.z-=f*f*.03; }
#endif
    if(part>.5&&part<1.5){ float a=sin(time*(.35+who.z*.2)+who.z*20.)*.30+who.z*.2-.1; p.xy=turn(p.xy,a); vec2 q=turn(vec2(p.x,p.z-1.72),sin(ph*2.)*.025*A-.03*who.z); p.x=q.x; p.z=q.y+1.72; }
    else p.xy=turn(p.xy,sn*.10*A*smoothstep(.95,1.5,p.z)*(part>5.5?.35:1.));
    p.x+=max(p.z-1.,0.)*who.w;
  }
  p.z+=(abs(cs)-.75)*.05*A; p.y+=cs*.024*A;
  return p;
}`;
  function solid(d) {
    const g = new THREE.BufferGeometry(), Q = d.pos, pos = new Float32Array(Q.length), idx = d.idx; for (let i = 0; i < Q.length; i++) pos[i] = d.lo[i % 3] + Q[i] / 65535 * d.size[i % 3];
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', normals(pos, idx)); g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2, true)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.setAttribute('part', new THREE.BufferAttribute(d.part ? Float32Array.from(d.part) : new Float32Array(pos.length / 3), 1)); return g;
  }
  function shadow(d) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(d.shade.pos.buffer), v => v * .002), 3)); g.setIndex(new THREE.BufferAttribute(d.shade.idx, 1));
    g.setAttribute('part', new THREE.BufferAttribute(d.shade.part ? Float32Array.from(d.shade.part) : new Float32Array(d.shade.n), 1)); return g;
  }
  async function load() {
    const loader = new THREE.TextureLoader(), models = await unpack('art/end.json').catch(() => unpack('art/end.json')), get = async n => { const d = models['e_' + n], map = await loader.loadAsync(`art/e_${n}.webp`); map.colorSpace = THREE.SRGBColorSpace; return {n, d, map}; };
    const art = await Promise.all(FILES.map(n => get(n).catch(() => get(n))));
    const root = new THREE.Group(), sun = {value: new THREE.Vector3(.646, -.627, .436).normalize()}, time = {value: 0}, men = {}, still = {value: 0};
    root.visible = false; scene.add(root);
    const crowd = (g, sg, map, count, defines, who, tint) => {
      for (const q of [g, sg]) { q.setAttribute('who', new THREE.InstancedBufferAttribute(who, 4)); q.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3)); }
      const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({side: THREE.DoubleSide, defines, uniforms: {map: {value: map}, sun, time}, vertexShader: `varying vec2 u; varying vec3 w,nn,tint_; attribute vec3 tint; ${WALK} void main(){ u=uv; tint_=tint; mat4 M=modelMatrix*instanceMatrix; vec3 p=walk(position); w=(M*vec4(p,1.)).xyz; nn=mat3(M)*(walk(position+normal*.01)-p); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: 'precision highp float; varying vec2 u; varying vec3 w,nn,tint_; uniform sampler2D map; uniform vec3 sun;' + LIGHT}), count);
      const s = new THREE.InstancedMesh(sg, new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.IncrementStencilOp, defines, uniforms: {sun, time}, vertexShader: `uniform vec3 sun; ${WALK} void main(){ mat4 M=modelMatrix*instanceMatrix; vec3 p=(M*vec4(walk(position),1.)).xyz; float up=.27, g=M[3].z+.1, t=max(p.z-g-up*(p.y-M[3].y),0.)/(sun.z-up*sun.y); p-=sun*t;   // 沙灘往城牆方向慢慢高起來，影子貼著斜坡
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: 'void main(){ gl_FragColor=vec4(.02,.035,.05,.5); }'}), count);
      s.instanceMatrix = m.instanceMatrix; m.frustumCulled = s.frustumCulled = false; s.renderOrder = 2; root.add(m, s); return m;
    };
    const rnd = i => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); }, tone = i => [.86 + rnd(i) * .3, .86 + rnd(i + 50) * .26, .84 + rnd(i + 90) * .26];
    for (const {n, d, map} of art) {
      const g = solid(d);
      if (n === 'sloop' || n === 'oar') { const count = n === 'sloop' ? 2 : 8; men[n] = crowd(g, shadow(d), map, count, {}, new Float32Array(count * 4), new Float32Array(count * 3).fill(1)); men[n].userData.shade = root.children[root.children.length - 1]; men[n].userData.shade.visible = false; continue; }
      if (n === 'guard') { men.guard = crowd(g, shadow(d), map, GUARDS.length, {}, new Float32Array(GUARDS.length * 4), Float32Array.from(GUARDS.flatMap((_, i) => tone(i)))); continue; }
      const list = COLUMN.filter(q => q.kind === n), riders = RIDERS.filter(q => q.kind === n), all = [...list, ...riders];
      const defines = {...(n === 'drum' && {DRUM: 1}), ...(n === 'flag' && {CLOTH: 1}), ...(/gun|pot/.test(n) && {FREE_R: '1.'}), ...(n === 'officer' && {FREE_R: '.45', FREE_L: '.8'}), ...(n === 'porter' && {FREE_L: '1.'})};
      men[n] = crowd(g, shadow(d), map, all.length, defines, Float32Array.from(all.flatMap((q, i) => q.seat ? [0, 0, rnd(i + 7), 0] : [(rnd(q.id) - .5) * .7, .92 + rnd(q.id + 9) * .16, rnd(q.id + 31), (rnd(q.id + 60) - .5) * .06])), Float32Array.from(all.flatMap(q => ['flag', 'officer'].includes(n) ? [1, 1, 1] : tone(q.id ?? 77))));
      men[n].userData = {list, riders};
    }
    const ships = SHIPS.map(([x, y, turn, s]) => { const g = world.unit('boat'); g.scale.setScalar(s); g.rotation.z = turn; g.position.set(x, y, 0); g.userData.shade.visible = false; root.add(g); return g; });   // 貼著海面看，船影會碎成一塊塊黑片，不畫
    // 打開的城門：門洞後面是暗的
    const door = new THREE.Shape(); door.moveTo(-1.24, 0); door.lineTo(-1.24, 1.8); door.absarc(0, 1.8, 1.24, Math.PI, 0, true); door.lineTo(1.24, 0);
    const hole = new THREE.Mesh(new THREE.ShapeGeometry(door, 10), new THREE.MeshBasicMaterial({color: 0x120c08, side: THREE.DoubleSide})); hole.rotation.x = Math.PI / 2; hole.position.set(90.4, -8.12, 1.4); root.add(hole);
    cast = {root, men, time, ships, rnd};
  }
  const prepare = () => waiting ||= load().catch(() => { waiting = null; });      // 沒載到也不影響，畫面只是少了隊伍

  const COLUMN = ROWS.flatMap((row, r) => row.map((kind, i) => ({kind, r, id: r * 2 + i, side: row.length < 2 ? 0 : i ? 1 : -1})));
  const RIDERS = [['gun3', 1.0, -.35], ['pot1', .1, .4], ['gun2', -.8, -.4], ['porter', -1.6, .35], ['flag', 1.75, .3]].map(([kind, x, y]) => ({kind, seat: [x, y]}));   // 划艇上已經上船的人
  const seg = []; let LONG = 0; for (let i = 1; i < PATH.length; i++) { const l = Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]); seg.push([LONG, l]); LONG += l; }
  function along(s) { let i = seg.findIndex(q => s < q[0] + q[1]); if (i < 0) i = seg.length - 1; const k = (s - seg[i][0]) / seg[i][1], a = PATH[i], b = PATH[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
  const M = new THREE.Matrix4(), B = new THREE.Matrix4(), O = new THREE.Matrix4(), hidden = new THREE.Matrix4().makeScale(0, 0, 0), big = new THREE.Vector3(), E = new THREE.Euler(), Q = new THREE.Quaternion(), at3 = new THREE.Vector3();
  const headway = () => calm ? 34 : 3.5 + clock * PACE;                            // 帶頭的人走了多遠
  function march(time) {
    const {men, root, rnd, ships} = cast, z0 = world.water.position.z, loop = Math.max(LONG, ROWS.length * GAP), lead = headway(); cast.time.value = calm ? .35 : time; root.visible = true;
    for (const n of KINDS) { const m = men[n], {list, riders} = m.userData;
      list.forEach((q, j) => {
        let s = lead - q.r * GAP - (rnd(q.id + 3) - .5) * .5; if (s > 0) s %= loop; if (s < 0 || s > LONG - .1) return m.setMatrixAt(j, hidden);
        const a = along(Math.max(0, s - .7)), b = along(Math.min(LONG, s + .7)), h = Math.atan2(b[1] - a[1], b[0] - a[0]), [x, y] = along(s), end = clamp((s - LONG + 2.2) / 2, 0, 1), off = q.side * Math.min(.74, .3 + s * .12) * (1 - end * .7) + (rnd(q.id + 11) - .5) * .28, px = x - Math.sin(h) * off, py = y + Math.cos(h) * off, tall = SIZE * (.95 + rnd(q.id + 21) * .1);
        const ground = s < 3.4 ? Math.max(1.5, world.height(px, py)) : Math.max(world.height(px, py), z0 - .2); M.makeRotationZ(h + (rnd(q.id + 41) - .5) * .08).scale(big.setScalar(tall)).setPosition(px, py, ground + (z0 + .55 - ground) * ease(end)); m.setMatrixAt(j, M);
      });
      riders.forEach((q, j) => { boat(1, time); M.makeRotationZ(Math.PI * (q.seat[1] > 0 ? .06 : -.05)).scale(big.setScalar(.97)).setPosition(q.seat[0], q.seat[1], .2); m.setMatrixAt(list.length + j, M.premultiply(B)); });
      m.instanceMatrix.needsUpdate = true; }
    GUARDS.forEach(([x, y, r], i) => { M.makeRotationZ(r).scale(big.setScalar(SIZE)).setPosition(x, y, world.height(x, y) - .03); men.guard.setMatrixAt(i, M); }); men.guard.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 2; i++) { boat(i, time); men.sloop.setMatrixAt(i, B); for (let k = 0; k < 4; k++) { const s = k % 2 ? 1 : -1, row = i && !calm ? time * 2.3 : 0; E.set(i ? s * (.05 + Math.cos(row) * .14) : s * .22, 0, (s > 0 ? 0 : Math.PI) + (i ? Math.sin(row) * .42 * s : .5 * s)); O.compose(at3.set(k < 2 ? -.55 : 1.1, s * 1.2, .62), Q.setFromEuler(E), big.setScalar(1)).premultiply(B); men.oar.setMatrixAt(i * 4 + k, O); } }
    men.sloop.instanceMatrix.needsUpdate = men.oar.instanceMatrix.needsUpdate = true;
    ships.forEach((g, i) => { g.position.z = z0 + rock(time, .8, i * 2) * .11; g.rotation.x = rock(time, .62, i * 3 + 1) * .017; });
  }
  // 船在浪上的起伏：兩道快慢不同的浪疊在一起，才不會像鐘擺。大船慢、小船快
  const rock = (time, speed, from) => calm ? 0 : Math.sin(time * speed + from) * .65 + Math.sin(time * speed * 1.62 + from * 2.3) * .35;
  // 兩艘划艇：0 停在岸邊等人，1 載著人划向海上的船
  function boat(i, time) {
    const z0 = world.water.position.z, go = i ? ease(clamp((calm ? 14 : time) / 46, 0, 1)) : 0, x = i ? 44.5 - go * 21 : 49.6, y = i ? -25.5 - go * 11 : -20.6, turn = i ? Math.atan2(-11, -21) : -2.35;
    E.set(rock(time, 1.25, i * 2) * .03, rock(time, 1.05, i + 4) * .022, turn); B.compose(at3.set(x, y, z0 + .12 + rock(time, 1.05, i + 2.6) * .06), Q.setFromEuler(E), big.setScalar(SIZE));
  }

  // ---------- 鏡頭 ----------
  function flyTo(name, seconds) { from = {...at}; to = shot(name); from.az += Math.round((to.az - from.az) / (2 * Math.PI)) * 2 * Math.PI; fly = 0; span = calm ? .001 : seconds; }
  function jump(name) { film = null; Object.assign(at, shot(name)); from = to = null; }
  // 歷史結尾的鏡頭：從起點慢慢移到終點；跟拍的鏡頭跟著帶頭的人走
  function play() {
    let [name, since] = LINES[step].cuts[0]; for (const c of LINES[step].cuts) if (t >= c[1] || calm) [name, since] = c;
    const {W, H} = size(), f = FILM[name], [a, b] = f[W > H ? 'wide' : 'tall'], k = calm ? 1 : clamp((t - since) / f.sec, 0, 1), e = k * (1.6 - .6 * k); film = name; from = to = null;
    for (const key in a) at[key] = a[key] + (b[key] - a[key]) * e; if (f.follow) at.x += along(Math.min(LONG - 8, headway()))[0];
  }
  function aim(v) { const c = Math.cos(v.el) * v.d; cam.position.set(v.x + Math.cos(v.az) * c, v.y + Math.sin(v.az) * c, v.z + Math.sin(v.el) * v.d); cam.lookAt(v.x, v.y, v.z); cam.updateMatrixWorld(); sky(v.el); }
  // 面板擋住的地方不算，城堡擺在剩下的正中間
  function frameView(dt) {
    const {W, H} = size(), wide = W > H, want = wide ? [-box.offsetWidth / 2, 0] : [0, box.offsetHeight / 2], k = calm || dt === 0 ? 1 : 1 - Math.exp(-dt * 7);
    shift = shift.map((s, i) => s + (want[i] - s) * k); cam.setViewOffset(W, H, shift[0], shift[1], W, H);
  }

  // ---------- 畫面 ----------
  const veil = document.createElement('div'); veil.id = 'veil'; box.before(veil);
  function dip(then) { if (calm) return then(); next = then; cut = .7; veil.style.opacity = 1; }
  function result() {
    phase = 'result'; t = 0; stage(false); box.classList.remove('story'); $('endScoreBox').hidden = false; $('endStory').hidden = true; $('endStoryGo').textContent = '真實的結局'; onStory(false);
  }
  function line(i) {
    step = i; t = 0; stage(true); clock = Math.max(clock, LINES[i].from); const {big, small} = LINES[i];
    $('epiBig').textContent = big; $('epiSmall').textContent = small; $('epiDots').textContent = `${i + 1}／${LINES.length}`; $('epiNext').textContent = i < LINES.length - 1 ? '下一句' : '看成績';
    const s = $('epiText').style; s.animation = 'none'; void $('epiText').offsetWidth; s.animation = '';
    play(); if (i === 2 && dropped < 1) dropping = true;
  }
  function story() { auto = false; if (phase === 'story') return; phase = 'story'; $('endStoryGo').textContent = '看成績'; box.classList.add('story'); $('endScoreBox').hidden = true; $('endStory').hidden = false; $('epiBig').textContent = LINES[0].big; onStory(true); clock = 0; late = 0; prepare(); dip(() => line(0)); }
  function back() { auto = false; dip(() => { result(); lit = stars; if (cast) cast.root.visible = false; jump(won ? 'win' : 'lose'); }); }
  $('endStoryGo').onclick = () => phase === 'story' ? back() : story();
  $('epiNext').onclick = () => { if (next) return; auto = false; if (step < LINES.length - 1) dip(() => line(step + 1)); else back(); };
  box.addEventListener('pointerdown', () => { auto = false; });                    // 有人在看、在點，就不要自己換畫面
  let won = false;
  const spans = () => { $('stars').replaceChildren(...(won ? [0, 1, 2].map(i => { const s = document.createElement('i'); s.textContent = '★'; s.className = i < lit ? 'on' : ''; return s; }) : [])); $('stars').hidden = !won; $('stars').setAttribute('aria-label', `${stars} 顆星`); };

  return {
    get active() { return !!phase; }, get story() { return phase === 'story'; }, get step() { return step; }, prepare,
    open(win, n) {
      won = win; stars = n; lit = calm ? n : 0; auto = !calm; next = null; cut = 0; veil.style.opacity = 0; shift = [0, 0]; clock = 0; Object.assign(at, view, {z: 0}); result(); spans();
      dropping = !win; lower(0); flyTo(win ? 'win' : 'lose', 2.6); prepare();
    },
    close() { if (!phase) return; phase = ''; stage(false); film = null; dropping = false; next = null; veil.style.opacity = 0; lower(0); if (cast) cast.root.visible = false; box.classList.remove('story'); onStory(false); },
    // 主迴圈每格呼叫，在畫圖之前
    frame(dt, reading) {
      if (!phase) return; clock += dt; if (!reading) t += dt;
      if (next && (cut -= dt) <= 0 && (cast || phase !== 'story' || (late += dt) > 5)) { const go = next; next = null; veil.style.opacity = 0; go(); }
      if (to) { fly += dt; const k = Math.min(1, fly / span), e = ease(k); for (const key in to) at[key] = from[key] + (to[key] - from[key]) * e; if (k === 1) to = null; }
      if (phase === 'result') {
        if (won && lit < stars && t > 2.5 + lit * .65) { lit++; spans(); $('stars').children[lit - 1].classList.add('pop'); sound('up'); fx.flash(56 + lit * 12, -10, 10, 0, -1, 1.1); }
        if (auto && !reading && t > REST + (won ? 1 : 0)) story();
      } else if (!calm && !next && !reading && step < LINES.length - 1 && t > LINES[step].hold) dip(() => line(step + 1));
      if (dropping && (phase === 'story' ? t > 1.6 : t > 1.8)) { const k = Math.min(1, dropped + (calm ? 1 : dt / 5)); lower(k); if (k === 1) dropping = false; }
      if (phase === 'story') { tide(1); if (cast && !(next && !cast.root.visible)) march(clock); }
      if (film) play();
      const v = {...at}; if (!calm && !to) { v.az += Math.sin(t * .09) * (film ? 0 : .16); }
      frameView(dt); aim(v);
    }
  };
}
