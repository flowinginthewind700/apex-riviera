import * as T from 'three'
import {frame,point} from './course.mjs'

const {round,max,min}=Math
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)

// Coordinates are in the caller's pixel space, measured from the top left.
// The WebGL viewport and overlay can have different backing resolutions.
export function mirrorBox(width,height,age){
 if(width/height<1.25||!(age>0&&age<1.50))return null
 const scale=smooth(0,.13,age)*(1-smooth(1.32,1.50,age))
 const w=round(width*.255*scale),h=round(height*.138*scale)
 if(w<2||h<2)return null
 return {x:round((width-w)/2),y:round(height*.255-h/2),w,h,scale}
}

export const rearview=(renderer,scene,opts={})=>{
 const lens=new T.PerspectiveCamera(13,3.285,.12,1050)
 const size=new T.Vector2(),viewport=new T.Vector4(),scissor=new T.Vector4()
 const target=new T.Vector3()
 function draw(cam,poses,r){
  const event=r.events.findLast(e=>e.kind==='respawn'&&r.time>=e.time&&r.time-e.time<1.50)
  if(!event)return
  const p=poses[event.car]
  if(!p||p.hidden)return
  renderer.getSize(size)
  const age=r.time-event.time,box=mirrorBox(size.x,size.y,age)
  if(!box)return
  const {x,y,w,h}=box,bottom=size.y-y-h
  // Stay on the road while the restored car settles. The lens travels with
  // the lane and eases to a front three-quarter angle toward its inside.
  const f=frame(p.s),side=p.u>0?-1:1
  const offset=side*(1.45+1.14*smooth(0,1.46,age))
  const eye=point(p.s+8.7,max(-8.6,min(8.6,p.u+offset)),1.17)
  lens.position.copy(eye)
  const base=point(p.s,p.u)
  const lift=max(0,p.y-base.y)
  lens.position.y+=lift
  const roll=p.roll||0
  const centerY=base.y+lift+.57*(Math.cos(roll)-1)
  lens.up.set(f.dz*f.bank,1,-f.dx*f.bank).normalize()
  target.set(p.x+f.dx*.38,centerY+.57,p.z+f.dz*.38)
  lens.lookAt(target)
  lens.aspect=w/h
  lens.fov=max(12.8,36/lens.aspect)+.9*(1-smooth(.12,.81,age))+8.5*Math.abs(Math.sin(roll))
  lens.updateProjectionMatrix()
  lens.updateMatrixWorld()
  const shadow=renderer.shadowMap,wasAuto=shadow.autoUpdate,wasPending=shadow.needsUpdate
  const wasScissor=renderer.getScissorTest(),wasClear=renderer.autoClear
  renderer.getViewport(viewport);renderer.getScissor(scissor)
  try{
   shadow.autoUpdate=false;shadow.needsUpdate=false
   renderer.setViewport(x,bottom,w,h)
   renderer.setScissor(x,bottom,w,h)
   renderer.setScissorTest(true)
   renderer.autoClear=false
   renderer.clear(true,true,false)
   renderer.render(scene,lens)
  }finally{
   renderer.setViewport(viewport)
   renderer.setScissor(scissor)
   renderer.setScissorTest(wasScissor)
   renderer.autoClear=wasClear
   shadow.autoUpdate=wasAuto;shadow.needsUpdate=wasPending
  }
  return box
 }
 return {draw}
}
