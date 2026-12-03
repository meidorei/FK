import { expect, it } from 'vitest'
import { stride, vessel } from './vessel'

it('各道接缝两侧在整器上重合，黑彩采样跨片连续', () => {
  const { meshes, seams } = vessel()
  const key = (v:Float32Array,i:number) => [v[i],v[i+1],v[i+2]].map(n=>Math.round(n*1e5)).join(',')
  const maps = meshes.map(({vertices:v}) => {
    const uv = new Map<string,number[]>()
    for(let i=0;i<v.length;i+=stride) if(v[i+8]===0)uv.set(key(v,i),[v[i+6],v[i+7]])
    return uv
  })
  for(const {a,b,lines} of seams){
    for(let i=0;i<lines.length;i+=3){
      const k=key(lines,i),left=maps[a].get(k),right=maps[b].get(k)
      expect(left).toBeDefined();expect(right).toBeDefined()
      const delta=left![0]-right![0]
      expect(Math.abs(delta-Math.round(delta))).toBeLessThan(1e-5)
      expect(Math.abs(left![1]-right![1])).toBeLessThan(1e-5)
    }
  }
})

it('两只环耳都在附着器壁处展宽，中央留出可穿过的孔', () => {
  for(const [id,sign] of [[1,1],[3,-1]]){
    const v=vessel().meshes[id].vertices
    let root=0,neck=0,inner=Infinity,belly=0
    for(let i=0;i<v.length;i+=stride){
      if(v[i+8]===3){
        const t=v[i+6]
        if(t===0) root=Math.max(root,Math.abs(v[i+2]))
        if(Math.abs(t-.5)<.015){
          neck=Math.max(neck,Math.abs(v[i+2]));inner=Math.min(inner,sign*v[i])
        }
      }else if(v[i+8]===0&&Math.abs(v[i+1]+.214)<.022) belly=Math.max(belly,sign*v[i])
    }
    expect(root).toBeGreaterThan(neck*1.4)
    expect(inner-belly).toBeGreaterThan(.025)
  }
})
