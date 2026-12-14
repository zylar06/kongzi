// 地平线、岩层和雾共用可复现的多尺度噪声，窗口变化时由 CSS 缩放。
export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

let cached: ImageData | undefined
export function landscape(el: HTMLCanvasElement) {
  const ctx = el.getContext('2d')!
  const w = el.width = 1920, h = el.height = 960
  if (cached) {
    ctx.putImageData(cached,0,0)
    return
  }
  const rand = randomSource(618)
  const table = Float32Array.from({length: 65536}, () => rand() - .5)
  function noise(x: number, y: number) {
    const i = Math.floor(x), j = Math.floor(y)
    let a = x-i, b = y-j
    a *= a*(3-2*a)
    b *= b*(3-2*b)
    const k = i + j*173
    return (table[k&65535]*(1-a)+table[(k+1)&65535]*a)*(1-b)
      + (table[(k+173)&65535]*(1-a)+table[(k+174)&65535]*a)*b
  }
  function fbm(x: number, y: number) {
    let v=0, amp=1
    for (let i=0; i<7; i++, amp*=.54) {
      v += noise(x, y)*amp
      x = x*2.07+11.4
      y = y*2.08-5.5
    }
    return v
  }
  const sky = ctx.createRadialGradient(1370,520,40,1280,480,1070)
  sky.addColorStop(0,'#699989')
  sky.addColorStop(.28,'#26585a')
  sky.addColorStop(.63,'#102e34')
  sky.addColorStop(1,'#07171e')
  ctx.fillStyle=sky
  ctx.fillRect(0,0,w,h)
  for (let j=0;j<1400;j++) {
    const x=rand()*w,y=rand()*h*.76
    ctx.fillStyle='rgba(255,232,181,'+rand()**3*.66+')'
    ctx.fillRect(x,y,1.6,1.6)
  }
  const pixels = ctx.getImageData(0,0,w,h)
  const data = pixels.data
  for (let x=0; x<w; x++) {
    const ridges = [492,574,680,786].map((base,l) =>
      base + 190*fbm(x/270,19*l+3) - Math.pow(Math.abs(x/w-.5)*2,7)*175)
    for (let y=0; y<h; y++) {
      const i=(y*w+x)*4
      const haze = fbm(x/290,y/78)
      const grain = (rand()-.5)*8
      let value = 0
      for(let l=0;l<4;l++) {
        const dy=y-ridges[l]
        if(dy<0) continue
        const rock = fbm(x/48 + dy/400,y/185)
        const mist = Math.max(0, Math.min(1, dy/126+haze*.52))
        value = (1-l*.22)*Math.max(.04, .38+rock*.32+mist*.53)
        data[i]=8+value*41
        data[i+1]=20+value*78
        data[i+2]=26+value*74
      }
      const v = grain+haze*(y/h*43+7)
      data[i]+=v*.8
      data[i+1]+=v
      data[i+2]+=v
    }
  }
  cached=pixels
  ctx.putImageData(pixels,0,0)
}
