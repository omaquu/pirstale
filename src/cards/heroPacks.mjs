export const heroPacks = [
  { id: 'cyberpunk', name: 'Cyberpunk-eGirl', theme: 'Neon ja scifi', color: '#53d8f6', background: 'moon', portrait: 'portrait-astra.webp', heroes: ['Astra', 'Iris'], active: true },
  { id: 'streamer', name: 'Streamer-eGirl', theme: 'Moderni pelaaja ja some', color: '#ee8bcc', background: 'sun', portrait: 'portrait-selene.webp', heroes: ['Selene', 'Mira'], active: true },
  { id: 'vaporwave', name: 'Vaporwave-eGirl', theme: 'Värikäs 90-luvun retro', color: '#c89aef', background: 'sun', portrait: 'portrait-lyra.webp', heroes: ['Lyra', 'Iris'], active: true },
  { id: 'dark', name: 'Dark-eGirl', theme: 'Gootti', color: '#ec8098', background: 'goth', portrait: 'portrait-lilith.png', heroes: ['Lilith', 'Vesper'], active: true },
  { id: 'neko', name: 'Neko-eGirl', theme: 'Kissahahmot', color: '#f4bd80', background: 'forest', portrait: 'portrait-photo.webp', heroes: ['Nyx', 'Kira'], active: true },
]

export const activeHeroPacks = heroPacks.filter((pack) => pack.active)
export const findHeroPack = (id) => heroPacks.find((pack) => pack.id === id)

export function grantHeroPacks(inventory, count, random = Math.random) {
  const next = { ...inventory }
  for (let i = 0; i < count && activeHeroPacks.length; i++) {
    const pack = activeHeroPacks[Math.floor(random() * activeHeroPacks.length)]
    next[pack.id] = (next[pack.id] ?? 0) + 1
  }
  return next
}
