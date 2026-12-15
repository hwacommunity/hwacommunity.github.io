/* 커뮤니티 제목 위에 3D 말풍선 아이콘을 놓아요.
   말풍선 하나가 그 자리에서 천천히 뒤집혀요. 뒤집힐 때마다 꼬리가 왼쪽에서 오른쪽으로 바뀌어, 말을 주고받는 모습이 돼요.
   WebGL을 못 쓰면 아이콘 없이 제목만 보이고, '동작 줄이기'면 멈춘 한 장만 그려요. */
(function () {
  var label = document.querySelector('.cm-head .section-title');
  if (!label || !window.hwaGL) return;
  var FRAG = `
uniform vec3 uBlue, uSilver, uWhite;
const float PI=3.14159265;
float gA, gK;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float smin(float a,float b,float k){ float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0); return mix(b,a,h)-k*h*(1.0-h); }
vec3 turn(vec3 p){
  p.y-=0.03*sin(uTime*1.3)+0.05;
  p.xz*=rot(gA);                                                              // 세로축으로 반 바퀴씩 뒤집혀요
  p.yz*=rot(0.10*gK-0.05);                                                    // 도는 동안 살짝 기울어 입체가 보여요
  return p;
}
float map(vec3 q){
  vec3 p=turn(q)/0.94;
  vec3 d=abs(p)-vec3(0.40,0.24,0.06);
  float body=length(max(d,0.0))+min(max(d.x,max(d.y,d.z)),0.0)-0.26-0.13*exp(-p.x*p.x*1.6)*exp(-p.y*p.y*1.6);
  vec3 a=vec3(-0.30,-0.36,0.0), b=vec3(-0.62,-0.80,0.0), pa=p-a, ba=b-a;
  float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);
  float tail=length(pa-ba*h)-mix(0.20,0.03,h);
  return smin(body,tail,0.10)*0.94*0.8;
}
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
  c+=sky*smoothstep(0.93,1.0,dot(r,normalize(vec3(0.2,-0.75,0.63))))*0.55;
  return c;
}
vec4 shade(vec2 uv){
  vec3 ro=vec3(uv*1.12,3.0), rd=vec3(0.0,0.0,-1.0);
  float t=1.6, hit=0.0, md=1.0;
  for(int i=0;i<72;i++){ float d=map(ro+rd*t); md=min(md,d); if(d<0.002){ hit=1.0; break; } t+=d; if(t>4.6) break; }
  if(hit<0.5) return vec4(mix(uBlue,uWhite,0.7), exp(-md*9.0)*0.28);   // 둘레로 은은하게 번지는 빛
  vec3 p=ro+rd*t, n=nrm(p), l=turn(p)/0.94;
  vec3 L=normalize(vec3(-0.4,0.8,0.5));
  // 불러오는 중 모션과 같은 재질: 흰색·밝은 은빛 면에 파란 반사광이 또렷하게 비쳐요
  float f=clamp(dot(l.xy,vec2(cos(uTime*0.8+2.2),sin(uTime*0.8+2.2)))*0.7+0.5,0.0,1.0);
  vec3 base=mix(mix(uSilver,uBlue,0.22),uSilver,smoothstep(0.0,0.45,f));
  base=mix(base,uWhite,smoothstep(0.35,0.9,f));
  float fr=pow(1.0-max(n.z,0.0),3.0);
  float dif=0.94+0.10*max(dot(n,L),0.0);
  vec3 c=mix(base*dif,env(reflect(rd,n)),clamp(0.62+0.38*fr,0.0,1.0));
  c+=mix(uBlue,uWhite,0.3)*fr*0.35;
  // 반짝임: 불러오는 중 모션처럼 면 위의 작은 알갱이가 번갈아 빛나요
  vec2 cell=floor(l.xy*9.0), fc=fract(l.xy*9.0)-0.5;
  float hh=hash(cell);
  float tw=pow(max(sin(hh*6.283+uTime*(1.5+2.5*hash(cell+7.0))+dot(n.xy,vec2(9.0,7.0))),0.0),18.0);
  c+=mix(uWhite,uBlue,0.25)*tw*smoothstep(0.22,0.03,length(fc+0.5*(vec2(hh,hash(cell+3.0))-0.5)))*step(0.55,hh)*1.4;
  return vec4(c,1.0);
}
void main(){
  // 잠깐 머묾 → 부드럽게 반 바퀴 → 잠깐 머묾. 불러오는 중처럼 끊김 없이 이어져요
  float k=uTime/1.7, e=smoothstep(0.12,0.88,fract(k));
  e=e*e*(3.0-2.0*e);
  gA=PI*(floor(k)+e); gK=sin(PI*e);
  vec4 acc=vec4(0.0);                                                       // 작은 아이콘이라 2x2로 가장자리를 부드럽게
  for(int i=0;i<2;i++) for(int j=0;j<2;j++){
    vec2 fc=gl_FragCoord.xy+(vec2(float(i),float(j))-0.5)*0.5;
    vec4 s=shade((fc*2.0-uRes)/min(uRes.x,uRes.y)); acc+=vec4(s.rgb*s.a,s.a);
  }
  gl_FragColor=acc*0.25;
}`;
  var c = document.createElement('canvas'); c.className = 'label-3d'; c.setAttribute('aria-hidden', 'true');
  label.insertBefore(c, label.firstChild);
  var g = window.hwaGL.mount(c, { frag: FRAG, stillTime: 0.0, maxDpr: 2,
    uniforms: { uBlue: [0.16, 0.42, 0.95], uSilver: [0.93, 0.955, 1.0], uWhite: [1, 1, 1] } });
  if (!g) c.remove(); else window.hwaDot = g;
})();
