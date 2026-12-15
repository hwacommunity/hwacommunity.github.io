/* 커뮤니티 상단 그림에 움직임 넣기 (밝은 화면 = 낮, 어두운 화면 = 밤)
   휴대폰 채팅 말풍선이 하나씩 올라오고, 창가 커튼과 화분이 살랑여요.
   낮: 햇살이 천천히 스쳐요. 밤: 창밖 별이 반짝이고 휴대폰 불빛이 은은하게 숨 쉬어요.
   WebGL을 못 쓰거나 '동작 줄이기'면 아래에 깔린 사진이 그대로 보여요. */
(function () {
  var box = document.querySelector('.page-art.is-daynight');
  if (!box || !window.hwaGL) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var FRAG = `
uniform sampler2D uImg; uniform vec2 uImgRes; uniform float uPosY, uNight;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){
  vec2 st=vec2(gl_FragCoord.x/uRes.x, 1.0-gl_FragCoord.y/uRes.y);
  float ca=uRes.x/uRes.y, ia=uImgRes.x/uImgRes.y;
  vec2 p=st;                                   // 사진 위의 자리 (0,0 = 왼쪽 위). object-fit: cover 와 같게 맞춰요
  if(ca>ia){ float f=ia/ca; p.y=(1.0-f)*uPosY+st.y*f; } else { float f=ca/ia; p.x=(1.0-f)*0.5+st.x*f; }
  float t=uTime;
  // 창가 커튼과 화분이 살랑여요 (머리가 있는 왼쪽은 빼요)
  float w=smoothstep(0.37,0.24,p.y)*(smoothstep(0.36,0.39,p.x)*smoothstep(0.585,0.565,p.x)+smoothstep(0.955,0.975,p.x));
  w*=1.0-smoothstep(0.465,0.485,p.x)*smoothstep(0.615,0.60,p.x)*smoothstep(0.20,0.26,p.y);   // 휴대폰은 흔들지 않아요
  vec2 q=p;
  q.x+=0.0032*w*sin(p.y*11.0-t*0.85+p.x*16.0);
  float wp=smoothstep(0.10,0.03,length((p-vec2(0.414,0.245))*vec2(1.0,1.3)));
  q.x+=0.0028*wp*sin(t*1.15+p.y*30.0);
  vec3 c=texture2D(uImg,q).rgb;
  // 채팅: 말풍선이 하나씩 올라왔다가, 잠시 뒤 처음부터 다시 이어져요. 아직 안 온 말풍선 자리는 화면 바탕색으로 덮어 둬요
  float lt=mod(t+3.2,10.5), gone=smoothstep(9.3,10.1,lt), hide=0.0; vec3 paper=c;
  // 화면이 살짝 틀어져 있어서, 비스듬한 화면 테두리 안쪽에서만 덮어요
  float scr=smoothstep(0.0005,0.002,p.x-(0.5-0.1086*(p.y-0.2901)))*smoothstep(0.0005,0.002,(0.5911-0.0866*(p.y-0.2994))-p.x);
  for(int i=0;i<6;i++){
    float f=float(i);
    vec4 r=i==0?vec4(0.4932,0.3435,0.5339,0.3759):i==1?vec4(0.5385,0.3806,0.5781,0.4130):i==2?vec4(0.4849,0.4231,0.5271,0.4556):i==3?vec4(0.5120,0.4630,0.5698,0.5028):i==4?vec4(0.4760,0.5120,0.5172,0.5435):vec4(0.5120,0.5537,0.5615,0.5907);
    vec2 pp=i==0?vec2(0.552,0.359):i==1?vec2(0.510,0.396):i==2?vec2(0.547,0.440):i==3?vec2(0.495,0.481):i==4?vec2(0.536,0.528):vec2(0.495,0.572);
    float inside=scr*smoothstep(r.x-0.004,r.x-0.001,p.x)*smoothstep(r.z+0.004,r.z+0.001,p.x)*smoothstep(r.y-0.005,r.y-0.001,p.y)*smoothstep(r.w+0.005,r.w+0.001,p.y);
    float on=smoothstep(0.7+f*1.15,1.05+f*1.15,lt)*(1.0-gone);
    float h=inside*(1.0-on);
    if(h>hide){ hide=h; paper=texture2D(uImg,pp).rgb; }
  }
  c=mix(c,paper,hide);
  // 휴대폰 불빛이 손과 소매에 번져요
  vec2 pd=(p-vec2(0.531,0.514))*vec2(1.0,0.62);
  float ph=exp(-dot(pd,pd)/0.012);
  float breath=0.5+0.5*sin(t*1.2);
  if(uNight<0.5){
    // 햇살이 비스듬히 천천히 지나가요
    float s=p.x+p.y*0.45-(fract(t/16.0)*2.4-0.7);
    c+=vec3(1.0)*exp(-s*s/0.02)*0.07;
  } else {
    // 별: 창밖 하늘에서만 반짝여요
    float sky=(step(0.592,p.x)*step(p.x,0.860)*step(p.y,0.25)+step(0.918,p.x)*step(p.x,0.952)*step(p.y,0.22));
    vec2 g=p*vec2(ia,1.0)*52.0, cell=floor(g), fc=fract(g)-0.5;
    float h=hash(cell);
    float tw=0.5+0.5*sin(t*(0.8+2.2*hash(cell+3.0))+h*6.283);
    float star=smoothstep(0.10,0.0,length(fc+0.6*(vec2(h,hash(cell+9.0))-0.5)))*step(0.78,h);
    c+=vec3(0.85,0.92,1.0)*star*tw*tw*0.8*sky;
    c+=c*vec3(0.55,0.75,1.0)*ph*(0.10+0.22*breath);
  }
  gl_FragColor=vec4(c,1.0);
}`;
  var cur = null, canvas = null;
  function mount() {
    if (cur) { cur.stop(); cur = null; } if (canvas) { canvas.remove(); canvas = null; }
    var night = document.documentElement.dataset.theme === 'dark';
    var img = box.querySelector(night ? '.art-night' : '.art-day'); if (!img) return;
    var c = document.createElement('canvas'); c.className = 'art-gl'; c.setAttribute('aria-hidden', 'true');
    box.appendChild(c); canvas = c;
    cur = window.hwaGL.mount(c, { frag: FRAG, maxDpr: 1.5, textures: { uImg: img.currentSrc || img.src },
      uniforms: { uPosY: 0.52, uNight: night ? 1 : 0 }, onReady: function () { c.classList.add('is-on'); } });
    if (!cur) { c.remove(); canvas = null; }
  }
  mount();
  new MutationObserver(mount).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
})();
