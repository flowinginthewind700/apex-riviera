// Use each vehicle's real mesh, regrouped by the centroid of each triangle.
// Keep wheels whole until the last part of the burn.
import * as T from 'three'
import {ease,point} from './race.mjs'
const {sin,cos,min,max,floor,PI}=Math,V=T.Vector3
const rnd=i=>{let x=sin(7.03831*i+9.33)*19803.154;return x-floor(x)}
function heat(){
 const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.46,roughness:.31,side:T.DoubleSide})
 const hot={value:0}
 mat.onBeforeCompile=s=>{
  s.uniforms.heat=hot
  s.vertexShader='varying vec3 space;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nspace=position;')
  s.fragmentShader='uniform float heat; varying vec3 space;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   float p=fract(sin(dot(floor(space*26.),vec3(45.56,11.7,134.1)))*2845.);
   float f=heat+.12*sin(space.y*19.+space.z*6.)+.13*p;
   float g=smoothstep(.21,.59,f);
   if(f>.93)discard;
   vec3 coal=vec3(.016,.012,.009)*(.36+p)+vec3(7.,1.29,.064)*pow(smoothstep(.57,.925,f),2.)*(p*.57+.56);
   outgoingLight=mix(outgoingLight,coal,g);
   #include <opaque_fragment>`)
 }
 mat.userData.hot=hot;return mat
}
function chunk(src,indices,paint){
 const g=new T.BufferGeometry(),c=new T.Color(paint)
 const {position,normal,color,coatData}=src.attributes
 let a=[],b=[],d=[]
 for(let i of indices){
  a.push(position.getX(i),position.getY(i),position.getZ(i));b.push(normal.getX(i),normal.getY(i),normal.getZ(i))
  if(coatData.getZ(i)===1)d.push(c.r,c.g,c.b)
  else d.push(color.getX(i),color.getY(i),color.getZ(i))
 }
 for(let [name,values] of [['position',a],['normal',b],['color',d]])g.setAttribute(name,new T.Float32BufferAttribute(values,3))
 g.computeBoundingBox();let middle=g.boundingBox.getCenter(new V())
 g.translate(-middle.x,-middle.y,-middle.z)
 return [g,middle]
}
function pieces(source,spec,low){
 const g=source.shell,groups=new Map(),pos=g.attributes.position,idx=g.index.array
 for(let j=0;j<idx.length;j+=3){
   let a=idx[j],b=idx[j+1],c=idx[j+2]
   const x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3,y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3,z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3
   const i=floor((z+2.5)*1.28+x*.14),u=x<-.41?-1:x>.41?1:0
   let tag=u+5*i+(y>.56?100:0)
   if(!groups.has(tag))groups.set(tag,[])
   groups.get(tag).push(a,b,c)
 }
 let parts=[]
 for(let indices of groups.values()){
   let [geo,origin]=chunk(g,indices,spec.color)
   parts.push({geo,origin})
 }
 for(let side of [-1,1])for(let front of [true,false]){
   let tire=front?source.front:source.back
   parts.push({geo:tire,origin:new V(side*(front?spec.frontTrack:spec.rearTrack),front?spec.frontRadius:spec.rearRadius,front?spec.front:spec.rear),tire:side})
 }
 return parts
}
export function wreckage(scene,bins,specs,low){
 const frames=[],M=new T.Object3D(),local=new V(),temp=new V(),axis=new V(0,1,0),swatch=new T.Color()
 const cinder=new T.InstancedMesh(new T.TetrahedronGeometry(1),new T.MeshBasicMaterial(),low?920:2440)
 cinder.frustumCulled=false;cinder.visible=false;scene.add(cinder)
 for(let i=1;i<6;i++){
   const list=pieces(bins[specs[i].model+'1'],specs[i],low)
   let group=new T.Group();group.visible=false;group.name='Shell fracture '+i;scene.add(group)
   list.forEach((a,j)=>{
    let n=i*161+j*9,r=rnd(n+2)
    let m=new T.Mesh(a.geo,heat());group.add(m)
    let v=a.origin.clone();v.y-=.46
    a.dir=v.normalize().multiplyScalar(.7+1.15*r)
    a.dir.y+=rnd(n+8)*1.02-.39
    a.spin=new V(rnd(n)-.5,rnd(n+1)-.5,rnd(n+3)-.5).multiplyScalar(5)
    a.k=rnd(n+5);a.m=m
    if(a.tire){a.dir.x=a.tire*1.66;a.dir.z*=.66;a.dir.y+=.76}
    m.castShadow=!low;m.receiveShadow=true
   });frames[i]={group,list}
 }
 function update(poses){
   cinder.count=0
   for(let i=1;i<6;i++){
     let p=poses[i],{group,list}=frames[i],age=p?.split||0
     group.visible=age>.088&&age<.55
     if(!group.visible)continue
     let f=point(p.s,p.u).y,amount=age-.088
     let separation=Math.min(amount,.234)*4.94,decay=ease(.39,.54,age)
     group.position.copy(p);group.quaternion.copy(p.quat)
     for(let j=0;j<list.length;j++){
       let a=list[j],m=a.m,sep=separation*(1-.22*a.k)
       let burn=ease(.176+.086*a.k,.316+.082*a.k,age)
       m.position.copy(a.origin).addScaledVector(a.dir,sep)
       m.rotation.set(a.spin.x*sep+(a.tire?a.tire*sep*7:0),a.spin.y*sep+(a.tire<0?PI:0),a.spin.z*sep)
       let s=1-.94*burn**1.7
       m.scale.setScalar(s);m.visible=burn<.995
       m.material.userData.hot.value=burn*1.2
       let center=local.copy(m.position).applyQuaternion(p.quat).add(p)
       center.y=max(f+.095,center.y)
       m.position.copy(center).sub(p).applyQuaternion(M.quaternion.copy(p.quat).invert())
       if(age<.175)continue
       let n=low?16:53
       for(let k=0;k<n;k++){
         let e=k*7+j*457+i*917,tt=age-.184-.142*rnd(e+6)
         if(tt<=0||tt>.26||cinder.count>=cinder.instanceMatrix.count)continue
         let d=tt/.26,cooled=ease(.031,.132,tt+.03*rnd(e+1)),b=rnd(e+4)
         let r=(.026+.079*b)*(1-d*.72)*(1-decay)
         let w=1+tt*10
         temp.set((rnd(e)-.5)*w,(rnd(e+1)-.37)*w*.75,(rnd(e+2)-.5)*w)
         temp.addScaledVector(a.dir,tt*3).add(center)
         M.position.set(temp.x,max(f+.026,temp.y-tt*tt*11),temp.z);M.rotation.set(e+tt*37,e*3+tt*19,tt*39)
         M.scale.set(r,r*.36,r*(1.75-b));M.updateMatrix()
         swatch.setRGB(6.8,1.2,.035).multiplyScalar((1-cooled)**2*b+.001).addScalar(.001+.009*rnd(e+3))
         cinder.setColorAt(cinder.count,swatch);cinder.setMatrixAt(cinder.count++,M.matrix)
       }
     }
   }
   cinder.visible=!!cinder.count;cinder.instanceMatrix.needsUpdate=true
   if(cinder.instanceColor)cinder.instanceColor.needsUpdate=true
 }
 return {update}
}
