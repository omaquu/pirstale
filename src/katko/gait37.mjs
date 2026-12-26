import {
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Texture,
  Vector4,
  LinearFilter,
  LinearMipmapLinearFilter,
} from 'three';
// One continuous inverse skin deformation, not independently translated strips.
// Local foot centres correspond to the existing eight ride images in each livery.
const feet = [
  [0.16, 0.46, 0.61, 0.9],
  [0.35, 0.58, 0.79, 0.87],
  [0.49, 0.49, 0.6, 0.6],
  [0.13, 0.21, 0.42, 0.65],
  [0.1, 0.39, 0.54, 0.84],
  [0.14, 0.42, 0.67, 0.67],
  [0.42, 0.42, 0.6, 0.6],
  [0.33, 0.33, 0.58, 0.86],
];
const fragmentShader = `
varying vec2 v;
uniform sampler2D skin;
uniform vec4 anchors;
uniform float beat,amount,clock,wind,dir;
void main(){
 vec2 p=v*1.24-.12;
 float side=cos(dir*.78539816), front=sin(dir*.78539816);
 float lift=.006*sin(2.*clock)*(1.-amount)+amount*(.013-.013*cos(beat*2.));
 float leg=smoothstep(.706,1.,p.y);
 float turn=abs(side),pole=dir>=3.&&dir<=6.?-1.:1.;
 float edge=smoothstep(.02,.36,(p.x-.5)*pole);
 float flag=(1.-smoothstep(.15,.23,p.y))*edge;
 float cape=(1.-smoothstep(.025,.19,abs(p.y-.406)))*smoothstep(.015,.39,(.5-p.x)*side);
 p.y+=lift*(1.-leg)+wind*(.017*flag*sin(6.*clock+11.*p.x)+.013*cape*sin(4.5*clock+9.*p.x));
 float sum=.00001;vec2 shift=vec2(0.);
 for(int i=0;i<4;i++){
   float diff=(p.x-anchors[i])/(.046+.047*turn);
   float w=exp(-diff*diff);
   float angle=beat+(i<2?0.:1.57)+float(i%2)*3.14159;
   if(turn<.1) angle=beat+(i<2?0.:3.14159);
   float swing=sin(angle);float bend=max(0.,cos(angle));
   shift+=w*vec2(side*swing*.063,front*swing*.031-bend*.045);
   sum+=w;
 }
 p-=shift/sum*leg*amount;
 if(any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.)))) discard;
 gl_FragColor=texture2D(skin,p);
}`;
let painter;
function makePainter() {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: false });
  const canvas = renderer.domElement,
    scene = new Scene(),
    camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const cache = new WeakMap(),
    uniforms = Object.fromEntries(
      ['skin', 'anchors', 'beat', 'amount', 'clock', 'wind', 'dir'].map((k) => [k, { value: 0 }]),
    );
  uniforms.anchors.value = new Vector4();
  const material = new ShaderMaterial({
    uniforms,
    fragmentShader,
    vertexShader: `varying vec2 v;void main(){v=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}`,
  });
  scene.add(new Mesh(new PlaneGeometry(2, 2), material));
  renderer.setSize(384, 384, false);
  return (c, im, h, time, motion, wind, dir) => {
    let tex = cache.get(im);
    if (!tex) {
      tex = new Texture(im);
      tex.flipY = false;
      tex.magFilter = LinearFilter;
      tex.minFilter = LinearMipmapLinearFilter;
      tex.needsUpdate = true;
      cache.set(im, tex);
    }
    uniforms.skin.value = tex;
    uniforms.anchors.value.fromArray(feet[dir]);
    uniforms.dir.value = dir;
    uniforms.beat.value = (motion?.phase || 0) * Math.PI * 2 * 1.3;
    uniforms.amount.value = motion ? (motion.weight ?? 1) : 0;
    uniforms.clock.value = time;
    uniforms.wind.value = wind;
    renderer.render(scene, camera);
    const w = (h * im.width) / im.height;
    c.drawImage(canvas, -0.62 * w, -1.12 * h, 1.24 * w, 1.24 * h);
  };
}
export function horse(...args) {
  painter ??= makePainter();
  painter(...args);
}
