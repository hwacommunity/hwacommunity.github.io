/* 스토어 제목 위에 3D 쇼핑백 아이콘을 놓아요.
   위가 열린 은빛 쇼핑백에 도톰한 별 하나가 빙글 돌며 내려와 쏙 담기고, 가방이 살짝 눌렸다 올라와요. 2.6초마다 되풀이해요.
   WebGL을 못 쓰면 아이콘 없이 제목만 보이고, '동작 줄이기'면 멈춘 한 장만 그려요. */
(function () {
  var label = document.querySelector(".st-head .section-title");
  if (!label || !window.hwaGL) return;
  var FRAG = `
uniform vec3 uBlue, uSilver, uWhite;
const float PI=3.14159265;
float gA, gK;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float smin(float a,float b,float k){ float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0); return mix(b,a,h)-k*h*(1.0-h); }
float sbox(vec3 p,vec3 b,float r){ vec3 d=abs(p)-b; return length(max(d,0.0))+min(max(d.x,max(d.y,d.z)),0.0)-r; }

float gS, gY, gR, gC, gSc;
vec3 turn(vec3 p){
  p.y+=0.10;
  p.yz*=rot(-0.45);                                   // 위에서 살짝 내려다봐서 입구가 보여요
  p.xz*=rot(0.42+0.10*sin(uTime*0.6));                // 아주 천천히 좌우로
  return p;
}
float item(vec3 p){                                            // 도톰한 별
    const vec2 k1=vec2(0.809016994375,-0.587785252292);
    vec2 k2=vec2(-k1.x,k1.y), q=p.xy;
    q.x=abs(q.x);
    q-=2.0*max(dot(k1,q),0.0)*k1;
    q-=2.0*max(dot(k2,q),0.0)*k2;
    q.x=abs(q.x); q.y-=0.19;
    vec2 ba=0.48*vec2(-k1.y,k1.x)-vec2(0.0,1.0);
    float h=clamp(dot(q,ba)/dot(ba,ba),0.0,0.19);
    float d2=length(q-ba*h)*sign(q.y*ba.x-q.x*ba.y);
    vec2 w=vec2(d2+0.02,abs(p.z)-0.025);
    return min(max(w.x,w.y),0.0)+length(max(w,0.0))-0.022;
  }
float bagSDF(vec3 p){
  vec3 b=p-vec3(0.0,-0.18,0.0);
  b.y+=0.39; b.y/=(1.0-gS); b.y-=0.39;                // 바닥은 그대로, 위가 살짝 눌려요
  b.xz/=(1.0+gS*0.6);
  float outer=sbox(b,vec3(0.36,0.37,0.15),0.025);
  float inner=sbox(b-vec3(0.0,0.08,0.0),vec3(0.33,0.37,0.12),0.008);
  float d=max(outer,-inner);                          // 위가 열린 가방
  // 앞뒤 손잡이 두 개: 담길 때 살짝 흔들려요
  for(int i=0;i<2;i++){
    float zs=i==0?0.15:-0.15;
    vec3 h=b-vec3(0.0,0.40,zs);
    h.yz*=rot(gS*(i==0?4.0:-4.0));
    float r=length(vec2(h.x,max(h.y,0.0)));
    float han=length(vec2(r-0.13,h.z))-0.020;
    han=max(han,-h.y-0.05);
    d=smin(d,han,0.012);
  }
  return d;
}
float map(vec3 q){
  vec3 p=turn(q)/0.98;
  float d=bagSDF(p);
  if(gSc>0.02){
    vec3 it=p-vec3(0.0,gY,0.0);
    it.xz*=rot(gR); it.xy*=rot(gC);
    float sc=gSc*1.2; d=min(d,item(it/sc)*sc);
  }
  return d*0.98*0.8;
}

vec3 nrm(vec3 p){ vec2 e=vec2(0.002,0.0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx))); }
vec3 env(vec3 r){
  float y=r.y*0.5+0.5, t=uTime;
  vec3 c=mix(uSilver*0.94,uWhite,smoothstep(0.0,0.6,y));
  float w=sin(r.x*2.6+r.y*1.7+t+1.3*sin(r.z*2.1-t*0.6+r.y*1.5));
  float w2=sin(r.y*4.2-r.x*1.9-t*0.8+2.0);
  vec3 deep=mix(uBlue,uWhite,0.12), sky=mix(uBlue,uWhite,0.55);
  c=mix(c,mix(deep,sky,smoothstep(-0.6,0.9,w2)),smoothstep(-0.15,0.75,w)*0.85);
  c+=uWhite*smoothstep(0.86,0.985,dot(r,normalize(vec3(-0.4,0.8,0.45))))*1.25;
  c+=mix(uWhite,sky,0.4)*smoothstep(0.975,1.0,dot(r,normalize(vec3(0.6,0.3,0.74))))*1.1;
  c+=sky*smoothstep(0.93,1.0,dot(r,normalize(vec3(0.2,-0.75,0.63))))*0.55;
  return c;
}
vec4 shade(vec2 uv){
  vec3 ro=vec3(uv*1.12,3.0), rd=vec3(0.0,0.0,-1.0);
  float t=1.6, hit=0.0, md=1.0;
  for(int i=0;i<80;i++){ float d=map(ro+rd*t); md=min(md,d); if(d<0.0015){ hit=1.0; break; } t+=d; if(t>4.6) break; }
  if(hit<0.5) return vec4(mix(uBlue,uWhite,0.7), exp(-md*9.0)*0.28);
  vec3 p=ro+rd*t, n=nrm(p), l=turn(p)/0.94;
  vec3 L=normalize(vec3(-0.4,0.8,0.5));
  float f=clamp(dot(l.xy,vec2(cos(uTime*0.8+2.2),sin(uTime*0.8+2.2)))*0.7+0.5,0.0,1.0);
  vec3 base=mix(mix(uSilver,uBlue,0.22),uSilver,smoothstep(0.0,0.45,f));
  base=mix(base,uWhite,smoothstep(0.35,0.9,f));
  float fr=pow(1.0-max(n.z,0.0),3.0);
  float dif=0.94+0.10*max(dot(n,L),0.0);
  vec3 c=mix(base*dif,env(reflect(rd,n)),clamp(0.62+0.38*fr,0.0,1.0));
  c+=mix(uBlue,uWhite,0.3)*fr*0.35;
  vec2 cell=floor(l.xy*9.0), fc=fract(l.xy*9.0)-0.5;
  float hh=hash(cell);
  float tw=pow(max(sin(hh*6.283+uTime*(1.5+2.5*hash(cell+7.0))+dot(n.xy,vec2(9.0,7.0))),0.0),18.0);
  c+=mix(uWhite,uBlue,0.25)*tw*smoothstep(0.22,0.03,length(fc+0.5*(vec2(hh,hash(cell+3.0))-0.5)))*step(0.55,hh)*1.4;
  return vec4(c,1.0);
}
vec4 aa(){
  vec4 acc=vec4(0.0);
  for(int i=0;i<2;i++) for(int j=0;j<2;j++){
    vec2 fc=gl_FragCoord.xy+(vec2(float(i),float(j))-0.5)*0.5;
    vec4 s=shade((fc*2.0-uRes)/min(uRes.x,uRes.y)); acc+=vec4(s.rgb*s.a,s.a);
  }
  return acc*0.25;
}

void main(){
  float c=fract(uTime/2.6);
  float f=clamp(c/0.46,0.0,1.0);
  gSc=smoothstep(0.0,0.12,c)*(1.0-smoothstep(0.70,0.84,c));          // 위에서 나타나고, 담긴 뒤엔 안에서 사라져요
  gY=c<0.46 ? mix(0.70,0.02,f*f) : 0.02-0.20*smoothstep(0.46,0.70,c);  // 떨어지듯 점점 빨라져요
  gR=0.9*(1.0-f); gC=0.28*(1.0-f)*sin(uTime*2.0);
  float dt=max(c-0.46,0.0);
  gS=c>0.46 ? 0.10*exp(-dt*9.0)*cos(dt*30.0) : 0.0;                  // 쏙 담기면 눌렸다 올라와요
  gl_FragColor=aa();
}`;
  var c = document.createElement("canvas"); c.className = "label-3d"; c.setAttribute("aria-hidden", "true");
  label.insertBefore(c, label.firstChild);
  var g = window.hwaGL.mount(c, { frag: FRAG, stillTime: 0.0, maxDpr: 2,
    uniforms: { uBlue: [0.16, 0.42, 0.95], uSilver: [0.93, 0.955, 1.0], uWhite: [1, 1, 1] } });
  if (!g) c.remove(); else window.hwaBag = g;
})();
