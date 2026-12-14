export function characters(text:string) {
  return text.replace(/[^\u3400-\u9fff]/g, '')
}

// 同一句可能由不同弟子问出，只在当前弟子问话之后定位朗读片段。
// “何为仁”和“何为孝”是改写，原典中只标出“某某问仁 / 问孝”。
export function cueRange(text:string, name:string, question:string, answer:string[], cue:number, verb='问') {
  const who = text.indexOf(name+verb)
  if (cue < 0 || who < 0) return [-1,-1]
  const query=characters(question)
  if (!cue) {
    const first=who+name.length+1
    const end=text.indexOf(characters(answer.join('')),first)
    const at=text.indexOf(query,first)
    if (at>=first && at<end) return [at,at+query.length]
    const topic=text.startsWith('君子',first) ? 2 : 1
    return [who,first+topic]
  }
  const lines=answer.map(characters)
  const start=text.indexOf(lines.join(''),who)
  if (start<0 || cue>lines.length) return [-1,-1]
  const offset=start+lines.slice(0,cue-1).join('').length
  return [offset,offset+lines[cue-1].length]
}
