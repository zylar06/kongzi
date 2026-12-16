import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { inkLayer } from './ink'
import { randomSource } from './random'
import type { Inscription } from './inscription'
import type { Board } from '../practice'
import { looseSlips } from './slips'

const height = 3.76, span = 5.44, radius = .534
const ties = [-1.65, -1.585, 1.585, 1.65]

// 木纹固定在简片上。边缘的压痕和编绳投影与字模各自独立。
function timber() {
  const canvas = document.createElement('canvas')
  const w = canvas.width = 192, h = canvas.height = 1152
  const c = canvas.getContext('2d')!
  const rand = randomSource(521)
  const base = c.createLinearGradient(0, 0, w, 0)
  for (const [t, color] of [[0,'#804825'],[.045,'#c99250'],[.095,'#f0cf94'],
    [.48,'#eac486'],[.9,'#dfae6c'],[.975,'#ba803f'],[1,'#76431f']] as const) {
    base.addColorStop(t, color)
  }
  c.fillStyle = base
  c.fillRect(0, 0, w, h)
  for (let j = 0; j < 1080; j++) {
    const x = rand()*w, y = rand()*(h+300)
    c.strokeStyle = rand() > .46 ? '#5924091c' : '#fff7d632'
    c.lineWidth = .4 + rand()*1.8
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x+rand()*4-2, y-160, x+rand()*4-2, y-420*rand())
    c.stroke()
  }
  for (const sign of [-1, 1]) {
    c.save()
    if (sign < 0) {
      c.translate(0, h)
      c.scale(1, -1)
    }
    const shade = c.createLinearGradient(0, 0, 0, 194)
    shade.addColorStop(0, '#6f320b66')
    shade.addColorStop(.22, '#6b290516')
    shade.addColorStop(.42, '#522207aa')
    shade.addColorStop(.56, '#76390133')
    shade.addColorStop(1, '#68320c00')
    c.fillStyle = shade
    c.fillRect(0, 0, w, 194)
    for (const y of [26, 34, 110, 115]) {
      c.fillStyle = '#7a4020ba'
      c.fillRect(0, y, w, 2.5)
      c.fillStyle = '#fff4c588'
      c.fillRect(0, y+2, w, 1.5)
    }
    c.restore()
  }
  const image = c.getImageData(0, 0, w, h)
  for (let i = 0; i < image.data.length; i += 4) {
    const tone = (rand() - .5) * 28
    for (let k = 0; k < 3; k++) image.data[i+k] += tone
  }
  c.putImageData(image, 0, 0)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function cylinder(r: number, h: number, y: number, top = r) {
  return new T.CylinderGeometry(top, r, h, 40).translate(0, y, 0)
}
function cord(points: number[][], thickness: number, segments = 14) {
  const path = new T.CatmullRomCurve3(points.map(([x,y,z]) => new T.Vector3(x,y,z)))
  return new T.TubeGeometry(path, segments, thickness, 5)
}

function spindle(wood: T.Material, jade: T.Material, gold: T.Material, thread: T.Material) {
  const group = new T.Group()
  const strips = [], bronze = [], lacquer = [cylinder(.415, 3.72, 0)], ties = []
  for (let i = 0; i < 10; i++) {
    strips.push(new RoundedBoxGeometry(.278, height, .094, 2, .026)
      .translate(0, 0, .446).rotateY(i*Math.PI/5))
  }
  for (const sign of [-1,1]) {
    lacquer.push(cylinder(.464, .134, sign*1.885), cylinder(.279, .103, sign*2.006),
      cylinder(.515, .11, sign*1.75))
    bronze.push(cylinder(.45, .036, sign*1.921), cylinder(.356, .045, sign*1.962),
      cylinder(.277, .026, sign*2.03), cylinder(.205, .023, sign*2.068))
    for (const y of [1.576, 1.614, 1.652]) ties.push(cylinder(.517, .037, sign*y))
    for (const y of [1.518, 1.697, 1.812]) bronze.push(cylinder(.518, .019, sign*y))
    for (let i = 0; i < 4; i++) {
      bronze.push(new T.TorusGeometry(.36-i*.06, .01, 5, 40)
        .rotateX(Math.PI/2).translate(0, sign*1.958, 0))
    }
  }
  group.add(new T.Mesh(mergeGeometries(strips), wood), new T.Mesh(mergeGeometries(lacquer), jade),
    new T.Mesh(mergeGeometries(bronze), gold), new T.Mesh(mergeGeometries(ties), thread))
  return group
}

