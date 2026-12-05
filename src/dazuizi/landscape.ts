import atlas from '../../public/cases/dazuizi/landscape.json' with { type: 'json' }
import houses from '../../public/cases/dazuizi/house-plans.json' with { type: 'json' }
import { cellPoint, GRID_H, GRID_W, type Sample, type Surface } from '../excavation/brush'
import { catalog, plan, sitePoint } from './plan'

export { atlas }
export type Area = 1 | 2
const specimen = {
  grain: [
    '破罐与炭化谷物',
    '压碎的容器中留有成团的黑色颗粒。发掘者在这间房共记录六罐谷物，样品中鉴定出稻米。',
    '陶片断面',
  ],
  posts: ['五个柱洞', '五处深色圆形填土的位置对应 F3 平面图的 16 至 20 号柱洞。', '深色小斑'],
  postRing: ['柱穴排列', '坑缘的一系列深色填土来自柱穴，可用于观察柱脚与房壁的相对位置。', '点状深土'],
  burnt: ['烧土块', '地面附近留有受热变色的土块。它们记录了火烧现象，单凭烧土很难判断起火原因。', '暗红土块'],
  spindle: [
    '穿孔石纺轮',
    '磨制圆盘中央有两面钻入的通孔，直径 3.9 厘米、厚 1.0 厘米。纺轮可给纺线时旋转的纺杆配重。',
    '灰色圆边',
    '0330',
  ],
  largeSpindle: [
    '缺边石纺轮',
    '直径 6.4 厘米、厚 0.5 厘米。中央从一侧穿孔，边缘有缺损，可与 F8 的石纺轮比较。',
    '灰色薄边',
    '0960',
  ],
  spindleClay: ['陶纺轮', '房址或坑内记录了陶纺轮。观察圆盘的重量如何分布在中心周围。', '陶质弧边'],
  sinker: [
    '十字刻槽陶网坠',
    '红褐色夹砂陶，形似算盘珠，表面纵横刻槽。长 3.5 厘米，直径 3.2 厘米。刻槽可以帮助固定系绳。',
    '红褐色露头',
    '0470',
  ],
  sinkerStone: ['石网坠', '坑中有石网坠和陶网坠。网坠给网具配重，进入坑里的过程还有待解释。', '灰色露头'],
  redPalette: [
    '红色颜料石砚',
    '石面中央保存近圆形的红色颜料，长 19.6 厘米、厚 1.6 厘米。',
    '带红的石边',
    '1110',
  ],
  whitePalette: [
    '白色颜料石砚',
    '石面中央保存近圆形的白色颜料，长 20.0 厘米、厚 1.4 厘米。',
    '带白的石边',
    '1110',
  ],
  stonework: [
    '块石房壁',
    '石块沿房屋边缘相接。顺着转角追踪，可以将房壁的尺度和聚落里的长墙相比较。',
    '成列石块',
  ],
  paving: ['入口铺石', '房址记录有铺石的出入口。板石的位置有助于判断人们从哪一侧进出。', '平整石面'],
  socket: [
    '带凹窝石器',
    '石器顶面有凹窝。原报告称带窝石，研究者提出它可能像臼一样用于加工。',
    '凹入的石面',
    '0520',
  ],
  doubleSocket: [
    '双窝石器',
    '石面上有两个凹窝。长 20、宽 9、厚 7 厘米，可与同房出土的石杵对照。',
    '石面暗斑',
    '0770',
  ],
  pestle: ['磨制石杵', '长 11.3 厘米、宽 8.2 厘米。表面留有使用造成的剥落。', '圆钝石端', '0760'],
  whetstone: ['磨石', '石面可用于研磨。具体磨过什么，需要结合使用痕迹和残留物判断。', '平整石边'],
  roller: [
    '磙形石器',
    '磨制石器的两端向内凹，直径 7.0 厘米、高 5.5 厘米，具体用途待查。',
    '圆钝石端',
    '0420',
  ],
  disk: ['陶饼', '灰褐色夹砂陶，直径 4.7 厘米。有磨光面，一侧中央留有压平的部分。', '扁平陶边', '0300'],
  ball: ['球形石器', '石器呈球形，仅凭外形还难以确认用途。', '圆曲石面', '0490'],
  diskStone: [
    '双面凹窝石饼',
    '两面中央各有一个凹窝，中间仍有石质相隔。最大径 7.5、最小径 6.5、厚 3.0 厘米，用途待查。',
    '灰色圆边',
    '1170',
  ],
  axe: ['石斧', '房内出土石斧。可结合其他工具比较各房的活动。', '磨光石面'],
  awl: ['骨针', '房址记录列有骨针。细长的骨质工具给穿刺或缝制活动提供了线索。', '浅色细端'],
  pitcher: ['陶壶', '陶壶有收束的颈部，器腹可以容纳物品。所盛内容物需另有证据。', '陶质颈部'],
  jar: ['陶罐', '观察罐口与器腹的形状，出土记录确认了该地点的陶罐。', '弯曲陶片'],
  bowl: ['陶钵或碗', '敞口器能从上方取放物品，可与同一遗址的收口陶壶比较。', '薄陶口沿'],
  basin: ['陶盆', '器口较宽，可观察敞口容器与陶壶的差别。', '展开的陶沿'],
  dish: ['陶豆', '盛放部分有柄足支承，可从侧面观察。', '陶质柄足'],
  stand: [
    '陶器座',
    '红褐色夹砂陶，上下外撇，腰间有一圈凸棱和对称圆孔。口径 11.2、底径 11.6、高 8.0 厘米。',
    '陶质底沿',
    '1140',
  ],
  cup: ['陶杯', '房内出土陶杯，杯的容量和拿取方式可与较大的陶罐比较。', '薄陶口沿'],
  plate: [
    '椭圆陶盘',
    '盘口两端窄、中间宽，短圈足，口沿可以承接器盖。口沿长径 12.4、短径 6.5、高 6.4 厘米。',
    '扁平陶沿',
    '1230',
  ],
  sherd: ['陶容器碎片', '坑中留有陶壶、陶罐的碎片，可记录它们与网坠的共存关系。', '陶片断面'],
} as const
const architecture = {
  innerWall: ['内圈坑壁', '第二道土色交界'],
  threshold: ['房屋出入口', '向外延伸的土边'],
  cutEdge: ['被打破的房缘', '中断的房缘'],
  clayFloor: ['黄土地面', '浅黄色土面'],
  mapStones: ['图上所见的石块排列', '房缘的小块石面'],
  mapDots: ['图上的点状痕迹', '散布的小圆斑'],
  mapEdge: ['残存的边线', '局部土线'],
} as const
type StructureKind = keyof typeof architecture
export type FindKind = keyof typeof specimen | StructureKind | 'outline' | 'wall'
export const portableFind = (key: FindKind) =>
  !(key in architecture) &&
  !['outline', 'wall', 'posts', 'postRing', 'burnt', 'stonework', 'paving'].includes(key)
