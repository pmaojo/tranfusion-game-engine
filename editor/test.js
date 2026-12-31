import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const binary=fileURLToPath(new URL('../target/tranfusion',import.meta.url))
for(const sphere of [0,1]){
  test((sphere?'Sphere':'Box')+' falls and settles on the static platform',()=>{
    const args=[0,-.5,0,10,1,10,0,0,-1,0,0,0, 0,3,0,1,1,1,1,sphere,-1,0,0,0]
    const simulate=()=>execFileSync(binary,args.map(String),{encoding:'utf8'})
    const output=simulate()
    assert.equal(output,simulate())
    const values=output.trim().split(/\s+/).map(Number)
    assert.equal(values.length,360*14)
    assert.ok(values.every(Number.isFinite))
    assert.ok(values[8]<3 && values[8]>2.9)
    assert.equal(values.at(-13),-.5)
    assert.ok(Math.abs(values.at(-6)-.5)<.01)
  })
}
test('An impulse fires once after 30 steps',()=>{
  const args=[0,5,0,1,1,1,1,0,30,3,0,0]
  const data=execFileSync(binary,args.map(String),{encoding:'utf8'}).trim().split(/\s+/).map(Number)
  assert.equal(data[29*7],0)
  assert.ok(Math.abs(data[30*7]-.05)<.001)
  assert.ok(Math.abs(data[31*7]-.1)<.001)
})
