// The face. It is drawn on an imagined ball, so the eyes slide round the head and get narrower when it looks away.
// Each number is worked out by the motion side (draw/motion/face.ts). Lengths are in face units: the face is 2 wide.
export const FACE_CODE = /* glsl */ `
uniform vec4 uFace;                        // middle x, y and radius x, y, in the resting coordinates of what wears it
uniform float uFaceUnit, uFaceLine, uSquish; // one face unit; how thick its lines are; undoes the squash of the body
uniform float uYaw, uPitch;                // where the face looks, in radians
uniform float uEyeKind, uEyeCount, uEyeSize, uEyeSpread, uEyeTall, uEyeY; // the kind is its place in EYES
uniform float uLidUp, uLidLow, uLidArc, uLidSlant, uSqueeze; // lids: 1 open, 0 shut. Arc: a shut eye bends up or down
uniform vec2 uPupil;
uniform float uPupilSize, uPupilShape, uShine, uTear;
uniform float uBrow, uBrowTilt, uBrowUp;
uniform float uMouthKind, uMouthOpen, uMouthY, uMouthWidth, uMouthCurve, uTeeth;
uniform float uCheekKind, uCheekX, uCheekY, uCheekSize, uBlush, uPuff, uPout;
uniform float uNoseKind, uNoseY, uNoseSize, uMuzzle;
uniform vec3 uEyeColor, uEyeWhite, uCheekColor, uMouthColor, uNoseColor, uMuzzleColor, uLidColor;

// a deep blush asks for more than all of the colour; without the limit, colours fall below zero, which is drawn black
void paint(inout vec3 c, inout float glow, vec3 col, float a, float g){ a=clamp(a,0.,1.); c=mix(c,col,a); glow=mix(glow,g,a); }
void drawEye(inout vec3 c, inout float selfLit, vec2 f, vec2 at, float r, float side, float px, vec3 skin){
  if(uEyeKind<.5||uEyeKind>2.5) at+=uPupil*r*.32; vec2 q=(f-at)/r; q.x*=side; q.y/=uEyeTall; float p=px/r;
  if(abs(q.x)>1.9||abs(q.y)>1.9) return;
  float lw=uFaceLine/r, x=clamp(q.x,-1.,1.), E=sqrt(max(0.,1.-x*x));
  if(uSqueeze>.5){ // squeezed shut: > <
    vec2 g=vec2(-q.x,abs(q.y));
    vec2 a=vec2(-.62,.58), b=vec2(.55,.02);
    float t=clamp(dot(g-a,b-a)/dot(b-a,b-a),0.,1.);
    float d=length(g-a-(b-a)*t);
    paint(c,selfLit,uInk,fill(d-lw*1.15,p),0.);
    return;
    }
  float m=uLidArc*(.42-.85*x*x);
  float su=smoothstep(0.,1.,uLidUp), sl=smoothstep(0.,1.,uLidLow);
  float up=mix(m, 1.25, su)+su*(1.-su)*(.55-1.5*x*x)+uLidSlant*x*su*(1.6-su), lo=mix(m,-1.25,sl);
  float ell=length(q)-1., lid=max(q.y-up, lo-q.y), sd=max(ell,lid);
  float gapMax = min(up,1.)-max(lo,-1.);
  int kind=int(uEyeKind+.5);
  float openA=smoothstep(.04,.22,gapMax);
  if(kind==1||kind==2||kind==4){ // lids over a rimmed eye
    paint(c,selfLit,uLidColor,fill(ell,p)*step(.0,lid)*openA*.9,0.);
    paint(c,selfLit,uInk,line(ell,lw*.75,p)*openA*step(q.y,1.2),0.); }
  float in_=fill(sd,p)*openA; vec2 pu=vec2(uPupil.x*side,uPupil.y);
  vec3 dark=mix(uInk,vec3(.012,.012,.03),.75);
  if(kind==0){
    paint(c,selfLit,dark,in_,.0);
    vec2 b=q-pu*.4;
    paint(c,selfLit,mix(dark,uEyeColor,.55),in_*fill(length(b-vec2(0.,-.55))-.62,.35),0.);
  }
  else if(kind==3){ paint(c,selfLit,uEyeColor*(1.1+.5*(1.-length(q))),in_,1.6); }
  else {
    paint(c,selfLit,uEyeWhite,in_,.25);
    vec2 b=q-pu; b.y*=mix(1.,uEyeTall,.5); float ir=length(b)-uPupilSize;
    if(kind==1){
      paint(c,selfLit,dark,in_*fill(ir,p),0.);
      paint(c,selfLit,mix(dark,uEyeColor,.7),in_*fill(ir+.12,p)*fill(length(b-vec2(.05,-.62*uPupilSize*1.3))-.6*uPupilSize,.12),0.);
    }
    else {
      vec3 ic=mix(uEyeColor*1.25,uEyeColor*.35,smoothstep(-.7,.75,b.y/uPupilSize));
      paint(c,selfLit,ic,in_*fill(ir,p),.15);
      paint(c,selfLit,dark,in_*line(ir+.04,.07,p),0.);
      float ps; int sh=int(uPupilShape+.5); vec2 e=b/uPupilSize;
      if(sh==1) ps=length(e*vec2(2.6,1.05))-.72;
      else if(sh==2) ps=length(e*vec2(.9,2.4))-.62;
      else if(sh==3) ps=sdStar(e,.62);
      else if(sh==4) ps=(sdHeart(e*.95))-.02;
      else ps=length(e)-.52;
      paint(c,selfLit,dark,in_*fill(ps,p/uPupilSize),0.);
      paint(c,selfLit,uEyeColor*2.2,in_*fill(length((e-vec2(.12,-.68))*vec2(.8,1.5))-.24,.16)*.6,.3); }
    // the lid's shadow on the eye
    paint(c,selfLit,mix(uInk,uEyeWhite,.3),in_*fill(-(q.y-min(up,sqrt(max(0.,1.-x*x)))+.26),.1)*.28,0.);
  }
  float s=uShine; vec2 hp=pu*.45; // shine: one big, one small
  float hl=max(fill(length((q-hp-vec2(-.3*side,.42))*vec2(1.,.92))-.3*s,p), fill(length(q-hp-vec2(.34*side,-.36))-.15*s,p));
  if(kind!=3) paint(c,selfLit,vec3(1.),in_*hl,.9);
  if(uTear>.01){
    float ty=lo+.05;
    paint(c,selfLit,vec3(.75,.93,1.),in_*fill(q.y+1.-.5*uTear+.1*sin(q.x*7.+uTime*3.),p)*.8,.6);
  }
  float th=lw*mix(1.,1.25,smoothstep(-.2,.6,q.y))*(kind==1?.75:1.);
  float closedLine=line((q.y-m)/sqrt(1.+pow(1.7*uLidArc*x,2.)),lw*1.1,p)*step(abs(q.x),1.02);
  float rim=line(sd,th,p)*step(abs(q.x),1.15);
  if(kind!=3) paint(c,selfLit,uInk,mix(closedLine,rim,openA),0.);
  else paint(c,selfLit,uInk,closedLine*(1.-openA),0.);
}
void drawFace(inout vec3 c, inout float selfLit, vec2 r){
  vec2 u=(r-uFace.xy)/uFace.zw; float d2=dot(u,u); if(d2>.99) return;
  vec3 P=vec3(u,sqrt(1.-d2));
  float cy=cos(uYaw), sy=sin(uYaw), cp=cos(uPitch), sp=sin(uPitch);
  P=vec3(P.x*cy-P.z*sy, P.y, P.x*sy+P.z*cy); P=vec3(P.x, P.y*cp-P.z*sp, P.y*sp+P.z*cp);
  if(P.z<.05) return;
  vec2 f=P.xy*uFace.zw/uFaceUnit; f.y*=uSquish;
  float px=length(vec2(dFdx(f.x),dFdy(f.x)))*.75+1e-4; px=min(px,.03); vec3 skin=c;
  float ey=uEyeTall; 
  // muzzle, cheeks
  if(uMuzzle>.01){
    vec2 q=(f-vec2(0.,uMouthY+.03))/vec2(.34,.24)/uMuzzle;
    paint(c,selfLit,uMuzzleColor,fill(length(q)-1.,px*4.),selfLit);
  }
  if(uBlush>.01){
    vec2 q=vec2(abs(f.x)-uCheekX,f.y-uCheekY);
    float b=exp(-dot(q*vec2(1.,1.5),q*vec2(1.,1.5))/(uCheekSize*uCheekSize)*1.5);
    int ck=int(uCheekKind+.5);
    if(ck==1) paint(c,selfLit,uCheekColor,b*.62*uBlush,selfLit);
    if(ck==2){
      paint(c,selfLit,uCheekColor,b*.55*uBlush,selfLit);
      vec2 g=vec2(q.x+q.y*.45,q.y);
      float t=abs(fract(g.x/uCheekSize/.62+.5)-.5)*.62*uCheekSize;
      paint(c,selfLit,uCheekColor*.72,fill(max(t-.012,max(abs(q.y)-uCheekSize*.36,abs(g.x)-uCheekSize*.85)),px)*.8*uBlush,selfLit);
    }
    if(ck==3){
      float a=atan(q.y,q.x), l=length(q);
      paint(c,selfLit,uCheekColor,line(fract(l/uCheekSize*1.5-a/6.283+.5)-.5,.17,px*9.)*step(l,uCheekSize*.95)*uBlush,selfLit);
    }
    if(ck==4){
      vec2 g=q/uCheekSize*1.7;
      float dd=min(length(g)-.3,min(length(g-vec2(.8,.45))-.25,length(g-vec2(.72,-.5))-.22));
      paint(c,selfLit,uCheekColor,fill(dd,px*8.)*uBlush,selfLit);
    }
    }
  // cheeks blown up: a round bulge on each side, with its lower edge in ink
  if(uPuff>.02){
    float pr=(.085+.085*uPuff);
    vec2 q=vec2(abs(f.x)-(uCheekX+.04),f.y-(uMouthY+.07));
    float d=length(q*vec2(.92,1.1))-pr, up=clamp(.5+(q.y-q.x*.4)/pr*.6,0.,1.);
    // its own skin, round: lighter on top, a warm spot in the middle, and ink under it
    paint(c,selfLit,skin*(.94+.22*up)+vec3(.035,0.,0.),fill(d,px)*min(1.,uPuff*1.6),selfLit);
    paint(c,selfLit,uCheekColor,exp(-dot(q,q)/(pr*pr)*4.)*.38*uPuff,selfLit);
    paint(c,selfLit,vec3(1.),fill(length(q-vec2(-pr*.2,pr*.45))-pr*.17,px*2.)*.7*uPuff,selfLit);
    paint(c,selfLit,uInk,line(d,uFaceLine*.8,px)*(1.-smoothstep(.45,.75,up))*min(1.,uPuff*1.6),0.);
  }
  // eyes
  float es=uEyeSize, sp2=uEyeSpread; int cnt=int(uEyeCount+.5);
  if(cnt==1) drawEye(c,selfLit,f,vec2(0.,uEyeY),es,1.,px,skin);
  else {
    float sd=f.x<0.?-1.:1.;
    drawEye(c,selfLit,f,vec2(sd*sp2,uEyeY),es,sd,px,skin);
    if(cnt==3) drawEye(c,selfLit,f,vec2(0.,uEyeY+es*2.15),es*.72,1.,px,skin);
  }
  // brows: only show up with feelings
  if(abs(uBrow)>.02){
    float sd=f.x<0.?-1.:1.;
    vec2 q=vec2(abs(f.x)-(cnt==1?es*.5:sp2)-es*.05, f.y-uEyeY-es*(ey*1.32+uBrowUp*1.4));
    q.y-=uBrowTilt*q.x;
    float d=length(vec2(max(abs(q.x)-es*.42,0.),q.y+q.x*q.x*1.2));
    paint(c,selfLit,uInk,fill(d-uFaceLine*1.05,px)*abs(uBrow),0.);
  }
  // nose
  int nk=int(uNoseKind+.5);
  if(nk>0){
    vec2 q=(f-vec2(0.,uNoseY))/uNoseSize;
    float d;
    if(nk==1) d=length(q*vec2(1.,1.25))-.8;
    else if(nk==2){
      vec2 g=vec2(abs(q.x),-q.y);
      d=max(g.x*.8+g.y*.62-.62, -g.y-.45);
      d-=.12;
    } else d=sdHeart(vec2(q.x,q.y)*.62)/.62;
    paint(c,selfLit,uNoseColor,fill(d,px/uNoseSize),0.);
    paint(c,selfLit,vec3(1.),fill(length(q-vec2(-.25,.3))-.18,px/uNoseSize)*.7,0.);
  }
  // mouth
  int mk=int(uMouthKind+.5);
  float open=uMouthOpen, w=uMouthWidth;
  vec2 q=vec2(f.x,f.y-uMouthY);
  float lw=uFaceLine*.82;
  if(mk==2){ // beak
    q-=vec2(uYaw*.07,uPitch*.05); float sc=w*1.15; float hw=sc*(1.-smoothstep(0.,1.,abs(q.y)/(sc*.95))); 
    float gap=open*.16;
    float top=max(abs(q.x)-sc*sqrt(max(0.,1.-max(q.y,0.)/(sc*.72))), max(-q.y,q.y-sc*.7)), y2=q.y+gap;
    float bot=max(abs(q.x)-sc*.8*sqrt(max(0.,1.-max(-y2,0.)/(sc*.6))), max(y2,-y2-sc*.55));
    if(open>.03) paint(c,selfLit,uMouthColor,fill(max(abs(q.x)-sc*.72,max(q.y,-y2)),px),0.);
    float d=min(top,bot);
    paint(c,selfLit,uNoseColor,fill(d,px),selfLit);
    paint(c,selfLit,uInk,line(d,lw*.8,px),0.);
    paint(c,selfLit,vec3(1.),fill(length((q-vec2(-sc*.3,sc*.3))*vec2(1.,1.6))-sc*.14,px)*.6,0.);
    return;
    }
  if(uPout>.5){ // pushed out: a small bent-down lip, whatever mouth it has
    float pw=max(.1,w*.55);
    float x=clamp(q.x/pw,-1.,1.);
    float d=length(vec2(max(abs(q.x)-pw,0.),q.y-(.052*(1.-x*x)-.028)));
    paint(c,selfLit,uInk,fill(d-lw*1.25,px),0.);
    float lip=length((q-vec2(0.,-.055))/vec2(pw*.62,.03))-1.;
    paint(c,selfLit,mix(uCheekColor,uMouthColor,.25),fill(lip*.03,px)*.75,selfLit);
    return;
    }
  float xn=clamp(q.x/w,-1.,1.), cv=uMouthCurve, yc;
  if(mk==1){
    float a=abs(xn)*2.-1.;
    yc=cv*w*.5*(a*a-.62)*1.;
  } else if(mk==5) yc=.016*sin(xn*5.2)+cv*w*.3*(xn*xn-.5);
  else yc=cv*w*.62*(xn*xn-.5);
  float slope=(mk==1?cv*.5*4.*(abs(xn)*2.-1.)*.5:cv*1.24*xn);
  float H=open*min(.36,w*1.75); float half_=sqrt(max(0.,1.-xn*xn));
  float yb=yc-H*half_*(mk==4?.9:1.);
  float dl=length(vec2(max(abs(q.x)-w,0.),(q.y-yc)/sqrt(1.+slope*slope)));
  if(open>.03){
    float reg=max(max(q.y-yc-H*.12*half_,yb-q.y),abs(q.x)-w);
    paint(c,selfLit,uMouthColor,fill(reg,px),0.);
    float ton=length((q-vec2(0.,yc-H*.98))/vec2(w*.66,H*.52))-1.;
    paint(c,selfLit,vec3(.86,.36,.38),fill(max(reg,ton*.1),px)*step(ton,0.),0.);
    float rl=min(abs(q.y-yc-H*.12*half_),abs(q.y-yb)/sqrt(1.+pow(H*xn/max(half_,.35)/w,2.)));
    paint(c,selfLit,uInk,fill(max(max(rl-lw,abs(q.x)-w-lw*.5),max(q.y-yc-H*.12*half_-lw,yb-lw-q.y)),px),0.);
    }
  else paint(c,selfLit,uInk,fill(dl-lw,px),0.);
  if(uTeeth>.5){
    float t=uTeeth<1.5? max(abs(abs(q.x)-w*.52)*2.1+(yc-q.y)-.1, q.y-yc) : max(max(abs(abs(q.x)-.033)-.03,q.y-yc),yc-.085-q.y);
    paint(c,selfLit,vec3(1.,.985,.94),fill(t,px),0.);
    paint(c,selfLit,uInk,line(t,lw*.55,px)*step(q.y,yc+lw),0.);
  }
}
`;