function tassel(jade: T.Material, gold: T.Material) {
  const group = new T.Group()
  const rand = randomSource(412)
  const silk = new T.MeshStandardMaterial({ color: 0xb42e19, roughness: .66 })
  const strands = [
    cord([[-.22,.02,-.05], [.05,-.04,.012], [.105,-.24,.03], [.12,-.475,.045]], .021),
    cord([[-.115,.02,-.027], [.106,-.06,.01], [.145,-.24,.03], [.12,-.475,.045]], .016),
  ]
  for (let i = 0; i < 52; i++) {
    const t = i * 2.4
    const d = .135 * Math.sqrt(rand())
    const x = d*Math.cos(t), z = d*Math.sin(t)
    strands.push(cord([[.12,-.45,.04], [.12+x*.46,-.52,.04+z*.45],
      [.12+x*.53,-.66,.07+z*.48], [.13+x*.7,-.9,.09+z*.6],
      [.17+x,-1.18-rand()*.065,.12+z]], .0105, 8))
  }
  const bead = new T.Mesh(new T.SphereGeometry(.099, 20, 12), jade)
  bead.position.set(.12, -.34, .045)
  group.add(new T.Mesh(mergeGeometries(strands), silk), bead, new T.Mesh(mergeGeometries([
    cylinder(.066,.046,-.23), cylinder(.076,.062,-.453), cylinder(.085,.023,-.51),
  ]).translate(.12,0,.045), gold))
  return group
}

