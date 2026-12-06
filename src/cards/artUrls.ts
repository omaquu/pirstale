const cardsRoot = `${import.meta.env.BASE_URL}cards/`

export const pirstaleLogo = cardsRoot + 'pirstale-logo.webp?v=crest'
export const packArt = (id: string) => `${cardsRoot}market/${id}.webp?v=pack-titles`
