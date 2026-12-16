/* 상담실 소개 그림: 휴대폰 두 대를 3D로 그려요.
   뒤쪽은 뒷면(카메라 단)이, 앞쪽은 '상담사 찾기' 화면이 보이고, 둘이 함께 천천히 좌우로 돌아요.
   화면 속 내용은 작은 캔버스에 그려서 텍스처로 올려요.
   WebGL을 못 쓰면 CSS로 그린 휴대폰이 그대로 보이고, '동작 줄이기'면 멈춘 한 장만 그려요. */
(function () {
  var art = document.querySelector('.sf-art');
  if (!art || !window.hwaGL) return;
  var T = window.hwaL || function (k) { return k; };

  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function screen() {
    var cv = document.createElement('canvas'); cv.width = 464; cv.height = 1000;
    var c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 1000);
    g.addColorStop(0, '#EEF3FF'); g.addColorStop(.46, '#FFFFFF'); c.fillStyle = g; c.fillRect(0, 0, 464, 1000);
    c.fillStyle = '#0B0C0F'; rr(c, 157, 26, 150, 42, 21); c.fill();
    c.fillStyle = '#222222'; c.font = '800 40px Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'; c.textBaseline = 'middle';
    c.fillText(T('상담사 찾기', 'Find a counselor'), 34, 140);
    for (var i = 0; i < 4; i++) {
      var y = 196 + i * 132, key = i === 1;
      c.fillStyle = '#FFFFFF'; rr(c, 28, y, 408, 114, 30); c.fill();
      c.lineWidth = key ? 5 : 2; c.strokeStyle = key ? '#2A6BF2' : 'rgba(42,107,242,.10)'; c.stroke();
      var ag = c.createLinearGradient(50, y + 20, 124, y + 94); ag.addColorStop(0, key ? '#2A6BF2' : '#E3E8F2'); ag.addColorStop(1, key ? '#7FA8FF' : '#E3E8F2');
      c.fillStyle = ag; c.beginPath(); c.arc(87, y + 57, 37, 0, 6.2832); c.fill();
      c.fillStyle = key ? '#2A6BF2' : '#CBD3E2'; rr(c, 146, y + 34, 130, 16, 8); c.fill();
      c.fillStyle = '#E3E8F2'; rr(c, 146, y + 66, 232, 16, 8); c.fill();
    }
    c.fillStyle = '#2A6BF2'; rr(c, 28, 874, 408, 88, 28); c.fill();
    c.fillStyle = '#FFFFFF'; c.font = '700 31px Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'; c.textAlign = 'center';
    c.fillText(T('상담 신청', 'Request a session'), 232, 919);
    return cv.toDataURL('image/png');
  }

  var FRAG = `
uniform sampler2D uScr;
uniform float uDark;
const float W=0.72, H=1.50, TH=0.075, RAD=0.23;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float rbox(vec2 p, vec2 b, float r){ vec2 d=abs(p)-b+r; return length(max(d,0.0))+min(max(d.x,d.y),0.0)-r; }
float extr(float d2, float z, float h, float e){ vec2 w=vec2(d2+e,abs(z)-h+e); return min(max(w.x,w.y),0.0)+length(max(w,0.0))-e; }
float gA, gF, gB;
vec3 grp(vec3 p){ p.yz*=rot(-0.13); p.xz*=rot(gA); p.xy*=rot(0.10); return p; }
vec3 lf(vec3 q){ return q-vec3(0.58,-0.11+gF,0.22); }          // 앞쪽: 화면이 이쪽을 봐요
vec3 lb(vec3 q){ return q-vec3(-0.58,0.11+gB,-0.22); }         // 뒤쪽: 뒷면이 이쪽을 봐요
const vec2 CAMC=vec2(0.0,1.12);                                 // 카메라 단 가운데
float body(vec3 p){ return extr(rbox(p.xy,vec2(W,H),RAD),p.z,TH,0.03); }
float plat(vec3 p){ return extr(rbox(p.xy-CAMC,vec2(W-0.07,0.31),0.19),p.z-TH-0.005,0.04,0.014); }
float lens(vec3 p){
  float d=min(min(length(p.xy-vec2(-0.47,1.27)),length(p.xy-vec2(-0.47,0.97))),length(p.xy-vec2(-0.16,1.12)))-0.125;
  return extr(d,p.z-TH-0.045,0.022,0.012);
}
float map(vec3 p){
  vec3 q=grp(p), f=lf(q), b=lb(q);
  return min(body(f),min(body(b),min(plat(b),lens(b))));
}
vec3 nrm(vec3 p){ vec2 e=vec2(0.0015,0.0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx))); }
vec3 env(vec3 r){
  float y=r.y*0.5+0.5;
  vec3 c=mix(vec3(0.03,0.035,0.05),vec3(0.42,0.47,0.58),smoothstep(0.1,1.0,y));
  c+=vec3(0.95,0.97,1.0)*smoothstep(0.80,0.98,dot(r,normalize(vec3(-0.55,0.62,0.56))))*1.3;      // 큰 창 빛
  c+=vec3(0.35,0.52,1.0)*smoothstep(0.86,1.0,dot(r,normalize(vec3(0.75,0.1,0.65))))*0.55;        // 파란 보조광
  return c;
}
vec4 shade(vec2 uv){
  vec3 ro=vec3(0.0,0.0,7.6), rd=normalize(vec3(uv,-3.6));
  float t=5.4, md=1.0; bool hit=false;
  for(int i=0;i<64;i++){ float d=map(ro+rd*t); md=min(md,d); if(d<0.0012){ hit=true; break; } t+=d; if(t>10.0) break; }
  if(!hit){ float px=2.6/uRes.y; return vec4(vec3(0.04,0.05,0.07),smoothstep(px*1.6,0.0,md)*0.9); }   // 가장자리를 부드럽게
  vec3 p=ro+rd*t, n=nrm(p), q=grp(p), f=lf(q), b=lb(q);
  vec3 r=reflect(rd,n);
  float fr=pow(1.0-max(dot(n,-rd),0.0),4.0);
  float dF=body(f), dB=body(b), dP=plat(b), dL=lens(b);
  float m=min(min(dF,dB),min(dP,dL));
  vec3 nl=grp(p+n*0.01)-q; nl=normalize(nl);                    // 물체 기준 방향
  vec3 graphite=mix(vec3(0.055,0.058,0.066),vec3(0.16,0.17,0.20),uDark);
  vec3 c;
  if(m==dL){                                                     // 렌즈: 검은 유리와 금속 테
    float rad=min(min(length(b.xy-vec2(-0.47,1.27)),length(b.xy-vec2(-0.47,0.97))),length(b.xy-vec2(-0.16,1.12)));
    vec3 glass=vec3(0.01,0.012,0.02)+vec3(0.10,0.16,0.34)*smoothstep(0.075,0.0,rad)*0.55;
    glass+=env(r)*(0.10+0.9*fr)+vec3(0.5,0.62,1.0)*pow(max(dot(r,normalize(vec3(-0.4,0.5,0.76))),0.0),60.0)*1.6;
    vec3 ring=graphite*1.6+env(r)*0.45;
    c=mix(glass,ring,smoothstep(0.088,0.096,rad));
  } else if(m==dP){                                              // 카메라 단
    c=graphite*1.18+env(r)*(0.07+0.8*fr);
    if(nl.z>0.6){
      vec2 s=b.xy-vec2(0.14,0.0);
      c=mix(c,vec3(0.96,0.97,1.0),smoothstep(0.062,0.054,length(s-vec2(0.0,1.30))));              // 플래시
      c=mix(c,vec3(0.0),smoothstep(0.018,0.012,length(s-vec2(0.0,1.12))));                         // 마이크
      c=mix(c,vec3(0.012)+env(r)*0.25,smoothstep(0.070,0.062,length(s-vec2(0.0,0.95))));           // 센서
    }
  } else if(m==dF && nl.z>0.6){                                  // 화면
    float inset=0.042, ds=rbox(f.xy,vec2(W-inset,H-inset),RAD-inset);
    vec2 st=vec2(f.x/(W-inset),f.y/(H-inset))*0.5+0.5;
    vec3 scr=texture2D(uScr,vec2(st.x,1.0-st.y)).rgb;
    c=mix(scr,vec3(0.012),smoothstep(-0.004,0.004,ds));
    c+=env(r)*(0.03+0.5*fr);
  } else {                                                       // 몸체와 옆 테두리
    float side=1.0-smoothstep(0.35,0.75,abs(nl.z));
    c=graphite+env(r)*(0.11+0.9*fr);
    c=mix(c,graphite*1.5+env(r)*0.42,side);                     // 옆면은 금속 테처럼 조금 더 빛나요
    if(m==dB && nl.z<-0.6) c=vec3(0.01);
  }
  return vec4(c,1.0);
}
void main(){
  gA=-0.44+0.18*sin(uTime*0.55)+uPointer.x*0.10;
  gF=0.035*sin(uTime*0.9); gB=0.035*sin(uTime*0.9+2.6);
  vec2 uv=(gl_FragCoord.xy*2.0-uRes)/uRes.y*0.88+vec2(0.03,0.0);
  vec4 s=shade(uv);
  gl_FragColor=vec4(pow(s.rgb,vec3(0.90))*s.a,s.a);
}`;

  var c = document.createElement('canvas'); c.className = 'sf-gl';
  function go() {
    art.insertBefore(c, art.firstChild);
    var dark = document.documentElement.getAttribute('data-theme') === 'dark' ? 1 : 0;
    var g = window.hwaGL.mount(c, { frag: FRAG, stillTime: 0.6, maxDpr: 2, textures: { uScr: screen() }, uniforms: { uDark: dark },
      onReady: function () { art.classList.add('is-gl'); } });
    if (!g) { c.remove(); return; }
    window.hwaPhones = g;
    new MutationObserver(function () { g.set('uDark', document.documentElement.getAttribute('data-theme') === 'dark' ? 1 : 0); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  var done = false, once = function () { if (!done) { done = true; go(); } };
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(once); setTimeout(once, 1500); } else once();
})();
