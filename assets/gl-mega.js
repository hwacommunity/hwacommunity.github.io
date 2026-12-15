/* 커뮤니티 디스코드 안내의 공지 확성기와 음성 마이크를 3D로 그려요.
   둘 다 흰색·밝은 은빛 몸통에 파란 부속. 확성기는 외칠 때마다 까딱이고, 마이크는 말소리에 맞춰 살짝 들썩여요.
   WebGL을 못 쓰면 원래 있던 그림(SVG)이 그대로 보이고, '동작 줄이기'면 멈춘 한 장만 그려요. */
(function () {
  if (!window.hwaGL) return;
  var BASE = `
uniform vec3 uBlue, uSilver, uWhite;
float gMat;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float smin(float a,float b,float k){ float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0); return mix(b,a,h)-k*h*(1.0-h); }
// 가로(x)축으로 누운 잘린 원뿔: x=-h 쪽 반지름 r1, x=+h 쪽 반지름 r2
float cone(vec3 p,float h,float r1,float r2){
  vec2 q=vec2(length(p.yz),p.x), k1=vec2(r2,h), k2=vec2(r2-r1,2.0*h);
  vec2 ca=vec2(q.x-min(q.x,(q.y<0.0)?r1:r2),abs(q.y)-h);
  vec2 cb=q-k1+k2*clamp(dot(k1-q,k2)/dot(k2,k2),0.0,1.0);
  float s=(cb.x<0.0&&ca.y<0.0)?-1.0:1.0;
  return s*sqrt(min(dot(ca,ca),dot(cb,cb)));
}
/*MAP*/
vec3 nrm(vec3 p){ vec2 e=vec2(0.003,0.0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx))); }
vec3 env(vec3 r){
  float y=r.y*0.5+0.5, t=uTime;
  vec3 c=mix(uSilver*0.94,uWhite,smoothstep(0.0,0.6,y));
  float w=sin(r.x*2.6+r.y*1.7+t+1.3*sin(r.z*2.1-t*0.6+r.y*1.5));
  float w2=sin(r.y*4.2-r.x*1.9-t*0.8+2.0);
  vec3 deep=mix(uBlue,uWhite,0.12), sky=mix(uBlue,uWhite,0.55);
  c=mix(c,mix(deep,sky,smoothstep(-0.6,0.9,w2)),smoothstep(-0.15,0.75,w)*0.85);
  c+=uWhite*smoothstep(0.86,0.985,dot(r,normalize(vec3(-0.4,0.8,0.45))))*1.25;
  c+=mix(uWhite,sky,0.4)*smoothstep(0.975,1.0,dot(r,normalize(vec3(0.6,0.3,0.74))))*1.1;
  return c;
}
vec4 shade(vec2 uv){
  vec3 ro=vec3(uv*1.08,3.0), rd=vec3(0.0,0.0,-1.0);
  float t=1.4, hit=0.0, md=1.0;
  for(int i=0;i<80;i++){ float d=map(ro+rd*t); md=min(md,d); if(d<0.002){ hit=1.0; break; } t+=d; if(t>4.8) break; }
  if(hit<0.5) return vec4(mix(uBlue,uWhite,0.7), exp(-md*9.0)*0.26);       // 둘레로 은은하게 번지는 빛
  vec3 p=ro+rd*t; map(p); float m=gMat;
  vec3 n=nrm(p), l=turn(p);
  vec3 L=normalize(vec3(-0.4,0.8,0.5));
  float fr=pow(1.0-max(n.z,0.0),3.0);
  // 나팔 안쪽 면: 축에서 잰 거리로 가려내요. 깊을수록 짙은 파랑
  float rr=length(l.yz), rc=mix(0.53,0.10,clamp((l.x+0.64)/0.84,0.0,1.0));
  float inside=(1.0-m)*step(rr,rc+0.012)*step(-0.62,l.x)*/*INSIDE*/;
  vec3 c;
  if(inside>0.5){
    float dep=clamp((l.x+0.62)/0.7,0.0,1.0);
    c=mix(mix(uBlue,uWhite,0.28),uBlue*0.42,smoothstep(0.0,0.85,dep));
    c+=mix(uBlue,uWhite,0.6)*pow(max(dot(n,L),0.0),2.0)*0.35;
    c=mix(c,env(reflect(rd,n)),0.16);
  } else if(m>0.5){
    vec3 base=mix(uBlue*0.72,mix(uBlue,uWhite,0.22),0.5+0.5*dot(n,L));
    c=mix(base,env(reflect(rd,n)),clamp(0.22+0.5*fr,0.0,1.0));
    c+=uWhite*pow(max(dot(reflect(rd,n),L),0.0),28.0)*0.7;
    c*=0.72+0.28*smoothstep(-0.7,0.5,n.y);
  } else {
    float f=clamp(dot(l.xy,vec2(cos(uTime*0.8+2.2),sin(uTime*0.8+2.2)))*0.7+0.5,0.0,1.0);
    vec3 base=mix(mix(uSilver,uBlue,0.22),uSilver,smoothstep(0.0,0.45,f));
    base=mix(base,uWhite,smoothstep(0.35,0.9,f));
    c=mix(base*(0.94+0.10*max(dot(n,L),0.0)),env(reflect(rd,n)),clamp(0.58+0.40*fr,0.0,1.0));
    c+=mix(uBlue,uWhite,0.3)*fr*0.32;
    c*=0.80+0.20*smoothstep(-0.7,0.5,n.y);                                   // 아래를 향한 면은 살짝 어두워 입체가 읽혀요
    c=mix(c,mix(uBlue,uSilver,0.45),/*GRILLE*/);
    vec2 cell=floor(l.xy*8.0), fc=fract(l.xy*8.0)-0.5;                       // 불러오는 중처럼 작은 알갱이가 번갈아 반짝여요
    float hh=hash(cell);
    float tw=pow(max(sin(hh*6.283+uTime*(1.5+2.5*hash(cell+7.0))+dot(n.xy,vec2(9.0,7.0))),0.0),18.0);
    c+=mix(uWhite,uBlue,0.25)*tw*smoothstep(0.22,0.03,length(fc+0.5*(vec2(hh,hash(cell+3.0))-0.5)))*step(0.55,hh)*1.3;
  }
  return vec4(c,1.0);
}
void main(){
  vec4 acc=vec4(0.0);
  for(int i=0;i<2;i++) for(int j=0;j<2;j++){
    vec2 fc=gl_FragCoord.xy+(vec2(float(i),float(j))-0.5)*0.5;
    vec4 s=shade((fc*2.0-uRes)/min(uRes.x,uRes.y)); acc+=vec4(s.rgb*s.a,s.a);
  }
  gl_FragColor=acc*0.25;
}`;
  var MEGA_MAP = `vec3 turn(vec3 p){
  float w=uTime*4.18879;                                   // 1.5초에 한 번, 소리 물결과 같은 박자
  p.y-=0.02*sin(w);
  p.xy*=rot(-0.30+0.10*sin(w)+0.04*sin(w*2.0+0.6));        // 입이 왼쪽 위를 향하고, 외칠 때 까딱여요
  p.xz*=rot(0.62+0.07*sin(w*0.5));                         // 입 안쪽이 보이도록 살짝 이쪽으로 돌려요
  return p/(1.0+0.035*sin(w*2.0));
}
float map(vec3 q){
  vec3 p=turn(q);
  float horn=cone(p-vec3(-0.12,0.0,0.0),0.42,0.56,0.17)-0.03;
  float inner=cone(p-vec3(-0.22,0.0,0.0),0.42,0.53,0.10);
  horn=max(horn,-inner);                                   // 속을 파내 나팔 안쪽이 보여요
  vec2 tq=vec2(length(p.yz)-0.575,p.x+0.545);
  float rim=length(tq)-0.05;                               // 입 둘레의 도톰한 테
  float white=smin(horn,rim,0.03);
  vec3 c=p-vec3(0.44,0.0,0.0);
  vec2 cd=vec2(length(c.yz)-0.20,abs(c.x)-0.13);
  float cap=min(max(cd.x,cd.y),0.0)+length(max(cd,0.0))-0.05;  // 뒤쪽 마개
  vec3 a=vec3(0.12,-0.26,0.0), b=vec3(0.24,-0.74,0.0), pa=p-a, ba=b-a;
  float hd=length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0))-0.095;  // 손잡이
  float blue=min(cap,hd);
  gMat=step(blue,white);
  return min(white,blue)*0.8;
}
`;
  var MIC_MAP = `
vec3 turn(vec3 p){
  float v=0.5+0.5*sin(uTime*6.2)*sin(uTime*2.3);          // 말소리처럼 들쭉날쭉한 박자
  p.y+=0.02-0.03*v;
  p.yz*=rot(0.50);                                         // 살짝 위에서 내려다봐서 받침과 머리 윗면이 보여요
  p.xy*=rot(0.10*sin(uTime*1.3));
  p.xz*=rot(0.55+0.85*sin(uTime*0.8));                     // 좌우로 크게 돌아 고리의 앞뒤가 드러나요
  return p/(1.0+0.05*v);
}
float map(vec3 q){
  vec3 p=turn(q);
  vec3 a=vec3(0.0,0.20,0.0), b=vec3(0.0,0.46,0.0), pa=p-a, ba=b-a;
  float head=length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0))-0.26;
  head+=0.0055*sin(p.y*74.0)*smoothstep(0.20,0.26,p.y);     // 머리의 망: 실제로 골이 파여 있어요
  float band=length(vec2(length(p.xz)-0.262,p.y-0.17))-0.042;            // 머리 아래 파란 띠
  vec2 uq=vec2(length(p.xy-vec2(0.0,0.22))-0.43,p.z);
  float arc=max(length(uq)-0.062,p.y-0.24);                // 머리를 받치는 U자 고리
  vec3 sa=vec3(0.0,-0.21,0.0), sb=vec3(0.0,-0.52,0.0), ps=p-sa, bs=sb-sa;
  float stem=length(ps-bs*clamp(dot(ps,bs)/dot(bs,bs),0.0,1.0))-0.062;
  vec3 c=p-vec3(0.0,-0.58,0.0);
  vec2 cd=vec2(length(c.xz)-0.27,abs(c.y)-0.03);
  float base=min(max(cd.x,cd.y),0.0)+length(max(cd,0.0))-0.05;           // 도톰한 원형 받침
  float blue=min(min(min(arc,stem),base),band);
  gMat=step(blue,head);
  return min(head,blue)*0.7;
}
`;
  // 음성 파형: 촘촘한 세로선이 가운데에서 위아래로 뻗어요. 가운데는 밝고 끝으로 갈수록 가늘게 사라져요
  var WAVE = `
uniform vec3 uBlue, uWhite;
float amp(float x,float t){
  // 봉우리 여러 개가 말소리처럼 제각각 커졌다 작아져요
  float a=abs(sin(x*9.5+t*0.9))*(0.55+0.45*sin(x*4.1-t*1.7+1.0));
  a+=0.45*abs(sin(x*17.0-t*1.3+2.0))*(0.5+0.5*sin(t*2.3+x*6.0));
  a*=0.62+0.38*sin(t*2.1)*sin(t*0.83+1.0);
  return 0.10+0.88*clamp(a*0.9,0.0,1.0)*pow(sin(3.14159*x),0.9);
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; float t=uTime, y=abs(uv.y-0.5)*2.0;
  float n=floor(uRes.x/max(4.0,uRes.x/96.0));               // 세로선 개수: 좁은 화면에서도 선이 뭉개지지 않게
  float cx=(floor(uv.x*n)+0.5)/n, fx=abs(fract(uv.x*n)-0.5);
  float A=amp(cx,t);
  float k=y/A;                                              // 0=가운데, 1=선의 끝
  float line=smoothstep(0.30,0.16,fx)*step(k,1.0);
  float body=pow(1.0-clamp(k,0.0,1.0),0.7);                 // 끝으로 갈수록 옅어져요
  vec3 col=mix(mix(uBlue,vec3(0.55,0.42,1.0),smoothstep(0.55,1.0,k)*0.6), mix(uBlue,uWhite,0.62), smoothstep(0.75,0.0,k));
  float glow=exp(-y*y/(A*A*0.5+0.001))*0.10;                // 선 사이로 번지는 옅은 빛
  float al=(line*body*0.85+glow)*smoothstep(0.0,0.06,uv.x)*smoothstep(1.0,0.94,uv.x);
  gl_FragColor=vec4(col*al,al)*0.6;
}`;
  var KINDS = {
    '.hb-mega': { name: 'hwaMega', frag: BASE.replace('/*MAP*/', MEGA_MAP).replace('/*INSIDE*/', '1.0').replace('/*GRILLE*/', '0.0'), still: 0.4 },
    // 마이크 머리에는 가는 가로줄(망)이 있어요
    '.hb-bg': { name: 'hwaWave', frag: WAVE, still: 1.2 },
    '.hb-mic': { name: 'hwaMic', frag: BASE.replace('/*MAP*/', MIC_MAP).replace('/*INSIDE*/', '0.0').replace('/*GRILLE*/', '0.30*smoothstep(-0.2,0.8,-sin(l.y*74.0))*smoothstep(0.20,0.26,l.y)'), still: 0.6 }
  };
  function mount(box, k) {
    if (box.dataset.gl) return; box.dataset.gl = '1';
    var c = document.createElement('canvas'); c.className = 'hb-gl'; c.setAttribute('aria-hidden', 'true');
    box.insertBefore(c, box.firstChild);
    var g = window.hwaGL.mount(c, { frag: k.frag, stillTime: k.still, maxDpr: 3,
      uniforms: { uBlue: [0.16, 0.42, 0.95], uSilver: [0.93, 0.955, 1.0], uWhite: [1, 1, 1] } });
    if (!g) { c.remove(); return; }
    box.classList.add('is-gl'); window[k.name] = g;
  }
  function find() {
    var all = true;
    Object.keys(KINDS).forEach(function (sel) { var b = document.querySelector(sel); if (b) mount(b, KINDS[sel]); else all = false; });
    return all;
  }
  if (find()) return;
  // 그림은 site.js가 나중에 그려 넣어서, 생길 때까지 지켜봐요
  var mo = new MutationObserver(function () { if (find()) mo.disconnect(); });
  mo.observe(document.documentElement, { childList: true, subtree: true });
})();
