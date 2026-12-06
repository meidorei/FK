import { bedDistance, fromLine, tautEnd, lineLength, type BedPoint } from './baseline'
import { sight, type Pose, type WorldPoint } from './dive'
import {
  at,
  endLateralLimit,
  endSlack,
  frameCentre,
  frameCorners,
  patch,
  placedScale,
  placementHeight,
  project,
  type Placement,
  type Work,
} from './fieldwork'

export const placeLabels: Record<Placement, string> = {
  zero: '固定基线零端',
  orient: '固定四米端',
  frame: '放下方格框',
  scale: '放入比例尺',
}
export function PlacementGuide({
  tool,
  work,
  pose,
  aspect,
  point,
  issue,
}: {
  tool: Placement
  work: Work
  pose: Pose
  aspect: number
  point: BedPoint | null
  issue: string
}) {
  const h = placementHeight(tool)
  const centre =
    tool === 'zero'
      ? work.relaying && work.baseline
        ? work.baseline.a
        : { east: 0, north: 0 }
      : tool === 'orient'
        ? fromLine(work.baseline, lineLength)
        : tool === 'frame'
          ? frameCentre
          : { east: work.frameAt?.east ?? frameCentre.east, north: patch.front - 0.064 }
  const path = (pts: WorldPoint[]) => {
    const uv = pts.map((p) => project(pose, p, aspect))
    return uv.some((p) => !p) ? undefined : uv.map((p) => p!.u * 1000 + ',' + p!.v * 1000).join(' ')
  }
  const [rx, rz] =
    work.relaying && (tool === 'zero' || tool === 'orient')
      ? [0.13, 0.13]
      : tool === 'zero'
        ? [0.38, 0.45]
        : tool === 'orient'
          ? [0.32, 0.19]
          : tool === 'frame'
            ? [0.15, 0.1]
            : [0.19, 0.075]
  let outline: WorldPoint[]
  if (tool === 'orient' && work.baseline && !work.relaying) {
    const a = work.baseline.a
    const left = Math.asin((-endLateralLimit - a.east) / lineLength),
      right = Math.asin((endLateralLimit - a.east) / lineLength)
    const arc = (length: number) =>
      Array.from({ length: 15 }, (_, i): WorldPoint => {
        const angle = left + ((right - left) * i) / 14
        return [a.east + length * Math.sin(angle), h, a.north + length * Math.cos(angle)]
      })
    outline = [...arc(lineLength - endSlack), ...arc(lineLength + endSlack).reverse()]
  } else if (tool === 'frame' || tool === 'scale') {
    outline = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, z]) => [centre.east + x * rx, h, centre.north + z * rz])
  } else {
    outline = Array.from({ length: 41 }, (_, i) => [
      centre.east + rx * Math.cos((i * Math.PI) / 20),
      h,
      centre.north + rz * Math.sin((i * Math.PI) / 20),
    ])
  }
  const zone = path(outline)
  const marker =
    point && work.relaying && tool === work.relaying && !issue
      ? centre
      : point && tool === 'orient' && !issue && work.baseline
        ? tautEnd(work.baseline.a, point)
        : point
  const dot = marker && project(pose, [marker.east, h, marker.north], aspect)
  const nearby =
    pose.lamp && sight(pose, at([centre.east, h, centre.north])).range < (pose.turbid ? 1.45 : 2.2)
  return (
    <svg
      aria-hidden="true"
      className={'nh-placement-guide' + (issue ? ' invalid' : '')}
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
    >
      {nearby && zone && <polygon className="nh-placement-zone" points={zone} />}
      {dot && marker && sight(pose, at([marker.east, h, marker.north])).range < 2.25 && (
        <>
          {tool === 'frame' && <polygon className="nh-ghost-tool" points={path(frameCorners(marker))} />}
          {tool === 'scale' && <polyline className="nh-ghost-tool" points={path(placedScale(marker))} />}
          {tool === 'orient' && work.baseline && bedDistance(work.baseline.a, marker) > 0.01 && (
            <polyline
              className="nh-ghost-tool"
              points={path([
                [work.baseline.a.east, h, work.baseline.a.north],
                [marker.east, h, marker.north],
              ])}
            />
          )}
          <g className="nh-drop-cross" transform={'translate(' + dot.u * 1000 + ' ' + dot.v * 1000 + ')'}>
            <path d="M-13 0H13 M0 -18V18" />
          </g>
        </>
      )}
    </svg>
  )
}
