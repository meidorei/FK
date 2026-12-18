export interface CoverQuote {
  text: string

  gloss: string
}

export interface CoverCopy {
  eyebrow: string
  title: string
  probe: CoverQuote
  square: CoverQuote
  enter: string
  backToCover: string
}

export const coverConfig: CoverCopy = {
  eyebrow: '手铲释天书 · FIELD ATLAS',
  title: '探方',
  probe: {
    text: '探赜索隐',
    gloss: '探幽发微，追根溯源',
  },
  square: {
    text: '方寸之间',
    gloss: '方寸之地，自有天地',
  },
  enter: '进入',
  backToCover: '返回封面',
}