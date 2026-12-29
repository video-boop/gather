import test from 'node:test'
import assert from 'node:assert/strict'
import { cropRectangle } from '../lib/image-crop.ts'
test('portrait and landscape crops stay inside the original at every corner and zoom', () => {
 for (const [w,h] of [[400,1200],[1600,900],[512,512]]) for (const aspect of [1,15/4]) for (const zoom of [1,2,4]) for (const x of [-1,0,1]) for (const y of [-1,0,1]) {
 const c = cropRectangle(w,h,aspect,zoom,x,y)
 assert.ok(c.x >= 0 && c.y >= 0 && c.x+c.width <= w+1e-8 && c.y+c.height <= h+1e-8)
 assert.ok(Math.abs(c.width/c.height-aspect)<1e-8)
 }
})
test('center, clamping and invalid dimensions', () => {
 assert.deepEqual(cropRectangle(1000,500,1,1,0,0),{x:250,y:0,width:500,height:500})
 assert.deepEqual(cropRectangle(1000,500,1,0,20,-20),{x:500,y:0,width:500,height:500})
 assert.throws(()=>cropRectangle(0,500,1,1,0,0))
})
