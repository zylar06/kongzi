// 简片编号以卷心为 8。短问与拟答使用 3…13 的宽简，长文使用 0…16 的窄简。
export type Inscription = { text: string; visible: number } & (
  { label: '今问' | '夫子拟答' } | { label: '原典'; chapter: string }
)

export type StageView = {
  chapter: string; text: string; ink?: Inscription; range: number[]
  energy: number; playing: boolean; playable: boolean
}

export function columns(text: string) {
  const glyphs = text.match(/[a-zA-Z0-9]{1,2}|[^\s]/gu) ?? []
  const rows = Math.max(5, Math.ceil(glyphs.length / (glyphs.length <= 49 ? 7 : 13)))
  const width = Math.ceil(glyphs.length / rows)
  const right = Math.floor((17 + width) / 2) - 1
  const step = Math.min(151, 750 / (rows - 1))
  const top = 576 - step * (Math.min(glyphs.length, rows) - 1) / 2
  return glyphs.map((glyph, index) => ({
    glyph, column: right - Math.floor(index / rows),
    y: top + index % rows * step,
  }))
}

export function replyColumns(text: string) {
  const lines = text.match(/[㐀-鿿]+[，。？]/gu) ?? []
  const stride = lines.length === 3 ? 3 : 2
  const right = 8 + (lines.length - 1) * stride / 2
  const rows = Math.max(...lines.map(line => line.length - 1))
  const step = Math.min(163, 710 / (rows - 1))
  const top = 568 - step * (rows - 1) / 2
  return lines.flatMap((line, i) => Array.from(line, (glyph, j) => ({
    glyph, column: right - i * stride,
    y: top + (j === line.length - 1 ? j - .5 : j) * step,
  })))
}

export type Mark = {
  glyph: string; column: number; y: number; size: number
  color?: 'red' | 'inverse'; dx?: number; seal?: boolean; reverse?: boolean
}

// 独立简片的正反面共用字模。文字避开两端的镶边和绳孔。
export function slipLettering(faces: string[][]) {
  const marks: Mark[] = []
  faces.forEach((pair, column) => pair.forEach((line, side) => {
    const step = Math.min(150, 785 / line.length)
    Array.from(line).forEach((glyph, i) => marks.push({
      glyph, column, y: 576 + (i - (line.length - 1) / 2) * step, size: step * .96,
      reverse: !!side, color: side ? 'red' : undefined,
    }))
  }))
  return { marks, wide: true, prefix: 0 }
}

export function lettering(chapter: string, text: string, range: number[], ink?: Inscription) {
  const marks: Mark[] = []
  function title(line: string, column: number, size: number, top: number) {
    Array.from(line).forEach((glyph, i) => marks.push({ glyph, column, y: top + i * (size + 12), size, color: 'red' }))
  }
  function seal(glyph: string, column: number, size: number) {
    marks.push({ glyph, column, y: 905 - size / 2, size, seal: true, color: 'inverse' })
  }
  if (ink) {
    const question = ink.label === '今问'
    const layout = question ? columns(ink.text) : replyColumns(ink.text)
    const wide = !question || layout.length <= 49
    const margin = !question && layout[0]?.column < 11 ? 2 : 1
    const head = (layout[0]?.column ?? 9) + margin
    const tail = (layout.at(-1)?.column ?? 7) - margin
    title(ink.label === '原典' ? '论语' + ink.chapter : ink.label, head, wide ? 89 : 78, 237)
    const prefix = marks.length
    const rows = Math.max(...ink.text.split(/[，。？]/u).map(s => s.length))
    const size = question ? (wide ? (layout.length > 35 ? 117 : 134) : 85) : Math.min(146, 661 / (rows-1))
    for (const { glyph, column, y } of layout) {
      if (question && /^[，。、,.]$/.test(glyph)) {
        marks.push({ glyph: /[，、,]/.test(glyph) ? '，' : '。', column, y, size: size*.22 })
      } else if (!question && /^[，。？]$/.test(glyph)) {
        marks.push({ glyph, column, y, size: glyph === '？' ? 54 : 23, dx: 40, color: 'red' })
      } else marks.push({ glyph, column, y, size })
    }
    seal(ink.label === '原典' ? '孔子' : question ? '今问' : '问学', tail, wide ? 110 : 80)
    return { marks, wide, prefix }
  }
  // 给篇名、印章和卷边各留空位，避免长段的首尾绕到卷轴侧面。
  const wide = text.length <= 54
  const rows = Math.max(wide ? 5 : 7, Math.ceil(text.length / (wide ? 7 : 13)))
  const cols = Math.ceil(text.length / rows)
  const right = 8 + Math.floor(cols / 2)
  const step = Math.min(wide ? 143 : 114, 752 / (rows - 1))
  title(chapter, right + 1, Math.min(wide ? 95 : 82, 744 / chapter.length - 12), 213)
  Array.from(text).forEach((glyph, i) => marks.push({
    glyph, column: right - Math.floor(i / rows), y: 208 + i % rows * step,
    size: Math.min(step, wide ? 136 : 91),
    color: i >= range[0] && i < range[1] ? 'inverse' : undefined,
  }))
  seal(chapter.slice(0, 2), right - cols, wide ? 104 : 75)
  return { marks, wide, prefix: 0 }
}
