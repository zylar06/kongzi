import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Board } from '../practice'

const spacing = (count: number) => Math.min(1.62, 5.04 / count)
const xAt = (i: number, count: number) => ((count - 1) / 2 - i) * spacing(count)

// 每片简都有实体厚度与双面镶边，文字由卷面原有的字模层绘制。
export function looseSlips(wood: T.MeshStandardMaterial, jade: T.Material, gold: T.Material) {
  const root = new T.Group()
  root.visible = false
  const blank = new RoundedBoxGeometry(.7, 3.46, .176, 3, .038)
  const caps = [], trim = []
  for (const sign of [-1, 1]) {
    caps.push(new RoundedBoxGeometry(.709, .204, .185, 2, .026).translate(0, sign * 1.56, 0))
    for (const y of [1.435, 1.685]) {
      trim.push(new RoundedBoxGeometry(.716, .028, .19, 1, .012).translate(0, sign * y, 0))
    }
    trim.push(new T.BoxGeometry(.105, .105, .20).toNonIndexed().rotateZ(Math.PI / 4).translate(0, sign * 1.56, 0))
  }
  const ends = mergeGeometries(caps), inlay = mergeGeometries(trim)
  const pieces = Array.from({length: 6}, (_, i) => {
    const piece = new T.Mesh(blank, wood.clone())
    piece.castShadow = piece.receiveShadow = true
    piece.userData.id = i
    piece.add(new T.Mesh(ends, jade), new T.Mesh(inlay, gold))
    root.add(piece)
    return piece
  })
  const matrices = pieces.map(piece => piece.matrix)
  const silk = new T.MeshStandardMaterial({color: 0x962513, roughness: .64})
  const string = new T.CylinderGeometry(.022, .022, 1, 8).rotateZ(Math.PI / 2)
  const ties = [-1.38, 1.38].map(y => {
    const line = new T.Mesh(string, silk)
    line.position.set(0, y, .51)
    line.castShadow = true
    root.add(line)
    return line
  })
  let board: Board | undefined
  let hover = -1, held = -1, drop = -1, x = 0, binding = 0
  let settling = 0
  function set(next?: Board) {
    if (board === next) return
    const fresh = next?.faces !== board?.faces
    if (fresh) {
      hover = held = drop = -1
      binding = 0
    }
    board = next
    settling = next ? 1.15 : 0
    root.visible = !!next
    pieces.forEach((piece, id) => {
      piece.visible = !!next && id < next.order.length
      if (!next || !fresh || !piece.visible) return
      piece.position.set(xAt(next.order.indexOf(id), next.order.length) * .78, -.18, .25)
      piece.rotation.set(0, 0, 0, 'ZYX')
    })
  }

  function move(id: number, localX: number) {
    if (!board || board.solved || board.mode !== 'order') return -1
    held = id
    settling = 1
    x = T.MathUtils.clamp(localX, -2.45, 2.45)
    const n = board.order.length
    const slot = Math.round((n - 1) / 2 - x / spacing(n))
    drop = board.order[T.MathUtils.clamp(slot, 0, n - 1)]
    return drop
  }

  function frame(dt: number, reduced: boolean) {
    if (!board || settling <= 0) return false
    settling = reduced ? 0 : Math.max(0, settling - dt)
    const { order, picked, turned, solved, mode } = board
    const n = order.length
    const approach = (a: number, b: number, speed = 15) =>
      !settling || Math.abs(a-b) < .0005 ? b : T.MathUtils.damp(a, b, speed, dt)
    order.forEach((id, slot) => {
      const piece = pieces[id], drag = held === id
      const active = picked === id || (hover === id && held < 0) || drop === id
      const retreat = mode === 'draw' && picked >= 0 && picked !== id
      const chosen = mode === 'draw' && picked === id
      const scattered = mode === 'order' && !solved
      const yaw = approach(piece.rotation.y, turned.includes(id) ? Math.PI : 0, 8.2)
      const lift = solved ? 0 : drag ? .28 : active ? .19 : scattered ? (slot % 2 ? .045 : -.065) : 0
      const targetX = solved ? ((n-1)/2-slot)*.735 : xAt(slot,n)
      const targetY = lift + (chosen ? .1 : retreat ? -.14 : 0)
      // 两片换位时向右移动的简片走上方，避免在交叉处穿模。
      const bridge = mode === 'order' && !drag ? T.MathUtils.clamp((targetX-piece.position.x)*1.8, 0, .74) : 0
      const depth = solved ? .41 : drag ? 1.42 : chosen ? 1.08 : active ? .74 : retreat ? .24 : .4
      piece.position.set(drag ? x : approach(piece.position.x, targetX),
        approach(piece.position.y, targetY),
        approach(piece.position.z, depth + bridge + Math.sin(yaw)*.52, 18))
      const angle = scattered && !active ? (slot % 2 ? .027 : -.031) : 0
      piece.rotation.set(0, yaw, approach(piece.rotation.z, angle), 'ZYX')
      piece.material.color.setScalar(approach(piece.material.color.r, retreat && !active ? .59 : active ? 1.14 : 1))
      piece.material.emissive.setRGB(1, .54, .14).multiplyScalar(active && !solved ? .12 : 0)
      piece.updateMatrix()
    })
    binding = solved ? (reduced ? 1 : Math.min(1, binding + dt*1.8)) : 0
    for (const tie of ties) {
      tie.visible = binding > .4
      const width = n * .735
      tie.scale.x = width * Math.max(0, (binding-.4)/.6)
      tie.position.x = (width - tie.scale.x)/2
    }
    return true
  }

  const point = new T.Vector3(), ray = new T.Ray(), plane = new T.Plane(new T.Vector3(0,0,1), -.45)
  const inverse = new T.Matrix4()
  function drag(id: number, pointer: T.Ray) {
    ray.copy(pointer).applyMatrix4(inverse.copy(root.matrixWorld).invert())
    return ray.intersectPlane(plane, point) ? move(id, point.x) : -1
  }
  function pick(pointer: T.Raycaster) {
    if (!board || board.solved) return -1
    return pointer.intersectObjects(pieces.filter(p => p.visible), false)[0]?.object.userData.id ?? -1
  }
  function highlight(id: number) {
    if (hover !== id && board) settling = 1
    hover = id
  }
  function release() {
    if (held >= 0) settling = 1
    held = drop = -1
  }
  return { root, set, frame, matrices, highlight, pick, drag, release, animating: () => settling > 0 }
}
