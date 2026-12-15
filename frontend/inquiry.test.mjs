import {test} from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { characters } from './src/lesson/scroll/passage.ts'
import { createSearch, quoteMatch, scrollExcerpt, snippet } from './src/lesson/search.ts'
import { columns, lettering, replyColumns } from './src/lesson/scroll/inscription.ts'

const read = name => JSON.parse(readFileSync(new URL('../data/'+name+'.json', import.meta.url)))
const corpus = read('passages')
const search = createSearch(corpus, new Set(read('excerpts').map(p => p.id)))

test('addresses, questions and punctuation use one local index', () => {
  for (const term of ['《论语》为政篇第十五章', '为政 15', '为政篇１５', '学而不思则罔是什么意思？',
    '学而不思则罔，思而不学则殆', '请问「学而不思」怎么理解？', '我能背书却讲不出来']) {
    assert.equal(search(term)[0].passage.id, 'ly-02-015', term)
  }
  assert.equal(snippet(search('己所不欲勿施于人')[0])[1], '己所不欲，勿施于人')
  assert.equal(snippet(search('玉不琢是什么意思')[0]).join(''), '玉不琢，不成器，人不学，不知道。')
  assert.equal(search('朋友做错了事，我该不该直说？')[0].passage.id, 'ly-12-023')
  assert.equal(search('史记·孔子世家 第2段')[0].passage.id, 'sj-47-002')
  assert.equal(search('礼记学记').length, 4)
  assert.equal(search('君子')[0].passage.book, '论语')
  for (const term of ['    ', '？？', '火星登陆器', '「朋友学会量子力学」']) assert.deepEqual(search(term), [])
})

test('every local text is findable by address and its last words fit the scroll', () => {
  for (const passage of corpus) {
    const id = passage.id
    const address = passage.book + passage.chapter + '第' + passage.section + (passage.book === '论语' ? '章' : '段')
    assert.equal(search(address)[0]?.passage.id, id, address)
    const end = passage.text.length
    const start = Math.max(0, end - 10)
    const { chapter, text, range } = scrollExcerpt({ passage, start, end })
    assert.ok(text.length <= 120 && chapter.startsWith(passage.book))
    assert.equal(text.slice(...range), characters(passage.text.slice(start)))
    const { marks, wide } = lettering(chapter, text, range)
    assert.ok(marks.length < 256 && marks.every(m => Math.abs(m.column - 8) <= (wide ? 5 : 8)))
  }
})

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

test('source comparison distinguishes the question and the affirmative answer', () => {
  const passage = { text: '子曰：“如之何其闻斯行之？”冉有问：“闻斯行诸？”子曰：“闻斯行之。”', chapter:'先进篇', book:'论语' }
  const at = characters(passage.text).lastIndexOf('闻斯行之')
  assert.deepEqual(scrollExcerpt(quoteMatch(passage, '闻斯行之。')).range, [at, at+4])
  assert.equal(quoteMatch(passage, '未收录'), undefined)
})

test('all layouts, including the title and seal, stay inside the available slats', () => {
  function check({ marks, wide }) {
    assert.ok(marks.length < 256)
    for (const mark of marks) {
      assert.ok(Number.isInteger(mark.column))
      assert.ok(Math.abs(mark.column - 8) <= (wide ? 5 : 8))
      const half = mark.size * (mark.seal ? .89 : .5)
      assert.ok(mark.y - half > 120 && mark.y + half < 1032)
    }
  }
  for (let n=1; n<=140; n++) {
    const text = '书'.repeat(n)
    check(lettering('为政篇', text, [-1,-1]))
    if (n <= 120) check(lettering('问学', '', [-1,-1], {text, visible:120, label:'今问'}))
  }
  for (const text of ['相见甚欢，请坐共谈。', '汝来何为？言其志。', '善哉。', '善，善。', '问'.repeat(10)+'，'+'答'.repeat(10)+'？',
    '先试于友，而后言于众。', '先思而后行，行而察，察而后改。', '志于道，据于德，依于仁，游于艺。', '不知其所以然者矣，何以知其所当为乎？']) {
    const ink = {label:'夫子拟答', text, visible:0}
    const layout = lettering('问学', '', [-1,-1], ink)
    check(layout)
    assert.equal(layout.marks.length, layout.prefix + text.length + 1)
    assert.equal(replyColumns(text).map(mark => mark.glyph).join(''), text)
    assert.deepEqual(layout, lettering('问学', '', [-1,-1], {...ink,visible:text.length}))
  }
})

test('mixed-language drafts keep short abbreviations together and use small punctuation', () => {
  const ink = { label:'今问', text:'用 AI 学习，算学会了吗？', visible:120 }
  const {marks} = lettering('问学', '', [-1,-1], ink)
  assert.ok(marks.some(m => m.glyph==='AI'))
  assert.ok(marks.find(m => m.glyph==='，').size < marks.find(m => m.glyph==='学').size / 3)
})
