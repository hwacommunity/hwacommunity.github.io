/* 상담실 '자주 묻는 질문' 그림: 물음표가 새겨진 말풍선을 3D로 그려요.
   이 파일은 사이트에 싣지 않아요. tools/render-faq.html로 한 장을 그려 assets/counsel/faq.webp로 저장해 써요. */
(function () {
  var box = document.querySelector('.gl-stage');
  if (!box || !window.hwaGL) return;
  var FRAG = `
uniform vec3 uBlue, uSilver, uWhite;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
vec3 toScene(vec3 p){ p.yz*=rot(-0.2); p.xz*=rot(-0.42); return p; }
vec2 un(vec2 a, vec2 b){ return a.x<b.x ? a : b; }
float smin(float a, float b, float k){ float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0); return mix(b,a,h)-k*h*(1.0-h); }
// 모서리가 둥근 판: xy로 둥근 네모를 만들고 z로 도톰하게 밀어요
float slab(vec3 p, vec2 b, float R, float h, float e){
  vec2 q=abs(p.xy)-b+R; float d2=length(max(q,0.0))+min(max(q.x,q.y),0.0)-R;
  vec2 w=vec2(d2,abs(p.z)-h)+e; return min(max(w.x,w.y),0.0)+length(max(w,0.0))-e;
}
float arc(vec3 p, vec2 sc, float ra, float rb){ p.x=abs(p.x); float k=(sc.y*p.x>sc.x*p.y)?dot(p.xy,sc):length(p.xy); return sqrt(dot(p,p)+ra*ra-2.0*ra*k)-rb; }
float capsule(vec3 p, vec3 a, vec3 b, float r){ vec3 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0))-r; }
float bubble(vec3 p, vec2 b, float R, float h){
  float d=slab(p,b,R,h,0.09);
  vec3 t=p-vec3(-b.x*0.42,-b.y-0.02,0.0); t.xy*=rot(0.62);
  return smin(d, slab(t,vec2(0.2,0.2),0.07,h*0.92,0.08), 0.06);
}
// x: 거리, y: 재질(1 흰 말풍선, 2 물음표, 3 파란 말풍선, 4 점)
vec2 mp(vec3 p){
  vec3 a=p-vec3(-0.18,0.0,0.25);
  vec2 r=vec2(bubble(a,vec2(0.98,0.78),0.34,0.2),1.0);
  vec3 m=a-vec3(0.0,0.0,0.2);
  vec3 t=m-vec3(0.0,0.2,0.0); t.xy*=rot(0.611);
  float q=arc(t,vec2(sin(2.18),cos(2.18)),0.25,0.095);
  q=min(q, capsule(m,vec3(0.0,-0.05,0.0),vec3(0.0,-0.17,0.0),0.095));
  q=min(q, length(m-vec3(0.0,-0.45,0.0))-0.115);
  r=un(r, vec2(q,2.0));
  vec3 b=(p-vec3(0.78,0.74,-0.5))/0.62; b.x=-b.x;
  r=un(r, vec2(bubble(b,vec2(0.9,0.62),0.3,0.2)*0.62,3.0));
  vec3 d=b-vec3(0.0,0.0,0.2); d.x=abs(d.x);
  r=un(r, vec2(min(length(d)-0.11, length(d-vec3(0.36,0.0,0.0))-0.11)*0.62,4.0));
  return r;
}
vec3 nrm(vec3 p){ vec2 e=vec2(0.002,0.0); return normalize(vec3(mp(p+e.xyy).x-mp(p-e.xyy).x, mp(p+e.yxy).x-mp(p-e.yxy).x, mp(p+e.yyx).x-mp(p-e.yyx).x)); }
vec3 env(vec3 r){
  float y=r.y*0.5+0.5;
  vec3 c=mix(uSilver*0.9,uWhite,smoothstep(0.0,0.6,y));
  float w=sin(r.x*2.6+r.y*1.7+1.3*sin(r.z*2.1+r.y*1.5));
  vec3 deep=mix(uBlue,uWhite,0.12), sky=mix(uBlue,uWhite,0.55);
  c=mix(c,mix(deep,sky,y),smoothstep(-0.1,0.8,w)*0.7);
  c+=uWhite*smoothstep(0.88,0.99,dot(r,normalize(vec3(-0.4,0.8,0.45))))*1.2;
  c+=sky*smoothstep(0.95,1.0,dot(r,normalize(vec3(0.6,0.3,0.74))))*0.8;
  return c;
}
float soft(vec3 ro, vec3 rd){ float s=1.0, t=0.05; for(int i=0;i<28;i++){ float d=mp(ro+rd*t).x; s=min(s,9.0*d/t); t+=clamp(d,0.03,0.25); if(t>3.5) break; } return clamp(s,0.0,1.0); }
vec4 shade(vec2 uv){
  vec3 ro=toScene(vec3(0.0,0.0,6.0)), rd=toScene(normalize(vec3(uv,-5.2)));
  vec3 L=normalize(vec3(-0.45,0.8,0.55));
  float t=3.2; vec2 h=vec2(1.0,0.0); bool hit=false;
  for(int i=0;i<110;i++){ h=mp(ro+rd*t); if(h.x<0.002){ hit=true; break; } t+=h.x*0.8; if(t>9.5) break; }
  if(!hit){
    float a=0.0;
    if(rd.y<-0.001){ float tg=(-1.22-ro.y)/rd.y; vec3 g=ro+rd*tg; a=0.30*(1.0-soft(g,normalize(vec3(-0.12,1.0,0.1))))*smoothstep(2.4,0.9,length(g.xz)); }
    return vec4(vec3(0.04,0.08,0.22), a*smoothstep(1.0,0.75,max(abs(uv.x-0.12)/1.37,abs(uv.y+0.02)/1.72)));
  }
  vec3 p=ro+rd*t, n=nrm(p);
  float dif=max(dot(n,L),0.0), fr=pow(1.0-max(dot(n,-rd),0.0),3.0);
  vec3 blue=uBlue*(0.62+0.5*dif), white=mix(uSilver*0.84,uWhite,dif);
  vec3 base=white; float refl=0.2;
  if(h.y>1.5&&h.y<3.5){ base=blue; refl=0.3; }
  float sh=0.72+0.28*soft(p+n*0.02,L);
  vec3 c=mix(base*sh,env(reflect(rd,n)),clamp(refl+0.5*fr,0.0,1.0));
  c+=uWhite*pow(max(dot(reflect(-L,n),-rd),0.0),40.0)*0.5;
  return vec4(c,1.0);
}
void main(){
  vec4 acc=vec4(0.0);
  for(int i=0;i<2;i++) for(int j=0;j<2;j++){
    vec2 fc=gl_FragCoord.xy+(vec2(float(i),float(j))-0.5)*0.5;
    vec4 s=shade((fc*2.0-uRes)/uRes.y*1.72+vec2(0.12,-0.02)); acc+=vec4(s.rgb*s.a,s.a);
  }
  gl_FragColor=acc*0.25;
}`;
  var c = document.createElement('canvas'); c.className = 'sv-gl'; c.setAttribute('aria-hidden', 'true');
  box.appendChild(c);
  var g = window.hwaGL.mount(c, { frag: FRAG, stillTime: 0, maxDpr: 2,
    uniforms: { uBlue: [0.16, 0.42, 0.95], uSilver: [0.93, 0.955, 1.0], uWhite: [1, 1, 1] } });
  if (g) window.hwaShot = g;
})();
