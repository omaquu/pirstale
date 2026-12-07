export function applyMyrskymeriRenderSettings(html, hook) {
  const patch = (anchor, replacement) => { html = hook(html, anchor, replacement) }
  patch('<script src="./myrskymeri-raid.js"></script>',
    '<script src="./myrskymeri-render-settings.js"></script>\n<script src="./myrskymeri-raid.js"></script>')

  // Keep the original depth-sorted Gaussian color pass. A second attachment tracks
  // its blended actor coverage, so the final pass can sample separate pixel grids.
  patch('depthBuffer:!1,stencilBuffer:!1}),g=new Is',
    'count:2,depthBuffer:!1,stencilBuffer:!1}),g=new Is')
  patch('flat out float vRain;',
    'flat out float vRain;\nflat out float vRaidActor;\nuniform int uRaidFirstPad, uRaidTowerBase;')
  patch('vRain = step(uStaticCount, float(idx));', `vRain = step(uStaticCount, float(idx));
  int berthJoint = joint - uRaidFirstPad - 12;
  bool player = berthJoint >= 1 && berthJoint <= 23 && berthJoint % 2 == 1;
  bool boss = joint > 0 && joint < uRaidTowerBase;
  vRaidActor = float(player || boss);`)
  patch('flat in float vRain;\nuniform int uShape;\nuniform float uHardPixel;\nout vec4 outColor;',
    `flat in float vRain;
flat in float vRaidActor;
uniform int uShape;
uniform float uHardPixel;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 raidMask;`)
  patch('outColor = vec4(vColor.rgb * alpha, alpha);',
    'outColor = vec4(vColor.rgb * alpha, alpha);\n  raidMask = vec4(vRaidActor * alpha, 0., 0., alpha);')
  patch('uImage:{value:y.texture}', `uImage:{value:y.texture},
    uRaidMask:{value:y.textures[1]},uRaidActorRes:{value:new ke(640,360)},
    uRaidTableRes:{value:new ke(640,360)},uRaidTableDither:{value:.34},uRaidTableCrease:{value:.38}`)
  patch('vec4 readCell(ivec2 p, ivec2 n) {\n  ivec2 cell = clamp(p, ivec2(0), n - 1) * uSupersample;', `uniform sampler2D uRaidMask;
uniform vec2 uRaidActorRes, uRaidTableRes;
uniform float uRaidTableDither, uRaidTableCrease;
ivec2 raidRaster;
ivec2 raidCenterCell;
bool raidActor(ivec2 cell) {
  vec4 mask = texelFetch(uRaidMask, cell * uSupersample, 0);
  return mask.r > max(.015, mask.a * .5);
}
vec4 readCell(ivec2 p, ivec2 n) {
  ivec2 wanted = clamp(p, ivec2(0), n - 1);
  ivec2 source = ivec2((vec2(wanted) + .5) * vec2(raidRaster) / vec2(n));
  if (all(equal(wanted, ivec2(uv * vec2(n)))) && raidActor(source) != raidActor(raidCenterCell)) {
    source = raidCenterCell;
  }
  ivec2 cell = source * uSupersample;`)
  patch('ivec2 size = textureSize(uImage, 0) / uSupersample;', `raidRaster = textureSize(uImage, 0) / uSupersample;
  raidCenterCell = clamp(ivec2(uv * vec2(raidRaster)), ivec2(0), raidRaster - 1);
  bool actor = raidActor(raidCenterCell);
  ivec2 size = ivec2(actor ? uRaidActorRes : uRaidTableRes);
  float creaseStrength = actor ? uCreaseStrength : uRaidTableCrease;
  float dither = actor ? uDither : uRaidTableDither;`)
  patch('max(uOutlineStrength, uCreaseStrength) > 0.0', 'max(uOutlineStrength, creaseStrength) > 0.0')
  patch('crease * uCreaseStrength', 'crease * creaseStrength')
  patch('pow(clamp(uDither, 0.0, 1.0), mix(1.0, 0.68, uDitherContrast))',
    'pow(clamp(dither, 0.0, 1.0), mix(1.0, 0.68, uDitherContrast))')
  // The archived rig allocates the dragon joints first. Ur starts the tower's
  // collapse joints, and the card pads, raft hulls and player rigs follow.
  patch('function ce(){let N=i.clientWidth', `r.uniforms.uRaidFirstPad={value:s.tableActors[0]-13};
r.uniforms.uRaidTowerBase={value:Ur};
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
  C.checked=settings.cinematicCamera;
  ye=fe=!0;
});
function ce(){let N=i.clientWidth`)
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
