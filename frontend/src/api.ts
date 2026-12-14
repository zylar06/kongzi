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
