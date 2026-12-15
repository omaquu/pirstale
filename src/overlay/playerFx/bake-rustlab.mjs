// Offline only. See docs/pelaaja-vfx.md. No Rust binaries or third-party scripts.
// Samples Rust Lab WGSL; noise generator adapted from sfxlab/src/render.rs.
// Copyright (c) 2026 octopus7, MIT, see rustlab.LICENSE.txt.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { clips } from './catalog.ts'

const { chromium } = createRequire(resolve('package.json'))('playwright-core')
const read = file => readFileSync(resolve(process.argv[2], file), 'utf8').replaceAll('\r', '')
const license = read('LICENSE')
const lib = name => read(`sfxlab/src/${name}.wgsl`)
const shader = [lib('common').replace(/fn studio[^}]+}/, 'fn studio(rd: vec3f) -> vec3f { return vec3f(0); }'),
  lib('light').replace(/fn fxFloor[^]*$/, 'fn fxFloor(o:vec3f,d:vec3f,l:vec3f,r:f32)->vec3f{return vec3f(0);}'),
  lib('screen').replace('pixel.xy -', 'fract(pixel.xy/frame.size)*frame.size -')
    .replace('effect(origin, ray, frame.time)', `expose(effect(origin, ray, frame.time +
      (floor(pixel.x/frame.size.x)+4.0*floor(pixel.y/frame.size.y))*frame.step),p)`)
    .replace('pitch: f32,', 'pitch: f32, step: f32,') ,
  `fn expose(rgb:vec3f,p:vec2f)->vec3f {
    let edge=1.0-smoothstep(0.39,0.492,max(abs(p.x),abs(p.y)));
    return pow(1.0-exp(-max(rgb,vec3f(0))*1.65*edge),vec3f(1.0/2.2));
  }`].join('\n')
const browser = await chromium.launch({ channel:'chrome' })
try {
  const page = await browser.newPage()
  await page.route('http://localhost/**', route => route.fulfill({ contentType:'text/html', body:'<!doctype html>' }))
  await page.goto('http://localhost/')
  page.on('console', message => console.log(message.text()))
  const sources = clips.map(id => read(`sfxlab/effects/${id}/effect.wgsl`))
  const encoded = await page.evaluate(async ({ clips, sources, shader }) => {
    const device = await (await navigator.gpu.requestAdapter()).requestDevice()
    const {queue} = device
    const canvas = document.createElement('canvas'), atlas = document.createElement('canvas')
    canvas.width = canvas.height = 384
    atlas.width = atlas.height = 6 * canvas.width
    const pixels = atlas.getContext('2d', {alpha:false})
    const ctx = canvas.getContext('webgpu'), format = navigator.gpu.getPreferredCanvasFormat()
    ctx.configure({device,format})
    const noise = device.createTexture({size:[64,64,64], dimension:'3d', format:'r8unorm',
      usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING})
    let seed = 0x12ce45d7
    const grid = Uint8Array.from({length:64**3}, () => {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5
      return seed >>> 24
    })
    queue.writeTexture({texture:noise},grid,{bytesPerRow:64,rowsPerImage:64},[64,64,64])
    const sampler = device.createSampler({addressModeU:'repeat',addressModeV:'repeat',addressModeW:'repeat',minFilter:'linear',magFilter:'linear'})
    const uniform = device.createBuffer({size:32, usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
    const layout = device.createBindGroupLayout({entries:[
      {binding:0,visibility:GPUShaderStage.FRAGMENT,buffer:{}},
      {binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{viewDimension:'3d'}},
      {binding:2,visibility:GPUShaderStage.FRAGMENT,sampler:{}},
    ]})
    const bindings = device.createBindGroup({layout, entries:[{binding:0,resource:{buffer:uniform}},
      {binding:1,resource:noise.createView()},{binding:2,resource:sampler}]})
    const timing = {
      'flashover':[.02,1.25], 'frost-nova':[.64,1.42], 'kilonova':[2.45,1.55],
      'renewal-nova':[1.19,1.82], 'catalyst-flare':[.13,1.2], 'thunderhead':[.27,1.28],
    }
    for (const [i,id] of clips.entries()) {
      const module = device.createShaderModule({code:shader+'\n'+sources[i]})
      const errors = (await module.getCompilationInfo()).messages.filter(m=>m.type==='error')
      if(errors.length) throw Error(id+': '+errors.map(m=>m.message).join('; '))
      const pipeline = await device.createRenderPipelineAsync({
        layout:device.createPipelineLayout({bindGroupLayouts:[layout]}),vertex:{module,entryPoint:'vs_main'},
        fragment:{module, entryPoint:'fs_main', targets:[{format}]},
      })
      const [start,duration] = timing[id] ?? [.25, i<12 ? .85 : 1.65]
      const pitch = ['fireball','jetstream','glacial-spire'].includes(id) ? .02 : .23
      queue.writeBuffer(uniform,0,new Float32Array([96,96,start,1.8,0,pitch,duration/15,0]))
      const enc = device.createCommandEncoder()
      const pass = enc.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store'}]})
      pass.setPipeline(pipeline); pass.setBindGroup(0,bindings); pass.draw(3); pass.end(); queue.submit([enc.finish()])
      pixels.drawImage(canvas,384*(i%6),384*Math.floor(i/6))
      await queue.onSubmittedWorkDone()
      console.log(id)
    }
    return atlas.toDataURL('image/webp',.94).split(',')[1]
  }, { clips, sources, shader })
  // Preserve the full notice even when Vite fingerprints the sheet for production.
  const webp = Buffer.from(encoded,'base64'), notice = Buffer.from(license)
  const chunk = Buffer.alloc(8 + notice.length + (notice.length & 1))
  chunk.write('LICN'); chunk.writeUInt32LE(notice.length,4); notice.copy(chunk,8)
  webp.writeUInt32LE(webp.length + chunk.length - 8,4)
  writeFileSync(new URL('rustlab.webp',import.meta.url),Buffer.concat([webp,chunk]))
  writeFileSync(new URL('rustlab.LICENSE.txt',import.meta.url),license)
} finally { await browser.close() }
