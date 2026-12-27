// 煙、火、水花：一組點精靈，全部在 CPU 更新
export function makeFx(THREE,scene){
const N=1500,p=new Float32Array(N*3),c=new Float32Array(N*4),s=new Float32Array(N),a=[];let k=0;
for(let i=0;i<N;i++)a.push({l:0});
const g=new THREE.BufferGeometry(),A=(n,v,z)=>{const b=new THREE.BufferAttribute(v,z);b.setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,b);return b};const ap=A('position',p,3),ac=A('c',c,4),as=A('s',s,1);
const cv=document.createElement('canvas');cv.width=cv.height=64;const x=cv.getContext('2d');for(let i=0;i<26;i++){const r=9+Math.random()*13,an=Math.random()*6.3,d=Math.random()*14,X=32+Math.cos(an)*d,Y=32+Math.sin(an)*d,q=x.createRadialGradient(X,Y,0,X,Y,r);q.addColorStop(0,'rgba(255,255,255,.22)');q.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=q;x.fillRect(0,0,64,64)}
const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{t:{value:new THREE.CanvasTexture(cv)},k:{value:600}},
vertexShader:`attribute vec4 c;attribute float s;uniform float k;varying vec4 v;void main(){v=c;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(s*k/max(-q.z,1.),420.);}`,
fragmentShader:`varying vec4 v;uniform sampler2D t;void main(){float a=texture2D(t,gl_PointCoord).a;float o=abs(v.a)*a;if(o<.004)discard;gl_FragColor=vec4(v.rgb*o,v.a<0.?0.:o);}`});
const pts=new THREE.Points(g,m);pts.frustumCulled=false;pts.renderOrder=5;scene.add(pts);
const R=(q=1)=>(Math.random()-.5)*2*q;
function put(o){a[k]=Object.assign({l:1,t:0,vx:0,vy:0,vz:0,g:0,d:0,s1:o.s0*2,add:false,al:.8},o);k=(k+1)%N}
return {m,put,
 flash(x,y,z,dx,dy,b=1){for(let i=0;i<5;i++)put({x:x+dx*i*.7*b,y:y+dy*i*.7*b,z,life:.16,s0:3.4*b,s1:5*b,r:1,g_:.62,b:.22,al:1,add:true});for(let i=0;i<12;i++)put({x,y,z,vx:dx*(5+Math.random()*12)*b+R(1.4),vy:dy*(5+Math.random()*12)*b+R(1.4),vz:R(1.2)+.8,d:2.4,life:1.1+Math.random()*1.1,s0:1.6*b,s1:7*b,r:.74,g_:.66,b:.60,al:.42})},
 splash(x,y,b=1){for(let i=0;i<20;i++)put({x:x+R(.8*b),y:y+R(.8*b),z:.3,vx:R(2.6*b),vy:R(2.6*b),vz:(7+Math.random()*13)*b**.5,g:16,life:1.1+Math.random()*.5,s0:1.3*b,s1:3.4*b,r:.86,g_:.80,b:.78,al:.6});for(let i=0;i<8;i++)put({x:x+R(2*b),y:y+R(2*b),z:.5,vx:R(3*b),vy:R(3*b),life:1.6,s0:2*b,s1:6*b,r:.8,g_:.76,b:.74,al:.26,d:1})},
 hit(x,y,z,b=1){for(let i=0;i<9;i++)put({x:x+R(b),y:y+R(b),z:z+R(b),life:.3+Math.random()*.25,s0:2.6*b,s1:6.5*b,r:1,g_:.5,b:.14,al:.95,add:true});for(let i=0;i<14;i++)put({x,y,z,vx:R(9*b),vy:R(9*b),vz:3+Math.random()*9,g:15,life:1+Math.random()*.8,s0:.55,s1:.4,r:.16,g_:.09,b:.05,al:1});for(let i=0;i<9;i++)put({x:x+R(b),y:y+R(b),z,vx:R(1.6),vy:R(1.6),vz:1.5+Math.random()*2.4,life:1.8+Math.random()*1.4,s0:2.4*b,s1:9*b,r:.20,g_:.17,b:.16,al:.55})},
 dust(x,y,z,b=1){for(let i=0;i<20;i++)put({x:x+R(1.4),y:y+R(1.4),z:z+R(1),vx:R(5*b),vy:R(5*b)-2,vz:R(3)+2.5,g:3,d:1.2,life:1.3+Math.random()*1.4,s0:2.2*b,s1:8*b,r:.56,g_:.46,b:.36,al:.5});for(let i=0;i<10;i++)put({x,y,z,vx:R(8),vy:R(8)-3,vz:4+Math.random()*8,g:16,life:1.4,s0:.7,s1:.6,r:.38,g_:.3,b:.22,al:1})},
 smoke(x,y,z,b=1,dark=.2,al=.36){put({x:x+R(.5*b),y:y+R(.5*b),z,vx:1.3+R(.5),vy:R(.5),vz:2.2+Math.random()*1.4,life:2.6+Math.random()*1.4,s0:1.3*b,s1:7.5*b,r:dark*1.05,g_:dark*.96,b:dark*.92,al})},
 fire(x,y,z,b=1){put({x:x+R(b),y:y+R(b),z:z+R(.4),vz:2.5+Math.random()*2,life:.5+Math.random()*.3,s0:1.8*b,s1:.7*b,r:1,g_:.42,b:.1,al:.8,add:true})},
 step(dt,H,fov){m.uniforms.k.value=H/(2*Math.tan(fov*Math.PI/360));for(let i=0;i<N;i++){const q=a[i];if(!q.l){s[i]=0;continue}q.t+=dt;const u=q.t/q.life;if(u>=1){q.l=0;s[i]=0;continue}const f=Math.exp(-q.d*dt);q.vx*=f;q.vy*=f;q.vz=q.vz*f-q.g*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;p[i*3]=q.x;p[i*3+1]=q.y;p[i*3+2]=q.z;s[i]=q.s0+(q.s1-q.s0)*Math.sqrt(u);const al=q.al*(u<.08?u/.08:1-(u-.08)/.92);c[i*4]=q.r;c[i*4+1]=q.g_;c[i*4+2]=q.b;c[i*4+3]=q.add?-al:al}ap.needsUpdate=ac.needsUpdate=as.needsUpdate=true},
 clear(){for(const q of a)q.l=0}};
}
