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

const settlement = f3.settlement
const sourceUrl = new Map(f3.sources.filter(s => s.id).map(s => [s.id, s.url]))
for (const [id, item] of Object.entries({f11:'0450', sinker:'0470', f34:'1080', f35:'1100', palettes:'1110'})) {
  assert.equal(new URL(sourceUrl.get(id)).searchParams.get('levelId'), 'sk.d_0001_0080_0010_0030_' + item)
}
assert.deepEqual(Object.values(settlement.houses).map(h => [h.id, h.lengthM, h.widthM, h.depthM]), [
  ['F34', 4.9, 4.2, 0.20], ['F35', 3.10, 2.60, 0.30],
])
for (const [key, file, digest, run, metres] of [
  ['upper', 'sk_0014088.jpg', 'e482280b8b3d5a8122583ce9679df7346722e44ad7e2a1108a4b7bb7e6c4a4bb', 296, 2],
  ['lower', 'sk_0014090.jpg', '7b03c70474aecaad759b9f241a4631c4692998194d37fa87a9e4e32c96636648', 197, 1],
]) {
  const h = settlement.houses[key]
  assert.equal(new URL(h.plateUrl).searchParams.get('fileName'), file)
  assert.equal(h.imageSha256, digest)
  assert.deepEqual([h.scaleBarPx[1] - h.scaleBarPx[0], h.scaleBarM], [run, metres])
  const axisM = [0, 1].map(axis => {
    const px = h.outlinePx.map(p => p[axis])
    return (Math.max(...px) - Math.min(...px)) * metres / run
  })
  assert.ok(Math.abs(Math.max(...axisM) - h.lengthM) < 0.10 && Math.abs(Math.min(...axisM) - h.widthM) < 0.10)
  assert.ok(h.profilePx.length > 15 && h.profilePx.every(([x], i, points) => !i || x > points[i - 1][0]))
}
assert.ok(settlement.houses.lower.floorPx.length > 30)
assert.deepEqual(settlement.palettes.map(p => [p.color, p.lengthCm, p.thicknessCm]), [['白', 20.0, 1.4], ['红', 19.6, 1.6]])
assert.deepEqual([settlement.sinker.lengthCm, settlement.sinker.diameterCm], [3.5, 3.2])
assert.deepEqual(settlement.excavations.map(s => [s.source, s.houses, s.pits, s.walls]), [
  ['fieldwork', 39, null, 3], ['exhibition', 51, 11, 4],
])
assert.deepEqual(settlement.sites.map(s => [s.name, s.source]), [['大嘴子', 'exhibition'], ['双砣子', 'shuangtuozi']])
assert.equal(new URL(sourceUrl.get('shuangtuozi')).hostname, 'whly.ln.gov.cn')
console.log('大嘴子叠压房址、两方石砚、陶网坠、发掘统计及邻址来源通过校验。')

