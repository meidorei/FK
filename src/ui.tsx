import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { Icon, type IconName } from './icons'
import type { CaseData } from './case'
import type { Action, Result, Run } from './investigation'

export type Page = 'home' | 'field' | 'lab' | 'archive'
export const routes: Record<Page, string> = {
  home: '探方概览',
  field: '发掘现场',
  lab: '拼合实验台',
  archive: '调查案卷',
}
export type GameProps = {
  data: CaseData
  result: Result
  run: Run
  act: (a: Action) => Promise<void>
  go: (page: Page) => void
}
export function scrollToSection(id: string) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' })
}

export function Button({
  children,
  icon,
  onClick,
  disabled = false,
  kind = 'primary',
  type = 'button',
}: {
  children: ReactNode
  icon?: IconName
  onClick?: () => void
  disabled?: boolean
  kind?: 'primary' | 'secondary' | 'quiet'
  type?: 'button' | 'submit'
}) {
  return (
    <button type={type} className={'btn ' + kind} onClick={onClick} disabled={disabled}>
      {icon && <Icon name={icon} />}
      <span>{children}</span>
    </button>
  )
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
  appearance,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  wide?: boolean
  appearance?: 'guide'
}) {
  const ref = useRef<HTMLDialogElement>(null),
    label = useId()
  // 在弹窗移出 DOM 前关闭，让浏览器将焦点还给打开它的控件。
  useLayoutEffect(() => {
    const d = ref.current
    if (!d) return
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={['dialog', wide && 'wide', appearance === 'guide' && 'guide-dialog']
        .filter(Boolean)
        .join(' ')}
      aria-labelledby={label}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            onClose()
        }
      }}
    >
      <header>
        <h2 id={label}>{title}</h2>
        <button className="icon-btn" aria-label="关闭窗口" onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      {children}
    </dialog>
  )
}
export function Credit({ data }: { data: CaseData }) {
  return (
    <div className="credit">
      <b>标本与原始摄影</b>
      <p>
        {data.source.authors.join(' · ')}，Daxinzhuang-18K
        1.0.0。原始照片保留色卡与编号。封面陶片和探方为程序化三维教学重建，外壁纹理、预览图和流程配图使用 AI
        教学美术。
      </p>
      <div className="source-links">
        <a href={data.source.doi} target="_blank" rel="noreferrer">
          原始数据集
        </a>
        <a href="./cases/h690/expert_confirmed_physical_refit_pairs.xlsx" download>
          专家拼合表
        </a>
        <a href={data.source.licenseUrl} target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
        <a href="./cases/h690/models/cord-marked-sherd.glb" download>
          下载教学陶片模型（GLB）
        </a>
      </div>
    </div>
  )
}
export function Manual({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="田野操作手册" onClose={onClose}>
      <div className="manual-list">
        <section>
          <Icon name="brush" />
          <div>
            <h3>先找断缘，再逐笔清土</h3>
            <p>
              从上层 B2 开始。点右侧布方图上的探点，镜头会移到对应土面。按住拖动即可逐笔清扫。可以放大到 2.5
              倍，切换细刷或平移视野。键盘可聚焦土面按空格辅助清扫。
            </p>
          </div>
        </section>
        <section>
          <Icon name="pin" />
          <div>
            <h3>取出以前，留下位置</h3>
            <p>陶片出露后可拍摄现场、登记并装袋。直接取出也可以继续，事后补记只会保存你的回忆。</p>
          </div>
        </section>
        <section>
          <Icon name="compare" />
          <div>
            <h3>沿断缘比对两件标本</h3>
            <p>从标本盘取两片上三维桌，移动、翻面，点选各自的疑似断边。提交后可拉开教学土层，回看原位登记和现场照片。</p>
          </div>
        </section>
        <section>
          <Icon name="file" />
          <div>
            <h3>让结论与证据相称</h3>
            <p>
              在案卷引用记录并结案。证据不足同样是有效结论。存档保存在本机当前浏览器，可打印或另存为 PDF。
            </p>
          </div>
        </section>
      </div>
      <Button onClick={onClose}>回到调查</Button>
    </Modal>
  )
}
