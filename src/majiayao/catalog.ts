import catalog from '../../public/cases/majiayao/case.json' with { type: 'json' }

export const { museum, pieces, provenance, cultureSource, siteSource } = catalog
export const root = './cases/majiayao/'
export const photo = (id: string) => root + 'photos/' + id + '.jpg'
// Start with a painted belly break, where a first-time excavator can recognise the exposed surface.
export const fieldOrder = [4, 1, 0, 2, 3, 5, 6, 7]