const atlas = JSON.parse(await readFile(new URL('../../../../public/cases/dazuizi/landscape.json', import.meta.url), 'utf8'))
const locations = new Map(atlas.locations.map(l => [l.id, l]))
assert.equal(sourceUrl.size, f3.sources.length)
for (const ref of f3.findReferences) {
  assert.ok(sourceUrl.has(ref.source), ref.source)
  for (const find of ref.finds) {
    const [id, kind] = find.split('/')
    const locus = locations.get(id)
    assert.ok(locus && (kind === 'wall' ? locus.trace : locus.finds?.includes(kind)), find)
  }
}
assert.deepEqual(f3.findReferences.find(ref => ref.label.includes('红白石砚'))?.finds, ['F35/redPalette', 'F35/whitePalette'])
assert.equal(new URL(sourceUrl.get('field-history')).searchParams.get('id'), '151')
assert.equal(new URL(sourceUrl.get('report-1987')).searchParams.get('docid'), 'alma991012614599703407')
assert.equal(new URL(sourceUrl.get('museum-photos')).pathname, '/resfile/PDF/20210317/PDF/b10_screen.pdf')
assert.equal(locations.size, atlas.locations.length)
assert.equal(new URL(atlas.map).searchParams.get('fileName'), 'sk_0013967.jpg')
assert.deepEqual(atlas.locations.filter(l => l.id.startsWith('F')).map(l => l.id), Array.from({ length: 39 }, (_, i) => 'F' + (i + 1)))
assert.deepEqual(atlas.locations.filter(l => l.area === 2).map(l => l.id), ['F37', 'F38', 'F39', 'H6'])
for (const l of locations.values()) {
  assert.ok(l.p[0] >= 0 && l.p[0] < atlas.referenceWidth && l.p[1] >= 0 && l.p[1] < atlas.referenceHeight)
  if (l.finds) assert.match(l.source, /^\d{4}$/)
  if (l.under) assert.equal(locations.get(l.under)?.area, l.area)
}
for (const [id, source, find] of [['F8','0310','spindle'],['F11','0450','sinker'],['F16','0640','stonework'],['F22','0750','pestle'],['F27','0940','largeSpindle'],['F35','1100','whitePalette']]) {
  assert.equal(locations.get(id).source, source)
  assert.ok(locations.get(id).finds.includes(find))
}
assert.deepEqual(['F36','F35'].map(id => locations.get(id).under), ['F35','F34'])
console.log('大嘴子 39 座房址、两发掘区、重点器物的分房档案及叠压顺序通过校验。')

const housePlans = JSON.parse(await readFile(new URL('../dazuizi/house-plans.json', base), 'utf8'))
assert.equal(housePlans.sha256, 'a70eef76e265434412e1a0bd4a91aa661081874eddaf232afb3254761a5c4147')
assert.equal(new URL(atlas.map).searchParams.get('fileName'), housePlans.plate)
assert.deepEqual(housePlans.imageSize, [1048,1147])
const houseForms = new Map(housePlans.forms.map(h => [h.id,h]))
assert.equal(houseForms.size,housePlans.forms.length)
assert.ok(housePlans.forms.every(h => /^\d{4}$/.test(locations.get(h.id)?.source)))
for (const [id,record,posts] of [['F2','0080',18],['F4','0180',8],['F13','0510',48],['F15','0580',17],['F18','0690',12],['F21','0700',9],['F38','1220',8]]) {
  assert.equal(locations.get(id).source,record)
  assert.equal(houseForms.get(id).posts,posts)
}
assert.deepEqual(houseForms.get('F2').inner, [3.15,3.60])
assert.deepEqual(['F2','F8','F13','F16','F22','F23'].map(id => houseForms.get(id).entry), ['南','西北','西','东北','西北','西南'])
assert.deepEqual(['F7','F31'].map(id => houseForms.get(id).cutBy), ['H1','F30'])
for (const row of housePlans.plans) {
  assert.ok(locations.has(row.id))
  assert.ok(row.edge.length >= 4)
  assert.ok([...row.edge,...(row.marks ?? [])].every(([x,y]) => x>=0 && y>=0 && x<housePlans.imageSize[0] && y<housePlans.imageSize[1]))
  if(row.sign) assert.ok(row.reading && row.marks.length && ['mapDots','mapStones','mapEdge'].includes(row.sign))
}
console.log('大嘴子房址总图转绘、双重坑壁、柱洞数量、入口方向和两处打破关系通过校验。')

