// Keep column positions fixed as ink appears. Each slot is one physical slat.
export type Inscription = { text:string; visible:number; label:'今问' | '夫子拟答' }

export function columns(text: string) {
  const glyphs = Array.from(text.replace(/\s+/gu, ''))
  const rows = Math.max(5, Math.ceil(glyphs.length/13))
  const width = Math.ceil(glyphs.length/rows)
  const right = Math.floor((17+width)/2)-1
  return glyphs.map((glyph, index) => ({
    glyph, column: right - Math.floor(index/rows),
    y: 208 + index % rows * Math.min(158, 759/Math.max(1,rows-1))
  }))
}

// 后端保证两到四句，每句最多八字。每句独占一列，句读落在末字右下方。
export function replyColumns(text: string) {
  const lines = text.match(/[㐀-鿿]+[，。？]/gu) ?? []
  const stride = 6 - lines.length
  const right = 8 + (lines.length - 1) * stride / 2
  const rows = Math.max(...lines.map(line => line.length - 1))
  const step = Math.min(146, 718 / (rows - 1))
  const top = 548 - step * (rows - 1) / 2
  return lines.flatMap((line, i) => Array.from(line, (glyph, j) => ({
    glyph, column: right - i * stride,
    y: top + (j === line.length - 1 ? j - .5 : j) * step
  })))
}
