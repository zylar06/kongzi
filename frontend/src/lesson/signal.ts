// 单声道 PCM，所有边界先按采样点计算，最后再换算成秒。
export function compose(parts: Float32Array[], rate: number, gapMs: number) {
  const gap = Math.round(rate * gapMs / 1000)
  const length = parts.reduce((n, p) => n + p.length, 0) + gap * (parts.length - 1)
  const pcm = new Float32Array(length)
  let offset = 0
  const starts = parts.map(part => {
    const start = offset / rate
    pcm.set(part, offset)
    offset += part.length + gap
    return start
  })
  return { pcm, starts }
}

export function rmsDb(pcm: Float32Array, start=0, end=pcm.length) {
  let sum = 0
  for (let j = start; j < end; j++) sum += pcm[j] ** 2
  return 10 * Math.log10(Math.max(1e-10, sum / Math.max(1, end - start)))
}

export function loudness(pcm: Float32Array, rate: number) {
  const size = Math.round(rate * 0.02)
  const db: number[] = []
  for (let i = 0; i < pcm.length; i += size) {
    db.push(rmsDb(pcm, i, Math.min(i + size, pcm.length)))
  }
  return { db, frame: size / rate, duration: pcm.length / rate }
}

// 短于 120 ms 的弱音不标为停顿，避免每个音节都被切开。
export function findPauses(track: ReturnType<typeof loudness>, threshold: number) {
  const ranges: { start: number; end: number }[] = []
  let first = -1
  for (let i = 0; i <= track.db.length; i++) {
    if (track.db[i] < threshold) {
      if (first < 0) first = i
    } else if (first >= 0) {
      const start = first * track.frame
      const end = Math.min(i * track.frame, track.duration)
      if (end - start >= 0.12 - 1e-8) ranges.push({ start, end })
      first = -1
    }
  }
  return ranges
}

// Sobel 梯度幅值。保留边缘强度，拖动阈值时只需重新映射像素。
export function sobel(rgba: Uint8ClampedArray, width: number, height: number) {
  const gray = new Float32Array(width * height)
  const edges = new Float32Array(gray.length)
  for (let i = 0; i < gray.length; i++) {
    const j = i * 4
    gray[i] = 0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2]
  }
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x, a = i - width, b = i + width
      const gx = gray[a+1] - gray[a-1] + 2*(gray[i+1] - gray[i-1]) + gray[b+1] - gray[b-1]
      const gy = gray[b-1] - gray[a-1] + 2*(gray[b] - gray[a]) + gray[b+1] - gray[a+1]
      edges[i] = Math.sqrt(gx*gx + gy*gy)
    }
  }
  return edges
}

// 对录音去除首尾弱音，保留 80 ms 余量，避免截断起音和尾音。
export function trimRecording(pcm: Float32Array, rate: number) {
  const { db, frame } = loudness(pcm, rate)
  const first = db.findIndex(level => level > -42)
  let last = db.length - 1
  while (last >= 0 && db[last] <= -42) last--
  if (first < 0 || (last - first + 1) * frame < .16) return null
  const start = Math.max(0, Math.floor((first * frame - .08) * rate))
  return pcm.slice(start, Math.ceil(((last + 1) * frame + .08) * rate))
}

// 等功率声像。只移动提问者的声音，夫子始终在中间。
export function stereo(pcm: Float32Array, starts: number[], rate: number, pan: number[]) {
  const left = new Float32Array(pcm.length), right = new Float32Array(pcm.length)
  starts.forEach((start, index) => {
    const angle = (pan[index] + 1) * Math.PI / 4
    const l = Math.cos(angle), r = Math.sin(angle)
    const end = index+1 < starts.length ? Math.round(starts[index+1]*rate) : pcm.length
    for (let i = Math.round(start*rate); i < end; i++) {
      left[i] = pcm[i]*l
      right[i] = pcm[i]*r
    }
  })
  return [left, right]
}

// 在预估句界附近找连续 40ms 的低能量区，再移到邻近的过零点，减轻切口杂音。
// 以示范音的时长比例估计句界，不做语音识别。
export function splitReply(pcm: Float32Array, rate: number, ratio: number) {
  const target = Math.round(pcm.length * ratio)
  const radius = Math.round(pcm.length * .16)
  const window = Math.round(rate * .02)
  const margin = Math.min(Math.floor(pcm.length / 3), Math.round(rate * .12))
  let cut = target, best = Infinity
  for (let i = Math.max(margin, target-radius); i < Math.min(pcm.length-margin, target+radius); i+=Math.max(1, Math.round(rate*.005))) {
    const score = Math.max(-60, rmsDb(pcm, i-window, i+window)) + 10*Math.abs(i-target)/radius
    if (score < best) { best = score; cut = i }
  }
  const center = cut
  for (let i = center-window; i < center+window; i++) {
    if (Math.abs(pcm[i]) < Math.abs(pcm[cut])) cut = i
  }
  const first = pcm.slice(0,cut), last = pcm.slice(cut)
  return [trimRecording(first,rate) ?? first, trimRecording(last,rate) ?? last]
}
