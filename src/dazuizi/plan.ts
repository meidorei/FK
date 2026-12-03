import data from '../../public/cases/dazuizi/case.json' with { type: 'json' }

export const { plan } = data
export const pixelsPerMetre = plan.metreBarPx[1] - plan.metreBarPx[0]

// The published drawing is north-up. Scene X points east and Z points south.
export function sitePoint(pixel: number[]) {
  return {
    x: (pixel[0] - plan.originPx[0]) / pixelsPerMetre,
    z: (pixel[1] - plan.originPx[1]) / pixelsPerMetre,
  }
}
const locations = new Map(plan.finds.map((mark) => [mark.id, sitePoint(mark.pixel)]))
export const catalog = {
  ...data,
  jars: data.jars.map((jar) => {
    const position = locations.get(jar.planMark)
    if (!position) throw Error('观察点缺少发掘图号 ' + jar.planMark)
    return { ...jar, ...position }
  }),
}
