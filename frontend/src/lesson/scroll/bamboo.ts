import { columns as inkColumns, replyColumns, type Inscription } from './inscription'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { randomSource } from './landscape'

const count=17, step=.318, height=3.6
const rand = randomSource(521)
const brush = '"Ma Shan Zheng", "Kaiti SC", serif'

// 一张纹理图集同时容纳全部简片。背面、边缘和卷轴只取无字的最后一栏。
function atlas() {
  const canvas = document.createElement('canvas')
  const unit = 96, h = canvas.height = 1152
  canvas.width = (count+1)*unit
  const c = canvas.getContext('2d')!
  for(let i=0;i<=count;i++) {
    const left=i*unit
    const g=c.createLinearGradient(left,0,left+unit,0)
    for(const [t,color] of [[0,'#753810'],[.05,'#cf8736'],[.14,'#ffdb8b'],[.43,'#eebb6a'],[.87,'#e2a750'],[1,'#885121']] as const) g.addColorStop(t,color)
    c.fillStyle=g
    c.fillRect(left,0,unit,h)
    c.fillStyle='rgba(75,26,0,'+rand()*.16+')'
    c.fillRect(left,0,unit,h)
    for(let j=0;j<430;j++) {
      const x = left+rand()*unit, y=rand()*h
      c.strokeStyle = rand()>.5 ? '#65240221' : '#fff0bb28'
      c.lineWidth=rand()*1.6
      c.beginPath()
      c.moveTo(x,y)
      c.quadraticCurveTo(x+rand()*4-2,y-160,x+rand()*3-1.5,y-380*rand())
      c.stroke()
    }
    for(const y of [30,106,126,h-30,h-106,h-126]) {
      c.fillStyle='#683a14ac'
      c.fillRect(left,y,unit,3)
      c.fillStyle='#ffdd8ab3'
      c.fillRect(left,y+3,unit,2)
    }
  }
  const image = c.getImageData(0,0,canvas.width,h)
  for(let i=0;i<image.data.length;i+=4) {
    const shade=(rand()-.5)*28
    for(let k=0;k<3;k++) image.data[i+k]+=shade
  }
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  function write(chapter:string, text:string, range:number[], cover?:string[], ink?:Inscription) {
    c.putImageData(image,0,0)
    c.textAlign='center'
    c.textBaseline='middle'
    if (ink) {
      const answer = ink.label === '夫子拟答'
      const layout = answer ? replyColumns(ink.text) : inkColumns(ink.text)
      const head = (layout[0]?.column ?? 10) + (answer ? 2 : 1)
      const tail = (layout.at(-1)?.column ?? 6) - (answer ? 2 : 1)
      c.fillStyle = '#832411'
      c.font = '74px '+brush
      Array.from(ink.label).forEach((ch,i) => c.fillText(ch,(head+.5)*unit,213+102*i))
      c.font = (answer ? '100px ' : '92px ')+brush
      for (const [i, {glyph, column, y}] of layout.slice(0,ink.visible).entries()) {
        const x = (column+.5)*unit
        c.fillStyle = i===ink.visible-1 && ink.visible<layout.length ? '#a12a09' : '#1f1208'
        if (answer && /^[，。？]$/.test(glyph)) {
          c.save()
          c.fillStyle = c.strokeStyle = '#92240e'
          if (glyph === '？') {
            c.font = '45px '+brush
            c.fillText(glyph,x+20,y)
          } else {
            c.beginPath()
            c.arc(x+23,y,9,0,Math.PI*2)
            c.lineWidth=5
            if (glyph === '。') c.stroke()
            else c.fill()
          }
          c.restore()
        } else if (/^[，、；。！？：,.!?]$/.test(glyph)) {
          c.save()
          c.translate(x,y-12)
          c.rotate(Math.PI/2)
          c.fillText(glyph,0,0)
          c.restore()
        } else c.fillText(glyph,x,y,90)
      }
      if (ink.visible >= layout.length) {
        c.fillStyle='#a12a14'
        c.fillRect(tail*unit+10,797,76,152)
        c.fillStyle='#ffdf9b'
        c.font='67px '+brush
        Array.from(answer ? '问学' : '今问').forEach((ch,i) =>
          c.fillText(ch,(tail+.5)*unit,838+i*68))
      }
      texture.needsUpdate = true
      return
    }
    // 猜答时换成题签，隐藏原文中所有答语，包括后文的复述。
    if (cover) {
      cover.forEach((line, i) => {
        const x = (count/2 + 2 - 2*i)*unit
        const y = (h - (line.length-1)*130)/2
        c.fillStyle = i===1 ? '#27190d' : '#88290e'
        c.font = (i===1 ? 91 : 75)+'px '+brush
        Array.from(line).forEach((ch,j) => c.fillText(ch,x,y+j*130))
      })
      texture.needsUpdate = true
      return
    }
    const per = Math.ceil(text.length/(count-2))
    const columns = ['论语'+chapter, ...text.match(new RegExp('.{1,'+per+'}', 'gu')) ?? []]
    columns.forEach((column,j) => {
      const x=(count-j-.5)*unit
      c.fillStyle=j ? '#27190d' : '#842412'
      c.font=(j ? 76 : 86)+'px '+brush
      Array.from(column).forEach((ch,k) => {
        const y=193+k*(j ? Math.min(125,790/Math.max(1,per-1)) : 129)
        const index=(j-1)*per+k
        if(index>=range[0] && index<range[1]) {
          c.save()
          c.fillStyle='#9a2310'
          c.shadowColor='#842600'
          c.shadowBlur=8
          c.fillRect(x-44,y-45,88,90)
          c.shadowBlur=0
          c.fillStyle='#fff8ba'
          c.fillText(ch,x,y)
          c.restore()
        } else c.fillText(ch,x,y)
      })
    })
    c.fillStyle='#a52d15'
    c.fillRect(12,883,72,100)
    c.fillStyle='#f3d38b'
    c.font='44px '+brush
    c.fillText('孔',48,913)
    c.fillText('子',48,958)
    texture.needsUpdate=true
  }
  return {texture, write}
}

