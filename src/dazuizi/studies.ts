import { catalog } from './plan'

export type StudyId = 'houses' | 'fishing' | 'walls' | 'region'
type Prompt = {
  label: string
  options?: string[]
  answer: string
  hint: string
}
export type Study = {
  id: StudyId
  label: string
  context: string
  question: string
  materials: { id: string; label: string; sources: string[]; caption: string }[]
  prompts: Prompt[]
  finding: string
}
const total = catalog.settlement.excavations[1]

export const studies: Study[] = [
  {
    id: 'houses', label: '房址叠压', context: '大嘴子 · F34 与 F35',
    question: '同一处地面，哪座房更早？',
    materials: [
      { id: 'upper', label: '上层房址', sources: ['f34'], caption: 'F34 的长轴沿南北方向，房内发现烧土块。发掘人员继续向下清理，又遇到了另一座房址。' },
      { id: 'lower', label: '揭看下层', sources: ['f35'], caption: 'F35 位于 F34 下方。平面外圈是坑口，内圈是坑底，底部缩小到 2.35 × 2.10 米。沿 A—A′ 横看，剖面还画出一处低于地面的凹口。' },
      { id: 'palettes', label: '对照石砚', sources: ['exhibition', 'palettes'], caption: '大连的展览记录把红、白两方石砚都记在 F35。器物图录另记两件中央的残色形状和尺寸。要追问颜料用在什么物件上，还可以怎样取证？' },
    ],
    prompts: [
      { label: '先使用哪一座房？', options: ['F34', 'F35', '两座同时'], answer: 'F35', hint: '揭看下层，沿叠压关系从下往上读。判断早晚要看两处遗迹的上下关系。' },
      { label: '哪方石砚更厚？', options: ['留红色颜料的石砚', '留白色颜料的石砚', '两方厚度相同'], answer: '留红色颜料的石砚', hint: '在「对照石砚」里分别核对长度和厚度。' },
    ],
    finding: 'F35 早于叠压其上的 F34。F35 的两方石砚中央分别留有红、白颜料，留红的一方更厚。',
  },
  {
    id: 'fishing', label: '渔具与渔获', context: '大嘴子 · F11 与聚落出土记录',
    question: '鱼怎样被捕获，又怎样存放？',
    materials: [
      { id: 'sinker', label: 'F11 的陶网坠', sources: ['sinker', 'museum-photos', 'f11'], caption: 'F11 的器物图录记有一件带十字刻槽的陶网坠。哪些痕迹适合系绳？考古所还公布了大嘴子出土的网坠照片，照片中的个体未标房号。' },
      { id: 'fish-pot', label: '罐内的鱼骨', sources: ['exhibition'], caption: '展览记录提到，大嘴子一些房址的陶罐里还留有鱼头和鱼骨。鱼骨和罐的包含关系得到了记录，展览说明只把它们定位到遗址中的房址。' },
    ],
    prompts: [
      { label: '哪条记录可以归入 F11 的渔具栏？', options: ['罐内鱼骨', '陶网坠'], answer: '陶网坠', hint: '对照 F11 房址记录，找出其中列名的渔具。' },
      { label: '装鱼陶罐可以登记到哪里？', options: ['F3 的六罐', 'F11 房内', '大嘴子房址，具体房号待查'], answer: '大嘴子房址，具体房号待查', hint: '翻到「罐内的鱼骨」，核对展览说明给出的最小出土范围。' },
    ],
    finding: 'F11 有渔网配重工具，聚落内另有陶罐保存着鱼类遗骸。装鱼陶罐的具体房号仍待查。',
  },
  {
    id: 'walls', label: '聚落石墙', context: '大嘴子 · 两次发掘',
    question: '发掘者一共揭露了几道石墙？',
    materials: [
      { id: 'first', label: '1987 年现场', sources: ['fieldwork'], caption: '据发掘队员回访，1987 年发现三道石墙。最长一段残长约 39 米，残高约半米。要复原墙的原高，还需要倒塌堆积等线索。' },
      { id: 'both', label: '两次发掘合计', sources: ['exhibition'], caption: '展览汇总了 1987 年与 1992 年的发现。登记整个聚落时要看统计范围，第一年的发现已经包含在合计数中。' },
    ],
    prompts: [
      { label: '两次合计的房址数（座）', answer: String(total.houses), hint: '对照两次发掘合计栏，核对房址数。' },
      { label: '两次合计的石墙数（道）', answer: String(total.walls), hint: '1987 年的石墙已经计入展览汇总，查看合计栏即可。' },
    ],
    finding: `两次发掘合计揭露 ${total.houses} 座房址、${total.pits} 个灰坑、${total.walls} 道石墙。F3 的六罐粮只属于其中一座房址。`,
  },
  {
    id: 'region', label: '邻址对读', context: '辽南 · 黄海岸与渤海岸',
    question: '换到双砣子，哪些发现还能对上？',
    materials: [
      { id: 'dazuizi', label: '大嘴子档案', sources: ['exhibition', 'regional-study'], caption: '大嘴子在黄海北岸。发掘者用地层和器物区分出三期遗存。六罐炭化谷物可追到第三期的 F3。辽宁师范大学的区域研究则讨论了大嘴子与双砣子的选址和农渔条件。' },
      { id: 'shuangtuozi', label: '双砣子档案', sources: ['shuangtuozi'], caption: '双砣子在渤海岸。1964 年发掘揭露了房址与窖穴。这里的三期地层及各期器物，为比较大连地区青铜时代遗存的早晚提供了参照。' },
    ],
    prompts: [
      { label: '两处遗址都记录了哪类遗迹？', options: ['房址', '四道石墙', '同一批装粮陶罐'], answer: '房址', hint: '对读两栏的「遗迹」，找出两处都有记录的一项。' },
      { label: '最厚约 6 米的文化层出自哪里？', options: ['大嘴子', '双砣子'], answer: '双砣子', hint: '核对 1964 年的发掘地点和当地的地层记录。' },
    ],
    finding: '大嘴子与双砣子各有房址可供比较。双砣子的文化层最厚约 6 米，大嘴子 F3 则保留了谷物出土的具体地点。',
  },
]

export type StudyEntry = { answers: string[]; note: string }
export const findStudy = (id: string) => studies.find((study) => study.id === id)

export function studyIssue(study: Study, answers: string[]) {
  for (const [i, prompt] of study.prompts.entries()) {
    if (!answers[i]) return '请填写「' + prompt.label + '」。'
    if (answers[i] !== prompt.answer) return prompt.hint
  }
  return answers.length === study.prompts.length ? '' : '请核对这项调查的记录栏。'
}
