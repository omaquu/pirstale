// Original Pirstale woodcuts. Drawn in a shared 200-unit engraving field.
// Regenerate with `node scripts/boss-seals.mjs`. No font, external art or runtime RNG.
import { mkdirSync, writeFileSync } from 'node:fs'
const out = new URL('../public/cards/boss-seals/', import.meta.url)
mkdirSync(out, { recursive: true })
const ink = '#170f21', bone = '#fff2c6', gold = '#ffcb68', red = '#e44149'
const path = (d, fill = 'url(#metal)', stroke = ink, width = 4) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const line = (d, color = bone, w = 3) => path(d, 'none', color, w)
const disc = (x,y,r,fill,stroke = ink,w = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`
const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('')
const mirror = s => `${s}<g transform="translate(200 0) scale(-1 1)">${s}</g>`
const wheel = (n,s) => repeat(n,i=>`<g transform="rotate(${i*360/n} 100 100)">${s}</g>`)
const eye = mirror(path('M56 89L90 99 84 110 67 106Z',bone))
const scenes = {
  'iki-turso': ['#60e8ef','#126584',mirror(path('M94 91Q26 83 21 146Q35 117 62 126Q25 157 55 179Q47 152 85 147L98 117Z') + line('M74 107Q48 103 34 125M79 127L56 151')) + path('M60 62L42 25 85 47 100 17 114 47 158 25 140 62 164 83 135 134 100 168 65 134 36 83Z')+path('M100 39L120 79 100 120 80 79Z',ink)+path('M100 53L109 78 100 94 91 78Z',gold)+eye+line('M82 130L100 146 118 130M54 74L72 81M146 74L128 81')],
  spider: ['#dbfb7a','#509869',mirror(line('M87 72L55 52 69 17M85 92L33 71 16 42M83 106L28 119 12 156M82 117L49 146 58 183',ink,15)+line('M87 72L55 52 69 17M85 92L33 71 16 42M83 106L28 119 12 156M82 117L49 146 58 183','url(#metal)',8)) + path('M62 65L74 35 100 20 126 35 138 65 121 108H79Z')+path('M72 54L100 70 128 54 100 93Z',ink)+path('M56 113L73 91 127 91 144 113 124 144 112 173 101 140 89 173 76 144Z')+mirror(disc(83,116,9,red)+disc(66,109,4,gold))],
  kalma: ['#ede7e7','#8565bc',path('M42 101Q42 45 100 45T158 101L152 133 127 140 122 170 78 170 73 140 48 133Z')+path('M49 78L30 26 75 49 100 12 125 49 170 26 151 78Z',gold)+path('M100 29L113 52 100 70 87 52Z',red)+mirror(path('M53 93L91 101 85 124 63 120Z',ink)+disc(74,108,5,red,'none'))+path('M100 113L110 136H90Z',ink)+line('M88 156V169M100 151V169M112 156V169',ink,5)],
  kitt: ['#aaedff','#3761a0',path('M86 20L40 101H86L59 181 163 73H111L137 20Z',red)+mirror(path('M93 51L43 65 16 114 33 151 74 144 64 122 41 113 58 87 87 76Z')+line('M32 113L52 76 82 66'))+path('M12 95L56 102 100 109 144 102 188 95 166 130 100 145 34 130Z',ink,bone,3)+line('M31 108L100 122 169 108',red,12)+line('M75 117L100 122 125 117',bone,4)],
  sandworm: ['#ffda82','#d85c29',disc(100,100,71,ink)+wheel(12,path('M76 37L100 13 121 31 107 49 90 55Z')+path('M88 44L108 38 102 77Z',bone))+disc(100,100,28,red)+wheel(8,path('M89 76L104 72 105 93Z',gold,ink,2))+disc(100,100,12,ink)],
  gunslinger: ['#ffdc87','#bf572e',path('M31 125L76 82 153 89 174 124 136 119 123 172 95 147 50 176 68 123Z',red)+path('M20 86Q55 105 59 50L72 30 100 40 136 27 151 84 185 70Q178 123 100 119T20 86Z')+path('M55 74Q98 88 146 65L152 88Q108 107 48 91Z',ink)+path('M104 60L112 78 132 80 117 94 121 114 104 104 86 114 90 94 76 80 96 78Z',gold)+line('M68 58L78 43 99 50M85 132L109 124',bone)],
  lilith: ['#ff909b','#971444',mirror(path('M95 97Q61 30 15 38L42 78 15 71 52 115 33 114 84 150 100 125Z')+line('M38 52L77 88M43 87L78 113'))+path('M100 16C97 59 58 82 68 121L100 179 132 121C143 82 104 59 100 16Z',red)+path('M100 54L119 108 100 151 81 108Z',ink)+path('M100 79L110 108 100 128 90 108Z',bone)],
  godzilla: ['#83fcfc','#3054ac',disc(100,96,65,'url(#metal)')+path('M16 150V102H45V62H75V128H99V83H119V50H149V102H182V155L99 173Z',ink,bone,3)+repeat(4,i=>line(`M53 ${76+i*12}h11M128 ${64+i*12}h11`,gold,5))+path('M106 12L61 99H91L65 166 147 74H112L135 12Z',bone)+line('M13 68L32 83M182 43L163 68M157 85L187 79',bone,5)],
  muumipappa: ['#d3fbff','#6382ac',line('M40 143C-11 110 78 97 37 63M155 120Q188 110 165 82T166 29',bone,5)+path('M47 48Q94 11 147 36L137 128 65 136Z',ink,bone,4)+path('M54 48Q95 22 141 37Q116 57 54 48Z')+path('M62 99Q96 108 140 87L137 119 64 133Z')+path('M13 129Q94 145 184 96Q172 144 99 154T13 129Z',ink,bone,4)+line('M24 161Q68 145 100 161T175 148M54 176Q85 159 113 172', 'url(#metal)',6)+line('M68 59L72 91',bone,5)],
  'wow-player': ['#a4ffb9','#31888e',path('M43 107V74Q45 21 100 21T157 74V110H141V74Q135 38 100 38T59 74V107Z')+mirror(path('M54 74L29 86V129L60 137 68 117 65 80Z')+line('M39 92V119'))+path('M67 71L100 51 133 71 126 112 100 132 74 112Z',ink)+line('M78 83L93 96M122 83L107 96',gold,6)+path('M42 126H158L177 167H23Z')+repeat(7,i=>line(`M${49+i*17} 139h8`,ink,6))+line('M57 154H143',ink,6)],
  minotaur: ['#ffbc58','#9f4935',mirror(path('M82 71Q9 75 27 17Q-16 92 64 101Z',gold))+path('M42 66L100 40 158 66 137 114 125 158 100 171 75 158 63 114Z')+eye+path('M70 135L100 126 130 135 124 157 100 164 76 157Z',ink)+mirror(disc(86,142,5,bone))+line('M88 150A16 16 0 1 0 112 150',gold,6)],
  mimic: ['#ffe370','#ba623c',path('M29 91L33 51Q100 6 167 51L171 91Z')+path('M28 86L172 78 164 148 100 169 36 148Z',ink,gold)+mirror(path('M45 87L78 87 63 119Z',bone)+path('M44 145L60 119 76 149Z',bone))+path('M85 87L115 87 100 124Z',bone)+path('M90 140Q105 107 144 132Q171 154 126 184Q138 149 90 140Z',red)+mirror(path('M52 51L88 61 85 75 58 70Z',red))],
  kela: ['#b2edff','#2473a6',path('M27 60L69 33 127 46 149 144 55 171Z',bone)+path('M77 37H144L169 62V159H77Z')+path('M144 37V62H169Z',bone)+line('M92 76H150M92 91H139M92 106H151M92 121H130',ink,5)+path('M35 105L29 83 43 70Q12 26 52 20Q89 15 73 61L94 68 99 89Z',red)+line('M43 81L83 72',bone,4)+disc(128,133,38,red,bone,5)+line('M110 115L146 151M146 115L110 151',bone,10)],
}
for (const [id,[light,shadow,drawing]] of Object.entries(scenes)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="932" height="608" viewBox="0 0 306 200" fill="none" stroke-linejoin="round" stroke-linecap="round">
  <defs><linearGradient id="metal" x2=".36" y2="1"><stop stop-color="${bone}"/><stop offset=".32" stop-color="${light}"/><stop offset=".65" stop-color="${shadow}"/><stop offset="1" stop-color="${light}"/></linearGradient><radialGradient id="sky"><stop stop-color="${shadow}"/><stop offset="1" stop-color="${ink}"/></radialGradient></defs>
  <g transform="translate(53 0)">${mirror(path('M-51 99L28 74V126Z',ink,light,1)+line('M-36 99H24M-23 89L13 79M-23 109L13 119',light,1.3)+path('M-40 99L-31 93 -22 99 -31 105Z',gold))}${disc(100,100,93,'url(#sky)',gold,1.5)}${wheel(36,line('M100 11V17',light,2)+line('M100 24L100 55',shadow,1.2))}${disc(100,100,79,'none',light,1)}${drawing}${mirror(path('M5 42L9 52 19 55 9 58 5 68 1 58 -9 55 1 52Z',bone,ink,1)+path('M17 145L20 151 26 154 20 157 17 164 14 157 8 154 14 151Z',gold,ink,1))}</g>
</svg>\n`
  writeFileSync(new URL(`${id}.svg`,out),svg)
}
