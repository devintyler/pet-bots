// Textures: what jelly, fur, stone and the others look like from close by. The numbers are those of SURFACE_LOOK.
// In: c (colour), r (resting coordinates), edge (distance to the outline). Changes c, N, glow and shadeMul.
export const SKINS_CODE = /* glsl */ `
  float edge=vEdge; vec3 shadeMul=uShade; float jel=0.;
  if(sk==1){
    vec2 g=r*vec2(30.,16.);
    g.x+=vn(r*9.)*3.;
    float t=vn(g);
    c*=1.+(smoothstep(.62,.8,t)-smoothstep(.36,.2,t))*.07;
  }
  else if(sk==2){ // jelly: marbled layers with crisp edges, a paler skin all round, bubbles rising
    jel=1.;
    vec2 w=r*2.5+vec2(fbm(r*2.1+uTime*.05),fbm(r*2.1+9.-uTime*.04))*1.9;
    float n=fbm(w), pw=fwidth(n)*1.2+.004;
    c=mix(c,c*1.17+.05,smoothstep(.52-pw,.52+pw,n)*.8);
    c=mix(c,c*1.14+.045,smoothstep(.60-pw,.60+pw,n)*.8);
    c=mix(c,c*vec3(.62,.80,.92),smoothstep(.45+pw,.45-pw,n)*.8);
    c=mix(c,c*vec3(.70,.85,.95),smoothstep(.38+pw,.38-pw,n)*.8);
    float skin=1.-smoothstep(.026,.034,edge+(vn(r*7.)-.5)*.02); c=mix(c,c*1.18+.09,skin*.75);
    vec2 g=r*8.5;
    vec2 id=vec2(floor(g.x),0.);
    float sp=h21(id+3.);
    g.y-=uTime*(.12+.2*sp);
    id.y=floor(g.y);
    vec2 rr=h22(id);
    float bd=length(fract(g)-.5-(rr-.5)*.45)-(.08+.14*rr.x);
    float bon=step(.5,rr.y);
    float bp=fwidth(g.x);
    c+=bon*(line(bd,.018,bp)*.35+fill(length(fract(g)-.5-(rr-.5)*.45+vec2(.05,-.05))-.03,bp)*.6)*smoothstep(.03,.09,edge);
    }
  else if(sk==3){
    float n=fbm(r*9.);
    c*=.93+.16*n;
    vec2 g=r*22.;
    float p=h21(floor(g));
    c*=1.-.16*step(.9,p)*fill(length(fract(g)-.5)-.3,.2);
  }
  else if(sk==4){
    c=mix(c,vec3(1.),.12*smoothstep(.4,.7,fbm(r*4.+uTime*.02)));
    shadeMul=mix(uShade,vec3(.74,.78,.94),.6);
  }
  else if(sk==5){
    vec2 g=r*3.6,ci=floor(g);
    float a=9.;
    vec2 id=vec2(0.);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=ci+vec2(i,j);
      vec2 q=h22(o+3.7);
      float d=length(g-o-q);
      if(d<a){
        a=d;
        id=o;
      }
    }
    float f=h21(id+1.3);
    c*=.86+.32*f;
    N=normalize(N+vec3(h22(id+8.)-.5,0.)*.9);
    float tw=pow(max(0.,sin(uTime*.9+f*40.)),18.);
    glow+=tw*.35*step(.6,f);
  }
  else if(sk==6){
    float g=sin((r.x*34.+vn(r*vec2(5.,2.2))*7.));
    c*=.95+.09*smoothstep(-.2,.9,g);
    c*=1.-.16*smoothstep(.82,.95,g);
  }
  else if(sk==7){
    vec2 g=r*vec2(30.,24.);
    float s=mod(floor(g.x),2.);
    g.y+=(s*2.-1.)*fract(g.x)*.9;
    c*=.84+.24*smoothstep(0.,.5,abs(fract(g.y)-.5));
    c*=.9+.12*smoothstep(0.,.25,abs(fract(g.x)-.5));
  }
  else if(sk==8){ c*=1.+.05*(fbm(r*3.)-.5); }
  else if(sk==9){ c*=.95+.1*fbm(r*7.); }
  else if(sk==10){ selfLit=1.; }
  else if(sk==11){ // night: a sky that lives inside the drawing, brightening with the creature's mood
    vec2 g=r*13.;
    float v=0.;
    for(int k=0;k<2;k++){
      vec2 q=g*(k==0?1.:2.1)+float(k)*5.;
      vec2 c0=floor(q);
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec2 o=c0+vec2(i,j);
        vec2 rr=h22(o+3.1);
        vec2 e=abs(q-o-.5-(rr-.5)*.8);
        float tw=.55+.45*sin(uTime*(.8+rr.x*2.4)+rr.y*40.);
        float a=(k==0?.05+.16*rr.x*rr.x:.05);
        v=max(v,step(k==0?.45:.5,rr.y)*tw*(1.-smoothstep(-.1,.1,e.x*e.y*60.+max(e.x,e.y)*1.1-a*2.2))*(k==0?1.:.55));
      }
    }
    float band=smoothstep(.45,.75,fbm(r*4.+vec2(uTime*.02,0.)));
    c=mix(c,c*1.5+vec3(.05,.03,.10),band*.5);
    c=mix(c,vec3(1.,.93,.72),v);
    glow+=v*1.5;
    shadeMul=vec3(.72,.7,.9);
    }
`;
