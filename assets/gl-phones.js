/* 상담실 소개 그림: 휴대폰 한 대를 3D로 그려요.
   '상담사 찾기' 화면이 켜진 휴대폰이 천천히 좌우로 돌면서 티타늄 옆 테두리와 유리 반사가 보여요.
   화면 속 내용은 작은 캔버스에 그려서 텍스처로 올려요.
   WebGL을 못 쓰면 CSS로 그린 휴대폰이 그대로 보이고, '동작 줄이기'면 멈춘 한 장만 그려요. */
(function () {
  var art = document.querySelector('.sf-art');
  if (!art || !window.hwaGL) return;
  var T = window.hwaL || function (k) { return k; };

  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function screen() {
    var cv = document.createElement('canvas'); cv.width = 928; cv.height = 2000;
    var c = cv.getContext('2d'); c.scale(2, 2);
    var g = c.createLinearGradient(0, 0, 0, 1000);
    g.addColorStop(0, '#EEF3FF'); g.addColorStop(.46, '#FFFFFF'); c.fillStyle = g; c.fillRect(0, 0, 464, 1000);
    c.fillStyle = '#0B0C0F'; rr(c, 157, 26, 150, 42, 21); c.fill();
    // 상태 표시줄: 시각 · 신호 · 배터리
    c.fillStyle = '#16181D'; c.font = '700 27px Pretendard, -apple-system, sans-serif'; c.textBaseline = 'middle'; c.fillText('9:41', 52, 48);
    for (var k = 0; k < 4; k++) { rr(c, 330 + k * 9, 56 - 6 - k * 4, 6, 6 + k * 4, 2); c.fill(); }
    c.lineWidth = 2; c.strokeStyle = 'rgba(22,24,29,.45)'; rr(c, 376, 37, 40, 20, 6); c.stroke(); rr(c, 379, 40, 28, 14, 3.5); c.fill(); rr(c, 418, 43, 3, 8, 1.5); c.fill();
    c.fillStyle = '#222222'; c.font = '800 40px Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'; c.textBaseline = 'middle';
    c.fillText(T('상담사 찾기', 'Find a counselor'), 34, 140);
    for (var i = 0; i < 4; i++) {
      var y = 196 + i * 132, key = i === 1;
      c.fillStyle = '#FFFFFF'; rr(c, 28, y, 408, 114, 30); c.fill();
      c.lineWidth = key ? 5 : 2; c.strokeStyle = key ? '#2A6BF2' : 'rgba(42,107,242,.20)'; c.stroke();
      var ag = c.createLinearGradient(50, y + 20, 124, y + 94); ag.addColorStop(0, key ? '#2A6BF2' : '#D5DCEA'); ag.addColorStop(1, key ? '#7FA8FF' : '#D5DCEA');
      c.fillStyle = ag; c.beginPath(); c.arc(87, y + 57, 37, 0, 6.2832); c.fill();
      c.fillStyle = key ? '#2A6BF2' : '#B4BED2'; rr(c, 146, y + 34, 130, 16, 8); c.fill();
      c.fillStyle = '#D5DCEA'; rr(c, 146, y + 66, 232, 16, 8); c.fill();
    }
    c.fillStyle = '#2A6BF2'; rr(c, 28, 874, 408, 88, 28); c.fill();
    c.fillStyle = '#FFFFFF'; c.font = '700 31px Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'; c.textAlign = 'center';
    c.fillText(T('상담 신청', 'Request a session'), 232, 919);
    return cv.toDataURL('image/png');
  }

  var FRAG = `
uniform sampler2D uScr;
const float W=0.72, H=1.50, TH=0.078, RAD=0.235;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float rbox(vec2 p, vec2 b, float r){ vec2 d=abs(p)-b+r; return length(max(d,0.0))+min(max(d.x,d.y),0.0)-r; }
float extr(float d2, float z, float h, float e){ vec2 w=vec2(d2+e,abs(z)-h+e); return min(max(w.x,w.y),0.0)+length(max(w,0.0))-e; }
float box(vec3 p, vec3 b){ vec3 d=abs(p)-b; return length(max(d,0.0))+min(max(d.x,max(d.y,d.z)),0.0); }
float gA, gF;
vec3 loc(vec3 p){ p.yz*=rot(-0.12); p.xz*=rot(gA); p.xy*=rot(0.09); p.y-=gF; return p; }
float body(vec3 p){ return extr(rbox(p.xy,vec2(W,H),RAD),p.z,TH,0.026); }
// 옆 버튼: 왼쪽에 동작·음량 버튼, 오른쪽에 전원 버튼
float keys(vec3 p){
  float d=box(p-vec3(-W-0.004,0.80,0.0),vec3(0.012,0.060,0.020));
  d=min(d,box(p-vec3(-W-0.004,0.52,0.0),vec3(0.012,0.115,0.020)));
  d=min(d,box(p-vec3(-W-0.004,0.22,0.0),vec3(0.012,0.115,0.020)));
  d=min(d,box(p-vec3( W+0.004,0.44,0.0),vec3(0.012,0.190,0.020)));
  return d-0.007;
}
float map(vec3 p){ vec3 f=loc(p); return min(body(f),keys(f)); }
vec3 nrm(vec3 p){ vec2 e=vec2(0.0012,0.0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx))); }
// 주변: 위는 밝은 스튜디오 천장, 옆으로 긴 조명 띠 두 개, 아래는 어두운 바닥
vec3 env(vec3 r){
  float y=r.y*0.5+0.5;
  vec3 c=mix(vec3(0.05,0.055,0.07),vec3(0.62,0.66,0.74),smoothstep(0.15,0.95,y));
  c+=vec3(1.0)*smoothstep(0.10,0.0,abs(r.x+0.55-r.y*0.25))*smoothstep(-0.2,0.5,r.y)*1.5;
  c+=vec3(0.80,0.88,1.0)*smoothstep(0.07,0.0,abs(r.x-0.62+r.y*0.2))*0.9;
  c+=vec3(0.30,0.48,1.0)*smoothstep(0.84,1.0,dot(r,normalize(vec3(0.7,-0.2,0.68))))*0.35;
  return c;
}
vec4 shade(vec2 uv){
  vec3 ro=vec3(0.0,0.0,7.6), rd=normalize(vec3(uv,-3.6));
  float t=5.6, md=1.0; bool hit=false;
  for(int i=0;i<64;i++){ float d=map(ro+rd*t); md=min(md,d); if(d<0.001){ hit=true; break; } t+=d; if(t>10.0) break; }
  if(!hit){ float px=2.4/uRes.y; return vec4(vec3(0.20,0.21,0.23),smoothstep(px*1.5,0.0,md)*0.9); }
  vec3 p=ro+rd*t, n=nrm(p), f=loc(p), r=reflect(rd,n);
  vec3 nl=normalize(loc(p+n*0.01)-f);
  float fr=pow(1.0-max(dot(n,-rd),0.0),5.0);
  vec3 c;
  if(nl.z>0.75 && body(f)<0.003){
    // 앞면 유리: 얇은 검은 테 안에 화면, 그 위로 유리 반사
    float inset=0.034, ds=rbox(f.xy,vec2(W-inset,H-inset),RAD-inset);
    vec2 st=vec2(f.x/(W-inset),f.y/(H-inset))*0.5+0.5;
    vec3 scr=texture2D(uScr,vec2(st.x,1.0-st.y)).rgb;
    scr=pow(scr,vec3(1.12));                                   // 켜진 화면처럼 살짝 또렷하게
    c=mix(scr,vec3(0.006,0.007,0.010),smoothstep(-0.003,0.003,ds));
    vec3 gl=env(r);
    c+=gl*(0.012+0.5*fr);                                          // 유리에 비친 조명
    c+=vec3(1.0)*smoothstep(0.012,0.0,abs(rbox(f.xy,vec2(W,H),RAD)+0.016))*0.10;   // 유리 가장자리의 가는 빛
  } else if(nl.z<-0.75){
    c=vec3(0.10,0.105,0.115)+env(r)*(0.05+0.6*fr);                  // 뒷면(거의 안 보여요)
  } else {
    // 옆 테두리: 결이 있는 티타늄. 조명 띠가 길게 비치고, 안테나 선이 가늘게 지나가요
    vec3 ti=vec3(0.66,0.655,0.64);
    float grain=0.93+0.07*hash(vec2(floor(f.z*900.0),floor(f.y*14.0)))+0.04*sin(f.z*520.0);
    vec3 rr2=normalize(r+vec3(0.0,(hash(floor(f.yz*vec2(40.0,700.0)))-0.5)*0.10,0.0));
    c=ti*(0.16+1.15*env(rr2))*grain;
    c=mix(c,vec3(1.0),fr*0.35);
    float ant=min(abs(abs(f.y)-1.12),abs(abs(f.x)-0.36)+step(abs(f.y),H-0.3)*9.0);
    c=mix(c,vec3(0.30,0.30,0.31)+env(r)*0.08,smoothstep(0.012,0.007,ant));
    if(keys(f)<0.003) c*=1.08;
    c*=mix(0.72,1.0,smoothstep(0.0,0.03,keys(f)));                 // 버튼 둘레의 옅은 그늘
  }
  return vec4(c,1.0);
}
void main(){
  gA=-0.36+0.24*sin(uTime*0.5)+uPointer.x*0.12;
  gF=0.035*sin(uTime*0.9);
  vec4 acc=vec4(0.0);
  for(int i=0;i<2;i++){                                             // 가는 테두리와 글자가 지글거리지 않게 두 번 찍어 섞어요
    vec2 fc=gl_FragCoord.xy+(float(i)-0.5)*vec2(0.5,0.5);
    vec4 s=shade((fc*2.0-uRes)/uRes.y*0.74);
    acc+=vec4(pow(s.rgb,vec3(0.92))*s.a,s.a);
  }
  gl_FragColor=acc*0.5;
}`;

  var c = document.createElement('canvas'); c.className = 'sf-gl';
  function go() {
    art.insertBefore(c, art.firstChild);
    var g = window.hwaGL.mount(c, { frag: FRAG, stillTime: 0.6, maxDpr: 2, textures: { uScr: screen() },
      onReady: function () { art.classList.add('is-gl'); } });
    if (!g) { c.remove(); return; }
    window.hwaPhones = g;
  }
  var done = false, once = function () { if (!done) { done = true; go(); } };
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(once); setTimeout(once, 1500); } else once();
})();
