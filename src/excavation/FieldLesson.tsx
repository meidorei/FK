import { useState } from 'react'
import { Icon } from '../icons'

export function FieldLesson({
  fraction,
  taken,
  registered,
}: {
  fraction: number
  taken: boolean
  registered: boolean
}) {
  const [answer, setAnswer] = useState<'match' | 'clue' | null>(null)
  const step = taken || fraction >= 0.85 ? 2 : fraction > 0.06 ? 1 : 0
  const stages = [
    ['找断缘', '在标记附近找与土粒不同的连续边缘。先顺着边缘轻扫一小段，观察新露出的表面。'],
    ['辨陶面', '沿已经显露的边缘来回扫，把视野向相邻土面展开。留意陶面上的纹理能否连续。'],
    [
      '记原位',
      registered
        ? '你已留下这一片的原位记录。实验台可以把这个发现点与另一片的记录一同比较。'
        : taken
          ? '这一片已经离开原位。仍可写下记忆中的层位，案卷会将它标为补记。'
          : '先拍下原位、登记模拟层位和网格，再提取。以后判断两片是否跨层，要用到这份现场证据。',
    ],
  ]
  return (
    <section className="field-lesson" aria-label="现场教学">
      <div className="lesson-kicker">
        <Icon name="book" size={16} />
        现场教学<span>{step + 1} / 3</span>
      </div>
      <h3>{stages[step][0]}</h3>
      <p>{stages[step][1]}</p>
      {step === 2 && (
        <details className="lesson-quiz">
          <summary>想一想：相似纹理能说明什么？</summary>
          <div>
            <button onClick={() => setAnswer('match')}>已证实来自同器</button>
            <button onClick={() => setAnswer('clue')}>值得进一步比对</button>
          </div>
          {answer && (
            <p role="status">
              {answer === 'clue' ? '判断正确。' : '再看一层证据。'}
              纹理相似是一条线索，还要检查断缘，并查阅专家实物核验记录。
            </p>
          )}
        </details>
      )}
    </section>
  )
}
