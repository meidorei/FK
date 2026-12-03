import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { crc32 } from 'node:zlib'

const base = new URL('../../../../public/cases/h690/', import.meta.url)
const read = (name) => readFile(new URL(name, base))
const data = JSON.parse(await read('case.json'))
const source = JSON.parse(await read('source-records.json'))
const surfaces = JSON.parse(await read('surface-map.json'))
assert.equal(data.source.license, 'cc-by-4.0')
assert.equal(data.source.doi, 'https://doi.org/10.5281/zenodo.21553799')
assert.ok(data.source.authors.length > 0)
assert.equal(data.specimens.length, 15)
const ids = new Set(),
  spots = new Set(),
  photos = new Set()
for (const s of data.specimens) {
  const ref = source.specimens[s.id]
  assert.ok(ref && !ids.has(s.id), s.id + ' 重复或缺少源表记录')
  ids.add(s.id)
  const surface = surfaces[s.id]
  assert.ok(
    surface?.footprint.length > 45 &&
      surface.footprint.every((n) => Number.isInteger(n) && n >= 0 && n < 72 * 48),
    s.id + ' 教学陶面范围',
  )
  assert.equal('H690_Layer_' + s.archiveLayer, ref.context, s.id)
  assert.equal(s.part, ref.part, s.id)
  assert.equal(s.vessel, ref.vessel, s.id)
  assert.ok([1, 2, 3].includes(s.spot.layer) && Number.isFinite(s.spot.x) && Number.isFinite(s.spot.z), s.id)
  const slot = s.spot.layer + '/' + s.spot.grid
  assert.ok(!spots.has(slot), slot)
  spots.add(slot)
  for (const face of ['exterior', 'interior']) {
    const path = s[face]
    assert.equal(path, 'photos/' + ref[face] + '.jpg', s.id + ' ' + face)
    assert.ok(!photos.has(path), path)
    photos.add(path)
    const jpg = await read(path)
    assert.equal(jpg.readUInt16BE(0), 0xffd8, path)
    assert.equal(jpg.readUInt16BE(jpg.length - 2), 0xffd9, path)
    assert.equal(crc32(jpg).toString(16).padStart(8, '0'), source.crc32[path], path)
    const texture = await read('surface/' + s.id + '-' + face + '.webp')
    assert.equal(texture.subarray(8, 12).toString(), 'WEBP', s.id + ' ' + face + ' 轮廓材质')
  }
}
assert.deepEqual(data.pairs, source.verifiedRows)
assert.equal(data.pairs.length, 3)
assert.ok(data.pairs.every((row) => row.ids.every((id) => ids.has(id)) && row.sourceRow > 1))
assert.ok(data.pairs.some((row) => data.mainPair.every((id) => row.ids.includes(id))))
assert.equal((await read('expert_confirmed_physical_refit_pairs.xlsx')).readUInt16BE(0), 0x504b)
const glb = await read('models/cord-marked-sherd.glb')
assert.equal(glb.readUInt32LE(0), 0x46546c67)
assert.equal(glb.readUInt32LE(4), 2)
assert.equal(glb.readUInt32LE(8), glb.length)
const model = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString())
assert.equal(model.meshes[0].primitives.length, 3)
console.log(
  ids.size + ' 件标本，' + photos.size + ' 张原始照片，' + data.pairs.length + ' 组专家拼合通过校验。',
)

const second = new URL('../majiayao/', base)
const teaching = JSON.parse(await readFile(new URL('case.json', second), 'utf8'))
const museumPhotos = {
  DP257874: 'c435e0bee9ae3e3166922107e48ac171bd8532beda27c240b97d6575abf262ed',
  DP257882: '81752c4f6caf0ce0999885116321a2f6d192ba96583f12544aac741211cebac5',
  DP257883: '253ec3ef03c2f96f1516cdf5122df762dac5d0f9e614527d83a61db392db8fad',
  DP257884: '744e2de55623181467dbda5fd8631cab9c0fbf230c2592dfcd3b68907780aa02',
}
assert.equal(teaching.museum.accession, '1992.165.9')
assert.equal(teaching.museum.heightCm, 34)
assert.equal(teaching.museum.photoRights, 'Public Domain')
assert.equal(teaching.museum.api, 'https://collectionapi.metmuseum.org/public/collection/v1/objects/44723')
assert.deepEqual(teaching.museum.photos, Object.keys(museumPhotos))
for (const [id, digest] of Object.entries(museumPhotos)) {
  const bytes = await readFile(new URL('photos/' + id + '.jpg', second))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), digest.toLowerCase(), id)
}
assert.equal(teaching.pieces.length, 8)
assert.equal(new Set(teaching.pieces.map(p => p.grid)).size, 8)
assert.deepEqual(teaching.pieces.map(p => p.id), Array.from({length:8},(_,i)=>'BS0'+(i+1)))
assert.ok(teaching.pieces.every(p => p.lesson && p.depth>0))
assert.match(teaching.provenance, /教学设计/)
console.log('半山彩陶壶馆藏号、4 张原照 SHA-256、8 件模拟断片与探点通过校验。')

