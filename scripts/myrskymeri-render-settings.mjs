import { foregroundCrtShader } from '../src/overlay/foregroundCrtShader.mjs'
import { foregroundVhsShader } from '../src/overlay/foregroundVhsShader.mjs'
import { rasterLookShader } from '../src/overlay/rasterLookShader.mjs'

const RASTER_MODES = { none: 0, lcd: 1, scanline: 2, halftone: 3, posterize: 4, rgb: 5, iki: 6 }

export function applyMyrskymeriRenderSettings(html, hook) {
  const patch = (anchor, replacement) => { html = hook(html, anchor, replacement) }
  patch('<script src="./myrskymeri-raid.js"></script>',
    '<script src="./myrskymeri-render-settings.js"></script>\n<script src="./myrskymeri-raid.js"></script>')

  // Keep the original depth-sorted Gaussian color pass. A second attachment tracks
  // actor coverage for separate pixel grids and surface coverage for dithering.
  patch('depthBuffer:!1,stencilBuffer:!1}),g=new Is',
    'count:2,depthBuffer:!1,stencilBuffer:!1}),g=new Is')
  patch('flat out float vRain;',
    'flat out float vRain;\nflat out float vRaidActor, vRaidSurface;\nuniform int uRaidFirstPad, uRaidTowerBase;')
  patch('vRain = step(uStaticCount, float(idx));', `vRain = step(uStaticCount, float(idx));
  vRaidSurface = float(vRain < 0.5 && a.w != 6.0);
  int berthJoint = joint - uRaidFirstPad - 12;
  bool player = berthJoint >= 1 && berthJoint <= 23 && berthJoint % 2 == 1;
  bool boss = joint > 0 && joint < uRaidTowerBase;
  vRaidActor = float(player || boss);`)
  patch('flat in float vRain;\nuniform int uShape;\nuniform float uHardPixel;\nout vec4 outColor;',
    `flat in float vRain;
flat in float vRaidActor, vRaidSurface;
uniform int uShape;
uniform float uHardPixel;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 raidMask;`)
  patch('outColor = vec4(vColor.rgb * alpha, alpha);',
    'outColor = vec4(vColor.rgb * alpha, alpha);\n  raidMask = vec4(vRaidActor * alpha, vRaidSurface * alpha, 0., alpha);')
  patch('uImage:{value:y.texture}', `uImage:{value:y.texture},
    uRaidMask:{value:y.textures[1]},uRaidActorRes:{value:new ke(640,360)},
    uRaidTableRes:{value:new ke(640,360)},uRaidTableDither:{value:.34},uRaidTableCrease:{value:.38},
    uRaidCrt:{value:0},uRaidCrtBeam:{value:[0,0,0,0]},uRaidCrtMask:{value:[0,0,0]},
    uRaidVhs:{value:0},uRaidVhsTime:{value:0},uRaidVhsTexelWidth:{value:0},
    uRaidRaster:{value:[0,0,0,0]},uRaidRasterCell:{value:[4,4]}`)
  patch(`vec4 readCell(ivec2 p, ivec2 n) {
  ivec2 cell = clamp(p, ivec2(0), n - 1) * uSupersample;
  vec4 result = texelFetch(uImage, cell, 0);
  if (uSupersample == 2) {
    result += texelFetch(uImage, cell + ivec2(1, 0), 0);
    result += texelFetch(uImage, cell + ivec2(0, 1), 0);
    result += texelFetch(uImage, cell + ivec2(1, 1), 0);
    result *= 0.25;
  }
  return result;
}`, `uniform sampler2D uRaidMask;
uniform vec2 uRaidActorRes, uRaidTableRes;
uniform float uRaidTableDither, uRaidTableCrease;
uniform float uRaidCrt;
uniform vec4 uRaidCrtBeam;
uniform vec3 uRaidCrtMask;
uniform float uRaidVhs, uRaidVhsTime, uRaidVhsTexelWidth;
// Raster styles: table mode and strength, then the characters' mode and strength; cell sizes in device pixels.
uniform vec4 uRaidRaster;
uniform vec2 uRaidRasterCell;
${rasterLookShader}
${foregroundCrtShader}
vec4 sampleVhsSource(vec2 uv) {
  vec4 raw = texture(uImage, uv);
  return vec4(clamp(raw.rgb / max(raw.a, .0001), 0.0, 1.0), raw.a);
}
${foregroundVhsShader}
ivec2 raidRaster;
ivec2 raidCenterCell;
bool raidCenterIsActor;
vec4 raidMaskAt(ivec2 cell) {
  ivec2 texel = cell * uSupersample;
  vec4 mask = texelFetch(uRaidMask, texel, 0);
  if (uSupersample == 2) {
    mask += texelFetch(uRaidMask, texel + ivec2(1, 0), 0);
    mask += texelFetch(uRaidMask, texel + ivec2(0, 1), 0);
    mask += texelFetch(uRaidMask, texel + ivec2(1, 1), 0);
    mask *= 0.25;
  }
  return mask;
}
bool raidActor(vec4 mask) {
  return mask.r > max(.015, mask.a * .5);
}
vec4 readCell(ivec2 p, ivec2 n) {
  ivec2 wanted = clamp(p, ivec2(0), n - 1);
  vec2 stepSize = vec2(raidRaster * uSupersample) / vec2(n);
  vec2 center = (vec2(wanted) + .5) * stepSize;
  ivec2 source = ivec2(center) / uSupersample;
  if (all(equal(wanted, ivec2(uv * vec2(n)))) && any(notEqual(source, raidCenterCell)) && raidActor(raidMaskAt(source)) != raidCenterIsActor) {
    stepSize = vec2(uSupersample);
    center = (vec2(raidCenterCell) + .5) * stepSize;
  }
  if (uSupersample == 1) return texelFetch(uImage, ivec2(center), 0);
  vec2 offset = stepSize * .25;
  return .25 * (
    texelFetch(uImage, ivec2(center - offset), 0) +
    texelFetch(uImage, ivec2(center + vec2(offset.x, -offset.y)), 0) +
    texelFetch(uImage, ivec2(center + vec2(-offset.x, offset.y)), 0) +
    texelFetch(uImage, ivec2(center + offset), 0));
}`)
  patch('ivec2 size = textureSize(uImage, 0) / uSupersample;', `raidRaster = textureSize(uImage, 0) / uSupersample;
  raidCenterCell = clamp(ivec2(uv * vec2(raidRaster)), ivec2(0), raidRaster - 1);
  vec4 raidCenterMask = raidMaskAt(raidCenterCell);
  raidCenterIsActor = raidActor(raidCenterMask);
  ivec2 size = ivec2(raidCenterIsActor ? uRaidActorRes : uRaidTableRes);
  float creaseStrength = raidCenterIsActor ? uCreaseStrength : uRaidTableCrease;
  float dither = raidCenterIsActor ? uDither : uRaidTableDither;`)
  patch(`  vec3 c = unpackColor(center);
  if (uHardPixel < 0.5) {
    vec2 sampleAt = raster - 0.5;
    ivec2 base = ivec2(floor(sampleAt));
    vec2 blend = fract(sampleAt);
    c = mix(mix(fetch(base, size), fetch(base + ivec2(1,0), size), blend.x),
      mix(fetch(base + ivec2(0,1), size), fetch(base + ivec2(1,1), size), blend.x), blend.y);
  }`, `  if (uHardPixel < 0.5) {
    vec2 sampleAt = raster - 0.5;
    ivec2 base = ivec2(floor(sampleAt));
    vec2 blend = fract(sampleAt);
    center = mix(mix(readCell(base, size), readCell(base + ivec2(1,0), size), blend.x),
      mix(readCell(base + ivec2(0,1), size), readCell(base + ivec2(1,1), size), blend.x), blend.y);
  }
  vec3 c = unpackColor(center);`)
  patch('max(uOutlineStrength, uCreaseStrength) > 0.0', 'max(uOutlineStrength, creaseStrength) > 0.0')
  patch('crease * uCreaseStrength', 'crease * creaseStrength')
  patch('  int jump = max(1, size.y / 250);', `  float mode = raidCenterIsActor ? uRaidRaster.z : uRaidRaster.x;
  float strength = raidCenterIsActor ? uRaidRaster.w : uRaidRaster.y;
  float rasterCoverage = raidCenterIsActor ? raidCenterMask.r : raidCenterMask.g;
  strength *= smoothstep(.015, .25, rasterCoverage);
  vec3 original = c;
  int jump = max(1, size.y / 250);`)
  patch(`  c += max(glow - 0.49, 0.0) * 0.24;
  vec2 radial = uv * 2.0 - 1.0;
  c *= 1.0 - 0.19 * smoothstep(0.34, 1.52, dot(radial, radial));
  c = max(c - 0.021, 0.0) * vec3(1.03, 1.01, 1.05) * 1.07;`,
    '  c = ikiRasterGrade(c, glow, uv);')
  patch('pow(clamp(uDither, 0.0, 1.0), mix(1.0, 0.68, uDitherContrast))',
    'pow(clamp(dither, 0.0, 1.0), mix(1.0, 0.68, uDitherContrast)) * min(center.a, raidCenterMask.g)')
  patch(`  float amplitude = mix(0.037, uPaletteMode == 0.0 ? 0.105 : 0.17, uDitherContrast);
  c += ordered * ditherAmount * amplitude;
  if (uPaletteMode < -0.5) {
    c = texture(uPalette, clamp(c, 0.0, 1.0) * (31.0 / 32.0) + (0.5 / 32.0)).rgb;
  } else {
    c = applyPalette(clamp(c, 0.0, 1.0), uPaletteMode);
  }
  if (uDitherContrast > 0.0 && uPaletteMode != 0.0) {
    c += ordered * ditherAmount * 0.018;
  }`, `  original = mix(vec3(dot(original, vec3(.2126,.7152,.0722))), original, uColorGrade.y) * uColorGrade.x;
  original = applyPalette(clamp(original + ordered * dither * min(center.a, raidCenterMask.g) * .037, 0., 1.), uPaletteMode);
  if (usesIkiRaster(mode, strength)) {
    c = clamp(c + ordered * ditherAmount * .17, 0., 1.);
    c = texture(uPalette, c * (31./32.) + .5/32.).rgb;
    c = mix(original, clamp(c + ordered * ditherAmount * .018, 0., 1.), strength);
  } else {
    c = rasterLook(original, mode, strength, raidCenterIsActor ? uRaidRasterCell.y : uRaidRasterCell.x);
  }
  float vhsAmount = uRaidVhs * center.a;
  if (vhsAmount > 0.0) {
    c = pirstaleVhs(clamp(c, 0.0, 1.0), uv, gl_FragCoord.xy, uRaidVhsTexelWidth, uRaidVhsTime, vhsAmount);
  }
  c = pirstaleCrt(clamp(c, 0.0, 1.0), gl_FragCoord.xy, uRaidCrt * center.a, uRaidCrtBeam, uRaidCrtMask);`)
  // The archived rig allocates the dragon joints first. Ur starts the tower's
  // collapse joints, and the card pads, raft hulls and player rigs follow.
  patch('function ce(){let N=i.clientWidth', `r.uniforms.uRaidFirstPad={value:s.tableActors[0]-13};
r.uniforms.uRaidTowerBase={value:Ur};
const raidVhsMotion=matchMedia('(prefers-reduced-motion: reduce)');
myrskymeriRenderSettings.attach(settings=>{
  v.uPaletteMode.value=settings.paletteEnabled?(Hl[settings.palette]??0):0;
  v.uDither.value=settings.dither;
  v.uHardPixel.value=Number(settings.hardPixel);
  v.uSupersample.value=settings.supersample2x?2:1;
  v.uOutlineStrength.value=settings.outline?settings.outlineStrength:0;
  v.uCreaseStrength.value=settings.outline?settings.creaseStrength:0;
  v.uRaidTableDither.value=settings.tableDither?settings.tableDitherStrength:0;
  v.uRaidTableCrease.value=settings.outline?settings.tableCreaseStrength:0;
  r.uniforms.uShape.value=Wl[settings.splatShape]??0;
  $e(r.uniforms.uKeyDirection.value,settings.lightAzimuth,settings.lightElevation);
  r.uniforms.uLightLevels.value.set(settings.keyIntensity,settings.ambientFill,settings.rimIntensity);
  r.uniforms.uLampGain.value.set(settings.beacon,settings.buoyLights);
  v.uColorGrade.value.set(settings.brightness,settings.saturation);
  v.uRaidCrt.value=settings.crtEnabled?settings.crtStrength:0;
  v.uRaidCrtBeam.value[0]=settings.crtScanlineThickness;
  v.uRaidCrtBeam.value[1]=settings.crtBeamSoftness;
  v.uRaidCrtBeam.value[2]=settings.crtBeamIntensity;
  v.uRaidCrtBeam.value[3]=settings.crtBeamTangent;
  v.uRaidCrtMask.value[0]=settings.crtMaskWidth;
  v.uRaidCrtMask.value[1]=settings.crtMaskStrength;
  v.uRaidCrtMask.value[2]=settings.crtGamma;
  v.uRaidVhs.value=settings.vhsEnabled?settings.vhsStrength:0;
  const rasterModes=${JSON.stringify(RASTER_MODES)},ratio=n.getPixelRatio();
  v.uRaidRaster.value[0]=rasterModes[settings.tableRasterStyle]??0;
  v.uRaidRaster.value[1]=settings.tableRasterStrength??.5;
  v.uRaidRaster.value[2]=rasterModes[settings.actorRasterStyle]??0;
  v.uRaidRaster.value[3]=settings.actorRasterStrength??.5;
  v.uRaidRasterCell.value[0]=(settings.tableRasterSize??4)*ratio;
  v.uRaidRasterCell.value[1]=(settings.actorRasterSize??4)*ratio;
  C.checked=settings.cinematicCamera;
  ye=fe=!0;
});
function ce(){let N=i.clientWidth`)
  patch('n.setRenderTarget(y),n.render(h,f),n.setRenderTarget(null),n.render(g,f)',
    'v.uRaidVhsTime.value=raidVhsMotion.matches?0:I,v.uRaidVhsTexelWidth.value=1/Math.max(i.width,1),n.setRenderTarget(y),n.render(h,f),n.setRenderTarget(null),n.render(g,f)')
  patch('let Be=v.uSupersample.value,ut=Math.min(b?448:Le.pixelHeight||360,Math.round(ge*(b?.81:Le.sea?.67:.62))),ot=pe?pe.adaptivePixels&&(Le.bodyEditor||Le.tabletop)?ut:Math.min(1080,ge/pe.pixelSize):Ae?ut:Math.min(ge*Ee,1080),yt=Math.min(1920,Math.round(ot*Me));y.setSize(Math.max(1,yt)*Be,Math.max(1,Math.round(ot))*Be),r.uniforms.uBuffer.value.set(y.width,y.height)',
    `const grids=myrskymeriRenderSettings.raster(N,ge,v.uSupersample.value,n.capabilities.maxTextureSize,Ee);
v.uRaidActorRes.value.set(...grids.actor);
v.uRaidTableRes.value.set(...grids.table);
y.setSize(...grids.target);
r.uniforms.uBuffer.value.set(y.width,y.height)`)
  patch('f.position.set(_.x+Math.sin(E.yaw+mi)*Vn,_.y+Math.sin(E.elevation)*ni,_.z+Math.cos(E.yaw+mi)*Vn)',
    'myrskymeriRenderSettings.position(f,_,E.yaw+mi,E.elevation,ni)')
  patch(',Vn=ni*Math.cos(E.elevation);myrskymeriRenderSettings.position', ';myrskymeriRenderSettings.position')
  return html
}
