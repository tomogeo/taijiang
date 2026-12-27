// 台江潮戰：主頁的活東西。海鳥、船頭的白浪、岸邊的浪花，只在主頁和開場出現
export function makeLife({THREE, scene, water}, fleet) {
  const time = {value: 0}, rnd = (() => { let s = 11; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  // 海鳥：每隻四片三角形，拍翅膀和繞圈都在著色器裡動，一次畫完
  const N = 22, pos = [], part = [], ring = [], move = [];
  for (let i = 0; i < N; i++) {
    const near = i < 7, r = near ? 12 + rnd() * 16 : 26 + rnd() * 46, c = near ? [58 + rnd() * 22, 18 + rnd() * 18, 17 + rnd() * 9] : [30 + rnd() * 50, -50 - rnd() * 70, 22 + rnd() * 26], a = [rnd() * 6.28, (.10 + rnd() * .10) * (rnd() < .5 ? -1 : 1), 5 + rnd() * 3, near ? 1 : 1.35];
    const tri = (...p) => p.forEach(([x, y, w]) => { pos.push(x, y, 0); part.push(w); ring.push(...c, r); move.push(...a); });
    for (const s of [1, -1]) tri([.34, 0, 0], [-.22, 0, 0], [.16, s * .85, 1], [-.22, 0, 0], [-.10, s * .8, 1], [.16, s * .85, 1], [.16, s * .85, 1], [-.10, s * .8, 1], [-.34, s * 1.9, 2]);
    tri([.62, 0, 0], [-.1, .13, 0], [-.1, -.13, 0], [-.1, .13, 0], [-.75, 0, 0], [-.1, -.13, 0]);
  }
  const g = new THREE.BufferGeometry(); [['position', pos, 3], ['part', part, 1], ['ring', ring, 4], ['move', move, 4]].forEach(([k, v, n]) => g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)));
  const birds = new THREE.Mesh(g, new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {time},
    vertexShader: `attribute float part; attribute vec4 ring,move; uniform float time; varying float up; void main(){
  float a=move.x+time*move.y, d=sign(move.y), glide=smoothstep(-.2,.5,sin(time*.55+move.x*3.)), beat=sin(time*move.z+move.x*9.)*glide;
  vec3 p=position*move.w; p.z=part*(.16+.34*beat)*move.w; if(part>1.5) p.z=(.20+.40*beat+.30*sin(time*move.z+move.x*9.-.9)*glide)*move.w;
  p.yz=mat2(.94,.34*d,-.34*d,.94)*p.yz; up=.5+.5*sign(position.y)*d*min(part,1.);
  float h=a+1.5708*d; vec2 f=vec2(cos(h),sin(h)); vec3 c=vec3(ring.xy+vec2(cos(a),sin(a)*.7)*ring.w, ring.z+sin(time*.4+move.x*5.)*1.6+beat*-.12);
  gl_Position=projectionMatrix*viewMatrix*vec4(c.xy+f*p.x+vec2(-f.y,f.x)*p.y,c.z+p.z,1.); }`,
    fragmentShader: 'varying float up; void main(){ gl_FragColor=vec4(mix(vec3(.10,.055,.06),vec3(.62,.40,.30),up*.6),1.);\n#include <colorspace_fragment>\n}'}));
  birds.frustumCulled = false; scene.add(birds);
  // 船邊的白浪：船頭往兩邊分開，後面拖一條
  const foam = {time, power: {value: 1}}, plane = new THREE.PlaneGeometry(1, 1), LEN = {flagship: 27, cruiser: 22, gunboat: 15};
  const wakes = fleet.map((f, i) => { const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {...foam, seed: {value: i * 3.7}},
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float time,power,seed;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
void main(){ float back=1.-u.x, side=abs(u.y-.5)*2., q=n(vec2(u.x*26.+time*2.6,u.y*9.+seed))*.6+n(vec2(u.x*60.+time*4.,u.y*22.))*.4;
  float edge=mix(.10,.86,pow(back,.72)), bow=exp(-pow((side-edge)/(.05+back*.10),2.))*(1.-smoothstep(.35,.95,back)), tail=smoothstep(.42,.0,side)*smoothstep(.45,.62,back)*(1.-smoothstep(.7,1.,back))*.7;
  float a=(bow+tail)*smoothstep(.30,.72,q+.18*power)*smoothstep(0.,.03,back)*power; gl_FragColor=vec4(1.,.84,.68,a*.85);\n#include <colorspace_fragment>\n}`}));
    const L = (f.name in LEN ? LEN[f.name] : 20) * f.s; m.scale.set(L * 1.75, L * .82, 1); m.position.z = .12; m.renderOrder = 2; m.frustumCulled = false; scene.add(m); return {m, L}; });
  let spray = 0, shore = 2;
  const show = on => { birds.visible = on; wakes.forEach(w => { w.m.visible = on; }); };
  return {show,
    step(dt, clock, fx, power) {
      time.value = clock; foam.power.value = power;
      fleet.forEach((f, i) => { const {m, L} = wakes[i], c = Math.cos(f.turn), s = Math.sin(f.turn); m.position.set(f.g.position.x - c * L * .32, f.g.position.y - s * L * .32, water.position.z + .14); m.rotation.z = f.turn; });
      if ((spray -= dt) < 0) { spray = .07; const i = Math.random() * fleet.length | 0, f = fleet[i], L = wakes[i].L, c = Math.cos(f.turn), s = Math.sin(f.turn);
        for (const side of [1, -1]) for (let k = 0; k < 3; k++) fx.put({x: f.g.position.x + c * L * .46 - s * side * .8, y: f.g.position.y + s * L * .46 + c * side * .8, z: water.position.z + .5, vx: -s * side * (2 + Math.random() * 2) + c, vy: c * side * (2 + Math.random() * 2) + s, vz: 2.5 + Math.random() * 3.5 * power, g: 9, life: 1.1, s0: 1.1, s1: 3.2, r: 1, g_: .93, b: .82, al: .4 + .4 * power}); }
      if ((shore -= dt) < 0) { shore = 1.1 + Math.random() * 1.5; fx.splash(46 + Math.random() * 46, 13 + Math.random() * 2.5, .32); }   // 城堡前的岸邊
    }
  };
}
