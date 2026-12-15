import type { Passage } from '../api'
import { characters } from './scroll/passage.ts'

export type Match = { passage: Passage; start: number; end: number }

// 先按带标点的原文定位，区分“闻斯行之。”和“如之何其闻斯行之？”。
export function quoteMatch(passage: Passage, quote: string): Match | undefined {
  const start = passage.text.indexOf(quote)
  if (start < 0 || !quote) return
  return { passage, start, end: start + quote.length }
}

// 日常提问只用编写过的主题线索补充字面检索。卷面和朗读始终使用原始底本。
const topics: [RegExp, string, string][] = [
  [/总.*忘|读.*忘|学.*忘|复习|温习|记不住/, 'ly-02-011', '温故而知新'],
  [/学习|思考|背书|不懂|学会|读书|讲不出|想不明白/, 'ly-02-015', '学而不思则罔，思而不学则殆'],
  [/学习|练习|实践/, 'ly-01-001', '学而时习之'],
  [/老师|请教|向人学/, 'ly-07-022', '三人行，必有我师焉'],
  [/请教|不好意思问/, 'ly-05-015', '不耻下问'],
  [/意见不同|分歧|争吵|合不来|相处/, 'ly-13-023', '君子和而不同'],
  [/直说|劝|忠告|朋友.*错/, 'ly-12-023', '忠告而善道之，不可则止'],
  [/朋友|交友/, 'ly-01-001', '有朋自远方来'],
  [/朋友|友谊|交友/, 'ly-12-023', '子贡问友'],
  [/父母.*不赞成|犹豫|冲动|行动|先做哪|因材施教/, 'ly-11-022', '求也退，故进之；由也兼人，故退之'],
  [/父母|孝顺|孝敬/, 'ly-02-007', '不敬，何以别乎'],
  [/别人怎么看|他人怎么看|被误解|在意别人|不理解我/, 'ly-01-001', '人不知而不愠'],
  [/对不起|认错|改错|改过|道歉|犯错/, 'ly-15-030', '过而不改，是谓过矣'],
  [/组员|组长|带头|榜样/, 'ly-12-017', '子帅以正，孰敢不正'],
  [/换位思考|尊重别人|推己及人|强加/, 'ly-12-002', '己所不欲，勿施于人'],
  [/着急|急躁|求快|太快/, 'ly-13-017', '欲速则不达'],
  [/诚信|信用|信任/, 'ly-12-007', '民无信不立'],
  [/何为仁|什么是仁|仁爱/, 'ly-12-001', '克己复礼为仁'],
]

function numeral(n: number) {
  const digits = '零一二三四五六七八九'
  if (n < 10) return digits[n]
  return (n >= 20 ? digits[Math.floor(n/10)] : '') + '十' + (n % 10 ? digits[n % 10] : '')
}

function normalize(input: string) {
  return input.normalize('NFKC').replace(/[^\p{Script=Han}0-9]/gu, '')
}

export function createSearch(corpus: Passage[], recorded: Set<string>) {
  const index = corpus.map(passage => {
    const { text, chapter, section, book } = passage
    const offsets: number[] = []
    for (const m of text.matchAll(/[㐀-鿿]/gu)) offsets.push(m.index!)
    const name = chapter.replace(/篇$|第[一二三四五六七八九十]+$/u, '')
    const titles = [name, chapter, book+name, book+chapter]
    return { passage, titles, offsets, body: characters(text), number: numeral(section) }
  })

  return function search(raw: string): Match[] {
    const quoted = raw.match(/[「“『"]([^」”』"]+)[」”』"]/u)?.[1]
    const query = normalize(quoted || raw)
      .replace(/^(?:请问|请解释|如何理解|怎么理解)/u, '')
      .replace(/(?:这句话|这句)?(?:是什么意思|的意思|怎么理解|如何理解|出自哪里|出自哪一篇|的出处)$/u, '')
    if (!query) return []
    const address = query.match(/^(.+?)第?([0-9]+|[一二三四五六七八九十]+)[章段]?$/u)
    const related = topics.filter(([pattern]) => pattern.test(query))
    const results: (Match & { rank: number })[] = []
    for (const { passage, body, titles, offsets, number } of index) {
      const { book, section, id } = passage
      const at = body.indexOf(query)
      const topic = related.findIndex(([, key]) => key === id)
      let rank: number, start = 0, end = 0
      if (address && titles.includes(address[1]) && (address[2] === number || +address[2] === section)) {
        rank = 0
      } else if (query === book || titles.includes(query)) {
        rank = 1
      } else if (at !== -1) {
        start = offsets[at]
        end = offsets[at + query.length - 1] + 1
        rank = recorded.has(id) ? 2 : 3
      } else if (!quoted && topic >= 0) {
        const quote = related[topic][2]
        start = passage.text.indexOf(quote)
        if (start < 0) continue
        end = start + quote.length
        rank = 4 + topic
      } else continue
      results.push({ passage, start, end, rank })
    }
    return results.sort((a,b) => a.rank - b.rank)
  }
}

export function citation(passage: Passage) {
  return `《${passage.book}》${passage.chapter} · 第 ${passage.section} ${passage.book === '论语' ? '章' : '段'}`
}

// 长段只将命中附近的文字写上竹简。完整原文保留标点，供展开阅读和朗读。
export function scrollExcerpt({ passage, start, end }: Match) {
  const raw = passage.text
  const body = characters(raw)
  const first = characters(raw.slice(0, start)).length
  const last = first + characters(raw.slice(start, end)).length
  const limit = 120
  const offset = Math.max(0, Math.min(body.length - limit, Math.floor((first + last - limit) / 2)))
  return {
    chapter: passage.book + passage.chapter.replace(/第[一二三四五六七八九十]+$/u, ''),
    text: body.slice(offset, offset + limit),
    range: [first - offset, last - offset],
  }
}

export function snippet({ passage, start, end }: Match) {
  const text = passage.text
  if (text.length <= 54) return [text.slice(0, start), text.slice(start, end), text.slice(end)]
  // 长段优先截出完整句子，避免把上句末尾几个字当成这句的开头。
  const before = text.slice(0, start).match(/[^。！？]*$/u)![0].replace(/^”/, '')
  const after = text.slice(end).match(/^[^。！？]*[。！？]?」?”?/u)![0]
  if (before.length + end - start + after.length <= 54) return [before, text.slice(start, end), after]
  const from = Math.max(0, Math.min(start - 14, text.length - 48))
  const to = Math.min(text.length, Math.max(end + 10, from + 48))
  return [ (from ? '…' : '') + text.slice(from, start), text.slice(start, end), text.slice(end, to) + (to < text.length ? '…' : '') ]
}