const samples = JSON.parse(await readFile(new URL('../../../../public/cases/dazuizi/specimens.json', import.meta.url), 'utf8')).records
const sampleById = new Map(samples.map(s => [s.id,s]))
assert.equal(sampleById.size,samples.length)
for (const [id, record, acrossCm, heightCm] of [
  ['F8/spindle','0330',3.9,1],['F27/largeSpindle','0960',6.4,0.5],['F11/sinker','0470',3.2,3.5],
  ['F35/redPalette','1110',19.6,1.6],['F35/whitePalette','1110',20,1.4],['F22/pestle','0760',11.3,undefined],
  ['F22/doubleSocket','0770',20,7],['F36/stand','1140',11.6,8],['F37/diskStone','1170',7.5,3],
  ['F38/plate','1230',12.4,6.4],['F10/roller','0420',7,5.5],['F3/grain','0150',undefined,undefined],
]) {
  const sample = sampleById.get(id)
  assert.deepEqual([sample.record, sample.acrossCm, sample.heightCm], [record,acrossCm,heightCm])
  const [locus,kind] = id.split('/')
  assert.ok(locations.get(locus).finds.includes(kind))
  if (sample.pair) assert.ok(sampleById.has(sample.pair))
}
console.log('文物观察台 12 项参考标本的归属、图录编号及有据可查的测量轴通过校验。')

const shipRoot = new URL('../nanhai/', base)
const ship = JSON.parse(await readFile(new URL('case.json', shipRoot), 'utf8'))
const shipSources = new Map(ship.sources.map(s => [s.id, s.url]))
assert.equal(shipSources.get('water'), 'https://www.msrmuseum.com/News/Detailed/1222')
assert.equal(shipSources.get('depth'), 'https://www.chinasilkmuseum.com/jz/info_15.aspx?itemid=27681')
assert.equal(shipSources.get('offset'), 'https://maritimearchaeologytrust.org/wp-content/uploads/2022/11/Volunteers-Fieldwork-Guidance-Manual-updated.pdf#page=8')
assert.match(ship.dive.provenance, /教学模型/)
assert.ok(ship.dive.bedDepth >= 24 && ship.dive.bedDepth <= 26)
assert.deepEqual(ship.dive.sites.map(s => s.code), ['U01', 'U02'])
for (const [id, source] of [['pin','formation'],['loose','recovery'],['section','sampling']]) {
  const observation = ship.dive.fieldwork[id]
  assert.equal(observation.source, source)
  assert.ok(shipSources.has(source) && observation.basis.includes('教学'))
}
assert.equal(shipSources.get('recovery'), 'https://msrmuseum.com/News/Detailed/1223')
assert.equal(shipSources.get('formation'), 'https://img.dpm.org.cn/Uploads/file/2025/06/19/1750318605QEZMgXdaY260.pdf#page=5')
assert.equal(shipSources.get('sampling'), 'https://www.msrmuseum.com/News/Detailed/1264')
assert.ok(ship.dive.sites.every(s => s.north > 0 && s.north < ship.dive.baselineLength &&
  Number.isFinite(s.east) && s.point?.length && !ship.finds.some(f => f.code === s.code)))
assert.equal(shipSources.get('imaging'), 'https://doi.org/10.3390/min16070697')
assert.equal(ship.images.licenseUrl, 'https://creativecommons.org/licenses/by/4.0/')
assert.deepEqual(ship.images.files.map(f => [f.file,f.figure]), [['hull.webp',2],['cover.webp',2],['sample.webp',3],['ct.webp',4]])
for (const image of ship.images.files) {
  const buffer = await readFile(new URL(image.file, shipRoot))
  assert.equal(createHash('sha256').update(buffer).digest('hex'), image.sha256, image.file)
}
assert.deepEqual(ship.finds.map(f => [f.id,f.station,f.source]), [
  ['pin','port','formation'],['weight','silt','formation'],['bowls8','c8','cargo'],
  ['jar','c8','cargo'],['bottle','c8','cargo'],['bowls11','c11','cargo'],
])
assert.equal(new Set(ship.finds.map(f=>f.code)).size,6)
assert.ok(ship.finds.every(f=>shipSources.has(f.source) && ship.stations.some(s=>s.id===f.station)))
console.log('南海Ⅰ号的原址测绘、钢钎、泥样与瓷器提取出处、教学位置、旧档和图像授权通过校验。')
