import { useState } from 'react'
import { cultureSource, museum, photo, provenance, siteSource } from './catalog'
import { Inspection } from './ModelView'

const photoNotes: Record<string, string> = {
  DP257874: '两只环耳伸出壶腹的轮廓，能透过耳孔看见背景。沿腹部的一束弧线往旁边看，几条细线一起转弯，围出了旋纹。',
  DP257882: '这次一只环耳正对镜头，看起来像腹壁上的凸块。换回第一面，从侧面就能看清环耳的开孔。',
  DP257883: '看两耳之间的下腹。彩带在一排下垂的弧纹处收住，往下露出陶胎本身的颜色，壶身也逐渐收向平底。',
  DP257884: '把目光从腹部的旋纹移到壶颈。肩头的细线绕成几圈，颈上画的是三角纹。画在不同部位的纹样可以帮你给碎片定向。',
}

export function Credit() {
  return (
    <div className="credit">
      <h3>馆藏原型与摄影</h3>
      <p>
        {museum.name}，{museum.object}，藏品 {museum.accession}。陶器高 {museum.heightCm} 厘米，{museum.date}
        。馆方将四张馆藏照片标为 Public Domain。
      </p>
      <p>{provenance}</p>
      <h3>本课三维复原</h3>
      <p>
        依据四面馆藏照片建立器形、环耳与彩绘表面。底面纹理取自下腹素胎，内壁、器耳截面与断缘按教学需要补建。拼合和现场共用这组网格。
      </p>
      <small>{museum.credit}</small>
      <div className="source-links">
        <a href={museum.url} target="_blank" rel="noreferrer">
          查阅原始馆藏档案 ↗
        </a>
        <a href={cultureSource.url} target="_blank" rel="noreferrer">{cultureSource.title} ↗</a>
        <a href={siteSource.url} target="_blank" rel="noreferrer">{siteSource.title} ↗</a>
      </div>
      <h3>同一藏品的另一份教学建模</h3>
      <p>
        Ergane 团队在 Sketchfab 发布了独立版本，由 Marcos Henrique Volpato 建模、Vander Gabriel Camargo
        制作贴图，采用 CC BY 4.0。可打开与本课复原对照。
      </p>
      <div className="source-links">
        <a
          href="https://sketchfab.com/3d-models/vaso-chines-chinese-vase-3a769a2532c2478b8b3aeacf63f8bff8"
          target="_blank"
          rel="noreferrer"
        >
          查看 Ergane 模型 ↗
        </a>
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
          参照模型许可 ↗
        </a>
      </div>
    </div>
  )
}
export function MuseumPhotos() {
  const [index, setIndex] = useState(0)
  const current = museum.photos[index]
  return (
    <div className="mj-gallery">
      <div className="mj-panel-head">
        <h2>馆藏原照</h2>
        <span>
          {index + 1} / {museum.photos.length}
        </span>
      </div>
      <figure>
        <div className="mj-photo-plate">
          <img src={photo(current)} alt={'半山彩陶壶馆藏照片，第 ' + (index + 1) + ' 面'} />
        </div>
        <figcaption>
          <p className="mj-photo-note" aria-live="polite">{photoNotes[current]}</p>
          <small><span className="mono">{museum.accession}</span> · {museum.name} · Public Domain</small>
        </figcaption>
      </figure>
      <div className="mj-thumbs">
        {museum.photos.map((p, i) => (
          <button
            key={p}
            onClick={() => setIndex(i)}
            aria-pressed={i === index}
            aria-label={'查看馆藏照片第 ' + (i + 1) + ' 面'}
          >
            <img src={photo(p)} alt="" />
          </button>
        ))}
      </div>
      <a className="mj-text-btn" href={museum.url} target="_blank" rel="noreferrer">
        打开博物馆藏品页 ↗
      </a>
    </div>
  )
}
export function Restored() {
  return (
    <div className="mj-columns mj-exhibit">
      <section className="mj-result">
        <Inspection />
        <div className="mj-museum-label">
          <h2>半山彩陶壶</h2>
          <p>
            {museum.culture}　{museum.date}　器高 {museum.heightCm} cm
          </p>
          <small>打开接缝，沿壶肩追踪同一道黑彩。再转到侧面，观察两只环耳如何从腹壁展开。彩带、器壁弧度和断缘提供三种相互印证的线索。</small>
        </div>
      </section>
      <MuseumPhotos />
    </div>
  )
}
