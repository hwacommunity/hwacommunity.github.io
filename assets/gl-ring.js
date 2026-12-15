/* 3D 로딩 원판: 꽉 찬 원이 옆으로 누운 8자(∞)로 꼬였다가, 다시 풀려 처음 원으로 돌아와요.
   파랑·윤기 나는 은빛·흰색이 그라디언트로 흘러요. 값은 lab.html에서 슬라이더로 다듬어요. */
window.hwaRing = {
  uniforms: {
    uBlue: [0.16, 0.42, 0.95], uSilver: [0.84, 0.87, 0.92], uWhite: [1.0, 1.0, 1.0],
    uPeriod: 2.8, uZoom: 1.0, uRadius: 0.86, uThin: 0.08, uDome: 1.1, uTwist: 1.0, uSway: 0.35, uTint: 0.85, uFlow: 1.0, uSparkle: 1.0, uGrain: 11.0, uGloss: 1.0, uShadow: 1.0, uGlow: 1.0
  },
  stillTime: 0,
  frag: `
uniform vec3 uBlue, uSilver, uWhite;
uniform float uPeriod, uZoom, uRadius, uThin, uDome, uTwist, uSway, uTint, uFlow, uSparkle, uGrain, uGloss, uShadow, uGlow;
float gA, gRy, gRz, gFlow;
const float PI=3.14159265;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
// 고리 자리로 옮기기: 가로축을 따라 오른쪽으로 갈수록 더 돌려서(왼쪽 0도 → 오른쪽 180도) 원을 옆으로 누운 8자로 꼬아요.
// 돌리는 각도가 가로 위치에만 달려 있어서 거꾸로 풀어 계산할 수 있어요
vec3 toRing(vec3 p){
  p.xz*=rot(gRy);
  p.x/=1.0+0.16*gA; p.y/=1.0-0.10*gA;
  float s=smoothstep(-0.80,0.80,p.x);
  p.yz*=rot(-gA*uTwist*PI*s);
  return p;
}
// 꽉 찬 원판(가장자리는 둥글게)
float ring(vec3 p, out float th){
  th=0.0;
  float rr=length(p.xy)/uRadius;
  float h=uThin*(1.0+uDome*(1.0-min(rr*rr,1.0)));     // 가운데가 살짝 볼록해서 반사가 면을 따라 흘러요
  vec2 d=vec2(length(p.xy)-uRadius, abs(p.z)-h)+uThin;
  return length(max(d,0.0))+min(max(d.x,d.y),0.0)-uThin;
}
float map(vec3 p){ float th; return ring(toRing(p),th); }
vec3 nrm(vec3 p){ vec2 e=vec2(0.002,0.0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx))); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
// 비치는 풍경: 은빛 바탕 위로 파란 빛띠가 천천히 흘러요. 반사되는 부분이 파랑 계열로 물들어요
vec3 env(vec3 r){
  float y=r.y*0.5+0.5, t=uTime*uFlow;
  vec3 c=mix(uSilver*0.78, uWhite, smoothstep(0.05,0.75,y));
  float w=sin(r.x*2.6+r.y*1.7+t+1.3*sin(r.z*2.1-t*0.6+r.y*1.5));
  float w2=sin(r.y*4.2-r.x*1.9-t*0.8+2.0);
  vec3 deep=uBlue*0.72, sky=mix(uBlue,uWhite,0.45);
  vec3 blue=mix(deep, sky, smoothstep(-0.6,0.9,w2));
  c=mix(c, blue, smoothstep(-0.15,0.75,w)*uTint);
  c+=uWhite*smoothstep(0.86,0.985,dot(r,normalize(vec3(-0.4,0.8,0.45))))*1.25;     // 큰 하이라이트
  c+=mix(uWhite,sky,0.4)*smoothstep(0.975,1.0,dot(r,normalize(vec3(0.6,0.3,0.74))))*1.1;
  c+=sky*smoothstep(0.93,1.0,dot(r,normalize(vec3(0.2,-0.75,0.63))))*0.55;         // 아래에서 올라오는 파란 반사
  return c;
}
vec4 shade(vec2 uv){
  vec3 ro=vec3(0.0,0.0,4.2), rd=normalize(vec3(uv/uZoom,-3.2));
  float t=2.6, md=1.0; bool hit=false;
  for(int i=0;i<150;i++){ float d=map(ro+rd*t); md=min(md,d); if(d<0.0012){ hit=true; break; } t+=d*mix(0.7,0.28,gA); if(t>6.2) break; }
  if(!hit){
    vec2 g=(uv/uZoom-vec2(0.0,-1.02))/vec2(0.85,0.10);
    float sh=smoothstep(1.0,0.0,length(g))*0.13*uShadow;
    float gl=exp(-md*8.0)*0.30*uGlow;                                           // 말풍선 아이콘처럼 둘레로 은은하게 번지는 빛
    return vec4((vec3(0.05,0.10,0.25)*sh+mix(uBlue,uWhite,0.7)*gl)/max(sh+gl,0.0001), min(sh+gl,1.0));
  }
  vec3 p=ro+rd*t, n=nrm(p), q=toRing(p);
  // 원판을 가로지르는 그라디언트: 파랑 → 은빛 → 흰색. 방향이 천천히 한 바퀴 돌아요
  float f=clamp(dot(q.xy, vec2(cos(gFlow+2.2), sin(gFlow+2.2)))/uRadius*0.5+0.5, 0.0, 1.0);
  vec3 base=mix(mix(uSilver,uBlue,0.28), uSilver, smoothstep(0.0,0.45,f));
  base=mix(base, uWhite, smoothstep(0.35,0.9,f));
  float fr=pow(1.0-max(dot(n,-rd),0.0),3.0);
  vec3 refl=env(reflect(rd,n));
  float dif=0.80+0.28*max(dot(n,normalize(vec3(-0.4,0.8,0.5))),0.0);
  vec3 col=mix(base*dif, refl, clamp((0.62+0.38*fr)*uGloss,0.0,1.0));
  col+=mix(uBlue,uWhite,0.3)*fr*0.35;                                               // 가장자리의 파란 빛
  // 반짝임: 면 위의 작은 알갱이가 번갈아 빛나요
  vec2 cell=floor(q.xy*uGrain), fc=fract(q.xy*uGrain)-0.5;
  float hh=hash(cell);
  float tw=pow(max(sin(hh*6.283+uTime*(1.5+2.5*hash(cell+7.0))+dot(n.xy,vec2(9.0,7.0))),0.0),18.0);
  col+=mix(uWhite,uBlue,0.25)*tw*smoothstep(0.20,0.02,length(fc+0.5*(vec2(hh,hash(cell+3.0))-0.5)))*step(0.6,hh)*uSparkle*1.4;
  return vec4(col,1.0);
}
void main(){
  float ph=fract(uTime/uPeriod);
  // 원으로 머묾 → 8자로 꼬임 → 잠깐 머묾 → 다시 풀림
  gA=smoothstep(0.08,0.42,ph)-smoothstep(0.58,0.92,ph);
  gA=gA*gA*(3.0-2.0*gA);
  gRy=uSway*sin(2.0*PI*smoothstep(0.08,0.92,ph));   // 꼬이는 동안 좌우로 살짝 돌려 입체가 보이게
  gRz=0.0;
  gFlow=2.0*PI*smoothstep(0.05,0.95,ph);
  vec4 acc=vec4(0.0);
  for(int i=0;i<4;i++){
    vec2 o=vec2(mod(float(i),2.0),floor(float(i)/2.0))*0.5-0.25;
    vec2 uv=((gl_FragCoord.xy+o)*2.0-uRes)/min(uRes.x,uRes.y)*1.18;
    vec4 c=shade(uv); acc+=vec4(c.rgb*c.a,c.a);
  }
  gl_FragColor=acc/4.0;
}`
};
