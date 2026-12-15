export type Passage = {
  id: string
  book: string
  chapter: string
  section: number
  text: string
  note?: string
  source_url: string
}

export type Turn = {question:string; answer:string; explanation:string; follow:string}
export type ResponsePage = Turn & {reading: {passage:Passage; quote:string} | null}

export async function inquire(question:string, pages:Turn[], signal:AbortSignal,
  reference?: { id: string; start: number }): Promise<ResponsePage> {
  const history = pages.slice(-3).map(({question, answer, explanation, follow}) => ({question, answer, explanation, follow}))
  const response = await fetch('/api/inquiry', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({question,history,reference}), signal,
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result?.answer) throw new Error(typeof result?.detail==='string' ? result.detail : '暂时无法回答，请检查本地服务后重试。')
  return { question, ...result }
}
