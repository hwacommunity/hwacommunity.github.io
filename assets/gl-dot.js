/* 커뮤니티 머리글 'Community' 앞의 점을 3D 말풍선 아이콘으로 바꿔요.
   윤기 나는 파란 말풍선이 좌우로 천천히 돌고, 안의 점 세 개가 차례로 톡톡 뛰어요.
   WebGL을 못 쓰면 원래 점이 그대로 보이고, '동작 줄이기'면 멈춘 한 장만 그려요. */
(function () {
  var label = document.querySelector('.cm-head .section-label');
  if (!label || !window.hwaGL) return;
  var FRAG = `
uniform vec3 uBlue, uDeep, uSky;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float smin(float a,float b,float k){ float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0); return mix(b,a,h)-k*h*(1.0-h); }
vec3 toLocal(vec3 p){
  p.y-=0.05*sin(uTime*1.6)+0.06;
  p.xz*=rot(0.62*sin(uTime*0.9));
  p.yz*=rot(0.16*sin(uTime*0.7+1.0)-0.08);
  return p;
}
float map(vec3 q){
  vec3 p=toLocal(q);
  vec3 d=abs(p)-vec3(0.40,0.24,0.06);
  float body=length(max(d,0.0))+min(max(d.x,max(d.y,d.z)),0.0)-0.26;      // 둥근 말풍선 몸통
  vec3 a=vec3(-0.30,-0.36,0.0), b=vec3(-0.62,-0.80,0.0), pa=p-a, ba=b-a;
  float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);
  float tail=length(pa-ba*h)-mix(0.20,0.03,h);                             // 꼬리
  return smin(body,tail,0.10);
}
vec3 nrm(vec3 p){ vec2 e=vec2(0.003,0.0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx))); }
vec4 shade(vec2 uv){
  vec3 ro=vec3(uv*1.12,3.0), rd=vec3(0.0,0.0,-1.0);
  float t=1.6, md=1.0, hit=0.0;
  for(int i=0;i<44;i++){ float d=map(ro+rd*t); md=min(md,d); if(d<0.002){ hit=1.0; break; } t+=d; if(t>4.6) break; }
  if(hit<0.5) return vec4(0.0);
  vec3 p=ro+rd*t, n=nrm(p), l=toLocal(p);
  vec3 L=normalize(vec3(-0.45,0.75,0.6));
  float dif=0.5+0.5*dot(n,L), fre=pow(1.0-max(n.z,0.0),2.4);
  vec3 r=reflect(rd,n);
  float band=smoothstep(0.55,1.0,sin(r.x*2.4+r.y*3.0+uTime*1.1));          // 표면을 타고 흐르는 반사
  vec3 c=mix(uDeep,uBlue,dif);
  c=mix(c,uSky,fre*0.75+band*0.22);
  c+=vec3(1.0)*pow(max(dot(r,L),0.0),26.0)*0.85;
  // 말하는 중: 점 세 개가 차례로 톡톡
  float dots=0.0;
  for(int i=0;i<3;i++){
    float f=float(i)-1.0, hop=max(0.0,sin(uTime*3.2-float(i)*0.9));
    dots=max(dots, smoothstep(0.125,0.085,length(l.xy-vec2(f*0.30,0.10*hop*hop-0.02))));
  }
  c=mix(c,vec3(1.0),dots*step(0.0,l.z)*smoothstep(0.2,0.6,n.z+0.3));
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
  var g = window.hwaGL.mount(c, { frag: FRAG, stillTime: 0.6, maxDpr: 3,
    uniforms: { uBlue: [0.16, 0.42, 0.95], uDeep: [0.07, 0.22, 0.68], uSky: [0.80, 0.90, 1.0] } });
  if (g) label.classList.add('has-3d'); else c.remove();
})();
