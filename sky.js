// 台江潮戰：低角度才看得到的黃昏天空（主頁、開場、飛進戰場時）。平常從上往下看，水面和霧維持原樣
const GLSL = `
uniform vec3 sunDir,skyLow,skyMid,skyTop,sunCol;
vec3 sky(vec3 d){
  float h=max(d.z,0.), s=max(dot(d,sunDir),0.);
  vec3 c=mix(skyLow,skyMid,smoothstep(.0,.16,h)); c=mix(c,skyTop,smoothstep(.12,.62,h));
  c=mix(c,skyTop*.9,.45*smoothstep(.2,-1.,dot(normalize(d.xy+1e-4),normalize(sunDir.xy))));
  return c+sunCol*(pow(s,7.)*.20+pow(s,60.)*.34);
}`;
export function makeSky({THREE, scene, cam, water}) {
  const C = hex => new THREE.Color(hex), u = water.material.uniforms, haze = u.haze.value, noon = haze.clone(), dusk = C(0xe59f6a);
  const light = u.sun.value.clone(), low = new THREE.Vector3(-46, -300, 18).normalize(), sun = light.clone(); u.sun = {value: sun};   // 看得到的太陽在西邊海上，水面的碎光跟著它
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 16), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: {sunDir: {value: low}, skyLow: {value: C(0xffbf73)}, skyMid: {value: C(0xee8a5c)}, skyTop: {value: C(0x5d5570)}, sunCol: {value: C(0xffc070)}, haze: u.haze},
    vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 v; uniform vec3 haze; ${GLSL}
float band(vec2 p){ return sin(p.x*3.+sin(p.y*9.)*.6)*sin(p.y*31.+p.x*2.3); }
void main(){ vec3 d=normalize(v), c=sky(d); float a=atan(d.x,-d.y);
  float cloud=smoothstep(.25,.95,band(vec2(a*1.7,d.z*1.5))*.6+band(vec2(a*3.1+2.,d.z*2.3+.4))*.5)*smoothstep(.03,.1,d.z)*smoothstep(.5,.16,d.z);
  c=mix(c,mix(vec3(.55,.20,.20),vec3(1.,.62,.36),smoothstep(.1,.95,dot(d,sunDir))),cloud*.5);
  c=mix(c,vec3(1.,.90,.66),smoothstep(.99905,.99935,dot(d,sunDir)));
  c=mix(haze,c,smoothstep(-.004,.05,d.z));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`}));
  dome.frustumCulled = false; dome.renderOrder = -1; scene.add(dome);
  return el => {                                                                  // el：鏡頭的仰角，越低越像黃昏的海平面
    const k = 1 - THREE.MathUtils.smoothstep(el, .2, .55);
    dome.visible = k > 0; if (k) dome.position.copy(cam.position); haze.copy(noon).lerp(dusk, k); sun.copy(light).lerp(low, k).normalize();
  };
}
