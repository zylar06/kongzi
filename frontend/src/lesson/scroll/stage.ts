import type { Inscription } from './inscription'
import type { Board } from '../practice'
import * as T from 'three'
import { trails } from './trails'
import { bamboo } from './bamboo'
import { randomSource } from './random'

export type Controls = {
  yaw:number; pitch:number; zoom:number; energy:number
}

function lights(scene:T.Scene) {
  scene.add(new T.HemisphereLight(0xfff1da,0xb09883,1.31))
  const sun=new T.DirectionalLight(0xfff2e1,1.94)
  sun.position.set(-4,5,7)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: 3, far: 17 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = .013
  sun.shadow.bias = -.0004
  const rim=new T.DirectionalLight(0xffedc0,3.8)
  rim.position.set(0,5,-4)
  const lamp=new T.PointLight(0xffda92,9,11)
  lamp.position.set(3,-1,4.6)
  scene.add(sun,rim,lamp)
  return lamp
}

function motes(scene:T.Scene) {
  const rand=randomSource(1109)
  const geometry=new T.BufferGeometry()
  const coords=[],seeds=[]
  for(let i=0;i<850;i++) {
    const t=rand()*Math.PI*2
    const s=rand()**3
    if(i<490) {
      coords.push(4.1*Math.cos(t)+(rand()-.5)*s*1.8,
        .69*Math.cos(t)+Math.sin(t)*2.35+(rand()-.5)*s*1.2,
        -3.1+Math.sin(t)*3.5)
    } else coords.push(rand()*20-10,rand()*12-6,rand()*8-7)
    seeds.push(rand(),rand())
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geometry.setAttribute('seed',new T.Float32BufferAttribute(seeds,2))
  const uniforms={ time:{value:0}, energy:{value:0}, scale:{value:1} }
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec2 seed;
      uniform float time,energy,scale;
      varying float glow;
      void main(){
        vec3 p=position;
        float t=time*(.3+seed.y);
        p.xy+=vec2(.09*cos(t+seed.x*43.),.135*sin(t+seed.y*32.));
        p.y+=energy*.21*sin(position.x*3.+time);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        glow=.36+.31*sin(2.*t+seed.x*58.)+energy*.4;
        gl_PointSize=(1.8+pow(seed.x,8.)*8.+energy*3.)*scale*10./(-eye.z);
      }`,
    fragmentShader:`
      varying float glow;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(1.,.73,.32,glow*(exp(-d*d*6.)*.5+1.-smoothstep(.05,.29,d)));
      }`
  })
  scene.add(new T.Points(geometry,mat))
  return uniforms
}

export function createStage(canvas:HTMLCanvasElement, controls:Controls) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(34,1,.1,60)
  const media=window.matchMedia('(prefers-reduced-motion: reduce)')
  const lamp=lights(scene), dust=motes(scene), silk=trails(scene)
  const scroll=bamboo()
  scene.add(scroll.root)
  let frame = 0, visible = true, last = 0, clock = 0
  let yaw = 0, tilt = 0, roll = 0, zoom = 1, level = 0, bend = .7, phase = 0
  let opened = 0, previous = '', opening = false
  let swing = 0, velocity = 0
  function wake() {
    if (!frame && !document.hidden && visible) frame = requestAnimationFrame(render)
  }
  function update(chapter: string, text: string, range: number[], ink?: Inscription, board?: Board) {
    opening = !board && ink?.label === '原典'
    scroll.write(chapter, text, range, ink, board)
    if (!previous || (opening && chapter !== previous)) opened = media.matches ? 1 : 0
    previous = chapter
    wake()
  }
  const pointer = new T.Raycaster()
  const ndc = new T.Vector2()
  function pointAt(x: number, y: number) {
    const rect = canvas.getBoundingClientRect()
    ndc.set((x-rect.left)*2/rect.width - 1, 1 - (y-rect.top)*2/rect.height)
    pointer.setFromCamera(ndc, camera)
  }
  function characterAt(x: number, y: number) {
    pointAt(x,y)
    return scroll.hit(pointer)
  }
  function locate(x: number, y: number, dragId?: number) {
    pointAt(x,y)
    if (dragId === undefined) return scroll.rack.pick(pointer)
    wake()
    return scroll.rack.drag(dragId, pointer.ray)
  }
  function highlight(id: number) {
    scroll.rack.highlight(id)
    wake()
  }
  function release() {
    scroll.rack.release()
    wake()
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const scale = Math.min(Math.max(1.35, window.devicePixelRatio), 2, Math.sqrt(3500000/(w*h)))
    renderer.setSize(Math.round(w*scale), Math.round(h*scale), false)
    dust.scale.value = silk.scale.value = scale
    camera.aspect = w/h
    camera.updateProjectionMatrix()
    wake()
  }
  const observer = new ResizeObserver(size)
  observer.observe(canvas)
  const intersection = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting
    wake()
  })
  intersection.observe(canvas)
  document.addEventListener('visibilitychange', wake)
  media.addEventListener('change', wake)
  size()

  function render(now: number) {
    frame = 0
    if (!visible || document.hidden) return
    const reduced = media.matches
    const reading = !opening
    const elapsed = (now-last)/1000
    const targetYaw = controls.yaw + (reading ? 0 : -.275)
    const targetTilt = controls.pitch + (reading ? .05 : .26)
    const targetZoom = controls.zoom * (reading ? 1.046 : 1)
    const active = scroll.rack.animating() || opened < 1 || controls.energy > 0 || Math.abs(yaw-targetYaw) + Math.abs(tilt-targetTilt)
      + Math.abs(zoom-targetZoom) > .002
    // 静置时降低帧率。减少动态效果时仅在交互或内容变化后绘制一帧。
    if (!reduced && elapsed < (active ? .013 : .031)) return wake()
    const dt = Math.min(.065, elapsed)
    last = now
    const speed = reduced ? 1 : 1 - Math.exp(-dt*11)
    const ease = (a: number, b: number) => Math.abs(b-a) < .0002 ? b : a+(b-a)*speed
    const previousYaw = yaw
    yaw = ease(yaw, targetYaw)
    tilt = ease(tilt, targetTilt)
    zoom = ease(zoom, targetZoom)
    level = reduced ? 0 : ease(level, controls.energy)
    roll = ease(roll, reading ? -.008 : -.078)
    bend = ease(bend, scroll.rack.root.visible ? .09 : reading ? .32 : 1.19)
    phase = ease(phase, opening ? .12 : .63)
    if (!reduced) clock += dt
    opened = reduced ? 1 : Math.min(1, opened + dt / 1.16)
    const fold = (1-opened)**3 * (1+3*opened)
    scroll.curl(fold, bend, phase)
    scroll.animateSlips(dt, reduced)
    scroll.absorb(reduced ? 1 : dt)
    const drift = reduced ? 0 : reading ? .15 : 1
    scroll.root.rotation.set(tilt+drift*.014*Math.sin(clock*.66),
      yaw+drift*.035*Math.sin(clock*.51)-fold*.33, roll+drift*.009*Math.sin(clock*.45), 'YXZ')
    camera.position.z = Math.max(11.25, 15.2/camera.aspect)/zoom + fold*.65
    scroll.root.position.y = Math.min(.57, camera.position.z*.032) + drift*Math.sin(clock*.87)*.046
    // 阻尼摆随展开和手动旋转回落。阅读时尽量静止。
    velocity += (Math.max(-.9,Math.min(.9,previousYaw-yaw))*5 - swing*44*dt)
    velocity *= Math.exp(-dt*5)
    swing = Math.max(-.34, Math.min(.34, swing+velocity*dt))
    scroll.fringe.rotation.z = -roll + (reduced ? 0 : swing + .037*drift*Math.sin(clock*1.45))
    dust.time.value = silk.time.value = clock
    dust.energy.value = silk.energy.value = level
    lamp.intensity = 9 + level*6
    renderer.render(scene, camera)
    if (!reduced) wake()
  }
  function destroy() {
    cancelAnimationFrame(frame)
    observer.disconnect()
    intersection.disconnect()
    document.removeEventListener('visibilitychange', wake)
    media.removeEventListener('change', wake)
    scroll.textures.forEach(texture => texture.dispose())
    const materials = new Set<T.Material>()
    const geometries = new Set<T.BufferGeometry>()
    scene.traverse(object => {
      if (object instanceof T.Mesh || object instanceof T.Points) {
        geometries.add(object.geometry)
        materials.add(object.material)
        if (object instanceof T.InstancedMesh) object.dispose()
      }
    })
    materials.forEach(material => material.dispose())
    geometries.forEach(geometry => geometry.dispose())
    renderer.dispose()
  }
  return { update, destroy, wake, locate, highlight, release, characterAt }
}