const f3 = JSON.parse(await readFile(new URL('../dazuizi/case.json', base), 'utf8'))
assert.equal(f3.feature, 'F3 房址')
assert.equal(f3.vesselCount, 6)
assert.equal(f3.jars.length, f3.vesselCount)
assert.equal(new Set(f3.jars.map(j => j.label)).size, 6)
const plan = f3.plan
assert.equal(plan.imageId, 'sk_0013982.jpg')
assert.equal(plan.imageSha256, 'b31c6dea65a990dcbaaeeda8e12ef1275259683d270b7f62a2c6f8f80b35ea6e')
assert.ok(plan.sourceUrl.includes('sk.d_0001_0080_0010_0030_0150') && f3.sources.some(s => s.url === plan.sourceUrl))
assert.deepEqual(plan.imageSizePx, [892, 1039])
assert.deepEqual(plan.metreBarPx, [602, 799])
assert.equal(new URL(plan.plateUrl).searchParams.get('fileName'), plan.imageId)
assert.equal(plan.sectionLinePx.length, 2)
assert.ok(plan.sectionProfilePx.length > 30 && plan.sectionProfilePx.every(([x], i, a) => !i || x > a[i - 1][0]))
assert.deepEqual([plan.longAxisM, plan.shortAxisM, plan.depthM], [3.80, 3.70, 0.22])
assert.equal(plan.direction, '西北—东南')
assert.equal(plan.outlinePx.length, 48)
assert.deepEqual(plan.finds.map(p => p.id), Array.from({length: 15}, (_, i) => 1 + i))
assert.deepEqual(plan.postholes.map(p => p.id), [16, 17, 18, 19, 20])
assert.ok(plan.postholes.every(p => p.radiusPx > 0))
for (const p of [plan.originPx, ...plan.outlinePx, ...plan.sectionLinePx, ...plan.sectionProfilePx, ...[...plan.finds, ...plan.postholes].map(m => m.pixel)]) {
  assert.equal(p.length, 2)
  assert.ok(p.every((n, i) => Number.isInteger(n) && n >= 0 && n < plan.imageSizePx[i]))
}
const findIds = new Set(plan.finds.map(p => p.id))
assert.equal(new Set(f3.jars.map(j => j.planMark)).size, f3.vesselCount)
assert.ok(f3.jars.every(j => findIds.has(j.planMark) && j.size > 0))
assert.match(f3.evidence, /六罐炭化谷物/)
assert.match(f3.fieldAccount, /压碎.*烧结/)
assert.match(f3.layoutNote, /逐件对应尚待核对/)
assert.equal(f3.riceStudy.sourceUrl, 'https://doi.org/10.1177/0959683607085121')
assert.ok(f3.sources.some(s => s.url === f3.riceStudy.sourceUrl))
assert.ok(f3.sources.some(s => s.url === f3.riceStudy.photoUrl))
assert.equal(new URL(f3.riceStudy.photoUrl).hash, '#page=12')
assert.equal(f3.riceStudy.table, 1)
assert.deepEqual(f3.riceStudy.grain, {context: 'F3', lengthMm: 4.5, widthMm: 2.4})
assert.deepEqual(f3.riceStudy.spikelet, {context: 'F3:14', count: 42, lengthMm: 6.9, widthMm: 3.0})
assert.ok(f3.sources.some(s => s.url === 'https://www.dl-library.net.cn/wenxian/dlnet/content.php?id=488416'))
console.log('大嘴子 F3 图版与米尺、15 处遗物、5 个柱洞、6 个教学点和两行谷物测量记录通过校验。')
