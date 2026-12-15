/* 3D 로딩 고리: 원이 유려하게 꼬이며 한 바퀴 돌고, 다시 처음 원으로 돌아와요.
   파랑·윤기 나는 은빛·흰색이 그라디언트로 흘러요. 값은 lab.html에서 슬라이더로 다듬어요. */
window.hwaRing = {
  uniforms: {
    uBlue: [0.16, 0.42, 0.95], uSilver: [0.80, 0.83, 0.88], uWhite: [1.0, 1.0, 1.0],
    uPeriod: 3.4, uZoom: 1.0, uWidth: 0.17, uThin: 0.05, uTwist: 1.2, uWave: 0.30, uSpin: 1.0, uGloss: 1.0, uShadow: 1.0
  },
  stillTime: 0,
  frag: `
uniform vec3 uBlue, uSilver, uWhite;
uniform float uPeriod, uZoom, uWidth, uThin, uTwist, uWave, uSpin, uGloss, uShadow;
float gA, gRy, gRz, gFlow;
const float PI=3.14159265;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
vec3 toRing(vec3 p){ p.xz*=rot(gRy); p.xy*=rot(gRz); p.yz*=rot(-0.35*gA); return p; }
// 띠 모양 고리: 각도마다 단면을 돌려(꼬임) 앞뒤로 물결치게 해요. 꼬임이 각도에 대해 주기적이라 어느 순간에도 매끈하게 이어져요
float ring(vec3 p, out float th){
  th=atan(p.y,p.x);
  vec2 q=vec2(length(p.xy)-0.78, p.z-uWave*gA*sin(2.0*th+gFlow));
  q*=rot(uTwist*gA*sin(th*2.0-gFlow*0.5)+0.8*PI*gA*sin(th));
  vec2 r=vec2(uWidth,uThin);
  float k0=length(q/r), k1=length(q/(r*r));
  return k0*(k0-1.0)/k1;
}
float map(vec3 p){ float th; return ring(toRing(p),th); }
vec3 nrm(vec3 p){ vec2 e=vec2(0.002,0.0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx))); }
// 스튜디오 조명 흉내: 위는 흰 조명판, 옆은 파란 빛, 아래는 어두운 은빛 — 반사돼서 윤기가 나요
vec3 env(vec3 r){
  float y=r.y*0.5+0.5;
  vec3 c=mix(uSilver*0.42, uWhite, smoothstep(0.15,0.95,y));
  c=mix(c, uBlue, smoothstep(0.25,0.9,r.x*0.5+0.5)*0.75*(1.0-smoothstep(0.7,1.0,y)));
  c+=uWhite*smoothstep(0.90,0.99,dot(r,normalize(vec3(-0.4,0.8,0.45))))*1.3;      // 큰 하이라이트
  c+=uWhite*smoothstep(0.985,1.0,dot(r,normalize(vec3(0.6,0.3,0.74))))*0.9;       // 작은 반짝임
  c*=0.82+0.18*smoothstep(-0.2,0.2,sin(r.y*9.0+r.x*3.0));                          // 반사에 결을 살짝
  return c;
}
vec4 shade(vec2 uv){
  vec3 ro=vec3(0.0,0.0,4.2), rd=normalize(vec3(uv/uZoom,-3.2));
  float t=2.6; bool hit=false;
  for(int i=0;i<120;i++){ float d=map(ro+rd*t); if(d<0.0012){ hit=true; break; } t+=d*0.4; if(t>6.2) break; }
  if(!hit){
    vec2 g=(uv/uZoom-vec2(0.0,-1.02))/vec2(0.85,0.10);
    return vec4(vec3(0.05,0.10,0.25), smoothstep(1.0,0.0,length(g))*0.13*uShadow);
  }
  vec3 p=ro+rd*t, n=nrm(p), q=toRing(p);
  float th=atan(q.y,q.x);
  // 고리를 따라 흐르는 그라디언트: 파랑 → 은빛 → 흰색 → 파랑
  float f=fract(th/(2.0*PI)+gFlow*0.16+0.08);
  vec3 base=mix(uBlue, uSilver, smoothstep(0.0,0.38,f));
  base=mix(base, uWhite, smoothstep(0.34,0.60,f));
  base=mix(base, uBlue, smoothstep(0.66,1.0,f));
  float fr=pow(1.0-max(dot(n,-rd),0.0),3.0);
  vec3 refl=env(reflect(rd,n));
  float dif=0.55+0.45*max(dot(n,normalize(vec3(-0.4,0.8,0.5))),0.0);
  vec3 col=mix(base*dif, refl*mix(vec3(1.0),base,0.35), clamp((0.52+0.48*fr)*uGloss,0.0,1.0));
  return vec4(col,1.0);
}
void main(){
  float ph=fract(uTime/uPeriod);
  float k=smoothstep(0.08,0.92,ph);            // 처음과 끝에 잠깐 원으로 머물러요
  float e=k*k*(3.0-2.0*k);
  gA=sin(k*PI); gA*=gA;                        // 꼬임: 0 → 1 → 0
  gRy=2.0*PI*e*uSpin;                          // 한 바퀴 돌아 제자리로
  gRz=2.0*PI*e;
  gFlow=2.0*PI*k;
  vec4 acc=vec4(0.0);
  for(int i=0;i<4;i++){
    vec2 o=vec2(mod(float(i),2.0),floor(float(i)/2.0))*0.5-0.25;
    vec2 uv=((gl_FragCoord.xy+o)*2.0-uRes)/min(uRes.x,uRes.y)*1.18;
    vec4 c=shade(uv); acc+=vec4(c.rgb*c.a,c.a);
  }
  gl_FragColor=acc/4.0;
}`
};
