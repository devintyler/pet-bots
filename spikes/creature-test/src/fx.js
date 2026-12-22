// Little drawn symbols: hearts, notes, tears, dust, Zs. One instanced draw call, same inked look.
import * as THREE from 'three';
const KINDS = ['puff', 'heart', 'star', 'tear', 'z', 'note', 'bang', 'ask', 'sweat', 'steam', 'mote', 'crumb'];
const COL = {
  puff: [1, 0.97, 0.9],
  heart: [0.95, 0.24, 0.32],
  star: [1, 0.8, 0.28],
  tear: [0.45, 0.78, 1],
  z: [0.55, 0.62, 0.95],
  note: [0.32, 0.3, 0.62],
  bang: [0.98, 0.42, 0.22],
  ask: [0.25, 0.55, 0.85],
  sweat: [0.55, 0.85, 1],
  steam: [1, 1, 1],
  mote: [1, 0.85, 0.5],
  crumb: [0.85, 0.6, 0.35],
};
const MAX = 220;
export class Fx {
  constructor() {
    this.list = [];
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    this.c = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    g.setAttribute('iA', this.a);
    g.setAttribute('iB', this.b);
    g.setAttribute('iC', this.c);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `attribute vec4 iA, iB; attribute vec3 iC; varying vec2 q; varying vec4 vB; varying vec3 vC;
      void main(){ q=position.xy*1.25; vB=iB; vC=iC; float c=cos(iB.z), s=sin(iB.z); vec2 p=mat2(c,s,-s,c)*(position.xy*1.25)*iA.w; vec4 mv=modelViewMatrix*vec4(iA.xyz,1.); mv.xy+=p; gl_Position=projectionMatrix*mv; }`,
        fragmentShader: /* glsl */ `varying vec2 q; varying vec4 vB; varying vec3 vC;
      float seg(vec2 p, vec2 a, vec2 b){ p-=a; b-=a; return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.)); }
      float heart(vec2 p){
        p.x=abs(p.x);
        p.y+=.55;
        if(p.y+p.x>1.) return sqrt(dot(p-vec2(.25,.75),p-vec2(.25,.75)))-.3535;
        vec2 a=p-vec2(0.,1.), b=p-.5*max(p.x+p.y,0.);
        return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y);
      }
      void main(){ int k=int(vB.x+.5); float d; bool inked=true; vec2 p=q;
        if(k==0||k==9) {
          d=min(length(p+vec2(.25,.1))-.55,min(length(p-vec2(.35,.0))-.45,length(p-vec2(.0,.3))-.4));
        }
        else if(k==1) d=(heart(p*.62))/.62;
        else if(k==2){
          vec2 e=abs(p);
          d=(e.x*e.y*7.+max(e.x,e.y)-.85)*.4;
        }
        else if(k==3||k==8){
          float w=.52*smoothstep(1.,-.35,p.y);
          d=p.y>-.3? (abs(p.x)-w)*.75 : length(p+vec2(0.,.3))-.52;
          if(p.y>.95) d=.3;
        }
        else if(k==4) d=min(seg(p,vec2(-.5,.6),vec2(.5,.6)),min(seg(p,vec2(.5,.6),vec2(-.5,-.6)),seg(p,vec2(-.5,-.6),vec2(.5,-.6))))-.17;
        else if(k==5) d=min(length((p+vec2(.25,.55))*vec2(.85,1.1))-.27,min(seg(p,vec2(.02,-.5),vec2(.02,.7))-.08,seg(p,vec2(.02,.7),vec2(.5,.4))-.12));
        else if(k==6) d=min(seg(p,vec2(.05,.75),vec2(0.,-.1))-.2,length(p+vec2(0.,.68))-.21);
        else if(k==7){
          vec2 e=p-vec2(0.,.35);
          float r=abs(length(e)-.36)-.14;
          if(e.x<.0&&e.y<.0) r=.5;
          d=min(r,min(seg(p,vec2(.0,.0),vec2(0.,-.2))-.14,length(p+vec2(0.,.68))-.19));
        }
        else { d=length(p)-.5; }
        float w=fwidth(p.x)*1.1;
        float a=1.-smoothstep(-w,w,d-(k==10?0.:.13));
        float in_=1.-smoothstep(-w,w,d);
        vec3 ink=vC*.22+vec3(.0,.01,.05);
        vec3 c=mix(ink,vC*(1.05+.2*smoothstep(-.4,.8,p.y)),in_);
        if(k==0||k==9||k==11){
          c=mix(vC*.72,vC,in_);
        }
        if(k==3||k==8) c=mix(c,vec3(1.),1.-smoothstep(.1,.16,length(p-vec2(-.15,-.3))));
        if(k==10){
          c=vC*3.;
          a=exp(-dot(p,p)*5.);
        }
        a*=vB.y; if(a<.01) discard; gl_FragColor=vec4(c,a); }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }
  emit(kind, p, o = {}) {
    if (this.list.length >= MAX) this.list.shift();
    this.list.push({
      k: KINDS.indexOf(kind),
      kind,
      x: p.x,
      y: p.y,
      z: (p.z || 0) + 0.06,
      vx: o.vx || 0,
      vy: o.vy || 0,
      g: o.g || 0,
      size: o.size || 0.08,
      life: o.life || 1.2,
      t: -(o.delay || 0),
      floor: o.floor,
      spin: (Math.random() - 0.5) * (kind === 'puff' ? 3 : 0.5),
      rot: kind === 'puff' ? Math.random() * 6 : (Math.random() - 0.5) * 0.3,
      c: o.color || COL[kind],
    });
  }
  update(dt) {
    let n = 0;
    this.list = this.list.filter((p) => p.t < p.life);
    for (const p of this.list) {
      p.t += dt;
      if (p.t < 0) continue;
      const u = Math.min(1, p.t / p.life); // the last step can overshoot; past 1 the opacity is not a number, drawn as black
      p.vy -= p.g * dt;
      if (!p.g) {
        p.vx *= 1 - 2.2 * dt;
        p.vy *= 1 - 1.6 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      if (p.floor !== undefined && p.y < p.floor + 0.02) {
        p.y = p.floor + 0.02;
        p.t = p.life;
        for (let i = 0; i < 3; i++)
          this.emit('sweat', p, { vx: (i - 1) * 0.35, vy: 0.4, g: 3, size: 0.018, life: 0.35 });
      }
      const pop = u < 0.12 ? 1.25 * Math.sin((u / 0.12) * 1.9) : 1,
        puff = p.kind === 'puff' || p.kind === 'steam',
        s = p.size * (puff ? 0.5 + 1.1 * Math.sqrt(u) : pop),
        a = puff ? 0.85 * (1 - u) ** 1.2 : u > 0.75 ? (1 - u) * 4 : 1;
      this.a.setXYZW(
        n,
        p.x + (p.kind === 'z' || p.kind === 'heart' || p.kind === 'note' ? Math.sin(p.t * 4) * 0.03 : 0),
        p.y,
        p.z,
        s,
      );
      this.b.setXYZW(n, p.k, a, p.rot, u);
      this.c.setXYZ(n, ...p.c);
      n++;
      if (n >= MAX) break;
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
}
