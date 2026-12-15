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
  // 창가 커튼과 화분이 살랑여요 (머리가 있는 자리는 빼요)
  float w=smoothstep(0.34,0.22,p.y)*(smoothstep(0.57,0.52,p.x)+smoothstep(0.94,0.97,p.x))*(1.0-smoothstep(0.36,0.30,p.x)*smoothstep(0.09,0.15,p.y));
  vec2 q=p;
  q.x+=0.0032*w*sin(p.y*11.0-t*0.85+p.x*16.0);
  float wp=smoothstep(0.11,0.03,length((p-vec2(0.335,0.17))*vec2(1.0,1.3)));
  q.x+=0.0028*wp*sin(t*1.15+p.y*30.0);
  vec3 c=texture2D(uImg,q).rgb;
  // 채팅: 말풍선이 하나씩 올라왔다가, 잠시 뒤 처음부터 다시 이어져요. 아직 안 온 말풍선 자리는 화면 바탕색으로 덮어 둬요
  vec3 paper=texture2D(uImg,vec2(0.531,0.345)).rgb;
  float lt=mod(t+3.2,10.5), gone=smoothstep(9.3,10.1,lt), hide=0.0;
  for(int i=0;i<6;i++){
    float f=float(i), odd=mod(f,2.0);
    float x0=odd<0.5?0.450:(i==1?0.507:(i==3?0.486:0.495)), x1=odd<0.5?0.506:0.561;
    float y0=0.322+0.0465*f+(i>2?0.003:0.0), y1=y0+(i==3?0.050:0.044);
    if(i==5){ y0=0.558; y1=0.602; }
    float inside=smoothstep(x0-0.003,x0+0.002,p.x)*smoothstep(x1+0.003,x1-0.002,p.x)*smoothstep(y0-0.004,y0+0.002,p.y)*smoothstep(y1+0.004,y1-0.002,p.y);
    if(i==5) inside*=max(smoothstep(0.004,-0.002, p.y-(0.6005-(p.x-0.5182)*0.80)), smoothstep(0.10,0.22,c.b-c.r));   // 엄지가 가린 자리는 건드리지 않아요
    float on=smoothstep(0.7+f*1.15,1.05+f*1.15,lt)*(1.0-gone);
    hide=max(hide, inside*(1.0-on));
  }
  c=mix(c,paper,hide);
  // 휴대폰 불빛이 손과 소매에 번져요
  vec2 pd=(p-vec2(0.506,0.49))*vec2(1.0,0.62);
  float ph=exp(-dot(pd,pd)/0.012);
  float breath=0.5+0.5*sin(t*1.2);
  if(uNight<0.5){
    // 햇살이 비스듬히 천천히 지나가요
    float s=p.x+p.y*0.45-(fract(t/16.0)*2.4-0.7);
    c+=vec3(1.0)*exp(-s*s/0.02)*0.07;
  } else {
    // 별: 창밖 하늘에서만 반짝여요
    float sky=(step(0.578,p.x)*step(p.x,0.848)*step(p.y,0.29)+step(0.910,p.x)*step(p.x,0.953)*step(p.y,0.22));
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
      uniforms: { uPosY: 0.48, uNight: night ? 1 : 0 }, onReady: function () { c.classList.add('is-on'); } });
    if (!cur) { c.remove(); canvas = null; }
  }
  mount();
  new MutationObserver(mount).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
})();
