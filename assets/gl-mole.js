/* 3D 두더지 로딩: 언덕에서 고개를 내밀고, 좌우를 살피고, 눈을 깜빡인 뒤 다시 들어가요.
   gl-kit.js의 hwaGL.mount에 그대로 넣어 써요. 값은 lab/mole.html에서 슬라이더로 다듬어요. */
window.hwaMole = {
  uniforms: {
    uBody: [0.80, 0.80, 0.80], uDirt: [0.70, 0.70, 0.70], uEye: [0.20, 0.20, 0.20], uNose: [0.62, 0.62, 0.62],
    uPeriod: 2.8, uCamTilt: 0.30, uZoom: 1.0, uFat: 0.36, uLook: 0.55, uLight: 1.0, uShadow: 1.0, uGloss: 0.18, uOffY: 0.12
  },
  stillTime: 1.1,
  frag: `
uniform vec3 uBody, uDirt, uEye, uNose;
uniform float uPeriod, uCamTilt, uZoom, uFat, uLook, uLight, uShadow, uGloss, uOffY;
float gY, gLook, gBlink, gPh;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float smin(float a, float b, float k){ float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0); return mix(b,a,h)-k*h*(1.0-h); }
float ell(vec3 p, vec3 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.0)/k1; }
float cap(vec3 p, float h, float r){ p.y-=clamp(p.y,0.0,h); return length(p)-r; }
const float GROUND=-0.52;
// 두더지 자리로 옮기기: 위아래로 드나들고, 고개를 좌우로 돌려요
vec3 toMole(vec3 p){ p.y-=GROUND+gY; p.xz*=rot(gLook); p.xy*=rot(gLook*0.12); return p; }
// x: 거리, y: 재질(1 몸, 2 흙, 3 눈, 4 코)
vec2 map(vec3 p){
  vec3 q=toMole(p);
  float body=cap(q-vec3(0.0,-1.2,0.0), 1.62, uFat);
  vec3 pw=vec3(abs(q.x)-(uFat+0.10), q.y-0.10, q.z-0.16);
  body=smin(body, ell(pw, vec3(0.17,0.09,0.14)), 0.05);
  vec2 d=vec2(body,1.0);
  vec3 e=vec3(abs(q.x)-0.135, q.y-0.50, q.z-(uFat-0.045));
  float eye=ell(e, vec3(0.042, 0.042*gBlink+0.004, 0.03));
  if(eye<d.x) d=vec2(eye,3.0);
  float nose=ell(q-vec3(0.0,0.34,uFat+0.01), vec3(0.085,0.062,0.06));
  if(nose<d.x) d=vec2(nose,4.0);
  d.x=max(d.x, GROUND-p.y);                       // 땅 아래는 잘라요
  float dirt=ell(p-vec3(0.0,GROUND-0.05,0.0), vec3(1.0,0.17,0.62));
  dirt=max(dirt, GROUND-0.10-p.y);
  // 나올 때 튀는 흙 알갱이
  float k=clamp((gPh-0.10)/0.20,0.0,1.0), on=step(0.001,k)*step(k,0.999);
  for(int i=0;i<4;i++){
    float f=float(i), sx=mod(f,2.0)*2.0-1.0;
    vec3 c=vec3(sx*(0.50+0.13*f+0.45*k), GROUND+0.10+1.5*k*(1.0-k)*(0.5+0.12*f), 0.25-0.12*f);
    dirt=min(dirt, length(p-c)-0.05*on*(1.0-k*0.6)+(1.0-on));
  }
  if(dirt<d.x) d=vec2(dirt,2.0);
  return d;
}
vec3 nrm(vec3 p){ vec2 e=vec2(0.0015,0.0); return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x, map(p+e.yxy).x-map(p-e.yxy).x, map(p+e.yyx).x-map(p-e.yyx).x)); }
float ao(vec3 p, vec3 n){ float o=0.0, s=1.0; for(int i=1;i<=4;i++){ float h=0.05*float(i); o+=(h-map(p+n*h).x)*s; s*=0.6; } return clamp(1.0-2.2*o,0.0,1.0); }
vec4 shade(vec2 uv){
  vec3 ro=vec3(0.0,0.08,4.0), rd=normalize(vec3(uv/uZoom,-3.0));
  ro.yz*=rot(-uCamTilt); rd.yz*=rot(-uCamTilt);
  float t=0.0, m=0.0;
  for(int i=0;i<64;i++){ vec2 d=map(ro+rd*t); if(d.x<0.001){ m=d.y; break; } t+=d.x*0.9; if(t>9.0) break; }
  if(m<0.5){
    // 바닥에 깔리는 옅은 그림자
    float tg=(GROUND-0.10-ro.y)/rd.y; vec3 g=ro+rd*tg;
    float sh=smoothstep(1.0,0.0,length(g.xz/vec2(1.25,0.8)))*0.16*uShadow*step(0.0,tg);
    return vec4(vec3(0.0),sh);
  }
  vec3 p=ro+rd*t, n=nrm(p), ld=normalize(vec3(-0.45,0.85,0.6));
  vec3 base=m<1.5?uBody:(m<2.5?uDirt:(m<3.5?uEye:uNose));
  float dif=max(dot(n,ld),0.0), amb=0.5+0.5*n.y, occ=ao(p,n);
  float gl=m>2.5?0.9:uGloss;
  float spec=pow(max(dot(reflect(-ld,n),-rd),0.0),m>2.5?60.0:24.0)*gl;
  float rim=pow(1.0-max(dot(n,-rd),0.0),3.0)*0.12;
  vec3 col=base*(0.50+0.20*amb+0.42*dif*uLight)*mix(0.72,1.0,occ)+spec+rim*base;
  return vec4(col,1.0);
}
float ss(float a,float b,float x){ return smoothstep(a,b,x); }
void main(){
  gPh=fract(uTime/uPeriod);
  float up=ss(0.06,0.20,gPh), dn=ss(0.66,0.84,gPh);
  gY=-0.78*(1.0-up) + 0.07*sin(clamp((gPh-0.14)/0.14,0.0,1.0)*3.14159) - 0.78*dn;   // 쑥 나왔다 살짝 눌리고, 다시 들어가요
  gLook=uLook*(-ss(0.26,0.36,gPh)+2.0*ss(0.38,0.50,gPh)-ss(0.52,0.60,gPh));
  gBlink=1.0-ss(0.40,0.43,gPh)+ss(0.43,0.46,gPh);
  vec4 acc=vec4(0.0);
  for(int i=0;i<4;i++){
    vec2 o=vec2(mod(float(i),2.0),floor(float(i)/2.0))*0.5-0.25;
    vec2 uv=((gl_FragCoord.xy+o)*2.0-uRes)/min(uRes.x,uRes.y);
    uv.y-=uOffY;
    vec4 c=shade(uv); acc+=vec4(c.rgb*c.a,c.a);
  }
  gl_FragColor=acc/4.0;
}`
};
