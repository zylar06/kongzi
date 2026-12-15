import * as T from 'three'

// 三道不同相位的细金线共用一个绘制调用。每次更新只传递时钟和音量。
export function trails(scene:T.Scene) {
  const geometry=new T.BufferGeometry()
  const params=[]
  for (let k=0;k<3;k++) {
    for(let j=0;j<1200;j++) params.push(j/1200,k,0)
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(params,3))
  const uniforms={time:{value:0}, energy:{value:0}, scale:{value:1}}
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time,energy,scale;
      varying float intensity;
      void main(){
        float u=position.x, k=position.y;
        float a=u*6.2831853;
        float s=sin(a), c=cos(a);
        float b=time*1.5+k*.47;
        float w=sin(4.*a+b);
        vec3 p=vec3((4.62+.1*k)*c, -.28-1.48*s+.45*c, 3.1*s-.7);
        p.y+=.11*w+.07*k+energy*(.14*sin(8.*a+b)+.06*cos(11.*a-b));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        float peak=pow(.5+.5*cos(a*2.-b),16.);
        float fade=smoothstep(.02,.55,abs(c));
        float edge=1.-smoothstep(.8,1.,abs(gl_Position.x/gl_Position.w));
        intensity=edge*fade*(.08+energy*.5+peak*.27)*(.9-k*.2);
        gl_PointSize=scale*(2.7+peak*4.5+energy*2.)*10./(-eye.z);
      }`,
    fragmentShader:`
      varying float intensity;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=dot(p,p);
        gl_FragColor=vec4(1.,.65,.21,intensity*(exp(-r*90.)+.3*exp(-r*19.)));
      }`
  })
  const thread=new T.Points(geometry,mat)
  thread.frustumCulled=false
  scene.add(thread)
  return uniforms
}
