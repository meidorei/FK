import measured from '../../public/cases/dazuizi/specimens.json' with { type: 'json' }
import { byId, evidenceFor, portableFind, type FindKind } from './landscape'

export const referenceSpecimens = measured.records
export const measurement = (id: string) => referenceSpecimens.find((r) => r.id === id)
export function specimenFor(id: string) {
  const locus = byId.get(id.split('/')[0]),
    feature = evidenceFor(id)
  return locus && feature && portableFind(feature.key)
    ? { id, locus, feature, record: measurement(id) }
    : undefined
}
export type Specimen = NonNullable<ReturnType<typeof specimenFor>>
export const siteLink = (id: string) => '#settlement/' + id
export const labLink = (id: string) => '#lab/' + id
type Guide = { face: string; edge: string; back: string; question: string; limit: string }

const spindle: Guide = {
  face: '看孔口',
  edge: '看厚薄',
  back: '看另一侧孔口',
  question: '从两侧看，孔口与孔腰的宽窄怎样变化？翻面后再比较边缘厚度。',
  limit: '中心穿孔与旋转配重的解释相容。用过哪种纤维，还需要纤维残留等证据。',
}
const pottery: Guide = {
  face: '看器口',
  edge: '看腹与足',
  back: '翻看器底',
  question: '顺着口沿看到底足。哪里方便取放，哪里能支持器身？',
  limit: '器形能提示盛放或支承方式。要判断具体盛过什么，还需要内容物或残留分析。',
}
const hollow: Guide = {
  face: '看凹窝',
  edge: '侧看凹面',
  back: '检查背面',
  question: '凹处有几个？翻转后还能看到窝底吗？留意它和贯穿两面的孔有什么差别。',
  limit: '凹窝提供加工或使用的线索。仅凭凹形，很难判定加工了哪种材料。',
}
const palette: Guide = {
  face: '俯看残色',
  edge: '看板缘厚度',
  back: '对照背面',
  question: '残色集中在中央还是边缘？将有残色的一面与背面比较。',
  limit: '中央残色支持在石面研磨颜料的解释。颜料涂在哪里，仍需其他出土物佐证。',
}
const guides: Partial<Record<FindKind, Guide>> = {
  spindle,
  largeSpindle: spindle,
  spindleClay: spindle,
  redPalette: palette,
  whitePalette: palette,
  doubleSocket: hollow,
  socket: hollow,
  roller: hollow,
  diskStone: { ...hollow, limit: '记录明确两窝之间保留石质，原报告将用途列为未定。可以与穿透的纺轮比较。' },
  sinker: {
    face: '看槽的交会',
    edge: '沿侧面追槽',
    back: '翻看另一端',
    question: '从一端沿着凹槽转到侧面。两道槽各朝哪个方向延伸？',
    limit: '刻槽让系绳配重成为合理解释。捕鱼的种类和地点还需要鱼骨或其他背景材料。',
  },
  stand: {
    face: '看上下开口',
    edge: '看腰孔与凸棱',
    back: '对照底口',
    question: '从侧面寻找圆孔，再从上面观察器内。两端展开和腰部收窄会怎样影响承托？',
    limit: '这件器物的形状支持承托容器的解释。与哪一件容器搭配仍需核对尺寸和出土位置。',
  },
  pestle: {
    face: '看磨制表面',
    edge: '看剥落的端部',
    back: '对照另一面',
    question: '观察端部与侧壁的表面。哪些位置可能承受了反复撞击？',
    limit: '同房的石杵和双窝石器可以并置比较。同处出土并不能单独证明两者曾配套使用。',
  },
  awl: {
    face: '看尖端',
    edge: '看针身',
    back: '翻看骨面',
    question: '顺着骨针从粗端看到细端。哪一端更适合穿刺？',
    limit: '细尖的骨器支持穿刺或缝制的推测。具体加工对象仍需使用痕迹。',
  },
  grain: {
    face: '看罐内',
    edge: '看破口',
    back: '放大谷粒',
    question: '罐内黑色颗粒成团还是分散？放大后，能在长轴上辨认出哪些形态？',
    limit: '六罐谷物支持房内曾储粮。逐罐物种、整间房是否专作粮仓，都需要更多证据。',
  },
}
const stone: Guide = {
  face: '看正面',
  edge: '看边缘',
  back: '翻看背面',
  question: '比较两面的起伏和边缘形状。哪一处细节最值得记下来？',
  limit: '先把可见的形状和出土地点记下。用途的判断还需结合磨耗、残留与共存器物。',
}
export function guideFor(kind: FindKind): Guide {
  return (
    guides[kind] ??
    (['jar', 'pitcher', 'bowl', 'basin', 'cup', 'dish', 'plate', 'sherd'].includes(kind) ? pottery : stone)
  )
}
export function comparisonQuestion(kind: FindKind) {
  if (kind === 'spindle' || kind === 'largeSpindle') return '同一把尺下，哪件更厚？翻面比较两侧的钻孔。'
  if (kind === 'redPalette' || kind === 'whitePalette') return '比较两块石板的厚薄、中央残色与周边石面。'
  if (kind === 'diskStone') return '对着孔口翻面。哪件可以贯穿，哪件在窝底仍能见到石面？'
  return '把两件同房出土的石器按同一比例并排。形状能否支持它们配合使用的推测？'
}
