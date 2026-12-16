/* 상담실 안내 카드의 '준비 중' 그림: 차단대와 고깔을 3D로 그려요.
   천천히 좌우로 돌고, 차단대 기둥 끝의 등이 번갈아 깜빡여요.
   이 파일은 사이트에 싣지 않아요. tools/render-site.html로 한 장을 그려 assets/counsel/preparing.webp로 저장해 써요. */
(function () {
  var box = document.querySelector('.sv-art');
  if (!box || !window.hwaGL) return;
  var FRAG = `
uniform vec3 uBlue, uSilver, uWhite;
float gRy;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
vec3 toScene(vec3 p){ p.yz*=rot(-0.33); p.xz*=rot(gRy); return p; }
float rbox(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.0))+min(max(q.x,max(q.y,q.z)),0.0)-r; }
float rcone(vec3 p, float r1, float r2, float h){
  float b=(r1-r2)/h, a=sqrt(1.0-b*b); vec2 q=vec2(length(p.xz),p.y); float k=dot(q,vec2(-b,a));
  if(k<0.0) return length(q)-r1; if(k>a*h) return length(q-vec2(0.0,h))-r2; return dot(q,vec2(a,b))-r1;
}
// x: 거리, y: 재질(1 기둥, 2 줄무늬 판, 3 고깔, 4 고깔 받침, 5 등)
vec2 un(vec2 a, vec2 b){ return a.x<b.x ? a : b; }
vec2 cone(vec3 p){
  vec2 r=vec2(max(rcone(p-vec3(0.0,0.02,0.0),0.26,0.045,0.72),0.04-p.y),3.0);
  return un(r, vec2(rbox(p-vec3(0.0,0.035,0.0),vec3(0.36,0.04,0.36),0.035),4.0));
}
vec2 mp(vec3 p){
  vec3 q=vec3(abs(p.x),p.y,p.z);
  vec2 r=vec2(rbox(q-vec3(0.95,-0.13,0.0),vec3(0.045,0.77,0.045),0.03),1.0);
  r=un(r, vec2(rbox(q-vec3(0.95,-0.865,0.0),vec3(0.07,0.035,0.34),0.03),1.0));
  r=un(r, vec2(rbox(p-vec3(0.0,0.36,0.075),vec3(1.2,0.21,0.045),0.04),2.0));
  r=un(r, vec2(rbox(p-vec3(0.0,-0.24,0.075),vec3(1.2,0.155,0.045),0.04),2.0));
  r=un(r, vec2(rbox(q-vec3(0.95,0.745,0.0),vec3(0.058,0.125,0.058),0.055),5.0));   // 기둥 끝이 곧 등이에요
  r=un(r, cone(p-vec3(-1.66,-0.9,0.55)));
  r=un(r, cone((p-vec3(1.62,-0.9,0.8))/1.12)*vec2(1.12,1.0));
  return r;
}
vec3 nrm(vec3 p){ vec2 e=vec2(0.002,0.0); return normalize(vec3(mp(p+e.xyy).x-mp(p-e.xyy).x, mp(p+e.yxy).x-mp(p-e.yxy).x, mp(p+e.yyx).x-mp(p-e.yyx).x)); }
vec3 env(vec3 r){
  float y=r.y*0.5+0.5, t=uTime*0.6;
  vec3 c=mix(uSilver*0.9,uWhite,smoothstep(0.0,0.6,y));
  float w=sin(r.x*2.6+r.y*1.7+t+1.3*sin(r.z*2.1-t*0.6+r.y*1.5));
  vec3 deep=mix(uBlue,uWhite,0.12), sky=mix(uBlue,uWhite,0.55);
  c=mix(c,mix(deep,sky,y),smoothstep(-0.1,0.8,w)*0.7);
  c+=uWhite*smoothstep(0.88,0.99,dot(r,normalize(vec3(-0.4,0.8,0.45))))*1.2;
  c+=sky*smoothstep(0.95,1.0,dot(r,normalize(vec3(0.6,0.3,0.74))))*0.8;
  return c;
}
vec4 shade(vec2 uv){
  vec3 ro=toScene(vec3(0.0,0.0,6.0)), rd=toScene(normalize(vec3(uv,-5.2)));
  float t=3.2; vec2 h=vec2(1.0,0.0); bool hit=false;
  for(int i=0;i<90;i++){ h=mp(ro+rd*t); if(h.x<0.002){ hit=true; break; } t+=h.x*0.85; if(t>9.5) break; }
  if(!hit){
    // 바닥 그림자: 바닥에 닿는 점에서 물체까지 거리가 가까울수록 진해요
    float a=0.0;
    if(rd.y<-0.001){ float tg=(-0.9-ro.y)/rd.y; vec3 g=ro+rd*tg; a=0.34*exp(-mp(g+vec3(0.0,0.03,0.0)).x*2.4)*smoothstep(2.6,1.2,length(g.xz*vec2(0.8,1.6))); }
    return vec4(vec3(0.07,0.14,0.34), a*smoothstep(1.0,0.72,max(abs(uv.x)/2.43,abs(uv.y+0.2)/1.62)));
  }
  vec3 p=ro+rd*t, n=nrm(p);
  vec3 L=normalize(vec3(-0.45,0.8,0.55));
  float dif=max(dot(n,L),0.0), fr=pow(1.0-max(dot(n,-rd),0.0),3.0);
  vec3 blue=uBlue*(0.62+0.5*dif), white=mix(uSilver*0.86,uWhite,dif);
  vec3 base=white; float refl=0.22;
  if(h.y<1.5){ base=mix(uSilver*0.7,uWhite,dif*0.9); refl=0.5; }
  else if(h.y<2.5){ float s=smoothstep(0.46,0.54,abs(fract((p.x+p.y*0.72)*1.55)-0.5)*2.0); base=mix(blue,white,s); refl=mix(0.3,0.16,s); }
  else if(h.y<3.5){
    float sc=p.x>0.0?1.12:1.0, yy=(p.y+0.9)/sc;
    float s=smoothstep(0.012,0.0,abs(yy-0.31)-0.075)+smoothstep(0.012,0.0,abs(yy-0.55)-0.04);
    base=mix(blue,white,clamp(s,0.0,1.0)); refl=0.26;
  }
  else if(h.y<4.5){ base=uBlue*(0.45+0.42*dif); refl=0.3; }
  else {
    float on=0.5+0.5*sin(uTime*2.6+(p.x>0.0?3.14159:0.0));
    vec3 lamp=mix(uBlue,uWhite,0.12+0.5*on)*(0.8+0.3*on)*(0.8+0.2*max(dot(n,L),0.0));
    return vec4(mix(lamp,uWhite,pow(max(dot(n,-rd),0.0),3.0)*0.12*(0.4+on)),1.0);
  }
  vec3 c=mix(base,env(reflect(rd,n)),clamp(refl*0.16+0.07*fr,0.0,1.0));   // 매트: 반사와 하이라이트를 거의 없애요
  c+=uWhite*pow(max(dot(reflect(-L,n),-rd),0.0),7.0)*0.07;
  c*=0.72+0.28*smoothstep(-0.95,-0.4,p.y);                                    // 바닥 가까이는 살짝 어둡게
  return vec4(c,1.0);
}
void main(){
  gRy=-0.26+0.14*sin(uTime*0.45);
  vec4 acc=vec4(0.0);
  for(int i=0;i<2;i++) for(int j=0;j<2;j++){
    vec2 fc=gl_FragCoord.xy+(vec2(float(i),float(j))-0.5)*0.5;
    vec4 s=shade((fc*2.0-uRes)/uRes.y*1.62+vec2(0.0,-0.2)); acc+=vec4(s.rgb*s.a,s.a);
  }
  gl_FragColor=acc*0.25;
}`;
  var c = document.createElement('canvas'); c.className = 'sv-gl'; c.setAttribute('aria-hidden', 'true');
  box.insertBefore(c, box.firstChild);
  var g = window.hwaGL.mount(c, { frag: FRAG, stillTime: 1.2, maxDpr: 1.5,
    uniforms: { uBlue: [0.16, 0.42, 0.95], uSilver: [0.93, 0.955, 1.0], uWhite: [1, 1, 1] },
    onReady: function () { box.classList.add('is-gl'); } });
  if (!g) c.remove(); else window.hwaSite = g;
})();
