/* 커뮤니티 제목 앞에 3D 말풍선 아이콘을 놓아요.
   작은 말풍선에 물방울이 하나씩 다가와 스르르 합쳐지고, 합쳐질 때마다 말풍선이 커져요. 말에 말이 더해져 커지는 유대감이에요.
   WebGL을 못 쓰면 아이콘 없이 제목만 보이고, '동작 줄이기'면 다 커진 한 장만 그려요. */
(function () {
  var label = document.querySelector('.cm-head .section-title');
  if (!label || !window.hwaGL) return;
  var FRAG = `
uniform vec3 uBlue, uSilver, uWhite;
const float CYC=5.4;
float gS, gW, gPh;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float smin(float a,float b,float k){ float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0); return mix(b,a,h)-k*h*(1.0-h); }
vec3 turn(vec3 p){
  p.y-=0.04*sin(uTime*1.6)+0.05;
  p.xz*=rot(0.45*sin(uTime*0.9));
  p.yz*=rot(0.14*sin(uTime*0.7+1.0)-0.06);
  return p;
}
// 물방울 i가 지금 어디에, 얼마나 큰지 (xyz = 자리, w = 반지름). 밖에서 맺혀서 말풍선 쪽으로 끌려와요
vec4 drop(int i){
  float t0=i==0?0.45:i==1?1.55:2.65, an=i==0?0.42:i==1?2.75:-0.95;
  float k=(gPh-t0)/1.0;
  if(k<=0.0||k>=1.0) return vec4(0.0,0.0,0.0,-1.0);
  float go=smoothstep(0.30,1.0,k); go=go*go;                                 // 처음엔 맺혀 있다가, 가까워질수록 빨려 들어가요
  float d=mix(0.86,0.18,go);
  float r=0.19*smoothstep(0.0,0.30,k)*(1.0-0.5*smoothstep(0.85,1.0,k));
  return vec4(cos(an)*d, sin(an)*d*0.82, 0.05, r);
}
float map(vec3 q){
  vec3 w=turn(q), p=w/gS;
  p.x/=1.0+0.07*gW; p.y*=1.0+0.07*gW;                                         // 물방울을 삼킬 때마다 출렁
  vec3 d=abs(p)-vec3(0.40,0.24,0.06);
  float body=length(max(d,0.0))+min(max(d.x,max(d.y,d.z)),0.0)-0.26-0.13*exp(-p.x*p.x*1.6)*exp(-p.y*p.y*1.6);
  vec3 a=vec3(-0.30,-0.36,0.0), b=vec3(-0.62,-0.80,0.0), pa=p-a, ba=b-a;
  float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);
  float tail=length(pa-ba*h)-mix(0.20,0.03,h);
  float m=smin(body,tail,0.10)*gS;
  for(int i=0;i<3;i++){ vec4 s=drop(i); if(s.w>0.0) m=smin(m, length(w-s.xyz)-s.w, 0.30); }   // 물방울처럼 끈끈하게 이어 붙어요
  return m*0.75;
}
vec3 nrm(vec3 p){ vec2 e=vec2(0.003,0.0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx))); }
vec3 env(vec3 r){
  float y=r.y*0.5+0.5, t=uTime;
  vec3 sky=mix(uBlue,uWhite,0.62);
  vec3 c=mix(uSilver,uWhite,smoothstep(0.0,0.55,y));                          // 비치는 풍경도 거의 흰색
  float w=sin(r.x*2.6+r.y*1.7+t+1.3*sin(r.z*2.1-t*0.6+r.y*1.5));
  c=mix(c,sky,smoothstep(0.05,0.9,w)*0.55);                                  // 옅은 하늘빛이 살짝 흘러요
  c+=uWhite*smoothstep(0.86,0.985,dot(r,normalize(vec3(-0.4,0.8,0.45))))*0.6;
  return c;
}
vec4 shade(vec2 uv){
  vec3 ro=vec3(uv*1.12,3.0), rd=vec3(0.0,0.0,-1.0);
  float t=1.6, hit=0.0, md=1.0;
  for(int i=0;i<72;i++){ float d=map(ro+rd*t); md=min(md,d); if(d<0.002){ hit=1.0; break; } t+=d; if(t>4.6) break; }
  float lit=exp(-pow((gPh-3.95)/0.30,2.0));                                   // 다 모이면 한 번 더 환해져요
  if(hit<0.5) return vec4(mix(uBlue,uWhite,0.78), exp(-md*7.5)*(0.42+0.30*lit));   // 둘레로 번지는 빛
  vec3 p=ro+rd*t, n=nrm(p), l=turn(p)/gS;
  vec3 L=normalize(vec3(-0.4,0.8,0.5));
  // 흰색이 주인공이고 스스로 빛나는 느낌. 은색은 그늘진 곳에만 아주 밝게 조금, 가장자리엔 옅은 하늘빛
  float sh=1.0-clamp(dot(n,L)*0.6+0.55,0.0,1.0);
  vec3 base=mix(uWhite,uSilver,smoothstep(0.15,0.9,sh));
  float fr=pow(1.0-max(n.z,0.0),2.6);
  vec3 c=mix(base,env(reflect(rd,n)),0.42+0.30*fr);
  c=mix(c,mix(uBlue,uWhite,0.42),fr*0.72);
  c+=uWhite*lit*0.08;
  return vec4(min(c,vec3(1.0)),1.0);
}
float bump(float t){ return t>0.0? exp(-t*4.5)*sin(t*17.0) : 0.0; }
void main(){
  gPh=mod(uTime,CYC);
  // 작은 말풍선 하나 → 물방울 셋을 차례로 삼키며 커짐 → 잠시 머묾 → 다시 작아져서 처음으로
  float grow=smoothstep(1.15,1.50,gPh)+smoothstep(2.25,2.60,gPh)+smoothstep(3.35,3.70,gPh);
  gS=0.50+0.166*grow;
  gS=mix(gS,0.50,smoothstep(4.75,5.35,gPh));
  gW=bump(gPh-1.25)+bump(gPh-2.35)+bump(gPh-3.45);
  vec4 acc=vec4(0.0);                                                       // 작은 아이콘이라 2x2로 가장자리를 부드럽게
  for(int i=0;i<2;i++) for(int j=0;j<2;j++){
    vec2 fc=gl_FragCoord.xy+(vec2(float(i),float(j))-0.5)*0.5;
    vec4 s=shade((fc*2.0-uRes)/min(uRes.x,uRes.y)); acc+=vec4(s.rgb*s.a,s.a);
  }
  gl_FragColor=acc*0.25;
}`;
  var c = document.createElement('canvas'); c.className = 'label-3d'; c.setAttribute('aria-hidden', 'true');
  label.insertBefore(c, label.firstChild);
  var g = window.hwaGL.mount(c, { frag: FRAG, stillTime: 4.3, maxDpr: 3,
    uniforms: { uBlue: [0.16, 0.42, 0.95], uSilver: [0.86, 0.90, 0.97], uWhite: [1, 1, 1] } });
  if (!g) c.remove();
})();
