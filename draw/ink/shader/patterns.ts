// The patterns and little lights a creature wears. They are painted in the shape's own resting coordinates, so they
// stretch with the soft body and do not swim over it. The numbers are the places in PATTERNS and HEARTS (shared/), plus 1.
export const PATTERNS_CODE = /* glsl */ `
uniform vec4 uPattern1, uPattern2;         // kind, scale, where (bits: 1 body, 2 head, 4 limbs), strength
uniform vec3 uPattern1Color, uPattern2Color;
uniform vec4 uBox;                         // body half-width, height; head half-width, height
uniform vec4 uHeart;                       // x, y, size, kind
uniform vec3 uHeartColor;
uniform float uHeartOn, uHeartLine, uSeed, uYawBody;
uniform float uGleam;                      // a light that passes over it, from 0 at its feet to 1; below 0 there is none
uniform float uDirt;                       // 0 clean, 1 as dirty as it gets

float sdStar(vec2 p, float r){
  const float an=.628318, en=.5;
  vec2 acs=vec2(cos(an),sin(an)), ecs=vec2(cos(en*2.2),sin(en*2.2));
  float bn=mod(atan(p.x,p.y),2.*an)-an;
  p=length(p)*vec2(cos(bn),abs(sin(bn)));
  p-=r*acs;
  p+=ecs*clamp(-dot(p,ecs),0.,r*acs.y/ecs.y);
  return length(p)*sign(p.x);
}
float sdHeart(vec2 p){
  p.x=abs(p.x);
  p.y+=.55;
  if(p.y+p.x>1.) return sqrt(dot(p-vec2(.25,.75),p-vec2(.25,.75)))-.3535;
  vec2 a=p-vec2(0.,1.), b=p-.5*max(p.x+p.y,0.);
  return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y);
}
float emblem(vec2 q, float kind){ // signed distance, unit size
  if(kind<1.5) return length(q)-1.;
  if(kind<2.5) return sdStar(q,1.12)-.12;
  if(kind<3.5) return (sdHeart(q*.62)-.04)/.62;
  if(kind<4.5) return max(length(q)-1., .82-length(q-vec2(.42,.22)));
  if(kind<5.5) return (abs(q.x)*1.25+abs(q.y)-1.1)*.7;
  if(kind<6.5) return max(length(q-vec2(.55,0.))-1.15, length(q+vec2(.55,0.))-1.15);
  return min(length(q-vec2(0.,.25))-.55, max(abs(q.x)-.28-.25*(-q.y), max(q.y-.1,-q.y-.95)));
}

// ---- patterns: returns how much of the pattern colour to use at this point
float pattern(vec4 P, vec2 p, vec2 box, float isBody){
  int k = int(P.x+.5); float s = P.y; vec2 q = p/s; float px = fwidth(q.x)+fwidth(q.y);
  vec2 u = vec2(p.x/box.x, p.y/box.y);          // -1..1 across, 0..1 up
  if(k==1){
    vec2 g=q*5.2, c=floor(g);
    float d=9.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=c+vec2(i,j);
      vec2 r=h22(o+uSeed);
      float rad=mix(.12,.44,r.x*r.x)*step(.25,r.y);
      d=min(d,length(g-o-.5-(r-.5)*.5)-rad);
    }
    return fill(d,px*3.);
  }
  if(k==2){
    vec2 g=q*13., c=floor(g);
    float d=9.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=c+vec2(i,j);
      vec2 r=h22(o+uSeed);
      d=min(d,length(g-o-.5-(r-.5)*.7)-.13*step(.45,r.y));
    }
    return fill(d,px*6.)*.85;
  }
  if(k==3){ float y=q.y*6.+sin(p.x*9.+uSeed)*.22+u.x*u.x*.7; return fill(abs(fract(y)-.5)-.24,px*4.); }
  if(k==4){
    float y=q.y*7.+sin(uSeed)*.5;
    float side=smoothstep(.25,1.,abs(u.x));
    return fill(abs(fract(y+abs(u.x)*.35)-.5)-.34*side,px*4.)*step(.02,side);
  }
  if(k==5){
    if(isBody<.5) return 0.;
    vec2 c=vec2(uYawBody*box.x*.42, box.y*.36);
    vec2 e=(p-c)/vec2(box.x*.64,box.y*.4);
    return fill(length(e)-1.+.03*sin(atan(e.y,e.x)*9.),px*1.2);
  }
  if(k==6){ float y=u.y-.34*s-.04*sin(p.x*22.+uSeed)-.03*sin(p.x*41.); return fill(y,px*.5); }
  if(k==7){ float y=.72-.1*s-u.y+.045*sin(p.x*19.+uSeed)+.1*u.x*u.x; return fill(y,px*.5); }
  if(k==8){ return fill(.56-fbm(q*3.4+uSeed),px*1.4); }
  if(k==9){
    float d=length((p-vec2(uYawBody*box.x*.35,box.y*.42))/box.x)*4.2/s;
    return fill(abs(fract(d)-.5)-.16,px*4.)*step(d,2.5)*.75;
  }
  if(k==10){
    vec2 g=q*8., c=floor(g);
    float v=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=c+vec2(i,j);
      vec2 r=h22(o+uSeed);
      vec2 e=abs(g-o-.5-(r-.5)*.8);
      float tw=.6+.4*sin(uTime*(1.+r.x*2.)+r.y*30.);
      float a=.05+.2*r.x*r.x;
      v=max(v, step(.35,r.y)*tw*fill(e.x*e.y*60.*(1.-r.x*.6)+max(e.x,e.y)*1.1-a*2.2,.12));
    }
    return v;
  }
  if(k==11){
    vec2 g=q*7.;
    g.x+=mod(floor(g.y),2.)*.5;
    vec2 f=fract(g)-vec2(.5,1.);
    float d=length(f*vec2(1.,.95))-.62;
    return line(d,.05,px*3.)*.75;
  }
  if(k==12){ vec2 g=q*5.; vec2 f=floor(g); return mod(f.x+f.y,2.)*.8; }
  if(k==13){
    vec2 g=q*4.2, c=floor(g);
    float a=9.,b=9.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=c+vec2(i,j);
      float d=length(g-o-h22(o+uSeed));
      if(d<a){
        b=a;
        a=d;
      } else b=min(b,d);
    }
    return 1.-smoothstep(.03,.1+px,b-a);
  }
  if(k==14){ vec2 g=q*3.; float n=fbm(g+uSeed); return fill(abs(fract(n*4.+g.y*.6)-.5)-.17,px*5.); }
  return 0.;
}
`;
