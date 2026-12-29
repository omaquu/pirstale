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
import {mounted51} from './horse51.mjs';
import {fly63} from './dragon63.mjs';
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
// Hoof centres of the separate saddle paintings, in the composited frame.
const paintedFeet = [
  [.17,.39,.66,.85],[.18,.42,.55,.80],[.43,.43,.57,.57],[.20,.45,.58,.82],
  [.15,.34,.61,.83],[.11,.36,.53,.73],[.42,.42,.60,.60],[.27,.47,.64,.89],
];
const fragmentShader = `
varying vec2 v;
uniform sampler2D skin, mantle;
uniform bool hasMantle;
uniform vec4 anchors;
uniform float beat,amount,clock,wind,dir,lift,hoofStart;
void main(){
 vec2 p=v*1.24-.12;
 float side=cos(dir*.78539816), front=sin(dir*.78539816);
 float leg=smoothstep(hoofStart,1.,p.y);
 float turn=abs(side);
 float cape=(1.-smoothstep(.025,.19,abs(p.y-.406)))*smoothstep(.015,.39,(.5-p.x)*side);
 p.y+=lift*(1.-leg);
 if(!hasMantle)p.y+=wind*.013*cape*sin(4.5*clock+9.*p.x);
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
 if(hasMantle && p.y>.32 && p.y<.74){
   float freeEdge=smoothstep(.47,.68,p.y);
   float wave=clock*3.9-16.*p.y+beat*.4;
   float gust=.24+.37*clamp(abs(wind),0.,1.)+.46*amount;
   vec2 q=p+freeEdge*gust*vec2(.055*sin(wave)+.011*cos(wave*2.+7.*p.x),.02*cos(wave+10.*p.x));
   vec4 cloth=texture2D(mantle,q);
   cloth.rgb*=1.+.12*freeEdge*sin(wave+23.*p.x);
   float a=cloth.a+gl_FragColor.a*(1.-cloth.a);
   gl_FragColor=vec4(mix(gl_FragColor.rgb,cloth.rgb,cloth.a/max(a,.0001)),a);
 }
}`;
let painter;
function makePainter() {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: false });
  const canvas = renderer.domElement,
    scene = new Scene(),
    camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const cache = new Map(),
    uniforms = Object.fromEntries(
      ['skin', 'anchors', 'beat', 'amount', 'clock', 'wind', 'dir', 'lift', 'hoofStart'].map((k) => [k, { value: 0 }]),
    );
  uniforms.anchors.value = new Vector4();
  uniforms.hasMantle={value:false};uniforms.mantle={value:null};
  const material = new ShaderMaterial({
    uniforms,
    fragmentShader,
    vertexShader: `varying vec2 v;void main(){v=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}`,
  });
  scene.add(new Mesh(new PlaneGeometry(2, 2), material));
  renderer.setSize(384, 384, false);
  function texture(im){
    let tex = cache.get(im);
    if (!tex) {
      tex = new Texture(im);
      tex.flipY = false;
      tex.magFilter = LinearFilter;
      tex.minFilter = LinearMipmapLinearFilter;
      tex.needsUpdate = true;
      if (cache.size>=24) {
        const oldest=cache.keys().next().value;
        cache.get(oldest).dispose();
        cache.delete(oldest);
      }
      cache.set(im, tex);
    }
    return tex;
  }
  return (c, im, h, time, motion, wind, dir) => {
    uniforms.skin.value = texture(im.under67??im);
    uniforms.hasMantle.value = !!im.cape67;
    uniforms.mantle.value = im.cape67 ? texture(im.cape67) : uniforms.skin.value;
    uniforms.anchors.value.fromArray((im.steed64 ? paintedFeet : feet)[dir]);
    // Keep the new stirrups rigid with the saddle; only bend below the soles.
    uniforms.hoofStart.value = im.steed64 ? 146/192 : .706;
    uniforms.dir.value = dir;
    uniforms.beat.value = (motion?.phase || 0) * Math.PI * 2 * 1.3;
    uniforms.amount.value = motion ? (motion.weight ?? 1) : 0;
    uniforms.clock.value = time;
    uniforms.wind.value = wind;
    const amount = uniforms.amount.value;
    uniforms.lift.value = .006*Math.sin(2*time)*(1-amount) + amount*.013*(1-Math.cos(2*uniforms.beat.value));
    renderer.render(scene, camera);
    const w = (h * im.width) / im.height;
    c.drawImage(canvas, -0.62 * w, -1.12 * h, 1.24 * w, 1.24 * h);
    return uniforms.lift.value;
  };
}
export function horse(c, im, h, time, motion, wind, dir, sun, owner, people, flag51, hour, dragon=false) {
  mounted51(c, im, h, time, wind, dir, sun, owner, people, flag51, (pose, size) => {
    if(dragon)return fly63(pose, im, size, time, dir);
    // Stationary patrols need no separate gait draw or GPU context switch.
    if (owner !== 'player') {
      const w = size * im.width / im.height;
      pose.drawImage(im, -w/2, -size, w, size);
      return 0;
    }
    painter ??= makePainter();
    return painter(pose, im, size, time, motion, wind, dir);
  },hour);
}