export function bamboo() {
  const root = new T.Group()
  const grain = timber(), ink = inkLayer()
  const wood = new T.MeshStandardMaterial({ map: grain, roughness: .64 })
  const thread = new T.MeshStandardMaterial({ color: 0x452117, roughness: .81 })
  const gold = new T.MeshStandardMaterial({ color: 0xf4bc64, metalness: .55, roughness: .32 })
  const jade = new T.MeshStandardMaterial({ color: 0x17413c, roughness: .27, metalness: .22 })
  // 十七片正文及两片绕轴的空简共用一个模型，变形时只更新实例矩阵。
  const slats = new T.InstancedMesh(new RoundedBoxGeometry(.32, height, .128, 2, .022), wood, 19)
  // 每道编绳沿正面跨过各简，绕过两端，再沿背面折返。
  const links = new T.InstancedMesh(new T.CylinderGeometry(.023, .023, 1, 9).rotateZ(Math.PI/2),
    thread, (slats.count + 2)*2*ties.length)
  slats.frustumCulled = links.frustumCulled = false
  const rand = randomSource(213)
  const tones = Array.from({ length: 19 }, () => .84 + rand()*.16)
  const left = spindle(wood, jade, gold, thread)
  left.children.forEach(part => { part.castShadow = true })
  slats.castShadow = slats.receiveShadow = links.castShadow = true
  const ends = [left, left.clone()]
  const fringe = tassel(jade, gold)
  const axes = Array.from({ length: 17 }, () => new T.Matrix4())
  const knots = Array.from({ length: (slats.count + 2)*2 }, () => new T.Vector3())
  const piece = new T.Object3D()
  const tint = new T.Color()
  const rack = looseSlips(wood, jade, gold)
  root.add(slats, links, ink.mesh, ...ends, fringe, rack.root)

  let count = 11
  let lastFold = -1, lastBend = -1, lastPhase = -1
  function write(chapter: string, text: string, range: number[], note?: Inscription, board?: Board) {
    if (!!board !== rack.root.visible) lastFold = -1
    rack.set(board)
    const { wide, changed } = ink.write(chapter, text, range, board ? undefined : note, board?.faces)
    if (!changed) return
    const total = wide ? 11 : 17
    if (count !== total) lastFold = -1
    count = total
    if (!board) ink.place(axes, height)
  }

  function animateSlips(dt: number, reduced: boolean) {
    if (rack.frame(dt, reduced)) ink.place(rack.matrices, height, .091)
  }

  // 中部按弧面展开。越过切点的简片沿卷轴外圈收卷，字和绳共用同一组局部坐标。
  function curl(fold: number, bend: number, phase: number) {
    if (fold === lastFold && bend === lastBend && phase === lastPhase) return
    lastFold = fold
    lastBend = bend
    lastPhase = phase
    const step = span / count
    const half = (count+1)/2
    const reach = 3.16 - 2.5*fold
    const amplitude = .36*bend*(1-fold)
    const depth = (x: number) => amplitude*Math.sin(x*1.19+phase)
    const angle = (x: number) => -Math.atan(amplitude*1.19*Math.cos(x*1.19+phase))
    slats.count = count + 2
    const loop = 2*(slats.count + 2)
    for (let j = 0; j < slats.count; j++) {
      const i = j - half
      const dist = step*i
      const x = T.MathUtils.clamp(dist, -reach, reach)
      const base = angle(x)
      const yaw = base - (dist-x)/radius
      piece.position.set(x + radius*(Math.sin(base)-Math.sin(yaw)), 0,
        depth(x) + radius*(Math.cos(base)-Math.cos(yaw)))
      piece.rotation.y = yaw
      piece.scale.set(1, 1, 1)
      piece.updateMatrix()
      if (j > 0 && j < count + 1) axes[8+i].copy(piece.matrix)
      knots[j+1].set(0, 0, .079).applyMatrix4(piece.matrix)
      knots[loop-2-j].set(0, 0, -.079).applyMatrix4(piece.matrix)
      if (j === 0 || j === slats.count-1) {
        const offset = Math.sign(i)*step*.5
        const edge = j === 0 ? 0 : slats.count+1
        knots[edge].set(offset, 0, .079).applyMatrix4(piece.matrix)
        knots[loop-1-edge].set(offset, 0, -.079).applyMatrix4(piece.matrix)
      }
      piece.scale.x = (step-.009)/(.32*Math.cos(base))
      piece.updateMatrix()
      slats.setMatrixAt(j, piece.matrix)
      const tone = tones[j] * (Math.abs(i) === half ? .59 : Math.abs(i) === half-1 ? .84 : .99)
      slats.setColorAt(j, tint.setRGB(tone, tone, tone).multiplyScalar(rack.root.visible ? .26 : 1))
    }
    slats.instanceMatrix.needsUpdate = true
    slats.instanceColor!.needsUpdate = true
    if (!rack.root.visible) ink.place(axes, height)
    ends.forEach((group, i) => {
      const sign = i ? 1 : -1, x = sign * reach, base = angle(x)
      group.position.set(x+radius*Math.sin(base), 0, depth(x)+radius*Math.cos(base))
      group.rotation.y = base - sign * 2.5*fold/radius
    })
    fringe.position.copy(ends[1].position)
    fringe.position.x += .39
    fringe.position.z += .36
    fringe.position.y -= 1.614
    links.count = loop*ties.length
    for (let i = 0; i < loop; i++) {
      const a = knots[i], b = knots[(i+1)%loop]
      piece.position.lerpVectors(a,b,.5)
      piece.rotation.y = -Math.atan2(b.z-a.z, b.x-a.x)
      piece.scale.x = a.distanceTo(b) + .026
      for (let j = 0; j < ties.length; j++) {
        piece.position.y = ties[j]
        piece.updateMatrix()
        links.setMatrixAt(i*ties.length+j, piece.matrix)
      }
    }
    links.instanceMatrix.needsUpdate = true
  }
  return { root, write, curl, fringe, rack, animateSlips, hit: ink.hit, absorb: ink.absorb, textures: [grain, ink.texture] }
}
