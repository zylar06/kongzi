import type { Passage } from '../api'
import { characters } from './scroll/passage.ts'

export type Mode = 'flip' | 'draw' | 'order'
export type Slip = [front: string, back: string]
type Choice = [situation: string, verse: number, response: string, follow: string]
export type Reading = {
  id: string
  title: string
  quote: string
  slips: Slip[]
  question: string
  choices: Choice[]
}

// 背面的短释和分支是项目编写的今解。原句和逐片文字在测试中逐条核对底本。
export const readings: Reading[] = [
  {
    id: 'ly-02-015', title: '学与思', quote: '学而不思则罔，思而不学则殆。',
    slips: [['学而不思','只学不思考'],['则罔','就会迷惑'],['思而不学','只想不学习'],['则殆','就容易出错']],
    question: '读完一章书，合上书本，哪一步最难？',
    choices: [
      ['背熟却不懂', 0, '先合上书，用自己的话讲一遍。停住的那一句，正好值得细想。', '我背得出却讲不清，该从哪里想起？'],
      ['想了没根据', 2, '把猜想写成一句话，再到书里找一处支持它的证据。', '我该怎么验证自己的想法？'],
      ['遇题不会用', 1, '试着把书里的例子换成今天遇到的一件小事，看看道理还成立吗。', '学过的道理，怎样才能用到生活里？'],
    ],
  },
  {
    id: 'ly-12-023', title: '朋友有过', quote: '忠告而善道之，不可则止，毋自辱焉。',
    slips: [['忠告','真诚地劝告'],['而善道之','耐心引导他'],['不可则止','劝不动就停下'],['毋自辱焉','别自取其辱']],
    question: '朋友做错了事，你们谈到哪一步了？',
    choices: [
      ['我还没开口', 0, '找个只有你们两人的时候，先说你看见的事，再问他愿不愿意听你的想法。', '我怕伤了朋友的自尊，第一句怎么说？'],
      ['他愿意听', 1, '先听他把难处说完，再一起找一个能补救的办法。', '他愿意听劝，我怎样帮他自己想出办法？'],
      ['他不愿听劝', 2, '既已说清你的担心，就先停下来。给朋友留些时间，也给彼此留些余地。', '朋友听不进劝，我该怎样把握分寸？'],
    ],
  },
  {
    id: 'ly-13-023', title: '和而不同', quote: '君子和而不同，小人同而不和。',
    slips: [['君子','有德行的人'],['和而不同','和睦却不盲从'],['小人','计较私利的人'],['同而不和','附和却不和睦']],
    question: '同伴都赞成一个计划，你却另有想法。此刻你会怎样做？',
    choices: [
      ['先听他讲', 1, '试着先说出你们认可的共同目标，再讲自己的顾虑。', '两个人意见不同，如何找到共同点？'],
      ['随大家点头', 3, '点头容易，日后执行时却可能为难。说出你最不放心的一点吧。', '怕得罪人而附和，如何改变？'],
      ['坚持己见', 1, '保留判断，也给对方一个解释的机会。你愿意用什么事实来检验两种办法？', '坚持自己的判断，怎样才能不固执？'],
    ],
  },
  {
    id: 'ly-04-017', title: '见贤思齐', quote: '见贤思齐焉，见不贤而内自省也。',
    slips: [['见贤','见到贤能的人'],['思齐焉','想向他看齐'],['见不贤','见到不好的行为'],['而内自省也','就反省自己']],
    question: '看见同伴表现得比你好，你心里先想到什么？',
    choices: [
      ['想跟他学', 1, '把钦佩变成一次观察。他在哪件小事上，做得比旁人更仔细？', '想向优秀的人学习，先观察什么？'],
      ['怕追不上', 0, '选他做得好的一件小事，给自己一天时间试一回。', '我总拿自己和别人比较，怎么办？'],
      ['只看他缺点', 3, '想想最近一次自己犯同样错误的情形，下一次准备怎么做？', '看见别人的缺点，怎样反省自己？'],
    ],
  },
  {
    id: 'ly-02-011', title: '温故知新', quote: '温故而知新，可以为师矣。',
    slips: [['温故','温习旧知识'],['而知新','有了新领会'],['可以','就可以'],['为师矣','做老师了']],
    question: '复习昨天学的内容，你通常从哪里开始？',
    choices: [
      ['重新读一遍', 0, '读之前先试着回忆三个要点，再翻书检查漏掉了什么。', '读完很快就忘，怎样温习更有效？'],
      ['换个例子试', 1, '把新旧两个例子放在一起，找找它们为什么都讲得通。', '怎样从旧知识里发现新的道理？'],
      ['讲给同学听', 3, '让同学随时打断你。回答不上的地方，就成了下次温习的起点。', '给别人讲题时卡住了，该怎么补回来？'],
    ],
  },
  {
    id: 'ly-11-022', title: '进与退', quote: '求也退，故进之；由也兼人，故退之。',
    slips: [['求也退','冉求常退缩'],['故进之','所以鼓励他'],['由也兼人','仲由好胜过人'],['故退之','所以劝他缓一缓']],
    question: '听到一个好主意，你通常会怎么做？',
    choices: [
      ['总想再等等', 1, '给自己定一件今天就能做完的小事。先试一小步，回来再判断。', '我想得多却不敢做，怎样迈出第一步？'],
      ['立刻去做', 3, '动身前问问这件事会影响谁，再听听他们的看法。', '我做事容易冲动，该怎样稳住自己？'],
      ['先问身边人', 0, '听过建议后，给自己一个做决定的时间，看看还缺哪一条事实。', '别人给的建议相反，我该听谁的？'],
    ],
  },
  {
    id: 'ly-01-001', title: '学与乐', quote: '学而时习之，不亦说乎？有朋自远方来，不亦乐乎？人不知而不愠，不亦君子乎？',
    slips: [['学而时习之','按时温习实践'],['不亦说乎','不也很欣悦吗'],['有朋自远方来','有朋友从远方来'],['不亦乐乎','不也很快乐吗'],['人不知而不愠','不被理解也不恼'],['不亦君子乎','不也算君子吗']],
    question: '今天最牵动你心思的是哪件事？',
    choices: [
      ['学了就忘', 0, '今晚用一次刚学到的东西，明天再试着独立完成。', '学过的东西总忘，怎么安排练习？'],
      ['朋友来访', 2, '想一件你们曾经一起探究的事，看看如今各自有了什么新答案。', '和久别的朋友见面，聊些什么好？'],
      ['没人懂我', 4, '被人误解确实难受。先分清自己想解释哪件事，再找个合适的时机开口。', '别人不理解我，如何才能不生气？'],
    ],
  },
  {
    id: 'ly-15-030', title: '知过能改', quote: '过而不改，是谓过矣。',
    slips: [['过','犯了错'],['而不改','却不改正'],['是谓','这才叫作'],['过矣','真正的过错']],
    question: '发现自己做错了一件事，最难的是哪一步？',
    choices: [
      ['承认有错', 0, '先把发生的事写下来，圈出由你负责的那一部分。', '明知自己错了，为什么还是难以承认？'],
      ['说对不起', 1, '用一句话说清哪里给对方添了麻烦，再听听对方的感受。', '怎样向朋友真诚地道歉？'],
      ['下次改掉', 3, '找出上次犯错前的那个信号，给它配一个不同的动作。', '同样的错误反复出现，该怎么改？'],
    ],
  },
  {
    id: 'ly-12-017', title: '以身作则', quote: '政者，正也。子帅以正，孰敢不正？',
    slips: [['政者','所谓治理'],['正也','在于端正'],['子帅以正','您带头走正道'],['孰敢不正','谁敢不端正呢']],
    question: '小组迟迟没有进展。作为组长，你准备从哪里着手？',
    choices: [
      ['先做个示范', 2, '把自己的第一份成果放出来，让大家知道怎样的完成度就够了。', '我怎样给组员做一个好示范？'],
      ['催大家交稿', 1, '先核对你承诺的交付时间，再和同伴逐一确认他们的困难。', '组员总拖延，怎样催促才有用？'],
      ['重谈分工', 0, '把最容易遗漏的一项任务写出来，先说明你愿意承担哪部分。', '怎样安排分工才让同伴信服？'],
    ],
  },
  {
    id: 'ly-12-002', title: '推己及人', quote: '己所不欲，勿施于人。',
    slips: [['己所','自己所'],['不欲','不愿承受的'],['勿施','不要强加'],['于人','给别人']],
    question: '朋友有个难题，你已经想好了解法。接下来呢？',
    choices: [
      ['替他决定', 2, '换作你自己，愿意把决定权交给别人吗？先问问他想要哪种帮助。', '帮朋友时，怎么避免替他做主？'],
      ['问他愿不愿', 1, '听清他的愿望之后，再商量你能帮到哪一步。', '朋友想要的帮助和我想的不同，怎么办？'],
      ['等他开口', 3, '可以先告诉他你愿意帮忙，把选择的余地留给他。', '我想关心朋友，又怕打扰他，怎么办？'],
    ],
  },
  {
    id: 'ly-13-017', title: '欲速则不达', quote: '无欲速，无见小利。欲速则不达，见小利则大事不成。',
    slips: [['无欲速','不要急于求成'],['无见小利','别只盯小利'],['欲速则不达','越求快越难到达'],['见小利则大事不成','贪小利会误大事']],
    question: '事情快到期限了，还有一半没做完。你想怎样赶上？',
    choices: [
      ['省去检查', 2, '留几分钟核对最容易返工的步骤，或许能省下更多时间。', '赶进度时怎样兼顾质量？'],
      ['先做容易的', 3, '先找到挡住后续工作的那一步。完成它会让谁也能动起来？', '怎样分清眼前小事和真正要紧的事？'],
      ['缩小目标', 0, '写下今天必须交付的一件成果，和同伴一起确认范围。', '时间有限时，我该舍弃什么？'],
    ],
  },
  {
    id: 'lj-01-001', title: '琢玉与求学', quote: '玉不琢，不成器，人不学，不知道。',
    slips: [['玉不琢','玉未经雕琢'],['不成器','成不了器物'],['人不学','人若不学习'],['不知道','就不懂道理']],
    question: '练一门新本领，什么让你迟迟没有开始？',
    choices: [
      ['怕没天分', 0, '先给自己一次练习的机会，记下第一遍到第二遍之间的一点变化。', '我怕自己没天分，还值得继续练吗？'],
      ['不知从何学', 2, '找一个想学会的具体动作，观察别人如何做，自己再试一次。', '面对陌生的本领，第一步该学什么？'],
      ['练了没进步', 1, '留下今天的作品，一周后再用同样的标准比较一次。', '练习没有进步，该怎样调整？'],
    ],
  },
]