function stick(index:number) {
  const box=new RoundedBoxGeometry(step*.963,height,.13,2,.033)
  const {uv,normal}=box.attributes
  for(let j=0;j<uv.count;j++) {
    const panel=normal.getZ(j)>.75 ? index : count
    uv.setX(j,(panel+.015+.97*uv.getX(j))/(count+1))
  }
  return box
}
function cylinder(r:number,h:number,y:number,top=r) {
  return new T.CylinderGeometry(top,r,h,48).translate(0,y,0)
}

export function bamboo() {
  const root=new T.Group()
  const {texture,write}=atlas()
  const wood=new T.MeshStandardMaterial({map:texture, roughness:.57})
  const dark=new T.MeshStandardMaterial({color:0x24160e,roughness:.78})
  const gold=new T.MeshStandardMaterial({color:0xffbc53,metalness:.56,roughness:.31})
  const jade=new T.MeshStandardMaterial({color:0x13413c,roughness:.28,metalness:.28})
  const cinnabar=new T.MeshStandardMaterial({color:0xb91d0d,roughness:.6})
  const slots=Array.from({length:count},(_,i)=>{
    const mesh=new T.Mesh(stick(i),wood)
    root.add(mesh)
    return mesh
  })
  function rollers() {
    const group=new T.Group()
    const pieces=[],bronze=[],lacquer=[],straps=[]
    for(let i=0;i<11;i++) {
      pieces.push(stick(count).translate(0,0,.55).rotateY(i*Math.PI*2/11))
    }
    group.add(new T.Mesh(mergeGeometries(pieces),wood))
    for(const sign of [-1,1]) {
      lacquer.push(cylinder(.49,.2,sign*1.725), cylinder(.27,.18,sign*1.92))
      bronze.push(cylinder(.44,.045,sign*1.834),cylinder(.33,.08,sign*1.88),
        cylinder(.278,.044,sign*1.99),cylinder(.19,.06,sign*2.04))
      for(const offset of [0,.065]) straps.push(cylinder(.639,.052,sign*(1.49+offset)))
      for (const offset of [1.436,1.604]) bronze.push(cylinder(.638,.02,sign*offset))
      for(let k=0;k<3;k++) bronze.push(new T.TorusGeometry(.38-k*.081,.009,6,48).rotateX(Math.PI/2).translate(0,sign*1.866,0))
    }
    group.add(new T.Mesh(mergeGeometries(lacquer),jade),
      new T.Mesh(mergeGeometries(bronze),gold),new T.Mesh(mergeGeometries(straps),dark))
    root.add(group)
    return group
  }
  const ends=[rollers(),rollers()]
  const fringe=new T.Group()
  ends[1].add(fringe)
  fringe.scale.setScalar(.72)
  fringe.position.set(.43,-1.51,.45)
  const silk=[]
  for(let i=0;i<54;i++) {
    const offset=(rand()-.5)*.22
    silk.push(new T.TubeGeometry(new T.CatmullRomCurve3([
      new T.Vector3(0,0,0),new T.Vector3(.15,-.36,.055),
      new T.Vector3(.14+offset*.36,-.61,.1),
      new T.Vector3(.16+offset,-.98,.13+rand()*.13),
      new T.Vector3(.28+offset*1.6,-1.38-rand()*.13,.19+rand()*.2)
    ]),12,.009,4,false))
  }
  fringe.add(new T.Mesh(mergeGeometries(silk),cinnabar))
  const bead=new T.Mesh(new T.SphereGeometry(.123,20,12),jade)
  bead.position.set(.15,-.39,.06)
  fringe.add(bead,new T.Mesh(mergeGeometries([cylinder(.084,.085,-.54).translate(.14,0,.1),
    cylinder(.073,.055,-.24).translate(.13,0,.045)]),gold))
  // 以每个简片的局部切线累加位置，展开时维持固定的编绳长度。
  const bindings = new T.InstancedMesh(new T.CylinderGeometry(.026,.026,1,9).rotateZ(Math.PI/2),dark,4*(count+1))
  const helper=new T.Object3D()
  const knots=Array.from({length:count+2},()=>new T.Vector3())
  root.add(bindings)
  function curl(amount:number, wave:number) {
    let x=0,z=0
    for(let i=0;i<count;i++) {
      const t=i/(count-1)
      const yaw=.48*Math.cos(t*5.3+wave)+.3-t*.54 + amount*2.2*(t-.5)
      slots[i].rotation.y=yaw
      x+=Math.cos(yaw)*step*.5
      z-=Math.sin(yaw)*step*.5
      slots[i].position.set(x,0,z)
      x+=Math.cos(yaw)*step*.5
      z-=Math.sin(yaw)*step*.5
    }
    slots.forEach((s,i)=>{
      s.position.x-=x/2
      s.position.z-=z/2
      knots[i+1].copy(s.position).addScaledVector(new T.Vector3(Math.sin(s.rotation.y),0,Math.cos(s.rotation.y)),.085)
    })
    ends.forEach((group,i)=>{
      const sign=i===0?-1:1
      group.position.set(sign*(x/2+.6),0,sign*z/2+.08)
      group.rotation.y=sign*amount*2
      knots[i*(count+1)].copy(group.position).add(new T.Vector3(-sign*.41,0,.46))
    })
    for(let i=0;i<=count;i++) {
      const a=knots[i],b=knots[i+1]
      helper.position.lerpVectors(a,b,.5)
      helper.rotation.y=-Math.atan2(b.z-a.z,b.x-a.x)
      helper.scale.x=a.distanceTo(b)+.03
      for(let j=0;j<4;j++) {
        helper.position.y=[-1.555,-1.49,1.49,1.555][j]
        helper.updateMatrix()
        bindings.setMatrixAt(i*4+j,helper.matrix)
      }
    }
    bindings.instanceMatrix.needsUpdate=true
  }
  return {root,write,curl,fringe,texture}
}
