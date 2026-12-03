import { useEffect, useState } from 'react'
import { Button, Modal } from '../ui'
import { PotteryViewer } from '../model/PotteryViewer'
import { SpecimenProfile } from '../excavation/FieldGuide'
import { specimenNotes } from '../excavation/specimenNotes'
import { Icon } from '../icons'
import type { Specimen } from '../case'
import { getPhotoStudy, type Study } from '../model/photoStudy'
export function StudyDialog({
  specimen,
  onClose,
  fromField = false,
}: {
  specimen: Specimen
  onClose: () => void
  fromField?: boolean
}) {
  const { id } = specimen
  const [reading, setReading] = useState(false)
  const [study, setStudy] = useState<Study>(),
    [error, setError] = useState(false)
  useEffect(() => {
    let live = true
    getPhotoStudy(specimen)
      .then((s) => {
        if (live) setStudy(s)
      })
      .catch(() => {
        if (live) setError(true)
      })
    return () => {
      live = false
    }
  }, [specimen])
  const title = id + (reading ? ' · 陶片介绍' : fromField ? ' · 陶片三维模型' : ' · 立体观察')
  return (
    <Modal wide title={title} appearance={reading ? 'guide' : undefined} onClose={onClose}>
      {reading && (
        <>
          <SpecimenProfile s={specimen} />
          <div className="dialog-actions">
            <Button onClick={() => setReading(false)}>返回三维模型</Button>
          </div>
        </>
      )}
      <div hidden={reading}>
        <div className="study-stage">
          <img src={'./cases/h690/surface/' + id + '-exterior.webp'} alt={id + ' 外表面轮廓'} />
          {study && <PotteryViewer study={study} title={id + ' 陶片'} />}
          {error && <p>立体材料读取失败，仍可观察原始照片。</p>}
        </div>
        <div className="study-intro">
          <h3>{specimenNotes[id].title}</h3>
          <button onClick={() => setReading(true)}>
            <Icon name="book" size={16} />
            阅读陶片介绍
          </button>
        </div>
        <p>轮廓与内外壁纹理取自这件标本的原始照片。断口厚度和弯曲程度为教学重建。</p>
        {id === 'JD02017' && <p>放低视角，顺着浅色器口走到两端。圆滑的原生唇缘逐渐过渡到粗糙的破口。</p>}
        {id === 'JD00076' && <p>试着斜看同一条绳纹。清扫时凸起先露出，低洼的纹沟里会暂留细土。</p>}
        {fromField && (
          <Button kind="secondary" onClick={onClose}>
            返回发掘现场
          </Button>
        )}
      </div>
    </Modal>
  )
}
