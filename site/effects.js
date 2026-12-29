import * as T from 'three'
import {frame,point,ease,clamp} from './race.mjs'
const {sin,cos,PI,max,min,sqrt,exp,abs,floor}=Math,V=T.Vector3
const rnd=i=>(sin(i*12.98981+9.1)*43758.5%1+1)%1
function plume(seed){
 const a=document.createElement('canvas');a.width=a.height=128
 const c=a.getContext('2d'),N=seed?86:1
 for(let i=0;i<N;i++){
  let rad=seed?sqrt(rnd(i+seed))*40:0,x=64+rad*cos(i*2.4),y=64+rad*sin(i*2.4)
  let w=seed?10+rnd(i+88)*19:64
  let d=c.createRadialGradient(x,y,0,x,y,w)
  d.addColorStop(0,seed?'rgba(255,255,255,.35)':'#fff');d.addColorStop(.47,seed?'rgba(255,255,255,.149)':'rgba(255,255,255,.13)');d.addColorStop(1,'rgba(255,255,255,0)')
  c.fillStyle=d;c.fillRect(x-w,y-w,w*2,w*2)
 }
 return new T.CanvasTexture(a)
}
export function effects(scene,{low}){
 const unit=new T.Object3D(),color=new T.Color(),pools=[],box=new T.BoxGeometry(),sheet=new T.PlaneGeometry()
 const group=(geom,mat,n)=>{
  let o=new T.InstancedMesh(geom,mat,n);o.frustumCulled=false;o.count=0;o.instanceMatrix.setUsage(T.DynamicDrawUsage);pools.push(o);scene.add(o);return o
 }
 const grain=group(box,new T.MeshBasicMaterial(),425)
 const chip=group(new T.TetrahedronGeometry(1),new T.MeshStandardMaterial({roughness:.22,metalness:.55}),123)
 const smear=group(sheet.clone().rotateX(-PI/2),new T.MeshBasicMaterial({transparent:true,color:0x080709,opacity:.46,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1}),440)
 const vapor=group(sheet,new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:plume(28),opacity:.24}),300)
 const haze=group(sheet,new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:plume(0),blending:T.AdditiveBlending}),76)
 const blast=new T.PointLight(0xff9f47,0,8,2);scene.add(blast)
 const z=new V(0,0,1),ray=new V(),here=new V(),q=new T.Quaternion(),j=new V(),axis=new V(1,0,0)
 const track=[],mist=[]
 let last=-1
 function put(mesh,p,rot,x,y,d=1,col=null){
   if(mesh.count>=mesh.instanceMatrix.count)return
   unit.position.copy(p);unit.quaternion.copy(rot);unit.scale.set(x,y,d);unit.updateMatrix()
   if(col)mesh.setColorAt(mesh.count,col)
   mesh.setMatrixAt(mesh.count++,unit.matrix)
 }
 function update(ps,cam,r){
   const t=r.t,a=ps[0]
   pools.forEach(o=>o.count=0);blast.intensity=0
   if(t<last||t-last>.15){track.length=mist.length=0}
   const dt=t-last
   for(let e of r.hits){
    let age=t-e.t
    if(age<0||age>.62)continue
    let f=frame(e.s),base=point(e.s+2.35,(e.u+e.ix)*.5,(e.h+e.iy)*.5+.47)
    let vel=e.axis+11,b=ps[e.car]
    blast.position.set(b.x,b.y+.63,b.z);blast.intensity=177*exp(-10*age)
    for(let i=0;i<(low?139:215);i++){
     let k=i+101*e.car,w=rnd(k),q1=rnd(k+549),q2=rnd(k+883),an=6.283*rnd(k+251)
     let big=i%5===0,t0=age-rnd(k+59)**3*.215,ttl=(big?1.51:.84)*(.27+.7*q1)
     if(t0<0||t0>ttl||age>.54)continue
     let velX=cos(an)*(big?10:20)*(.24+q2*.8),velZ=vel+(w-.64)*(big?26:37),velY=4.85+sin(an)*(big?9:12)
     let l=(age-t0)*vel+t0*velZ/(1+t0*.56),u=velX*t0/(1+t0*.34)-e.sign*(age-t0)*8
     let y=velY*t0-8.8*t0*t0+(age-t0)*7
     let floorY=point(e.s+l,e.u+u).y
     let py=base.y+y+f.grade*l
     if(py<floorY-1.2)continue
     here.set(base.x+l*f.dx-u*f.dz,max(floorY+.03,py),base.z+l*f.dz+u*f.dx)
     let val=(1-t0/ttl)*(1-ease(.105,.30,age))
     if(big){
       let size=.047+.129*w
       q.setFromEuler(new T.Euler(41*w*t0,17*t0,an+12*t0))
       color.set(i%4===0?0x16202b:i%3===0?[0,0x01959f,0xffa914,0xf57612,0xf4eef2,0x214bc4][e.car]:0xa8cadd)
       put(chip,here,q,size*1.34,size*.67,size*.18,color)
     }else{
       let w=.007+.016*q2
       let v=velZ-vel-19*t0
       ray.set(f.dx*v-f.dz*velX,velY-17*t0,f.dz*v+f.dx*velX)
       q.setFromUnitVectors(z,ray.normalize());color.setRGB(12*val,2.66*val**2+.08,.27*val**3)
       put(grain,here,q,w,w*.68,(.17+q1*.41)*val,color)
       if(i%12===0)put(haze,here,cam.quaternion,.33,.33,1,color.multiplyScalar(.19))
     }
    }
    for(let i=0;i<28;i++){
     let d=age-.015*i
     if(d<0||d>.39||age>.459)continue
     let sz=(.21+4.7*d)*(1-ease(.32,.47,age)),sz2=(.57+rnd(i+97))*sz
     here.set(b.x-f.dx*d*24+sin(i*7)*d,b.y+.53+d*1.75+(rnd(i+40)-.5)*sz,b.z-f.dz*d*24+cos(i*7)*d)
     color.setRGB(.091+.42*rnd(i),.081+.392*rnd(i),.076+.36*rnd(i));put(vapor,here,cam.quaternion,sz2,sz2,1,color)
    }
   }
   if(t>last&&r.time<90&&dt<.18){
    for(let p of ps){
     if(p.hidden||p.damage||p.alt>.04||p.ramp||abs(a.s-p.s)>36)continue
     let slide=p.drift>.16,splash=p.landAge<.3
     if(!slide&&!splash&&p.i&&rnd(floor(t*120)+p.i)<.5)continue
     for(let side of [-1,1]){
      let wp=new V(side*.83,.038,-1.44).applyQuaternion(p.quat).add(p)
      if(slide)track.push({p:wp.clone(),t,side})
      if(t-last>.009||slide||splash){
       let amt=splash?.56:slide?.71:p.i?.116:.18
       mist.push({p:wp,t,amt,dir:new V(side*(1.8+amt*4),rnd(t*77)*amt*3,4).applyQuaternion(p.quat)})
      }
     }
    }
   }
   last=t
   while(track.length&&t-track[0].t>2.24)track.shift()
   while(mist.length&&t-mist[0].t>.56)mist.shift()
   for(let i=2;i<track.length;i++){
     let a=track[i-2],b=track[i],ds=ray.subVectors(b.p,a.p).length()
     if(ds<.01||ds>6||a.side!==b.side)continue
     q.setFromUnitVectors(z,ray.normalize())
     put(smear,here.copy(a.p).lerp(b.p,.5),q,.265,1,ds+.02)
   }
   for(let m of mist){
     let d=t-m.t,amt=m.amt
     let size=.29+amt*(1+4.2*d)
     if(d>.24+amt*.45)continue
     here.copy(m.p).addScaledVector(m.dir,d);here.y+=.21+d*.4
     color.setRGB(.49,.545,.615).multiplyScalar(.58+amt)
     put(vapor,here,cam.quaternion,size*1.6,size,1,color)
   }
   for(let o of pools){o.visible=o.count>0;o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true}
 }
 return {update}
}
