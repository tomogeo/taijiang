// 台江潮戰：場景。地形、城堡、街屋、村落、樹木在 Blender 做好並烘好光影（art/ 資料夾），船、武器、士兵只烘顏色和角落陰影，陽光即時打
import * as THREE from 'three';
import {ROUTES, SHOALS, at} from './core.js';
import {unpack} from './unpack.js';

export const WATER_HIGH = 0, WATER_LOW = -1.5;   // 漲潮、退潮的水面高度
// ---------- 載入烘好的檔案 ----------
export const MODELS = ['fort', 'provintia', 'towns', 'm_hut0', 'm_hut1', 'm_hut_long', 'm_fishing'];
// 會動的東西：遊戲裡的名字 → 檔名
const UNITS = {launch: 'launch', fire: 'fireship', gunboat: 'gunboat', cruiser: 'cruiser', flagship: 'flagship', squad: 'squad', boat: 'dutchboat', cannon: 'w_cannon', bolt: 'w_musket', oil: 'w_firepot', chain: 'w_chain', wreck: 'gunboat', base_front: 'base_front', base_tide: 'base_tide'};
const UNIT_FILES = [...new Set(Object.values(UNITS))].map(n => 'u_' + n);
const LATER = ['u_squad', 'u_fireship', 'u_launch', 'u_w_chain', 'u_base_tide'];   // 主頁看不到，主頁出現後才載（和 tools/打包.py 的名單一樣）
const FULL = ['u_dutchboat'];                                                       // 主頁上離鏡頭近，一開始就用全尺寸
const twice = get => get().catch(get);                                             // 網路斷一下就再試一次
const picture = async url => { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = url; await im.decode(); return im; };
const texture = (THREE_, im) => { const t = new THREE_.Texture(im); t.colorSpace = THREE_.SRGBColorSpace; t.needsUpdate = true; return t; };
// 主頁要的先載：模型一包，貼圖先用半尺寸
export async function loadArt(progress) {
  const names = [...MODELS, ...UNIT_FILES.filter(n => !LATER.includes(n)), 'ground_near', 'ground_far', 'trees'], art = {json: {}, tex: {}, small: names.filter(n => !FULL.includes(n))};
  const total = names.length + 8; let done = 0; const tick = n => progress((done += n) / total);
  await Promise.all([twice(() => unpack('art/home.json')).then(m => { art.json = m; tick(8); }),
    ...names.map(async n => { art.tex[n] = texture(THREE, await twice(() => picture(`art/${FULL.includes(n) ? '' : 's_'}${n}.webp`))); tick(1); })]);
  return art;
}
// 旗子的範圍 [x0,x1,y0,y1,z0,z1,往哪飄(0:+y 1:-x)]：越靠旗尾擺得越大
const FLAGS = {
  u_flagship: [[.7, 2.9, 0, 11, 25.5, 27.6, 0], [12.1, 13.9, .1, 10, 18.6, 20.4, 0], [-16.3, -13.7, .2, 8, 18.4, 23.8, 0]],
  u_cruiser: [[-12.5, -11.1, 0, 5.2, 12.2, 21, 0], [.2, 2.2, 0, 7, 19.4, 21, 0], [9.3, 10.7, 0, 7, 14.5, 15.9, 0]],
  u_gunboat: [[-8.4, -6.3, -.9, 7, 6.3, 10.1, 0], [.3, 1.5, 0, 6, 12.7, 13.8, 0], [6, 7.1, 0, 4, 10, 11, 0]],
  u_launch: [[-3.9, -3.4, 0, 7, 4.2, 6.4, 0]],
  u_dutchboat: [[-14.2, -11.5, -1.5, 1.5, 3.5, 12, 1]]
};
function flagSway(d, boxes) {
  const P = d.pos, out = new Float32Array(P.length / 3 * 2);
  for (let i = 0; i < P.length / 3; i++) { const q = [0, 1, 2].map(k => P[i * 3 + k] / 65535 * d.size[k] + d.lo[k]);
    for (const [a, b, c, e, f, g, dir] of boxes) if (q[0] > a && q[0] < b && q[1] > c && q[1] < e && q[2] > f && q[2] < g) { const far = dir ? b - q[0] : q[1] - c; out[i * 2] = Math.min(1, far * .28) * .42 / d.size[dir ? 1 : 0] * (dir ? -1 : 1); out[i * 2 + 1] = far * .95; } }
  return new THREE.BufferAttribute(out, 2);
}
function modelGeometry(d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2, true));
  g.setIndex(new THREE.BufferAttribute(d.idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(.5, .5, .5), .87);
  return g;
}
// 地圖邊緣慢慢變成黃昏的霧
const HAZE_GLSL = 'float mist(vec2 p){ return max(smoothstep(215.,360.,p.y), smoothstep(300.,392.,abs(p.x))*smoothstep(-20.,30.,p.y)); }';

