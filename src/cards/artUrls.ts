const cardsRoot = `${import.meta.env.BASE_URL}cards/`

export const pirstaleLogo = cardsRoot + 'pirstale-logo.webp'
export const packArt = (id: string) => `${cardsRoot}market/${id}.webp?v=foil-redesign`
