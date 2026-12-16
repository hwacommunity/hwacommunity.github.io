/* 상담실 제목 위에 3D 하트 아이콘을 놓아요.
   도톰한 하트가 좌우로 천천히 돌면서, 심장처럼 두 번씩 살짝 뛰어요.
   WebGL을 못 쓰면 아이콘 없이 제목만 보이고, '동작 줄이기'면 멈춘 한 장만 그려요. */
(function () {
  var label = document.querySelector('.ws .section-header .section-title');
  if (!label || !window.hwaGL) return;
  var FRAG = `
uniform vec3 uBlue, uSilver, uWhite;
float gA, gRy, gFlow;
const float PI=3.14159265;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec3 toShape(vec3 p){
  p.xz*=rot(gRy);
  p/=1.0+0.07*gA;
  return p;
}
// 도톰한 하트: 공을 눌러 위는 두 봉우리로, 아래는 뾰족하게 모아요
float map(vec3 q0){
  vec3 q=toShape(q0)*23.0;
  q.z*=(1.75-q.y/15.0);
  q.y=4.0+1.2*q.y-abs(q.x)*sqrt(max((20.0-abs(q.x))/15.0,0.0));
  return (length(q)-15.0)/23.0*0.5;
}
vec3 nrm(vec3 p){ vec2 e=vec2(0.002,0.0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx))); }
vec3 env(vec3 r){
  float y=r.y*0.5+0.5, t=uTime;
  vec3 c=mix(uSilver*0.94,uWhite,smoothstep(0.0,0.6,y));
  float w=sin(r.x*2.6+r.y*1.7+t+1.3*sin(r.z*2.1-t*0.6+r.y*1.5));
  float w2=sin(r.y*4.2-r.x*1.9-t*0.8+2.0);
  vec3 deep=mix(uBlue,uWhite,0.12), sky=mix(uBlue,uWhite,0.55);
  c=mix(c,mix(deep,sky,smoothstep(-0.6,0.9,w2)),smoothstep(-0.15,0.75,w)*0.85);
  c+=uWhite*smoothstep(0.86,0.985,dot(r,normalize(vec3(-0.4,0.8,0.45))))*1.25;
  c+=mix(uWhite,sky,0.4)*smoothstep(0.975,1.0,dot(r,normalize(vec3(0.6,0.3,0.74))))*1.1;
  c+=sky*smoothstep(0.93,1.0,dot(r,normalize(vec3(0.2,-0.75,0.63))))*0.55;
  return c;
}
vec4 shade(vec2 uv){
  vec3 ro=vec3(0.0,0.0,4.2), rd=normalize(vec3(uv,-3.2));
  float t=2.8, md=1.0; bool hit=false;
  for(int i=0;i<110;i++){ float d=map(ro+rd*t); md=min(md,d); if(d<0.0015){ hit=true; break; } t+=d*0.7; if(t>5.8) break; }
  if(!hit) return vec4(mix(uBlue,uWhite,0.7), exp(-md*9.0)*0.28*smoothstep(1.10,0.62,length(uv)));   // 캔버스 가장자리에서는 0이 되게 해서 네모나게 잘려 보이지 않게
  vec3 p=ro+rd*t, n=nrm(p), q=toShape(p);
  // 커뮤니티 말풍선 아이콘과 같은 재질: 흰색·밝은 은빛 면에 파란 반사광
  float f=clamp(dot(q.xy,vec2(cos(gFlow+2.2),sin(gFlow+2.2)))*0.7+0.5,0.0,1.0);
  vec3 base=mix(mix(uSilver,uBlue,0.22),uSilver,smoothstep(0.0,0.45,f));
  base=mix(base,uWhite,smoothstep(0.35,0.9,f));
  float fr=pow(1.0-max(dot(n,-rd),0.0),3.0);
  float dif=0.94+0.10*max(dot(n,normalize(vec3(-0.4,0.8,0.5))),0.0);
  vec3 c=mix(base*dif,env(reflect(rd,n)),clamp(0.62+0.38*fr,0.0,1.0));
  c+=mix(uBlue,uWhite,0.3)*fr*0.35;
  vec2 cell=floor(q.xy*9.0), fc=fract(q.xy*9.0)-0.5;                       // 작은 알갱이가 번갈아 반짝여요
  float hh=hash(cell);
  float tw=pow(max(sin(hh*6.283+uTime*(1.5+2.5*hash(cell+7.0))+dot(n.xy,vec2(9.0,7.0))),0.0),18.0);
  c+=mix(uWhite,uBlue,0.25)*tw*smoothstep(0.22,0.03,length(fc+0.5*(vec2(hh,hash(cell+3.0))-0.5)))*step(0.55,hh)*1.4;
  return vec4(c,1.0);
}
void main(){
  float ph=fract(uTime/2.4);
  // 두 번 뛰고 쉬어요
  gA=exp(-pow((ph-0.10)/0.055,2.0))+0.7*exp(-pow((ph-0.30)/0.06,2.0));
  gRy=0.55*sin(uTime*0.9);
  gFlow=uTime*0.8;
  vec4 acc=vec4(0.0);
  for(int i=0;i<2;i++) for(int j=0;j<2;j++){
    vec2 fc=gl_FragCoord.xy+(vec2(float(i),float(j))-0.5)*0.5;
    vec4 s=shade((fc*2.0-uRes)/min(uRes.x,uRes.y)*1.12); acc+=vec4(s.rgb*s.a,s.a);
  }
  gl_FragColor=acc*0.25;
}`;
  var c = document.createElement('canvas'); c.className = 'label-3d'; c.setAttribute('aria-hidden', 'true');
  label.insertBefore(c, label.firstChild);
  var g = window.hwaGL.mount(c, { frag: FRAG, stillTime: 0.9, maxDpr: 2,
    uniforms: { uBlue: [0.16, 0.42, 0.95], uSilver: [0.93, 0.955, 1.0], uWhite: [1, 1, 1] } });
  if (!g) c.remove(); else window.hwaHeart = g;
})();
