// The "camera": scene -> depth of field -> bloom -> grade. Written by hand to stay small and tunable.
import * as THREE from 'three';

const VS = 'varying vec2 v; void main(){ v = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (frag, uniforms) =>
  new THREE.ShaderMaterial({
    vertexShader: VS,
    fragmentShader: 'precision highp float; varying vec2 v;\n' + frag,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
const u = (value) => ({ value });

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.cam = new THREE.Camera();
    this.scene = new THREE.Scene();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(g);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.look = {
      blur: 1,
      focus: 8,
      range: 1.6,
      maxBlur: 15,
      bloom: 0.5,
      exposure: 1,
      warmth: 0.0,
      saturation: 1.06,
      vignette: 0.25,
      grain: 0.012,
    };
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.main = rt({ depthBuffer: true, samples: 4 });
    this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.half = rt();
    this.dof = rt();
    this.mips = [0, 1, 2, 3, 4].map(() => rt());
    this.ups = [0, 1, 2, 3].map(() => rt());
    this.mHalf = pass(
      /* glsl */ `uniform sampler2D tC, tD; uniform vec2 px; uniform float near, far, focus, range, blur;
      float dep(vec2 p){ float z=texture2D(tD,p).x*2.-1.; return 2.*near*far/(far+near-z*(far-near)); }
      void main(){ vec3 c=vec3(0.); float w=0., s=0.; 
        for(int i=0;i<4;i++){
          vec2 p=v+px*(vec2(float(i&1),float(i>>1))-.5);
          vec3 t=min(texture2D(tC,p).rgb,vec3(14.));
          float k=1./(1.+max(t.r,max(t.g,t.b)));
          c+=t*k;
          w+=k;
          float d=dep(p);
          float e=d-focus;
          float a=sign(e)*max(0.,abs(e)-range)/d*2.6*blur;
          s=(i==0||a<s)?a:s;
        }
        gl_FragColor=vec4(c/w, clamp(s,-1.,1.)); }`,
      {
        tC: u(null),
        tD: u(null),
        px: u(new THREE.Vector2()),
        near: u(0.1),
        far: u(100),
        focus: u(8),
        range: u(1),
        blur: u(1),
      },
    );
    // Gather blur (after D. Gustafsson): a spiral of taps; a tap only counts if its own blur disc reaches us,
    // and things behind may not smear over something sharp in front of them.
    this.mDof = pass(
      /* glsl */ `uniform sampler2D tH; uniform vec2 px; uniform float maxR;
      void main(){
        vec4 c=texture2D(tH,v);
        float cs=abs(c.a)*maxR, n=0.;
        vec3 sum=c.rgb;
        float tot=1., rad=.9, ang=0.;
        for(int i=0;i<90;i++){
          if(rad>maxR) break;
          ang+=2.39996;
          vec4 s=texture2D(tH, v+vec2(cos(ang),sin(ang))*px*rad);
          float sz=abs(s.a)*maxR;
          if(s.a>c.a) sz=clamp(sz,0.,cs*2.);
          float m=smoothstep(rad-.5,rad+.5,sz);
          if(s.a<c.a-.04) n+=m;
          sum+=mix(sum/tot,s.rgb,m);
          tot+=1.;
          rad+=.95/rad*1.35;
        }
        gl_FragColor=vec4(sum/tot, max(smoothstep(.25,1.6,cs), clamp(n/tot*2.4,0.,1.))); }`,
      { tH: u(null), px: u(new THREE.Vector2()), maxR: u(15) },
    );
    this.mDown = pass(
      /* glsl */ `uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 c=vec3(0.); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ float w=(2.-abs(float(i)))*(2.-abs(float(j)))/16.; c+=min(texture2D(t,v+vec2(i,j)*px).rgb,vec3(9.))*w; } if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.95,1.7,l); } gl_FragColor=vec4(c,1.); }`,
      { t: u(null), px: u(new THREE.Vector2()), first: u(0) },
    );
    this.mUp = pass(
      /* glsl */ `uniform sampler2D t, b; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ float w=(2.-abs(float(i)))*(2.-abs(float(j)))/16.; c+=texture2D(t,v+vec2(i,j)*px).rgb*w; } gl_FragColor=vec4(c+texture2D(b,v).rgb,1.); }`,
      { t: u(null), b: u(null), px: u(new THREE.Vector2()) },
    );
    this.mOut = pass(
      /* glsl */ `uniform sampler2D tC, tB, tG; uniform vec2 px; uniform float dofOn, bloom, exposure, warmth, saturation, vignette, grain, time;
      vec3 tone(vec3 c){
        float s=.76, d=.15;
        float x=min(c.r,min(c.g,c.b)), o=x<.08? x-6.25*x*x : .04;
        c-=o;
        float p=max(c.r,max(c.g,c.b));
        if(p<s) return c+o*0.;
        float dd=1.-s, np=1.-dd*dd/(p+dd-s);
        c*=np/p;
        float g=1.-1./(d*(p-np)+1.);
        return mix(c,vec3(np),g);
      }
      void main(){
        vec3 c=texture2D(tC,v).rgb;
        if(dofOn>.5){
          vec4 b=vec4(0.);
          for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++) b+=texture2D(tB,v+vec2(i,j)*px)*(2.-abs(float(i)))*(2.-abs(float(j)))/16.;
          c=mix(c,b.rgb,b.a);
        }
        c+=texture2D(tG,v).rgb*bloom*.22; c*=exposure*vec3(1.+warmth*.10,1.+warmth*.01,1.-warmth*.12);
        float l=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(0.),mix(vec3(l),c,saturation)); c+=.012; c=tone(c);
        vec2 q=v-.5;
        c*=1.-vignette*smoothstep(.12,.62,dot(q,q)*1.5);
        c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
        c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*grain; gl_FragColor=vec4(c,1.); }`,
      {
        tC: u(null),
        tB: u(null),
        tG: u(null),
        px: u(new THREE.Vector2()),
        dofOn: u(1),
        bloom: u(0.5),
        exposure: u(1),
        warmth: u(0),
        saturation: u(1),
        vignette: u(0.2),
        grain: u(0.01),
        time: u(0),
      },
    );
  }
  setSize(w, h) {
    if (this.w === w && this.h === h) return;
    this.w = w;
    this.h = h;
    const s = (t, k) => t.setSize(Math.max(2, Math.ceil(w / k)), Math.max(2, Math.ceil(h / k)));
    s(this.main, 1);
    s(this.half, 2);
    s(this.dof, 2);
    this.mips.forEach((m, i) => s(m, 4 << i));
    this.ups.forEach((m, i) => s(m, 4 << i));
  }
  run(mat, target) {
    this.quad.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }
  // after the scene has been drawn into this.main
  finish(camera, dofOn, look = this.look) {
    const r = this.r,
      texel = (t) => new THREE.Vector2(1 / t.width, 1 / t.height);
    r.autoClear = false;
    let m = this.mHalf.uniforms;
    m.tC.value = this.main.texture;
    m.tD.value = this.main.depthTexture;
    m.px.value = texel(this.main);
    m.near.value = camera.near;
    m.far.value = camera.far;
    m.focus.value = look.focus;
    m.range.value = look.range;
    m.blur.value = dofOn ? look.blur : 0;
    this.run(this.mHalf, this.half);
    if (dofOn) {
      m = this.mDof.uniforms;
      m.tH.value = this.half.texture;
      m.px.value = texel(this.half);
      m.maxR.value = Math.min(22, (look.maxBlur * this.h) / 1080);
      this.run(this.mDof, this.dof);
    }
    if (look.bloom > 0) {
      let src = this.half;
      this.mips.forEach((t, i) => {
        m = this.mDown.uniforms;
        m.t.value = src.texture;
        m.px.value = texel(src);
        m.first.value = i ? 0 : 1;
        this.run(this.mDown, t);
        src = t;
      });
      for (let i = this.ups.length - 1; i >= 0; i--) {
        m = this.mUp.uniforms;
        m.t.value = src.texture;
        m.b.value = this.mips[i].texture;
        m.px.value = texel(src);
        this.run(this.mUp, this.ups[i]);
        src = this.ups[i];
      }
    }
    m = this.mOut.uniforms;
    m.tC.value = this.main.texture;
    m.tB.value = this.dof.texture;
    m.tG.value = this.ups[0].texture;
    m.px.value = texel(this.half);
    m.dofOn.value = dofOn ? 1 : 0;
    m.time.value = ((performance.now() / 50) % 61) | 0;
    for (const k of ['bloom', 'exposure', 'warmth', 'saturation', 'vignette', 'grain']) m[k].value = look[k];
    this.run(this.mOut, null);
    r.autoClear = true;
  }
}