export type Board = {
  mode: Mode
  faces: Slip[]
  order: number[]
  turned: number[]
  picked: number
  solved: boolean
}

export function lessonFor(passage: Passage, start?: number) {
  const item = readings.find(r => r.id === passage.id)
  if (!item || start === undefined || passage.book === '论语') return item
  const offset = passage.text.indexOf(item.quote)
  return start >= offset && start < offset + item.quote.length ? item : undefined
}

// 将卷上的汉字位置映射到释义简片。章名、印章和节选之外的文字不触发翻简。
export function wordMap(text: string, lesson: Reading) {
  const result: number[] = []
  const start = characters(text).indexOf(characters(lesson.quote))
  if (start < 0) return result
  let index = start
  lesson.slips.forEach(([front], id) => {
    for (let i = 0; i < front.length; i++) result[index++] = id
  })
  return result
}

export function puzzle(passage: Passage, start = 0): Pick<Reading, 'quote' | 'slips'> {
  // 无编写释义的段落，就近取几句原文，按标点分片，过长的分句再均分。
  const chunks = []
  for (const m of passage.text.matchAll(/[㐀-鿿]+/gu)) {
    const count = Math.ceil(m[0].length / 7)
    for (let i = 0; i < count; i++) {
      const from = Math.floor(i*m[0].length/count), to = Math.floor((i+1)*m[0].length/count)
      chunks.push({ text: m[0].slice(from, to), end: m.index! + to })
    }
  }
  const at = chunks.findIndex(chunk => chunk.end > start)
  const first = Math.max(0, Math.min(at - 1, chunks.length - 4))
  const group = chunks.slice(first, first + 4)
  const pieces = group.map(chunk => chunk.text)
  // 复原后保留原文断句。截取的段落可能只有半边引号，略去引号再带回提问框。
  const from = group[0].end - group[0].text.length
  const end = group.at(-1)!.end
  const stop = /[。！？?]/u.test(passage.text[end]) ? 1 : 0
  const quote = passage.text.slice(from, end + stop).replace(/[“”‘’]/gu, '')
  while (pieces.length < 3) {
    const i = pieces.findIndex(s => s.length >= 2)
    if (i < 0) break
    const s = pieces[i], mid = Math.ceil(s.length / 2)
    pieces.splice(i, 1, s.slice(0,mid), s.slice(mid))
  }
  return { quote, slips: pieces.map(front => [front, '']) }
}

export function matchesOrder(faces: Slip[], order: number[]) {
  return order.every((id, i) => faces[id][0] === faces[i][0])
}

export function shuffle(faces: Slip[], random = Math.random) {
  const order = faces.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  if (matchesOrder(faces, order)) {
    const j = faces.findIndex(([front]) => front !== faces[0][0])
    if (j > 0) [order[0], order[j]] = [order[j], order[0]]
  }
  return order
}

export function swap(order: number[], a: number, b: number) {
  return order.map(id => id === a ? b : id === b ? a : id)
}

export function asQuestion(quote: string, question: string) {
  return '「' + quote.replace(/。$/, '') + '」' + question
}
