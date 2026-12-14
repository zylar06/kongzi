import type { Inscription } from './inscription'
import * as T from 'three'
import { trails } from './trails'
import { bamboo } from './bamboo'
import { randomSource } from './landscape'

export type Controls = {
  yaw:number; pitch:number; zoom:number; energy:number; pupil:number; paused:boolean
}

function lights(scene:T.Scene) {
  scene.add(new T.HemisphereLight(0xffe6c2,0x855535,1.35))
  const sun=new T.DirectionalLight(0xffedc4,1.85)
  sun.position.set(-3,7,6)
  const rim=new T.DirectionalLight(0x87fffa,3.3)
  rim.position.set(3,4,-5)
  const lamp=new T.PointLight(0xffaa43,17,9)
  lamp.position.set(3,-1,3.6)
  scene.add(sun,rim,lamp)
  return lamp
}

function motes(scene:T.Scene) {
  const rand=randomSource(1109)
  const geometry=new T.BufferGeometry()
  const coords=[],seeds=[]
  for(let i=0;i<2200;i++) {
    const t=rand()*Math.PI*2
    const s=rand()**3
    if(i<1250) {
      coords.push(4.7*Math.cos(t)+(rand()-.5)*s*1.8,
        .69*Math.cos(t)+Math.sin(t)*1.3+(rand()-.5)*s*1.2,
        -2.6+Math.sin(t)*4.6)
    } else coords.push(rand()*20-10,rand()*12-6,rand()*10-6)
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
        glow=.45+.4*sin(2.*t+seed.x*58.)+energy*.4;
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
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(34,1,.1,60)
  const media=window.matchMedia('(prefers-reduced-motion: reduce)')
  const lamp=lights(scene), dust=motes(scene), silk=trails(scene)
  const scroll=bamboo()
  scene.add(scroll.root)
  let frame=0, visible=true, last=0, clock=0, yaw=0, tilt=0, zoom=1, level=0
  let intro=0, role=0, dirty=true
  let lastChapter='', reading=false
  function update(chapter:string, text:string, range:number[], cover?:string[], ink?:Inscription) {
    reading=!!ink
    scroll.write(chapter,text,range,cover,ink)
    if(chapter!==lastChapter) intro=media.matches?1:0
    lastChapter=chapter
    dirty=true
  }
  function size() {
    const w=canvas.clientWidth, h=canvas.clientHeight
    if(!w || !h) return
    const scale=Math.min(window.devicePixelRatio,1.75,2200/w)
    renderer.setPixelRatio(scale)
    dust.scale.value=silk.scale.value=scale
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    dirty=true
  }
  const observer=new ResizeObserver(size)
  observer.observe(canvas)
  const intersection=new IntersectionObserver(entries=>{ visible=entries[0].isIntersecting })
  intersection.observe(canvas)
  size()

  function render(now:number) {
    frame=requestAnimationFrame(render)
    if (!visible || controls.paused || document.hidden) return
    const dt=Math.min(.06,(now-last)/1000)
    if (dt<.015) return
    last=now
    const reduced=media.matches
    const y=controls.yaw+(reading ? 0 : -.32+controls.pupil*.35)
    const p=controls.pitch+(reading ? .06 : .24)
    if(reduced && !dirty && yaw===y && tilt===p && zoom===controls.zoom*(reading ? 1.105 : 1)) return
    const speed=reduced?1:1-Math.exp(-dt*10)
    yaw+=(y-yaw)*speed
    tilt+=(p-tilt)*speed
    zoom+=(controls.zoom*(reading ? 1.105 : 1)-zoom)*speed
    level+=(controls.energy-level)*speed
    if(!reduced) clock+=dt
    intro=Math.min(1,intro+dt/1.15)
    const folded=Math.pow(1-intro,3)
    if (dirty || folded>0 || role!==controls.pupil) {
      role=controls.pupil
      scroll.curl(folded*1.6,.18+role*.68)
    }
    dirty=folded>0
    scroll.root.rotation.set(tilt+.024*Math.sin(clock*.7),yaw+.039*Math.sin(clock*.55)-folded*.77,reading ? -.018 : -.105+.018*Math.sin(clock*.45),'YXZ')
    scroll.root.position.y=.28+Math.sin(clock*.94)*.06
    scroll.fringe.rotation.z=.09*Math.sin(clock*1.6)+.15
    camera.position.z=Math.max(11.85,15.85/camera.aspect)/zoom+folded*1.2
    dust.time.value=silk.time.value=clock
    dust.energy.value=silk.energy.value=reduced?0:level
    lamp.intensity=17+(reduced?0:level*16)
    renderer.render(scene,camera)
  }
  frame=requestAnimationFrame(render)
  function destroy() {
    cancelAnimationFrame(frame)
    observer.disconnect()
    intersection.disconnect()
    scroll.texture.dispose()
    scene.traverse(object=>{
      if (object instanceof T.Mesh || object instanceof T.Points) {
        object.geometry.dispose()
        object.material.dispose()
        if(object instanceof T.InstancedMesh) object.dispose()
      }
    })
    renderer.dispose()
  }
  return {update,destroy}
}
