/* 커뮤니티 머리글 'Community' 앞의 점을 3D 말풍선 아이콘으로 바꿔요.
   은빛·흰색 바탕에 파란 반사가 흐르는 말풍선이 풍선처럼 부풀다가 톡 터지고, 다시 부풀기를 되풀이해요.
   WebGL을 못 쓰면 원래 점이 그대로 보이고, '동작 줄이기'면 다 부푼 한 장만 그려요. */
(function () {
  var label = document.querySelector('.cm-head .section-label');
  if (!label || !window.hwaGL) return;
  var FRAG = `
uniform vec3 uBlue, uSilver, uWhite;
float gS;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float smin(float a,float b,float k){ float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0); return mix(b,a,h)-k*h*(1.0-h); }
vec3 toLocal(vec3 p){
  p.y-=0.05*sin(uTime*1.6)+0.06;
  p.xz*=rot(0.62*sin(uTime*0.9));
  p.yz*=rot(0.16*sin(uTime*0.7+1.0)-0.08);
  vec3 tip=vec3(-0.62,-0.80,0.0);                                           // 꼬리 끝에서부터 불어 넣듯 커져요
  return (p-tip)/gS+tip;
}
float map(vec3 q){
  vec3 p=toLocal(q);
  vec3 d=abs(p)-vec3(0.40,0.24,0.06);
  float body=length(max(d,0.0))+min(max(d.x,max(d.y,d.z)),0.0)-0.26;      // 둥근 말풍선 몸통
  vec3 a=vec3(-0.30,-0.36,0.0), b=vec3(-0.62,-0.80,0.0), pa=p-a, ba=b-a;
  float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);
  float tail=length(pa-ba*h)-mix(0.20,0.03,h);                             // 꼬리
  return smin(body,tail,0.10)*gS;
}
vec3 nrm(vec3 p){ vec2 e=vec2(0.003,0.0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx))); }
const float CYC=3.1, GROW=2.35;
vec4 shade(vec2 uv){
  float ph=mod(uTime,CYC);
  if(ph>GROW){                                                              // 톡! 작은 방울이 사방으로 흩어져요
    float k=(ph-GROW)/0.42; if(k>1.0) return vec4(0.0);
    vec2 q=uv*1.12-vec2(0.0,0.06); float a=0.0, hue=0.0;
    for(int i=0;i<9;i++){
      float an=float(i)*0.698+0.3, rr=(0.50+0.42*(1.0-(1.0-k)*(1.0-k)))*(0.9+0.2*fract(float(i)*0.37));
      float d=length(q-vec2(cos(an)*rr*1.15,sin(an)*rr*0.9))-0.085*(1.0-k);
      float m=smoothstep(0.02,-0.02,d); if(m>a){ a=m; hue=fract(float(i)*0.5); }
    }
    return vec4(mix(uBlue,mix(uSilver,uWhite,0.5),hue*0.9),a*(1.0-k*k));
  }
  float g=ph/GROW; g=1.0-(1.0-g)*(1.0-g);
  gS=mix(0.22,1.0,g)*(1.0+0.035*sin(uTime*9.0)*g)+0.10*smoothstep(0.93,1.0,ph/GROW);   // 터지기 직전에 한 번 더 부풀어요
  vec3 ro=vec3(uv*1.12,3.0), rd=vec3(0.0,0.0,-1.0);
  float t=1.6, md=1.0, hit=0.0;
  for(int i=0;i<44;i++){ float d=map(ro+rd*t); md=min(md,d); if(d<0.002){ hit=1.0; break; } t+=d; if(t>4.6) break; }
  if(hit<0.5) return vec4(0.0);
  vec3 p=ro+rd*t, n=nrm(p), l=toLocal(p);
  vec3 L=normalize(vec3(-0.45,0.75,0.6));
  float dif=0.5+0.5*dot(n,L), fre=pow(1.0-max(n.z,0.0),2.2);
  vec3 r=reflect(rd,n);
  // 불러오는 중 모션과 같은 색: 은빛·흰색 바탕 위로 파란 빛띠가 흘러요
  float tt=uTime*1.0;
  float w=sin(r.x*2.6+r.y*1.7+tt+1.3*sin(r.z*2.1-tt*0.6+r.y*1.5));
  float w2=sin(r.y*4.2-r.x*1.9-tt*0.8+2.0);
  vec3 c=mix(uSilver*0.80,uWhite,smoothstep(0.15,0.85,dif));
  c=mix(c,uBlue,smoothstep(0.05,0.85,w)*0.62);
  c=mix(c,mix(uBlue,uWhite,0.45),smoothstep(0.55,0.98,w2)*0.40);
  c=mix(c,uBlue*0.85,fre*0.55);
  c+=vec3(1.0)*pow(max(dot(r,L),0.0),30.0)*0.9;
  return vec4(c,1.0);
}
void main(){
  vec4 acc=vec4(0.0);                                                       // 작은 아이콘이라 2x2로 가장자리를 부드럽게
  for(int i=0;i<2;i++) for(int j=0;j<2;j++){
    vec2 fc=gl_FragCoord.xy+(vec2(float(i),float(j))-0.5)*0.5;
    vec4 s=shade((fc*2.0-uRes)/min(uRes.x,uRes.y)); acc+=vec4(s.rgb*s.a,s.a);
  }
  gl_FragColor=acc*0.25;
}`;
  var c = document.createElement('canvas'); c.className = 'label-3d'; c.setAttribute('aria-hidden', 'true');
  label.insertBefore(c, label.firstChild);
  var g = window.hwaGL.mount(c, { frag: FRAG, stillTime: 2.0, maxDpr: 3,
    uniforms: { uBlue: [0.16, 0.42, 0.95], uSilver: [0.84, 0.87, 0.92], uWhite: [1, 1, 1] } });
  if (g) label.classList.add('has-3d'); else c.remove();
})();
