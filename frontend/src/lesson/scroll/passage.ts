export function characters(text:string) {
  return text.replace(/[^\u3400-\u9fff]/g, '')
}
