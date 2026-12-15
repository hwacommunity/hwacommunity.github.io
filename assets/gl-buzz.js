/* 커뮤니티 디스코드 안내 그림의 3D 부분이에요.
   - 디스코드 로고: 푸터에 쓰는 로고 모양 그대로 두께만 준 입체. 제자리에서 천천히 좌우로 돌아요.
   - 음성 파형: 장면 뒤에 깔리는 촘촘한 세로선.
   WebGL을 못 쓰면 로고는 평면 그림, 파형은 막대로 대신 보이고, '동작 줄이기'면 멈춘 한 장만 그려요. */
(function () {
  if (!window.hwaGL) return;
  var LOGO_PATH = 'M19.3 5.6a16 16 0 0 0-3.9-1.2l-.5 1a15 15 0 0 0-5.8 0l-.5-1a16 16 0 0 0-3.9 1.2C2.3 9.2 1.6 12.7 2 16.2a16 16 0 0 0 4.8 2.4l1-1.6c-.6-.2-1.1-.5-1.6-.8l.4-.3a11.3 11.3 0 0 0 10.8 0l.4.3c-.5.3-1 .6-1.6.8l1 1.6a16 16 0 0 0 4.8-2.4c.5-4-.7-7.5-2.7-10.6zM9 14c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.7.8 1.6 1.8c0 1-.7 1.8-1.6 1.8zm6 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.7.8 1.6 1.8c0 1-.7 1.8-1.6 1.8z';
  // 로고 모양에서 '가장자리까지의 거리' 그림을 만들어요. 셰이더가 이걸 읽어 입체로 세워요
  var N = 192, R = 18;
  function sdfUrl() {
    var c = document.createElement('canvas'); c.width = c.height = N;
    var x = c.getContext('2d'); if (!x || !window.Path2D) return null;
    x.translate(24, 24); x.scale(6, 6); x.fill(new Path2D(LOGO_PATH), 'evenodd');
    var src = x.getImageData(0, 0, N, N).data, inside = new Uint8Array(N * N), i, j;
    for (i = 0; i < N * N; i++) inside[i] = src[i * 4 + 3] > 127 ? 1 : 0;
    var d = new Float32Array(N * N);
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
      var me = inside[j * N + i], best = R * R;
      for (var v = -R; v <= R; v++) { var yy = j + v; if (yy < 0 || yy >= N) continue;
        for (var u = -R; u <= R; u++) { var xx = i + u; if (xx < 0 || xx >= N) continue;
          if (inside[yy * N + xx] !== me) { var q = u * u + v * v; if (q < best) best = q; } } }
      var dist = Math.sqrt(best) - 0.5;
      d[j * N + i] = me ? -dist : dist;
    }
    var out = x.createImageData(N, N);
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {                     // 살짝 고르게 다듬어 면이 매끈해요
      var sum = 0, n = 0;
      for (var b = -1; b <= 1; b++) for (var a = -1; a <= 1; a++) { var X = i + a, Y = j + b; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; sum += d[Y * N + X]; n++; }
      var g = Math.max(0, Math.min(255, Math.round((sum / n / R * 0.5 + 0.5) * 255))), k = (j * N + i) * 4;
      out.data[k] = out.data[k + 1] = out.data[k + 2] = g; out.data[k + 3] = 255;
    }
    x.setTransform(1, 0, 0, 1, 0, 0); x.putImageData(out, 0, 0);
    return c.toDataURL('image/png');
  }
  var LOGO = `
uniform vec3 uBlue, uSilver, uWhite;
uniform sampler2D uSdf;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
vec3 turn(vec3 p){
  p.y-=0.035*sin(uTime*1.3);
  p.yz*=rot(0.16+0.05*sin(uTime*0.9));
  p.xz*=rot(0.62*sin(uTime*0.75));                         // 좌우로 천천히 돌아 두께가 보여요
  return p;
}
float shape(vec2 q){
  float d=(texture2D(uSdf,vec2(q.x,-q.y)*0.5+0.5).r-0.5)*2.0*0.18750;
  return d+length(max(abs(q)-0.98,0.0));
}
float map(vec3 q){
  vec3 p=turn(q);
  vec2 w=vec2(shape(p.xy)+0.035,abs(p.z)-0.15+0.035);
  return (min(max(w.x,w.y),0.0)+length(max(w,0.0))-0.035)*0.6;
}
vec3 nrm(vec3 p){ vec2 e=vec2(0.012,0.0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx))); }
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
  vec3 ro=vec3(uv*1.12,3.0), rd=vec3(0.0,0.0,-1.0);
  float t=1.6, hit=0.0;
  for(int i=0;i<96;i++){ float d=map(ro+rd*t); if(d<0.003){ hit=1.0; break; } t+=d; if(t>4.6) break; }
  if(hit<0.5) return vec4(0.0);
  vec3 p=ro+rd*t, n=nrm(p), l=turn(p);
  vec3 L=normalize(vec3(-0.4,0.8,0.5));
  float fr=pow(1.0-max(n.z,0.0),3.0);
  // 불러오는 중·말풍선 아이콘과 같은 재질: 흰색·밝은 은빛 면에 파란 반사광
  float f=clamp(dot(l.xy,vec2(cos(uTime*0.8+2.2),sin(uTime*0.8+2.2)))*0.7+0.5,0.0,1.0);
  vec3 base=mix(mix(uSilver,uBlue,0.22),uSilver,smoothstep(0.0,0.45,f));
  base=mix(base,uWhite,smoothstep(0.35,0.9,f));
  float side=smoothstep(-0.02,-0.005,shape(l.xy)+0.02);                    // 옆면(두께)은 파랗게
  vec3 c=mix(base*(0.90+0.10*max(dot(n,L),0.0)),env(reflect(rd,n)),clamp(0.66+0.34*fr,0.0,1.0));
  c+=mix(uBlue,uWhite,0.3)*fr*0.32;
  vec3 sc=mix(uBlue*0.78,mix(uBlue,uWhite,0.35),0.5+0.5*dot(n,L));
  sc=mix(sc,env(reflect(rd,n)),0.25);
  c=mix(c,sc,side*smoothstep(0.75,0.45,abs(n.z)));
  c*=0.84+0.16*smoothstep(-0.7,0.5,n.y);
  vec2 cell=floor(l.xy*8.0), fc=fract(l.xy*8.0)-0.5;                       // 작은 알갱이가 번갈아 반짝여요
  float hh=hash(cell);
  float tw=pow(max(sin(hh*6.283+uTime*(1.5+2.5*hash(cell+7.0))+dot(n.xy,vec2(9.0,7.0))),0.0),18.0);
  c+=mix(uWhite,uBlue,0.25)*tw*smoothstep(0.22,0.03,length(fc+0.5*(vec2(hh,hash(cell+3.0))-0.5)))*step(0.55,hh)*(1.0-side)*1.2;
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
  float line=smoothstep(0.24,0.10,fx)*step(k,1.0);
  float body=pow(1.0-clamp(k,0.0,1.0),1.5);                 // 끝으로 갈수록 가늘게 사라져요
  vec3 col=vec3(0.62,0.64,0.68);                           // 회색 한 톤: 배경처럼 조용히 깔려요
  float al=line*(0.35+0.65*body)*smoothstep(0.0,0.16,uv.x)*smoothstep(1.0,0.84,uv.x);
  gl_FragColor=vec4(col*al,al)*0.30;
}`;
  var KINDS = {
    '.hb-bg': function () { return { name: 'hwaWave', frag: WAVE, still: 1.2 }; },
    '.hb-logo': function () { var u = sdfUrl(); return u && { name: 'hwaLogo', frag: LOGO, still: 0.6, textures: { uSdf: u } }; }
  };
  function mount(box, make) {
    if (box.dataset.gl) return; box.dataset.gl = '1';
    var k = make(); if (!k) return;
    var c = document.createElement('canvas'); c.className = 'hb-gl'; c.setAttribute('aria-hidden', 'true');
    box.insertBefore(c, box.firstChild);
    var g = window.hwaGL.mount(c, { frag: k.frag, stillTime: k.still, maxDpr: 3, textures: k.textures,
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
