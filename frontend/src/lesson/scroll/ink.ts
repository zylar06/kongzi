import * as T from 'three'
import { lettering, slipLettering, type Inscription } from './inscription'

const pixels = 96
const capacity = 256

// 每字一层的单通道字模。只上传还没见过的字，逐字显现时只改绘制数量。
function glyphs() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = pixels
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const data = new Uint8Array(pixels * pixels * capacity)
  const texture = new T.DataArrayTexture(data, pixels, pixels, capacity)
  texture.format = T.RedFormat
  texture.minFilter = texture.magFilter = T.LinearFilter
  const lookup = new Map<string, number>()
  function layer(glyph: string, seal: boolean) {
    const key = seal ? '#' + glyph : glyph
    const saved = lookup.get(key)
    if (saved !== undefined) return saved
    const id = lookup.size
    lookup.set(key, id)
    ctx.clearRect(0, 0, pixels, pixels)
    ctx.save()
    ctx.translate(pixels / 2, pixels / 2)
    ctx.fillStyle = ctx.strokeStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = /^[a-zA-Z0-9]+$/.test(glyph) ? 'bold 74px Georgia, serif' : '94px "Ma Shan Zheng", "Kaiti SC", serif'
    if (seal) {
      ctx.lineWidth = 2
      ctx.strokeRect(-43, -45, 86, 90)
      ctx.scale(.81, .43)
      ctx.fillText(glyph[0], 0, -45)
      ctx.fillText(glyph[1], 0, 50)
    } else if (glyph === '。' || glyph === '，') {
      ctx.beginPath()
      ctx.arc(0, 0, 33, 0, Math.PI * 2)
      ctx.lineWidth = 18
      if (glyph === '。') ctx.stroke()
      else ctx.fill()
    } else {
      const box = ctx.measureText(glyph)
      ctx.fillText(glyph, 0, (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2, 93)
    }
    ctx.restore()
    const source = ctx.getImageData(0, 0, pixels, pixels).data
    const offset = id * pixels * pixels
    for (let i = 0; i < pixels * pixels; i++) data[offset+i] = source[4*i + 3]
    texture.addLayerUpdate(id)
    texture.needsUpdate = true
    return id
  }
  function reserve(incoming: number) {
    if (lookup.size + incoming > capacity) lookup.clear()
  }
  return { texture, layer, reserve }
}

export function inkLayer() {
  const atlas = glyphs()
  const geometry = new T.PlaneGeometry(1, 1)
  const style = new T.InstancedBufferAttribute(new Float32Array(capacity * 2), 2)
  geometry.setAttribute('letter', style)
  const tip = { value: -1 }, coverage = { value: 1 }
  const material = new T.ShaderMaterial({
    uniforms: { atlas: { value: atlas.texture }, tip, coverage },
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec2 letter;
      uniform float tip;
      varying float fresh;
      varying vec2 paper;
      varying vec2 ink;
      void main(){
        paper=vec2(uv.x,1.-uv.y);
        fresh=float(float(gl_InstanceID)==tip);
        ink=letter;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      precision highp sampler2DArray;
      uniform sampler2DArray atlas;
      uniform float coverage;
      varying float fresh;
      varying vec2 paper;
      varying vec2 ink;
      float sampleInk(vec2 offset) {
        return texture(atlas,vec3(paper+offset,ink.x)).r;
      }
      void main(){
        vec2 a=.25*dFdx(paper), b=.25*dFdy(paper);
        float density=.25*(sampleInk(a+b)+sampleInk(a-b)+sampleInk(b-a)+sampleInk(-a-b));
        vec3 black=vec3(.095,.059,.038), red=vec3(.55,.117,.067);
        if(fresh>.5){
          float edge=coverage*1.25-.04*sin(paper.x*15.);
          density*=smoothstep(-.17,.04,edge-paper.y);
          black=mix(red,black,coverage);
        }
        if(ink.y>1.5) gl_FragColor=vec4(mix(red,vec3(1.,.884,.626),density),.97);
        else gl_FragColor=vec4(ink.y>.5 ? red : black,density*.98);
      }`,
  })
  const mesh = new T.InstancedMesh(geometry, material, capacity)
  mesh.frustumCulled = false
  const local = new T.Matrix4()
  const world = new T.Matrix4()
  let page: ReturnType<typeof lettering>
  let key = ''
  const glyphIndices: number[] = []
  function write(chapter: string, text: string, range: number[], ink?: Inscription, faces?: string[][]) {
    const next = JSON.stringify(faces ?? [chapter, text, range, ink?.label, ink?.text, ink?.label === '原典' && ink.chapter])
    const changed = key !== next
    if (changed) {
      key = next
      page = faces ? slipLettering(faces) : lettering(chapter, text, range, ink)
      atlas.reserve(page.marks.length)
      let position = 0
      page.marks.forEach((mark, i) => {
        glyphIndices[i] = !mark.seal && mark.color !== 'red' && /[㐀-鿿]/u.test(mark.glyph) ? position++ : -1
        const index = atlas.layer(mark.glyph, !!mark.seal)
        style.setXY(i, index, mark.color === 'inverse' ? 2 : mark.color === 'red' ? 1 : 0)
      })
      style.needsUpdate = true
    }
    const end = page.marks.length
    mesh.count = ink && ink.visible + page.prefix < end-1 ? page.prefix + ink.visible : end
    tip.value = ink?.label === '夫子拟答' && mesh.count < end ? mesh.count - 1 : -1
    coverage.value = tip.value < 0 ? 1 : 0
    return { wide: page.wide, changed }
  }
  function absorb(dt: number) {
    coverage.value = Math.min(1, coverage.value + dt / .115)
  }
  function place(slats: T.Matrix4[], height: number, depth = .066) {
    const scale = height / 1152
    page.marks.forEach((mark, i) => {
      const { size, column, y, dx = 0, seal } = mark
      const side = mark.reverse ? -1 : 1
      local.makeScale(side * size * scale, size * scale * (seal ? 1.78 : 1), side)
      local.setPosition(dx*scale, (576-y)*scale, side*depth)
      mesh.setMatrixAt(i, world.multiplyMatrices(slats[column], local))
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  function hit(ray: T.Raycaster) {
    // 卷面持续弯曲，不能复用第一次拾取时的包围球。
    mesh.boundingSphere = null
    const id = ray.intersectObject(mesh, false)[0]?.instanceId
    return id === undefined ? -1 : glyphIndices[id]
  }
  return { mesh, write, place, absorb, hit, texture: atlas.texture }
}
