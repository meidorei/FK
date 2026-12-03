import { useState } from 'react'
import { museum, photo, provenance } from './catalog'
import { Inspection } from './ModelView'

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
        依据四面馆藏照片建立器形、环耳与彩绘表面。内壁、器耳截面与断缘按教学需要补建。拼合和现场共用这组网格。
      </p>
      <small>{museum.credit}</small>
      <div className="source-links">
        <a href={museum.url} target="_blank" rel="noreferrer">
          查阅原始馆藏档案 ↗
        </a>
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
  return (
    <div className="mj-gallery">
      <div className="mj-panel-head">
        <h2>馆藏原照</h2>
        <span>
          {index + 1} / {museum.photos.length}
        </span>
      </div>
      <figure>
        <img src={photo(museum.photos[index])} alt={'半山彩陶壶馆藏照片，第 ' + (index + 1) + ' 面'} />
        <figcaption>
          {museum.accession} <span>馆藏摄影 · Public Domain</span>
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