const forms = new Map(houses.forms.map((row) => [row.id, row]))
const mapped = new Map(houses.plans.map((row) => [row.id, row]))
export type Feature = {
  key: FindKind
  title: string
  detail: string
  clue: string
  source: string
  points: Sample[]
  surface: Surface
}
export type Locus = {
  id: string
  area: Area
  x: number
  z: number
  w: number
  d: number
  shape: string
  source: string
  under?: string
  field: string
  boundary: Sample[]
  open: boolean
  lead: string
  neighbor?: string
  features: Feature[]
  trace: Sample[]
}
export const plateMetres = 10 / atlas.scalePixelsPerTenMetres
function mapPoint(p: number[], area: Area): Sample {
  const origin = area === 1 ? [535, 460] : [184, 989]
  return [(p[0] - origin[0]) * plateMetres, (p[1] - origin[1]) * plateMetres]
}
export function worldPoint(l: Locus, [u, v]: Sample): Sample {
  return [l.x + (u - 0.5) * l.w, l.z + (v - 0.5) * l.d]
}
export function localPoint(l: Locus, x: number, z: number): Sample {
  return [0.5 + (x - l.x) / l.w, 0.5 + (z - l.z) / l.d]
}
export function distanceToLocus(l: Locus, x: number, z: number) {
  const [u, v] = localPoint(l, x, z)
  const wall = l.shape === 'wall',
    points = wall ? l.trace : l.boundary
  let nearest = Infinity,
    inside = false
  for (let i = 0; i < points.length; i++) {
    if (((wall || l.open) && i === points.length - 1) || (l.id === 'WA' && i === 7)) continue
    const a = points[i],
      b = points[(i + 1) % points.length]
    const dx = (b[0] - a[0]) * l.w,
      dz = (b[1] - a[1]) * l.d
    const px = (u - a[0]) * l.w,
      pz = (v - a[1]) * l.d
    const t = Math.max(0, Math.min(1, (dx * px + dz * pz) / (dx * dx + dz * dz || 1)))
    nearest = Math.min(nearest, Math.hypot(px - t * dx, pz - t * dz))
    if (a[1] > v !== b[1] > v && u < a[0] + ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1])) inside = !inside
  }
  return !wall && !l.open && inside ? Math.min(nearest, 0.12 + 0.04 * Math.hypot(x - l.x, z - l.z)) : nearest
}
function fromPlate(l: Locus, [px, py]: number[]): Sample {
  const point = mapPoint(
    [(px * atlas.referenceWidth) / houses.imageSize[0], (py * atlas.referenceHeight) / houses.imageSize[1]],
    l.area,
  )
  return localPoint(l, ...point)
}
function boundary(l: Locus): Sample[] {
  const line = mapped.get(l.id)
  if (line) return line.edge.map((point) => fromPlate(l, point))
  if (l.id === 'F3')
    return plan.outlinePx.map((p) => {
      const a = sitePoint(p)
      return [0.5 + a.x / l.w, 0.5 + a.z / l.d]
    })
  if (l.id === 'F34' || l.id === 'F35') {
    const d = catalog.settlement.houses[l.id === 'F34' ? 'upper' : 'lower']
    const scale = d.scaleBarM / (d.scaleBarPx[1] - d.scaleBarPx[0])
    return d.outlinePx.map(([x, z]) => [
      0.5 + ((x - d.originPx[0]) * scale) / l.w,
      0.5 + ((z - d.originPx[1]) * scale) / l.d,
    ])
  }
  const exponent = l.shape.toLowerCase().includes('rect') ? 0.34 : 0.92
  const seed = Number(l.id.slice(1)) || 1
  return Array.from({ length: 48 }, (_, i) => {
    const a = l.open ? 0.55 + ((2 * Math.PI - 1.1) * i) / 47 : (i * Math.PI) / 24,
      wobble = 1 + 0.035 * Math.sin(a * 3 + seed)
    const bend = (v: number) => Math.sign(v) * Math.abs(v) ** exponent * 0.329 * wobble
    return [0.5 + bend(Math.cos(a)), 0.5 + bend(Math.sin(a))]
  })
}
const direction: Record<string, Sample> = {
  北: [0, -1],
  东北: [0.707, -0.707],
  东: [1, 0],
  东南: [0.707, 0.707],
  南: [0, 1],
  西南: [-0.707, 0.707],
  西: [-1, 0],
  西北: [-0.707, -0.707],
}
// Positive v points south on the north-up plate. Layouts without a measured point plan are schematic.
function doorway(l: Locus, side: string): Sample[] {
  const [x, z] = direction[side]
  const bearing = (p: Sample) =>
    (p[0] - 0.5) * x + (p[1] - 0.5) * z - Math.abs((p[0] - 0.5) * z - (p[1] - 0.5) * x)
  const edge = l.boundary.reduce((best, p) => (bearing(p) > bearing(best) ? p : best))
  return [-0.07, -0.025, 0.02, 0.065, 0.1].map((along) => [edge[0] + x * along, edge[1] + z * along])
}
function postPositions(l: Locus, count: number, zone?: string): Sample[] {
  const arcs: Record<string, [number, number]> = {
    westSouth: [0.25, 1.22],
    west: [0.88, 1.12],
    northEast: [1.33, 2.15],
    westNorthEast: [0.88, 2.12],
  }
  const arc = zone && arcs[zone]
  return Array.from({ length: count }, (_, i) => {
    if (
      (zone === 'rimAndCenter' && i === count - 1) ||
      (zone === 'rimAndInterior' && i >= count - 3) ||
      zone === 'interior'
    ) {
      const inner: Sample[] = [
        [0.51, 0.49],
        [0.39, 0.52],
        [0.61, 0.6],
      ]
      return inner[zone === 'rimAndCenter' ? 0 : i % inner.length]
    }
    if (arc) {
      const a = Math.PI * (arc[0] + ((arc[1] - arc[0]) * i) / Math.max(1, count - 1))
      return [0.5 + 0.29 * Math.cos(a), 0.5 + 0.29 * Math.sin(a)]
    }
    const along = l.open
      ? (i * (l.boundary.length - 1)) / (count - 1)
      : Math.floor((i * l.boundary.length) / count)
    const index = Math.floor(along),
      fraction = along - index
    const a = l.boundary[index],
      b = l.boundary[(index + 1) % l.boundary.length]
    const u = a[0] + (b[0] - a[0]) * fraction,
      v = a[1] + (b[1] - a[1]) * fraction
    // F38's postholes are recorded in its surviving floor. Individual positions are illustrative.
    return [0.5 + (u - 0.5) * (l.open ? 0.64 : 0.85), 0.5 + (v - 0.5) * (l.open ? 0.64 : 0.85)]
  })
}
function surfaceAround(points: Sample[], radius: number): Surface {
  const footprint: number[] = []
  for (let n = 0; n < GRID_W * GRID_H; n++) {
    const [x, y] = cellPoint(n)
    if (points.some(([u, v]) => (((u - x) * GRID_W) / GRID_H) ** 2 + (v - y) ** 2 < radius ** 2))
      footprint.push(n)
  }
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1])
  return {
    footprint,
    rect: {
      x: Math.min(...xs) - radius,
      y: Math.min(...ys) - radius,
      w: Math.max(...xs) - Math.min(...xs) + 2 * radius,
      h: Math.max(...ys) - Math.min(...ys) + 2 * radius,
    },
  }
}
function loadLocus(row: (typeof atlas.locations)[number]): Locus {
  const area: Area = row.area === 2 ? 2 : 1,
    [x, z] = mapPoint(row.p, area)
  const source = row.source ? atlas.recordBase + row.source : atlas.map
  const form = forms.get(row.id),
    onMap = mapped.get(row.id)
  const l: Locus = {
    id: row.id,
    area,
    x,
    z,
    w: row.size[0] * 1.52,
    d: row.size[1] * 1.52,
    shape: row.shape ?? 'oval',
    source,
    under: row.under,
    field: row.field ?? '',
    boundary: [],
    open: !!onMap?.open || row.id === 'F26' || row.id === 'F27',
    lead: form?.lead ?? onMap?.clue ?? (row.trace ? '沿地表延伸的石块带' : '坑缘的土色交界'),
    neighbor: form?.cutBy ?? onMap?.neighbor,
    features: [],
    trace: [],
  }
  const add = (
    key: FindKind,
    title: string,
    detail: string,
    clue: string,
    url: string,
    points: Sample[],
    radius: number,
  ) => {
    l.features.push({ key, title, detail, clue, source: url, points, surface: surfaceAround(points, radius) })
  }
  if (row.trace) {
    l.trace = row.trace.map((p) => {
      const [px, pz] = mapPoint(p, area)
      return localPoint(l, px, pz)
    })
    const run: Sample[] = []
    l.trace.slice(1).forEach(([u, v], i) => {
      const [a, b] = l.trace[i]
      if (row.id === 'WA' && i === 7) return
      for (let j = 0; j < 9; j++) run.push([a + ((u - a) * j) / 9, b + ((v - b) * j) / 9])
    })
    add(
      'wall',
      '成带的残墙基',
      '石块大致沿同一方向排列，局部中断。两段墙线按图上可辨的石块带选取，甲、乙为教学索引。',
      '几块浅色石头',
      atlas.map,
      run,
      0.024,
    )
    return l
  }
  l.boundary = boundary(l)
  const isPit = row.id.startsWith('H')
  const firstStructure = row.field?.split('。')[0]
  const structural =
    firstStructure && !/出土|发现|谷物|陶|石杵|骨针|颜料/.test(firstStructure) ? firstStructure + '。' : ''
  add(
    'outline',
    isPit ? '坑口轮廓' : '房基轮廓',
    structural +
      (isPit
        ? '坑内填土与周围土体的分界可沿边追踪。'
        : l.open
          ? '这一段只保留了部分房缘，可以记录残段的走向。'
          : '沿土色交界能勾出房屋的占地范围。'),
    '土色交界',
    source,
    l.boundary,
    0.026,
  )
  const anchors: Sample[] = [
    [0.37, 0.43],
    [0.64, 0.58],
    [0.47, 0.66],
  ]
  const flip = Number(row.id.slice(1)) % 2 === 0
  ;(row.finds ?? []).forEach((name, i) => {
    const key = name as keyof typeof specimen,
      entry: readonly string[] = specimen[key]
    let points: Sample[] = [[flip ? 1 - anchors[i][0] : anchors[i][0], anchors[i][1]]]
    if (key === 'grain') points = catalog.jars.map((j) => [0.5 + j.x / l.w, 0.5 + j.z / l.d])
    if (key === 'posts')
      points = plan.postholes.map((h) => {
        const p = sitePoint(h.pixel)
        return [0.5 + p.x / l.w, 0.5 + p.z / l.d]
      })
    if (key === 'stonework')
      points = l.boundary.filter(
        ([u, v], i) => i % 2 === 0 && !(l.id === 'F16' ? u > 0.64 && v < 0.34 : u < 0.38 && v > 0.67),
      )
    if (key === 'paving' && form?.entry) points = doorway(l, form.entry).slice(0, 4)
    add(
      key,
      entry[0],
      key === 'stonework' ? l.field : entry[1],
      entry[2],
      entry[3] ? atlas.recordBase + entry[3] : key === 'grain' ? atlas.photographs : source,
      points,
      key === 'stonework' ? 0.034 : 0.053,
    )
  })
  const count = form?.posts
  if (count) {
    const pts = postPositions(l, count, form.zone)
    const placement: Record<string, string> = {
      westSouth: '集中在西壁和南壁一带',
      west: '位于房址西部',
      northEast: '沿北壁和东壁可见',
      westNorthEast: '沿东、西及北端排列',
      rimAndCenter: '分布在边缘和中央',
      rimAndInterior: '分布在房缘和内部',
    }
    add(
      'postRing',
      count + ' 处柱穴',
      '发掘记录共列 ' +
        count +
        ' 处柱穴' +
        (form.zone && placement[form.zone] ? '，' + placement[form.zone] : '') +
        '。模型按记录的数量示意排布，单个柱脚的位置需对照分房图。',
      '点状深土',
      source,
      pts,
      0.029,
    )
  }
  if (form?.burnt) {
    add(
      'burnt',
      specimen.burnt[0],
      specimen.burnt[1],
      specimen.burnt[2],
      source,
      [
        [0.42, 0.55],
        [0.46, 0.52],
        [0.5, 0.57],
      ],
      0.045,
    )
  }
  function structure(key: StructureKind, detail: string, points: Sample[], radius = 0.036) {
    const [title, clue] = architecture[key]
    add(key, title, detail, clue, source, points, radius)
  }
  if (form?.inner) {
    const [width, length] = form.inner
    const points: Sample[] = l.boundary.map(([u, v]) => [
      0.5 + ((u - 0.5) * width) / row.size[0],
      0.5 + ((v - 0.5) * length) / row.size[1],
    ])
    structure(
      'innerWall',
      l.id === 'F2'
        ? '内外两道坑壁分别开挖。外圈东西约 5.10 米、南北约 4.80 米，内圈东西 3.15 米、南北 3.60 米。南侧两壁之间铺有石板。'
        : '坑口直径约 2.30 米，坑底约 1.85 米。两级坑缘的东端已经残缺。内圈与外圈属于同一座房。',
      points,
      0.028,
    )
  }
  if (form?.entry) {
    const path = doorway(l, form.entry)
    structure(
      'threshold',
      '出入口位于房址' +
        form.entry +
        '侧。' +
        (form.paved
          ? '铺石与房缘相接，可以沿石面判断进出的方向。'
          : '沿着土边的转折和缺口，可追出门道伸向哪一侧。') +
        '门道宽度与形状作教学简化。',
      path,
    )
    if (form.paved && !l.features.some((f) => f.key === 'paving'))
      add(
        'paving',
        specimen.paving[0],
        specimen.paving[1],
        specimen.paving[2],
        source,
        path.slice(0, 4),
        0.05,
      )
  }
  if (form?.cutBy && form.cutSide) {
    const [dx, dz] = direction[form.cutSide]
    const pts: Sample[] = [-0.14, -0.09, -0.04, 0.01, 0.06, 0.11, 0.15].map((t) => [
      0.5 + (0.29 - t * t * 2) * dx - t * dz,
      0.5 + (0.29 - t * t * 2) * dz + t * dx,
    ])
    structure(
      'cutEdge',
      l.id +
        ' 的' +
        form.cutSide +
        '端被 ' +
        form.cutBy +
        ' 打破。这条被截断的边界说明 ' +
        l.id +
        ' 先于 ' +
        form.cutBy +
        '，同一地点的建筑和开挖经历了不同阶段。',
      pts,
    )
  }
  if (form?.clayFloor)
    structure(
      'clayFloor',
      '发掘者在 F5 坑底记录了铺设的黄土。记录铺面的范围，能与下层 F6 的地面相比较。',
      [
        [0.4, 0.49],
        [0.46, 0.54],
        [0.49, 0.45],
        [0.55, 0.52],
        [0.61, 0.5],
      ],
      0.064,
    )
  if (form?.stoneRemnant) {
    const pts: Sample[] = l.boundary.filter(([u, v], i) =>
      l.id === 'F29' ? u < 0.26 && i % 2 === 0 : i % 6 === 1 && !(u < 0.32 && v > 0.4 && v < 0.59),
    )
    add(
      'stonework',
      form.stoneRemnant,
      l.field || form.stoneRemnant,
      specimen.stonework[2],
      source,
      pts,
      0.04,
    )
  }
  if (onMap?.sign && onMap.marks && onMap.reading)
    add(
      onMap.sign as StructureKind,
      architecture[onMap.sign as StructureKind][0],
      onMap.reading,
      onMap.clue,
      atlas.map,
      onMap.marks.map((p) => fromPlate(l, p)),
      0.035,
    )
  return l
}
export const loci = atlas.locations.map(loadLocus)
export const byId = new Map(loci.map((l) => [l.id, l]))
export const titleOf = (l: Locus) => (l.id === 'WA' ? '墙线甲' : l.id === 'WB' ? '墙线乙' : l.id)
export function buildingReading(l: Locus) {
  const form = forms.get(l.id)
  const question =
    l.id === 'F34' || l.id === 'F35'
      ? '俯看这层的坑口，再回到同一位置调查另一层。两层的房屋轮廓有多大差别？'
      : form?.inner
        ? '从外缘跟到内缘，哪一侧把两圈连通？'
        : form?.cutBy
          ? '沿房壁追到中断处，哪一处遗迹切进了原来的边缘？'
          : l.shape.startsWith('stone')
            ? '沿残存的块石转一圈，哪段像房壁，哪里留出了通道？'
            : form?.zone === 'rimAndCenter'
              ? '哪些柱洞靠墙，哪些落在房心？转到侧面想想哪些位置可能承重。'
              : form?.entry
                ? '从外面沿门道进屋，再绕房缘一圈。门道和柱脚分别在哪里？'
                : '转到侧面，再俯看地面。哪些位置有柱洞可以支持木柱的推测？'
  const observations = l.field
    .split('。')
    .filter((s) => s && !/出土|谷物|颜料|石杵|骨针|发现.*(石器|陶器|陶壶|磨石)/.test(s))
  const record = observations.length
    ? observations.join('。') + '。'
    : (l.features.find((f) => f.key === 'postRing')?.detail ?? l.features[0].detail)
  return { question, record }
}
export function evidenceFor(id: string) {
  const [locus, key] = id.split('/')
  return byId.get(locus)?.features.find((f) => f.key === key)
}
