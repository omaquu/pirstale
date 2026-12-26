import { ShaderMaterial } from 'three'

// Adapted from Kuunruukki idolView.mjs. Deform centres, covariance axes and
// normals together. Both raid camera types use the actual actor FBO height.
const skin = /* glsl */ `
attribute vec4 packedSkin;
uniform mat4 joints[32];
mat4 skinMatrix() {
  float w = dot(packedSkin.zw,vec2(1.,256.))/65535.;
  return joints[int(packedSkin.x)]*w+joints[int(packedSkin.y)]*(1.-w);
}`

const vertexShader = /* glsl */ `
${skin}
attribute vec4 paint, q;
attribute vec3 radius;
uniform float height, hit, frost, venom;
varying vec4 ink;
varying vec3 ellipse;
void main() {
  mat4 m=modelViewMatrix*skinMatrix();
  gl_Position=projectionMatrix*m*vec4(position,1.);
  float px=.5*height*projectionMatrix[1][1]/max(.001,gl_Position.w);
  vec4 a=normalize(q);
  vec3 s=exp(radius/24.-12.)*px*1.12;
  mat3 R=mat3(1.);
  for(int j=0;j<3;j++) {
    vec3 b=R[j];
    b+=2.*cross(a.xyz,cross(a.xyz,b)+a.w*b);
    R[j]=mat3(m)*b*s[j];
  }
  mat3 M=R*transpose(R);
  float X=M[0].x+.091,Y=M[1].y+.091,Z=M[0].y;
  float extent=clamp(5.*sqrt(max(X,Y)+abs(Z)),2.,112.);
  gl_PointSize=extent;
  ellipse=vec3(Y,X,2.*Z)*extent*extent/max(X*Y-Z*Z,.00001);
  mat3 d=mat3(m);
  vec3 n=(abs(determinant(d))>.00001?transpose(inverse(d)):d)*normal;
  n/=max(.001,length(n));
  float light=.52+.48*dot(n,normalize(vec3(-.6,.7,.5)));
  float rim=1.-clamp(abs(n.z),0.,1.);
  vec3 col=paint.rgb*(.84+.29*light)+.046*rim*rim*rim*vec3(.69,.84,1.);
  col=col*(.95+.19*light)+vec3(.17,.142,.08)*rim*rim*max(0.,n.y-n.x*.5)+vec3(.37,.19,.09)*hit;
  col=mix(col,vec3(.45,.88,.36),venom*.35);
  col=mix(col,vec3(.55,.84,1.),frost*.55);
  ink=vec4(pow(col,vec3(2.2)),paint.a);
}`

// ArenaArtLayer is a single-sample, linear, depth-writing target rather than
// the multisampled alpha-to-coverage buffer in the original viewer.
const fragmentShader = /* glsl */ `
varying vec4 ink;
varying vec3 ellipse;
void main() {
  vec2 p=gl_PointCoord-.5;
  float r=dot(ellipse,vec3(p*p,p.x*p.y));
  if(exp(-.5*r)*ink.a<.14) discard;
  gl_FragColor=vec4(ink.rgb,1.);
}`

export function makeMaterials() {
  const joints = { value: new Float32Array(32 * 16) }
  const body = new ShaderMaterial({ vertexShader, fragmentShader, uniforms: {
    joints, height: { value: 1 }, hit: { value: 0 }, frost: { value: 0 }, venom: { value: 0 },
  } })
  const depth = new ShaderMaterial({ uniforms: { joints }, vertexShader: /* glsl */ `
    ${skin}
    void main() {
      gl_Position=projectionMatrix*modelViewMatrix*skinMatrix()*vec4(position,1.);
      gl_PointSize=3.5;
    }`, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' })
  return { joints, body, depth }
}
