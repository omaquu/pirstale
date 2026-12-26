import fs from 'node:fs'
import {build} from 'esbuild'
import {art42, depth42} from '../src/katko/soldier42-art.mjs'
const out='public/katko43',images={},binary=[]
for(const dir of ['art','art/depth'])for(const name of fs.readdirSync(`${out}/${dir}`).sort()){
  if(/\.(webp|png)$/.test(name))images[(dir==='art'?'':'d')+name.split('.')[0]]=`./${dir}/${name}`
  else if(/\.(low|high|bin)$/.test(name))binary.push(name)
}
for(let i=0;i<30;i++){
  if(images[art42(i)])images[i]=images[art42(i)]
  const album=`cards/katko43/${i}.webp`
  if(!images[i] || !fs.existsSync(`public/${album}`))throw Error(`Missing unit print: ${i}`)
  images['album'+i]=`../${album}`
  if(images[depth42(i)])images['d'+i]=images[depth42(i)]
}
const seriesTitle = {
  name: 'series-title',
  setup(ctx) {
    ctx.onLoad({ filter: /pirstale\.mjs$/ }, (args) => {
      const code = fs.readFileSync(args.path, 'utf8');
      const adapted = code.replace(
        /(\w+)\.serial,\s*\1\.total,\s*['"]VALAN PEDOT['"]/g,
        '$1.serial,$1.total,$1.series',
      );
      if (adapted === code) throw Error('Missing series name in card painter');
      return { contents: adapted, loader: 'js' };
    });
  },
};
const usva='cards/nyx/usvavala'
for(const name of fs.readdirSync(`public/${usva}`))if(name.endsWith('.webp'))images[name.slice(0,-5)]=`../${usva}/${name}`
for(const name of fs.readdirSync(`public/${usva}/depth`))if(name.endsWith('.png'))images['d'+name.slice(0,-4)]=`../${usva}/depth/${name}`
for(const kind of ['Beast','Soldier'])images['pack42'+kind]=`../cards/katko43/wrapper${kind}.webp`
const define={RELIEF34:JSON.stringify(fs.readFileSync('src/katko/sources/relief34.bin','base64'))}
await build({entryPoints:['src/katko/play35.mjs'],bundle:true,format:'iife',minify:true,define,
  legalComments:'inline',plugins:[seriesTitle],outfile:`${out}/retki.js`})
for(let i=0;i<30;i++){
  const key=(i<24?'':'soldier42-')+i
  for(const name of [key+'.low',key+'.high',(i<24?'rig42-':'soldier42-')+i+'.bin'])
    if(!binary.includes(name))throw Error('Joukkotiedosto puuttuu: '+name)
}
const boot=async()=>{
  const label=document.getElementById('load')
  if(parent===window){label.textContent='Avaa Kätkö Pirstaleen omasta valikosta.';return}
  try{
    const response=await fetch('./art/people41.low')
    if(!response.ok)throw Error('people41.low')
    const data=new Uint8Array(await response.arrayBuffer())
    let b='';for(let i=0;i<data.length;i+=24576)b+=btoa(String.fromCharCode(...data.subarray(i,i+24576)))
    ART['people41.low']=b
    const js=document.createElement('script');js.src='./retki.js'+location.search
    js.onload=()=>label.remove();js.onerror=()=>label.textContent='Kätköä ei voitu ladata. Avaa näkymä uudelleen.'
    document.body.append(js)
  }catch{label.textContent='Joukkojen lataus katkesi. Avaa Kätkö uudelleen.'}
}
fs.writeFileSync(`${out}/boot.js`,`const ART=${JSON.stringify(images)};(${boot})();`)
fs.writeFileSync(`${out}/index.html`,`<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="katko43" content="1"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Pirstale · Kätkö</title><style>html,body,#game,canvas{position:absolute;inset:0;width:100%;height:100%;margin:0;overflow:hidden;touch-action:none;user-select:none}body{background:#12131d}#hud{pointer-events:none}#load{position:absolute;inset:0;display:grid;place-items:center;color:#ffdd99;font:20px Georgia}</style></head><body><main id="game"><canvas id="hud" aria-label="Kätkö"></canvas></main><div id="load" role="status">Kätkö</div><script src="./boot.js"></script></body></html>`)
fs.writeFileSync(`${out}/notice.txt`,['src/katko/fx37-NOTICE.txt','node_modules/three/LICENSE'].map(p=>fs.readFileSync(p,'utf8')).join('\n'))