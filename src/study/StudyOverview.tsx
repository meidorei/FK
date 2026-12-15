import { CaseOverview, OverviewPlate } from '../CaseOverview'
import { caseCards } from '../caseCatalog'
import { bells, frequencies, layers, melody, slips } from './rules'
import type { Details } from './Study'

const overviews = {
  bianzhong: {
    title: '曾侯乙编钟',
    heading: '一钟双音',
    task: '先听甲钟。敲一下正鼓，等余音渐弱，再敲侧鼓。钟没换，音高有什么变化？在乙钟和丙钟上也试一试，记下同一口钟的两次读数，再跟着示范复奏一句短曲。',
    image: './cases/bianzhong/bell.webp',
    alt: '合瓦形编钟教学图，钟身下部为鼓部',
    plate: '钟身示意图',
    note: '从钟口向上看，鼓部正中是正鼓，靠近侧边的是侧鼓。到听辨台上，圆点标出正鼓，菱形标出侧鼓。',
    facts: [
      ['出土地点', '湖北随州'],
      ['出土编钟', '全套 65 件'],
      ['教学测音', bells.length + ' 口钟 · ' + frequencies.length + ' 处'],
      ['复奏短句', melody.length + ' 个音'],
    ],
  },
  dunhuang: {
    title: '敦煌藻井',
    heading: '莫高窟的莲花井心',
    task: '选一片红色莲瓣，顺着它的边线向井心看。转动其中一圈，让断开的线重新接上，再看看相邻花瓣的颜色和叶脉能不能也对得上。',
    image: './cases/dunhuang/lotus.webp',
    alt: '方形边框内，八瓣莲花从井心向外层层展开的教学纹样',
    plate: '莲花纹样参考图',
    note: '从井心向外找两片相邻的红色花瓣。它们的尖端朝向不同，轮廓却相同。这样的重复能帮你判断两段线条是否接对。',
    facts: [
      ['图案依据', '莫高窟第 407 窟'],
      ['井心纹样', '八瓣莲花'],
      ['练习圈层', layers.length + ' 圈'],
      ['每圈重复', '8 个单元'],
    ],
  },
  juyan: {
    title: '居延汉简',
    heading: '边塞的粮仓账',
    task: '试着把五枚散简排成一笔完整的月账。先找月初的库存，再按日期排好每次入粟和出粟的记录。最后一枚简上缺了一个字，前面的账目能帮你补出来吗？',
    image: caseCards.juyan.cover,
    alt: caseCards.juyan.alt,
    plate: '仓粟账简示意图',
    note: '从最右边的「月初」读起。中间三枚简都有日期，再往下读，留意「入」和「出」各出现了几次。最左边的方框表示缺字。',
    facts: [
      ['文书年代', '汉代'],
      ['练习材料', slips.length + ' 枚教学木简'],
      ['编联方向', '从右向左'],
      ['计量单位', '石'],
    ],
  },
} as const

export function StudyOverview({ details }: { details: Details }) {
  const card = caseCards[details.id]
  const overview = overviews[details.id]
  return (
    <CaseOverview
      id={details.id}
      title={overview.title}
      context={card.context}
      icon="play"
      href={card.introTarget}
      introduction={
        <>
          <h2>{overview.heading}</h2>
          <p>{details.background}</p>
          <h2>{details.subject}</h2>
          <p>{overview.task}</p>
        </>
      }
      gallery={
        <OverviewPlate
          heading={overview.plate}
          src={overview.image}
          alt={overview.alt}
          note={overview.note}
          credit={card.caption}
          source={{ url: details.url, title: details.source }}
        />
      }
      facts={overview.facts}
    >
      <section className="case-reading" aria-label="练习方法与教学说明">
        <div>
          <h2>{details.question}</h2>
          <p>{details.guide.join('')}</p>
        </div>
        <div>
          <h2>教学说明</h2>
          <p>{details.note}</p>
          <p>完成练习后，把观察到的现象和自己的推测分开写下，和操作记录一起保存到案卷。</p>
        </div>
      </section>
    </CaseOverview>
  )
}
