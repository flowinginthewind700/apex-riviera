// RIVIERA • hot exhaust, transient brake lights and additive spill on the road.
// Positions are measured in the same local coordinate system as the axle rigs.
import * as T from 'three'
import {specs} from './cars.js'
const {max,min,sin,cos,exp,PI}=Math
const clamp=x=>min(1,max(0,x))
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const tail={
 svj:[.607,.789,-2.216],italia:[.771,.874,-2.059],
 countach:[.637,.709,-2.347],gallardo:[.607,.801,-2.068]
}
const V=T.Vector3
const additive={transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending}
function spots(scene,road,count){
 const geometry=new T.PlaneGeometry()
 if(road)geometry.rotateX(-PI/2)
 const material=new T.ShaderMaterial({
  ...additive,polygonOffset:road,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
  toneMapped:false,
  vertexShader:`
   varying vec2 v; varying vec3 emitter;
   void main(){
    v=uv*2.-1.;emitter=instanceColor;
    gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 v;varying vec3 emitter;
   void main(){
    float rr=dot(v,v);
    float fade=1.-smoothstep(.67,1.,rr);
    float rad=${road?'exp(-4.54*rr)':'(.48*exp(-5.7*rr)+.52*exp(-32.*rr))'};
    gl_FragColor=vec4(emitter,rad*fade);
    #include <colorspace_fragment>
   }`
 })
 const m=new T.InstancedMesh(geometry,material,count)
 m.name=road?'Light reflected on asphalt':'Lamp and exhaust diffusion'
 m.instanceMatrix.setUsage(T.DynamicDrawUsage)
 m.setColorAt(0,new T.Color());m.instanceColor.setUsage(T.DynamicDrawUsage)
 m.frustumCulled=false;m.renderOrder=road?3:9;m.count=0;scene.add(m);return m
}
// Two continuous, tapered jet surfaces. Color falls away in the exhaust
// direction, with narrow brighter rings where the hot core expands and contracts.
function plumes(scene,low){
 const rows=low?16:32,sides=low?7:12
 const geom=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(2*(rows+1)*sides*3),3).setUsage(T.DynamicDrawUsage)
 const uv=new Float32Array(pos.count*2),index=[]
 for(let b=0;b<2;b++)for(let i=0;i<=rows;i++)for(let j=0;j<sides;j++){
  const k=(b*(rows+1)+i)*sides+j,next=(b*(rows+1)+i)*sides+(j+1)%sides
  uv[k*2]=i/rows;uv[k*2+1]=b
  if(i<rows)index.push(k,k+sides,next,next,k+sides,next+sides)
 }
 geom.setAttribute('position',pos);geom.setAttribute('uv',new T.BufferAttribute(uv,2));geom.setIndex(index)
 const uniforms={power:{value:0},clock:{value:0}}
 const mat=new T.ShaderMaterial({...additive,side:T.DoubleSide,forceSinglePass:true,uniforms,
  vertexShader:`
    varying vec2 jet;
    void main(){jet=uv;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
   varying vec2 jet;
   uniform float power,clock;
   void main(){
    float x=jet.x,t=clock+jet.y*3.25;
    float fire=.85+.11*sin(49.*x-63.*t)+.04*cos(79.*x-32.*t);
    float cell=pow(max(0.,cos(41.*x-9.8*t+jet.y)),4.);
    float plume=(1.-smoothstep(.28,1.,x))*fire;
    float hot=1.-smoothstep(.019,.344,x);
    vec3 blue=mix(vec3(.003,.164,1.96),vec3(.006,1.16,3.4),1.-smoothstep(.11,.65,x));
    vec3 rgb=mix(blue,vec3(2.32,3.24,4.17),hot);
    rgb+=vec3(.13,.36,.6)*cell*(1.-x);
    gl_FragColor=vec4(rgb,power*plume*.62);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const m=new T.Mesh(geom,mat);m.renderOrder=8;m.frustumCulled=false;m.visible=false
 m.name='Twin variable exhaust jets';scene.add(m)
 return {m,pos,rows,sides,uniforms}
}
export function nitro(scene,opts={}){
 const low=!!opts.low
 const glow=spots(scene,false,96),spill=spots(scene,true,16)
 const {m,pos,rows,sides,uniforms}=plumes(scene,low)
 const matrix=new T.Matrix4(),size=new V(),color=new T.Color(),id=new T.Quaternion()
 const P=new V(),G=new V(),X=new V(),Y=new V(),Z=new V(),ray=new V(),v=new V(),u=new V(),at=new V(),offset=new V()
 const casing=new T.Matrix4(),ring=new T.Matrix4(),plane=new T.Matrix4()
 const history=Array.from({length:2},()=>Array.from({length:48},()=>new V()))
 const samples=history.map(a=>new Float32Array(a.length))
 let head=0,count=0,last=-1,lastPower=0,fired=-10
 function put(target,pt,q,w,h,r,g,b,alpha){
  if(alpha<.001)return
  size.set(w,1,h)
  if(target!==spill)size.set(w,h,1)
  matrix.compose(pt,q,size)
  target.setMatrixAt(target.count,matrix);target.setColorAt(target.count++,color.setRGB(r,g,b).multiplyScalar(alpha))
 }
 let camera
 function bloom(pt,w,h,r,g,b,a){
  put(glow,pt,camera.quaternion,w,h,r,g,b,a)
 }
 function road(x,z,w,h,r,g,b,a){
  at.set(x,.031,z).applyMatrix4(plane)
  put(spill,at,groundQ,w,h,r,g,b,a)
 }
 let groundQ=id
 function jet(b,origin,amount,travel,t){
   const past=history[b],meters=samples[b],j0=b*(rows+1)*sides
   past[head].copy(origin)
   let valid=1
   meters[0]=0
   for(let j=1;j<count;j++){
    const ix=(head+48-j)%48,prev=(ix+1)%48
    let d=past[ix].distanceTo(past[prev])
    if(d>6)break
    meters[j]=meters[j-1]+d;valid++
    if(meters[j]>4.12)break
   }
   if(amount<.018)return
   const phase=t*28+b*3.41
   const length=(.39+2.36*amount)*travel*(.97+.041*sin(phase)+.063*cos(phase*1.72))
   let j=1
   for(let i=0;i<=rows;i++){
    let f=i/rows,d=length*f
    v.copy(origin).addScaledVector(Z,-d)
    while(j<valid-1&&meters[j]<d)j++
    if(j<valid&&meters[j]>=d){
     let ix=(head+48-j)%48,tween=(d-meters[j-1])/max(.0001,meters[j]-meters[j-1])
     u.copy(past[(ix+1)%48]).lerp(past[ix],tween)
     // Leave the mouth parallel to its pipe. The tail bends along the driven path.
     v.lerp(u,.77*smooth(.14,.81,f))
    }
    v.addScaledVector(Y,f*(.026*sin(phase*.84-f*17.)+.12*f))
    v.addScaledVector(X,.018*f*sin(phase+f*12)+(b?.06:-.06)*f)
    let radius=(.047+.041*sin(PI*smooth(0,.48,f))+.014*sin(38*f-phase*.43)*sin(PI*f))*(1-.996*f**1.12)
    radius*=(.61+.39*amount)
    for(let k=0;k<sides;k++){
      const a=2*PI*k/sides,r=radius*(1+.084*sin(3*a+phase-17*f)*f)
      offset.copy(v).addScaledVector(X,r*cos(a)).addScaledVector(Y,r*sin(a))
      pos.setXYZ(j0+i*sides+k,offset.x,offset.y,offset.z)
    }
    if(i===0||i===rows/8||i===rows/4||i===rows/2){
      const size=.62+.22*(1-f)
      bloom(v,size,size*.86,.002,.134,.785,amount*(1-f)**1.2*.586)
    }
   }
   bloom(origin,.189,.189,.84,1.68,2.81,amount)
   bloom(origin,1.37,.057,.009,.159,.651,amount*.58)
 }
 function update(poses,cam,t){
   camera=cam||opts.camera
   glow.count=0;spill.count=0;m.visible=false
   const hero=poses[0]
   if(last<0||t<last-.0001||t-last>.11||!hero||hero.hidden){count=0;lastPower=0;fired=-10}
   if(t!==last||!count){head=(head+1)%48;count=min(48,count+1)}
   last=t
   for(let i=0;i<Math.min(6,poses.length);i++){
    const p=poses[i];if(!p||p.hidden||p.split>.088)continue
    P.set(p.x,p.y,p.z)
    if(i&&P.distanceToSquared(camera.position)>(low?44:73)**2)continue
    const q=p.quat||id
    X.set(1,0,0).applyQuaternion(q);Y.set(0,1,0).applyQuaternion(q);Z.set(0,0,1).applyQuaternion(q)
    const sink=.09*clamp(p.squash||0),air=exp(-max(0,p.alt||0)*2.45)
    casing.makeRotationFromQuaternion(q).setPosition(P)
    groundQ=p.groundQ||q
    if(p.ground)G.set(p.ground.x,p.ground.y,p.ground.z)
    else G.copy(P).addScaledVector(Y,-(p.alt||0))
    plane.makeRotationFromQuaternion(groundQ).setPosition(G)
    const spec=specs[i],brake=clamp(p.brake||0)
    const visible=clamp(.17-.98*ray.copy(camera.position).sub(P).normalize().dot(Z))
    const [lx,ly,lz]=tail[spec.model]
    const dead=p.damage||0
    const amount=i?0:clamp(p.nitro||0)
    if(!i){
     if(amount>.09&&lastPower<=.09)fired=t
     lastPower=amount
     m.visible=amount>=.018
     const flash=exp(-max(0,t-fired)*12.1)
     uniforms.power.value=amount*(1+.38*flash)
     uniforms.clock.value=t
     if(m.visible){
      road(0,-3.08,2.57,4.62,.004,.129,.73,air*amount*.89)
      road(0,-2.571,1.37,1.27,.004,.151,.78,air*amount*(.43+.29*flash))
     }
    }
    for(let b=0;b<2;b++){
     const sign=2*b-1,ok=1-(p.hitSign===sign?dead:0)
     at.set(sign*lx,ly-sink,lz).applyMatrix4(casing)
     const power=(.093+.76*brake)*ok*visible
     bloom(at,1.19,.463,1,.005,.001,power)
     if(brake>.036)bloom(at,1.452,.075,1,.019,.008,brake*ok*visible*.62)
     if(brake>.062)road(sign*lx,-spec.length*.5-.195,.82,1.57,.792,.006,.001,air*brake*ok*.47)
     const nozzle=spec.exhaust[b]
     at.set(nozzle[0],nozzle[1]-sink,nozzle[2]-.018).applyMatrix4(casing)
     if(!i){
       const travel=.63+.37*smooth(16,65,p.speed||0)
       jet(b,at,amount,travel,t)
     }else if(ok>.75&&visible>.09){
       const flick=sin(t*68+2.41*i+b*.39)
       const pulse=.04+.115*smooth(.89,1.,sin(t*6.8+i*7.91))+.16*clamp(p.nitro||0)
       bloom(at,.182,.149,1.23,.196,.044,visible*pulse*(1+.26*flick))
     }
    }
   }
   if(m.visible)pos.needsUpdate=true
   for(const batch of [glow,spill]){
    batch.visible=batch.count>0
    batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true
   }
 }
 return {update}
}
