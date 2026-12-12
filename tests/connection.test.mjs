import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

test('Canvas connection reveals one path between two ready anchors and seeks without history', () => {
  const source = readFileSync(new URL('../design-system/components/connection.js', import.meta.url), 'utf8')
  let paths, lights, points
  const c = {
    globalAlpha: 1, save(){}, restore(){}, beginPath(){points=[]},
    moveTo(...p){points.push(p)}, lineTo(...p){points.push(p)}, stroke(){paths.push(points)}
  }
  const paint = runInNewContext(source+'\nconnection', {
    c, aqua: '#00ffe1', smooth: x=>x*x*(3-2*x), spark: (...p)=>lights.push(p.slice(0,2))
  })
  function seek(frame,draw=(frame-7)/4) {
    paths=[]; lights=[]
    paint([10,20,frame>=3],[210,120,frame>=6 && frame<16],draw,
      {pulse:.5, opacity:frame===15 ? 0 : 1})
    return {paths,lights}
  }
  const mid = seek(9)
  paths=[]; lights=[]
  paint([10,20,false],[210,120,true],1,{pulse:.5})
  assert.deepEqual({paths,lights},{paths:[],lights:[]})
  for (const frame of [2,3,5,16]) assert.deepEqual(seek(frame,1), {paths:[],lights:[]})
  for (const frame of [0,2,3,5,6,7,15,16]) assert.deepEqual(seek(frame), {paths:[],lights:[]})
  for (let frame=8;frame<=11;frame++) {
    const {paths,lights} = seek(frame)
    assert.ok(paths.length)
    for (const path of paths) {
      assert.deepEqual(path,paths[0])
      assert.deepEqual(path[0],[10,20])
      assert.equal(path.at(-1)[0],10+50*(frame-7))
    }
    assert.deepEqual(lights,frame===11 ? [[110,70]] : [])
  }
  assert.deepEqual(seek(14).paths[0].at(-1),[210,120])
  for (const f of [15,9,16,5,12,8,9]) {
    const sample = seek(f)
    if (f===9) assert.deepEqual(sample,mid)
  }
})
