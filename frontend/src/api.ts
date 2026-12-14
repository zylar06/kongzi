export type Passage = {
  id: string
  book: string
  chapter: string
  section: number
  text: string
  note?: string
  source_url: string
}

export type Role = {
  name: string
  voice: number
  prompt: string
  line: string
  quote: string
  verb: string
  choice: string
  source: Passage
  clips: [number, string][]
  meaning: string
}

export type Lesson = {
  title: string
  question: string
  insight: string
  roles: Role[]
}

export async function loadLessons(): Promise<Lesson[]> {
  const response = await fetch('/api/lessons')
  if (!response.ok) throw new Error('听讲内容加载失败')
  const data = await response.json()
  if (!Array.isArray(data) || !data.length) throw new Error('听讲内容为空')
  return data
}

export type Turn = {question:string; answer:string; explanation:string; follow:string}
export type ResponsePage = Turn & {reading: {passage:Passage; quote:string} | null}

export async function inquire(voice:number, question:string, pages:Turn[], signal:AbortSignal): Promise<ResponsePage> {
  const history = pages.slice(-3).map(({question, answer, explanation, follow}) => ({question, answer, explanation, follow}))
  const response = await fetch('/api/inquiry', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({voice,question,history}), signal,
  })
  const result = await response.json()
  if (!response.ok) throw new Error(typeof result.detail==='string' ? result.detail : '暂时无法回答，请稍后重试。')
  return { question, ...result }
}