export function makeWorld(canvas, art) {
  const mobile = matchMedia('(pointer:coarse)').matches;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, stencil: true, powerPreference: 'high-performance'});
  let dpr = Math.min(devicePixelRatio || 1, mobile ? 1.6 : 2);
  renderer.setPixelRatio(dpr);
  const scene = new THREE.Scene(), HAZE = new THREE.Color(0xc79a78);
  scene.background = HAZE;
  const cam = new THREE.PerspectiveCamera(50, 1, 4, 2400);
  cam.up.set(0, 0, 1);
  // 夕陽從右前方（西南邊的外海）照過來，和 Blender 裡同一個方向
  const SUN = new THREE.Vector3(.646, -.627, .436).normalize();
  const time = {value: 0}, tideZ = {value: 0}, tide = {value: 1}, far = {value: 1}, haze = {value: HAZE};
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  // 雜點貼圖：水波和沙子的細節共用（四邊接得起來）
  const N = 128, noise = new Uint8Array(N * N * 4);
  { let s = 7; const rand = () => (s = s * 16807 % 2147483647) / 2147483647, field = new Float32Array(N * N);
    for (const [cells, amp] of [[4, .5], [8, .3], [16, .16], [32, .1]]) { const v = Array.from({length: cells * cells}, rand), at_ = (x, y) => v[(y % cells) * cells + x % cells];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const fx = x / N * cells, fy = y / N * cells, ix = fx | 0, iy = fy | 0, a = fx - ix, b = fy - iy, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b); field[y * N + x] += amp * ((at_(ix, iy) * (1 - u) + at_(ix + 1, iy) * u) * (1 - w) + (at_(ix, iy + 1) * (1 - u) + at_(ix + 1, iy + 1) * u) * w); } }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const g = (i, j) => field[((y + j + N) % N) * N + (x + i + N) % N], dx = g(1, 0) - g(-1, 0), dy = g(0, 1) - g(0, -1); noise.set([128 + dx * 900, 128 + dy * 900, g(0, 0) / 1.06 * 255, 255].map(v => Math.max(0, Math.min(255, v))), (y * N + x) * 4); } }
  const grain = new THREE.DataTexture(noise, N, N); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.magFilter = THREE.LinearFilter; grain.minFilter = THREE.LinearMipmapLinearFilter; grain.generateMipmaps = true; grain.needsUpdate = true;

  // ---------- 地形：高度表 ----------
  const T = art.json.height, base = new Int16Array(T.z.buffer), H = Float32Array.from(base, v => v / 1000), half = new Uint16Array(H.length);
  const height = (x, y) => { const u = Math.max(0, Math.min(T.w - 1.001, (x - T.x) / T.step)), v = Math.max(0, Math.min(T.h - 1.001, (y - T.y) / T.step)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * T.w + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + T.w] * (1 - a) + H[k + T.w + 1] * a) * b; };
  const heightMap = new THREE.DataTexture(half, T.w, T.h, THREE.RedFormat, THREE.HalfFloatType); heightMap.magFilter = heightMap.minFilter = THREE.LinearFilter;
  const land = new THREE.BufferGeometry(), landPos = new THREE.BufferAttribute(new Float32Array(H.length * 3), 3), index = [];
  const fillHeights = () => { for (let k = 0; k < H.length; k++) { half[k] = THREE.DataUtils.toHalfFloat(H[k]); landPos.setXYZ(k, T.x + (k % T.w) * T.step, T.y + (k / T.w | 0) * T.step, H[k]); } heightMap.needsUpdate = landPos.needsUpdate = true; };
  fillHeights();
  // 戰場附近用密的格子，遠處用疏的；深水底下看不到，不畫（水道會淤積，那一塊留著）
  const quad = (i, j, s) => { const a = j * T.w + i, b = a + s, c = a + s * T.w, d = c + s; const x = T.x + i * T.step, y = T.y + j * T.step; if (Math.max(H[a], H[b], H[c], H[d]) < -3.1 && !(Math.abs(x) < 60 && Math.abs(y) < 50)) return; index.push(a, b, d, a, d, c); };
  for (let j = 0; j + 2 < T.h; j += 2) for (let i = 0; i + 2 < T.w; i += 2) { const x = T.x + i * T.step, y = T.y + j * T.step; if (Math.abs(x) < 226 && y < 214) { quad(i, j, 1); quad(i + 1, j, 1); quad(i, j + 1, 1); quad(i + 1, j + 1, 1); } else quad(i, j, 2); }
  land.setAttribute('position', landPos); land.setIndex(index); land.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 110, 0), 600);
  for (const k of ['ground_near', 'ground_far', ...MODELS]) art.tex[k].anisotropy = aniso;
  const ground = new THREE.Mesh(land, new THREE.ShaderMaterial({
    uniforms: {near: {value: art.tex.ground_near}, farMap: {value: art.tex.ground_far}, grain: {value: grain}, tideZ, haze},
    vertexShader: 'varying vec3 w; void main(){ w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 w; uniform sampler2D near,farMap,grain; uniform float tideZ; uniform vec3 haze; ${HAZE_GLSL}
void main(){
  vec2 a=(w.xy-vec2(-225.,-128.))/vec2(450.,340.), b=(w.xy-vec2(-399.,-160.))/vec2(800.,540.), e=min(a,1.-a);
  vec3 c=mix(texture2D(farMap,b).rgb,texture2D(near,a).rgb,smoothstep(0.,.03,min(e.x,e.y)));
  float g=texture2D(grain,w.xy*.21).b+texture2D(grain,w.yx*.047).b-1.;
  c*=1.+g*.34;                                                    // 拉近時沙子有細節
  float wet=1.-smoothstep(.05,.55,w.z-tideZ);                     // 水邊的沙比較濕、比較深
  c*=mix(vec3(1.),vec3(.60,.58,.60),wet); c*=mix(vec3(.74,.70,.66),vec3(1.),smoothstep(-.95,-.1,w.z));   // 淺灘是泥，顏色比沙深
  gl_FragColor=vec4(mix(c,haze,mist(w.xy)),1.);
  #include <colorspace_fragment>
}`}));
  scene.add(ground);
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshBasicMaterial({color: 0x1c4f4e})); bed.position.z = -3.6; scene.add(bed);
  // 淤積：第 3 波後水道長出沙丘
  function raise(route, from, to, width, top) {
    H.set(Float32Array.from(base, v => v / 1000));
    for (let k = 0; route && k < H.length; k++) { const x = T.x + (k % T.w) * T.step, y = T.y + (k / T.w | 0) * T.step; if (Math.abs(x) > 140 || Math.abs(y) > 90) continue; let best = 99; for (let d = from; d <= to; d += 3) { const p = at(route, d); best = Math.min(best, Math.hypot(p[0] - x, p[1] - y) + Math.max(0, 14 - Math.min(d - from, to - d)) * .3); } H[k] = Math.max(H[k], top - Math.max(0, best - width * .55) * .3 + Math.sin(x * .5) * Math.cos(y * .37) * .12); }
    fillHeights();
  }

  // ---------- 水面 ----------
  // 七道方向、長短、快慢都不同的浪往岸邊走。長浪走得快、短浪走得慢；每道浪一陣大一陣小，才不會像整片布在滑。[波長, 偏離主方向的角度, 陡度]
  const WAVES = [[23, .10, .055], [14.6, -.30, .062], [9.1, .36, .066], [5.7, -.10, .070], [3.5, .52, .062], [2.2, -.48, .058], [1.4, .2, .05]], TOWARD = 1.9;
  const waves = WAVES.map(([L, turn, steep], i) => { const k = 2 * Math.PI / L, a = TOWARD + turn, f = v => v.toFixed(4); return `wave(q,vec2(${f(Math.cos(a))},${f(Math.sin(a))}),${f(k)},${f(Math.sqrt(3.4 * k))},${f(steep)},${['A.z*15.', 'A.x*6.', 'A.y*7.+B.z*6.', 'B.z*13.', 'B.x*5.+A.x*7.', 'B.y*6.+A.y*8.', 'B.z*12.+A.z*14.'][i]},${['B.z', 'A.z', 'B.x', 'A.y', 'B.z', 'A.x', 'B.y'][i]},s);`; }).join('\n  ');
  // 海面要切成小格：只用兩個大三角形，鏡頭貼近水面時座標會算不準，整片海一格一格地抖
  const sea = new THREE.PlaneGeometry(56, 56, 56, 56), far_ = v => v * 9 + Math.sign(v) * Math.pow(Math.max(0, Math.abs(v) - 18), 3) * 1.25;
  { const p = sea.attributes.position; for (let i = 0; i < p.count; i++) p.setXY(i, far_(p.getX(i)), far_(p.getY(i))); sea.computeBoundingSphere(); }
  const water = new THREE.Mesh(sea, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {time, tide, tideZ, far, haze, grain: {value: grain}, heights: {value: heightMap}, sun: {value: SUN}},
    vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `precision highp float; varying vec3 w; uniform float time,tide,tideZ,far; uniform vec3 haze,sun; uniform sampler2D grain,heights; ${HAZE_GLSL}
// 一道浪：浪頭尖、浪谷平。太遠看不清楚的浪就收掉，免得閃爍
void wave(vec2 q,vec2 d,float k,float speed,float steep,float bend,float gust,inout vec2 s){
  float p=dot(q,d)*k-time*speed+bend, foot=(abs(dot(dFdx(q),d))+abs(dot(dFdy(q),d)))*k, see=1.-smoothstep(.9,2.6,foot), m=steep*(.1+1.9*gust*gust*1.6);
  s-=d*m*see*2.*cos(p)*exp(sin(p)-1.);
}
void main(){
  vec2 cell=(w.xy-vec2(${T.x.toFixed(1)},${T.y.toFixed(1)}))/${T.step.toFixed(2)}; vec2 size=vec2(${T.w}.,${T.h}.); vec2 inside=step(vec2(0.),cell)*step(cell,size-1.);
  float h=mix(-3.3,texture2D(heights,(cell+.5)/size).r,inside.x*inside.y), depth=tideZ-h;
  if(depth<-.12) discard;
  vec2 q=w.xy, go=vec2(-.323,.946);
  vec3 A=texture2D(grain,q*.0041-go*time*.0052).rgb, B=texture2D(grain,q*.0127-go*time*.0113).rgb, n3=texture2D(grain,q*.006-go*time*.004).rgb;       // 一陣一陣的風，跟著浪慢慢走
  vec3 r1=texture2D(grain,q*.115-vec2(-.62,.78)*time*.062).rgb, r2=texture2D(grain,q.yx*.19-vec2(.98,.18)*time*.088).rgb, still=texture2D(grain,q*.055).rgb;   // 細水紋
  float dist=distance(cameraPosition,w)/far; vec2 s=vec2(0.);
  ${waves}
  s*=mix(.45,1.,smoothstep(.1,1.6,depth))*mix(1.,.6,smoothstep(90.,380.,dist)); s+=((r1.xy-.5)*.24+(r2.yx-.5)*.20)*(.4+1.2*B.z);
  vec3 N=normalize(vec3(-s,1.)), V=normalize(cameraPosition-w), R=reflect(-V,N);
  float deep=1.-exp(-max(depth,0.)*.62), fres=.03+.97*pow(1.-max(dot(N,V),0.),5.);
  vec3 c=mix(vec3(.120,.180,.120),mix(vec3(.014,.100,.092),vec3(.008,.066,.066),tide),deep);
  c*=.86+.42*n3.b; c*=1.+dot(s,sun.xy)*-2.6; c+=vec3(.30,.17,.075)*max(0.,dot(s,-sun.xy)-.06)*.55;                       // 波浪向光亮、背光暗
  vec3 sky=mix(vec3(.80,.36,.18),vec3(.17,.17,.26),smoothstep(.05,.75,R.z));
  c=mix(c,sky,clamp(fres*1.0,0.,.7));
  c+=vec3(1.,.55,.26)*(pow(max(dot(R,sun),0.),90.)*1.6+pow(max(dot(R,sun),0.),12.)*.10);   // 夕陽的碎光
  float edge=depth+(still.b-.5)*.35+sin(time*.8+depth*5.+still.r*6.)*.08, foam=smoothstep(.34,.10,edge)*smoothstep(-.10,.05,depth)*(.45+.55*r1.b);
  c=mix(c,vec3(.80,.62,.47),foam*.75);
  float a=clamp(mix(.10,1.,1.-exp(-max(depth,0.)*1.25))+foam*.6+fres*.4,0.,1.)*smoothstep(-.12,.06,depth);
  a=max(a,smoothstep(1.0,1.7,depth));
  float m=max(mist(w.xy),smoothstep(620.,1500.,dist)); c=mix(c,haze,m); a=max(a,m*step(0.,depth));
  gl_FragColor=vec4(c,a);
  #include <colorspace_fragment>
}`}));
  water.renderOrder = 1; scene.add(water);

  // ---------- 城堡、赤崁、街屋、村落 ----------
  const places = art.json.places, dummy = new THREE.Object3D();
  for (const name of MODELS) {
    const d = art.json[name], g = modelGeometry(d), m = new THREE.MeshBasicMaterial({map: art.tex[name], side: THREE.DoubleSide});
    const spots = places.hut.filter(p => 'm_' + p[0] === name), mesh = spots.length ? new THREE.InstancedMesh(g, m, spots.length) : new THREE.Mesh(g, m);
    const box_ = new THREE.Matrix4().makeTranslation(...d.lo).scale(new THREE.Vector3(...d.size));
    if (spots.length) { spots.forEach(([, x, y, z, turn, s], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, 0, turn); dummy.scale.setScalar(s); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix.multiply(box_)); }); mesh.frustumCulled = false; }
    else { mesh.matrixAutoUpdate = false; mesh.matrix.copy(box_); mesh.matrixWorldNeedsUpdate = true; }
    if (name === 'fort') m.onBeforeCompile = sh => { sh.uniforms.time = time; sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 q=(modelMatrix*vec4(position,1.)).xyz; if(q.x>54.2&&q.x<60.4&&q.y>-8.2&&q.y<-6.4&&q.z>8.&&q.z<24.8) transformed.y+=sin((q.x-54.)*1.05-time*4.2)*min(1.,(q.x-54.)*.3)*.4*FLAG; }`).replace('#include <common>', '#include <common>\n#define FLAG ' + (1 / d.size[1]).toFixed(6)); };
    mesh.name = name; scene.add(mesh);
  }

  // ---------- 樹：永遠面向鏡頭的小卡片，每個方向一張照片 ----------
  const tr = places.trees, cols = tr.names.length, card = new THREE.InstancedBufferGeometry(), pos = [], info = [];
  const alias = {mang2: 'mang0', pand2: 'pand0', reed2: 'reed0', reed3: 'reed1'};
  for (const [name, x, y, z, , s] of places.veg) { const n = alias[name] || name, c = tr.names.indexOf(n); if (c < 0) continue; pos.push(x, y, z); info.push(s / tr.k[n.slice(0, 4)], c); }
  card.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); card.setIndex([0, 1, 2, 0, 2, 3]);
  card.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(pos), 3)); card.setAttribute('info', new THREE.InstancedBufferAttribute(new Float32Array(info), 2));
  const trees = new THREE.Mesh(card, new THREE.ShaderMaterial({
    alphaToCoverage: true, uniforms: {map: {value: art.tex.trees}, time, haze},
    vertexShader: `attribute vec3 spot; attribute vec2 info; uniform float time; varying vec2 u0,u1; varying float mixA,mixE,fog_; ${HAZE_GLSL}
void main(){
  vec3 c=spot+vec3(0.,0.,${tr.z.toFixed(2)}*info.x), D=normalize(cameraPosition-c); float az=atan(D.y,D.x), el=asin(clamp(D.z,-1.,1.));
  vec3 r=normalize(vec3(-D.y,D.x,0.)+vec3(1e-5,0.,0.)), up=cross(D,r);
  float half_=${(tr.cell / 2).toFixed(3)}*info.x, sway=sin(time*1.1+spot.x*.35+spot.y*.2)*.07*info.x*max(position.y,0.);
  vec3 p=c+r*(position.x*half_+sway)+up*position.y*half_;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); vec4 q=projectionMatrix*viewMatrix*vec4(p+D*2.8*info.x,1.); gl_Position.z=q.z/q.w*gl_Position.w;
  float f=mod(az/.7853982+8.,8.), i=floor(f); mixA=smoothstep(.3,.7,f-i); mixE=clamp((el-.86)/.16,0.,1.);
  vec2 uv=position.xy*.496+.5; u0=vec2((info.y+uv.x)/${cols}.,1.-(i+1.-uv.y)/16.); u1=vec2(u0.x,1.-(mod(i+1.,8.)+1.-uv.y)/16.); fog_=mist(spot.xy);
}`,
    fragmentShader: `varying vec2 u0,u1; varying float mixA,mixE,fog_; uniform sampler2D map; uniform vec3 haze;
void main(){ vec2 e=vec2(0.,-.5);
  vec4 c=mix(mix(texture2D(map,u0),texture2D(map,u1),mixA),mix(texture2D(map,u0+e),texture2D(map,u1+e),mixA),mixE);
  float a=clamp((c.a-.42)/max(fwidth(c.a),.0001)+.5,0.,1.); if(a<.05) discard;
  gl_FragColor=vec4(mix(c.rgb,haze,fog_),a);
  #include <colorspace_fragment>
}`}));
  trees.frustumCulled = false; scene.add(trees);

  // ---------- 船、武器、士兵 ----------
  const lib = {}, sunU = {value: SUN};
  function learn(file) {
    const d = art.json[file], shade = new THREE.BufferGeometry();
    shade.setAttribute('position', new THREE.BufferAttribute(new Int16Array(d.shade.pos.buffer), 3)); shade.setIndex(new THREE.BufferAttribute(d.shade.idx, 1));
    lib[file] = {g: modelGeometry(d), shade, box: new THREE.Matrix4().makeTranslation(...d.lo).scale(new THREE.Vector3(...d.size)), m: unitMaterial(art.tex[file], [1, 1, 1], !!FLAGS[file])};
    if (FLAGS[file]) lib[file].g.setAttribute('sway', flagSway(d, FLAGS[file]));
  }
  UNIT_FILES.filter(n => !LATER.includes(n)).forEach(learn);
  lib.wreck = {...lib.u_gunboat, m: unitMaterial(art.tex.u_gunboat, [.42, .44, .42], false)};
  function unitMaterial(map, tint, flags) {
    return new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {map: {value: map}, tint: {value: new THREE.Color(...tint)}, sun: sunU, time},
      vertexShader: (flags ? 'attribute vec2 sway; uniform float time; ' : '') + 'varying vec2 u; varying vec3 w; void main(){ u=uv; vec3 p=position; ' + (flags ? 'float a=sin(sway.y-time*4.6+modelMatrix[3][0])*abs(sway.x); if(sway.x>0.) p.x+=a; else if(sway.x<0.) p.y+=a; ' : '') + 'w=(modelMatrix*vec4(p,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: `precision highp float; varying vec2 u; varying vec3 w; uniform sampler2D map; uniform vec3 sun,tint;
void main(){
  vec3 N=normalize(cross(dFdx(w),dFdy(w))); if(dot(N,cameraPosition-w)<0.) N=-N;
  vec3 c=texture2D(map,u).rgb*tint;
  float d=max(dot(N,sun),0.);
  c*=vec3(3.7,2.35,1.35)*d+mix(vec3(.66,.46,.33),vec3(.84,.74,.80),N.z*.5+.5);
  c=c*(1.+c*.12)/(1.+c*.62);                                     // 亮部壓一點，像傍晚的照片
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`});
  }
  // 影子：把簡化過的模型沿陽光方向壓平在水面或地面，重疊的地方只暗一次
  const shadeMat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.IncrementStencilOp,
    uniforms: {plane: {value: 0}, sun: sunU},
    vertexShader: 'uniform float plane; uniform vec3 sun; void main(){ vec3 p=(modelMatrix*vec4(position*.002,1.)).xyz; p.xy-=sun.xy*max(p.z-plane,0.)/sun.z; p.z=plane; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: 'void main(){ gl_FragColor=vec4(.02,.035,.05,.5); }'});
  const waiting = [];                                                 // 還沒載到的模型：先給空的，載到再補上
  function dress(group, L) {
    const body = new THREE.Mesh(L.g, L.m), shade = group.userData.shade; shade.geometry = L.shade;
    body.matrixAutoUpdate = false; body.matrix.copy(L.box); shade.frustumCulled = false; shade.renderOrder = 2;
    shade.onBeforeRender = () => { const e = group.matrixWorld.elements; shadeMat.uniforms.plane.value = group.userData.deck ?? Math.max(tideZ.value + .06, height(e[12], e[13]) + .12); shadeMat.uniformsNeedUpdate = true; };
    group.remove(shade); group.add(body, shade);
  }
  const unit = name => {
    const group = new THREE.Group(), file = 'u_' + UNITS[name], L = name === 'wreck' ? lib.wreck : lib[file]; if (!L && !LATER.includes(file)) return group;                    // 城堡的砲台已經在城堡模型裡
    group.userData.shade = new THREE.Mesh(undefined, shadeMat); if (L) dress(group, L); else waiting.push({file, group}); return group;
  };
  // 主頁出現後才做：補上其他船和武器，再把貼圖一張一張換成全尺寸
  let full = false;
  async function loadRest() {
    await Promise.all([twice(() => unpack('art/later.json')).then(m => Object.assign(art.json, m)), ...LATER.map(async n => { art.tex[n] = texture(THREE, await twice(() => picture(`art/${n}.webp`))); })]);
    LATER.forEach(learn); for (const w of waiting.splice(0)) dress(w.group, lib[w.file]); full = true;
    for (const n of ['trees', 'fort', 'u_flagship', 'u_cruiser', 'u_gunboat', 'towns', 'ground_near', ...art.small.filter(n => !/^(trees|fort|towns|ground_near|u_(flagship|cruiser|gunboat))$/.test(n))]) {
      const im = await twice(() => picture(`art/${n}.webp`)).catch(() => null); if (!im) continue;                                                                       // 載不到就留著半尺寸
      const t = art.tex[n]; t.dispose(); t.image = im; t.needsUpdate = true; await new Promise(go => setTimeout(go, 120));                                  // 一次換一張，不會卡一下
    }
  }

  let lane = -1;
  return {
    THREE, renderer, scene, cam, water, unit, mobile, height, loadRest,
    get full() { return full; },                                          // 船和武器都到齊了沒
    setTime(t) { time.value = t; },
    setTide(t, siltLane) {
      water.position.z = tideZ.value = WATER_LOW + (WATER_HIGH - WATER_LOW) * t; tide.value = t;
      if (siltLane !== lane) { lane = siltLane; if (lane < 0) raise(null); else if (lane === 1) raise(ROUTES[1], SHOALS[1][0] - 8, SHOALS[1][1] + 8, 10, -1.05); else raise(ROUTES[0], ...SHOALS[0], 10, -.85); }
    },
    get dpr() { return dpr; }, setDpr(v) { dpr = v; renderer.setPixelRatio(v); },
    setFar(k) { far.value = k; },
    resize(w, h, fov) { cam.aspect = w / h; cam.fov = fov; cam.updateProjectionMatrix(); renderer.setSize(w, h, false); },
    draw() { renderer.render(scene, cam); }
  };
}
