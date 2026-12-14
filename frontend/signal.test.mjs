import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compose, loudness, findPauses, sobel, trimRecording, rmsDb} from './src/lesson/signal.ts'

test('aligned clip starts and inserted silence', () => {
  const clips = [new Float32Array(4410).fill(0.5), new Float32Array(4410).fill(1)]
  const mix = compose(clips, 22050, 360)
  assert.equal(mix.pcm.length, 16758)
  assert.deepEqual(mix.starts, [0, 0.56])
  const signal = loudness(mix.pcm, 22050)
  assert.ok(Math.abs(signal.db[0] + 6.0206) < .001)
  assert.deepEqual(findPauses(signal, -38), [{start:.2, end:.56}])
  assert.equal(signal.db.at(-1), 0)
  assert.equal(findPauses(loudness(compose(clips, 22050, 100).pcm, 22050), -38).length, 0)
})

test('detect weak sound and include partial final frames', () => {
  const data = new Float32Array(121).fill(0.01)
  const result = loudness(data, 1000)
  assert.deepEqual(findPauses(result, -45), [])
  assert.deepEqual(findPauses(result, -35), [{start:0,end:.121}])
})

test('Sobel detects a vertical step and rejects constant pixels', () => {
  const input = new Uint8ClampedArray(3*3*4)
  assert.equal(sobel(input,3,3)[4], 0)
  for (const i of [2,5,8]) input.fill(255,i*4,i*4+4)
  assert.equal(sobel(input,3,3)[4], 1020)
})

test('recording rejects silence and preserves both margins', () => {
  const samples = new Float32Array(1000)
  assert.equal(trimRecording(samples,1000), null)
  samples.fill(.3, 200, 800)
  assert.equal(trimRecording(samples,1000).length, 760)
})

import { characters, cueRange } from './src/lesson/scroll/passage.ts'

test('spoken lines highlight the right disciple in text shared by both', () => {
  const text = characters('子路问：“闻斯行诸？”子曰：“有父兄在，如之何其闻斯行之？”冉有问：“闻斯行诸？”子曰：“闻斯行之。”')
  const range = cueRange(text,'冉有','闻斯行诸？',['闻斯行之。'],0)
  assert.equal(range[0], text.lastIndexOf('闻斯行诸'))
  assert.equal(text.slice(...cueRange(text,'子路','闻斯行诸？',['有父兄在，','如之何其闻斯行之？'],2)), '如之何其闻斯行之')
  assert.equal(cueRange(text,'冉有','闻斯行诸？',['闻斯行之。'],1)[0], text.lastIndexOf('闻斯行之'))
  assert.deepEqual(cueRange('子夏问孝子曰色难','子夏','何为孝？',['色难。'],0), [0,4])
})


test('microphone meter and decoded clip share the same digital level scale', () => {
  const signal = new Float32Array(2048)
  assert.equal(rmsDb(signal), -100)
  signal.fill(-.5)
  assert.equal(rmsDb(signal), loudness(signal,48000).db[0])
  assert.equal(rmsDb(signal.fill(1)), 0)
})

import { stereo } from './src/lesson/signal.ts'

test('pan at the sample boundary preserves power and centers the teacher', () => {
  const [left, right] = stereo(new Float32Array(7).fill(1), [0,.2,.5], 10, [-.45,0,.45])
  assert.ok(left[1] > right[1])
  assert.equal(left[2], right[2])
  assert.equal(left[4], right[4])
  assert.ok(left[5] < right[5])
  left.forEach((l,i) => assert.ok(Math.abs(l*l+right[i]*right[i]-1) < 1e-6))
})

test('follow-up and retold question locate their own passages', () => {
  const text = characters('公西华曰：“由也问闻斯行诸，赤也惑，敢问。”子曰：“求也退，故进之；由也兼人，故退之。”')
  const args = [text, '公西华', '赤也惑，敢问。', ['求也退，故进之；','由也兼人，故退之。']]
  assert.equal(text.slice(...cueRange(...args,0,'曰')), '赤也惑敢问')
  assert.equal(text.slice(...cueRange(...args,2,'曰')), '由也兼人故退之')
  assert.deepEqual(cueRange('司马牛问君子子曰君子不忧不惧','司马牛','何为君子？',['君子不忧不惧。'],0),[0,6])
})

import { splitReply } from './src/lesson/signal.ts'

test('a recorded reply splits at a pause near the expected cue', () => {
  const input = new Float32Array(1000).fill(.25)
  input.fill(0,380,510)
  const [a,b] = splitReply(input,1000,.53)
  assert.ok(a.length >= 380 && a.length <= 460)
  assert.ok(b.length >= 490 && b.length <= 570)
  assert.equal(a[0], .25)
  assert.equal(a.at(-1), 0)
  assert.equal(b[0], 0)
  assert.equal(b.at(-1), .25)
})

import { columns } from './src/lesson/scroll/inscription.ts'

test('questions and generated answers stay inside the tied slats in reading order', () => {
  for (let size=1;size<=120;size++) {
    const layout = columns('问'.repeat(size))
    assert.equal(layout.length,size)
    assert.ok(layout.every(p => p.column>=2 && p.column<=14 && p.y>=200 && p.y<980))
    for (let i=1; i<size; i++) {
      const a=layout[i-1], b=layout[i]
      assert.ok(b.column===a.column-1 || (b.column===a.column && b.y>a.y))
    }
  }
})
