import {rearview} from './mirror.js'
import {nitro} from './nitro.js'
import * as T from 'three'
import {createWorld} from './world.js'
import {createRoad} from './road.js'
import {createLaunch} from './launch.js'
import {createCars,specs} from './cars.js'
import {optics} from './optics.js'
import {ramps,ease,clamp,point,frame,height} from './race.mjs'
import {effects} from './effects.js'
const {PI,sin,cos,sqrt,atan,atan2,tan,max,min,abs,exp,sign}=Math
const V=T.Vector3, Q=T.Quaternion, place=(s,u,h=0)=>new V().copy(point(s,u,h)),up=new V(0,1,0)
const rot=(a,b,c)=>new Q().setFromEuler(new T.Euler(a,b,c,'YXZ'))
function pose(c,i){
 let {s,u,du,alt,roll}=c, f=frame(s), yaw=atan2(f.dx,f.dz), bank=-atan(f.bank),g=place(s,u),deck=c.ramp?alt:0
 let groundQ=rot(-atan(f.grade+(c.ramp?c.grade:0)),yaw,bank+(c.ramp?roll:0)),pitch=-atan(f.grade+c.grade)+c.pitch
 let a=c.launch
 let steer=c.slip-atan(du/c.speed)
 let spin=c.spin
 let quat=rot(pitch,yaw+steer+spin,roll+bank+.022*c.slip)
 let y=.018+.01*c.brake+(c.ramp?.024:0),base=g.clone()
 base.y+=alt+y
 if(a||c.down){
   let q=clamp((s-(a?.lip||0))/2.2),center=.59
   let centerRoll=new V(0,center,0).applyQuaternion(quat)
   if(a&&!c.down){
     let start=rot(-atan(f.grade+2*a.h/38),yaw,a.bank+bank)
     let t=a.t/a.duration
     let zero=new V(0,center,0).applyQuaternion(start).lerp(new V(0,center,0).applyQuaternion(rot(-atan(f.grade),yaw,bank)),t)
     base.add(zero).sub(centerRoll)
   }else{
     base.add(new V(0,center,0).sub(centerRoll).multiplyScalar(ease(0,.24,c.damage)))
     let ext=new V(0,0,0),me=new T.Matrix4().makeRotationFromQuaternion(quat).elements
     let foot=abs(me[1])*.81+abs(me[5])*.56+abs(me[9])*1.95
     base.y=max(base.y,g.y+foot-centerRoll.y)
   }
 }
 return {...c,x:base.x,y:base.y,z:base.z,quat,groundQ,ground:g.addScaledVector(up,deck),alt:alt-deck}
}
function lensMove(cam,r,kind){
 const h=r.h, {s,u,du,alt,drift,nitro}=h,t=r.t,rt=r.time
 let end=r.finish<0?0:ease(0,1.38,rt-r.finish)
 let ev=r.hits.at(-1),dt=rt-r.last
 let hit=ev?(1-ease(1.24,2.12,dt))*ease(-.03,.45,dt):0
 let slamming=ev?exp(-dt*5.5):0,bump=h.landAge
 let air=h.launch?sin(PI*clamp(h.launch.t/h.launch.duration)):0
 const kick=exp(-bump*6)*sin(bump*21)
 const open=kind===0?0:1-ease(.3,2.12,rt)
 const openA=kind===1?open:0,openB=kind===2?open:0
 const second=h.launch?.lip===1500
 let sway=air*air*(second?1:.35)
 let hand=ev?.sign||1
 const tremor=slamming*.094+.009+.005*nitro
 let pan=-hand*hit*.86-openA*.79+(second?-1:1)*sway*.7
 let dist=6.65+nitro*.85+drift*1.05+air*2+hit*1.05-openA*1.1+openB*3.3
 let ahead=-dist*cos(pan)+hit*1.1, offset=sin(pan)*dist
 if(dt<2.1&&ev&&abs(u+offset)>8.95)offset=clamp(offset,-8.95-u,8.95-u)
 let y=2.64+drift*.45+air*1.9+hit*.32-openA*1.69+openB*4.8-.28*kick
 let f=frame(s), look=frame(s+13),bank=atan2(look.dx*f.dz-look.dz*f.dx,look.dz*f.dz+look.dx*f.dx)
 let eyeU=clamp(u*.965-.105*du+offset+bank*2.4,-9.25,9.25)
 let eye=place(s+ahead,eyeU,y+alt+.44*nitro+.5*h.grade)
 let target=place(s+9,u*.78+.014*du,.33+alt*.93+h.grade*3.5)
 let center=place(s,u,.56+alt)
 let weight=max(hit,sway,openA*.83)
 target.lerp(place(s+1.52*hit,u-.55*hand*hit,.62+alt+hit*(.48+.58*ease(.55,1.2,dt))),1-(1-weight)**2.7)
 let fov=49.2+3.0*ease(1.06,1.7,dt)*(1-ease(1.7,2.2,dt))+nitro*6.2+drift*2.8+1.3*air+hit*3.7-6*openA
 if(openA>0)target.lerp(place(s+.6,u,.69),openA*.74)
 if(kind===-1){
   eye=place(s+4.56,u-3.67+sin(rt*.33)*.83,1.32+.28*sin(rt*.55))
   target=place(s,u+2.49,.74);fov=39
 }else if(kind===-2){
   eye=place(s-1,u+(u>0?-8:8),1.25+alt);target=center;fov=39
 }else if(end){
   let theta=2.67*end
   eye=place(s-6.65*cos(theta),u-5.75*sin(theta),2.7-end*1.82)
   target.lerp(center,end**.47);fov=49-8*end
 }
 eye.y+=tremor*(sin(89*t)+.5*cos(47*t))
 eye.x+=tremor*cos(100*t)
 if(cam.aspect<1.2){
   fov+=clamp((1.2-cam.aspect)*1.6)*23
   if(kind===-1){target=place(s,u,-1.05);eye=place(s+6.7,u-5.4,1.43)}
  }
  cam.fov=fov;cam.updateProjectionMatrix()
 cam.position.copy(eye);cam.up.copy(up);cam.lookAt(target)
 cam.rotateZ(bank*.305+clamp(-h.slip*.12,-.036,.036)+.09*hit*hand+.012*sin(140*dt)*slamming+(h.launch?.side||0)*air*.13)
 cam.updateMatrixWorld()
 if(kind>=0&&end<.99){
   const v=center.clone().project(cam)
   const limX=cam.aspect<1?.30:.25+.19*hit, limY=-.445+.29*hit+.16*air
   let x=clamp(v.x,-limX,limX),y=clamp(v.y,limY,.27)
   const scale=tan(cam.fov*PI/360)
   cam.rotateY((atan(x*scale*cam.aspect)-atan(v.x*scale*cam.aspect))*(1-end))
   cam.rotateX((atan(v.y*scale)-atan(y*scale))*(1-end))
   cam.updateMatrixWorld()
 }
}
export async function stage(canvas,opts){
 const {low,capture}=opts
 let renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:capture})
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,16/9,.16,1050)
 opts.camera=cam
 function size(w,h){renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
 size(opts.w,opts.h)
 const sun=new T.DirectionalLight(0xffe3be,3.25),hemi=new T.HemisphereLight(0xc9e0ff,0xd4bba3,.88)
 scene.add(hemi,sun,sun.target);sun.castShadow=true
 const sw=low?38:62;sun.shadow.mapSize.setScalar(low?1024:capture?4096:2048)
 Object.assign(sun.shadow.camera,{left:-sw,right:sw,top:sw,bottom:-sw,near:5,far:475});sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.bias=-.00008;sun.shadow.normalBias=.028;sun.shadow.radius=1.4
 const dir=new V(-.45,.62,-.60).normalize(),anchor=new T.Object3D()
 const [world,road,cars]=await Promise.all([createWorld(scene,opts),createRoad(scene,opts),createCars(scene,opts),createLaunch(scene,opts)])
 const rear=rearview(renderer,scene,opts),jets=nitro(scene,opts),stamps=effects(scene,opts),lens=optics(renderer,opts)
 let lastShadow=-1
 function draw(r,kind=0){
  let time=r.time
  const poses=r.cars.map(pose),h=poses[0];lensMove(cam,r,kind)
  anchor.position.copy(h);anchor.quaternion.copy(h.quat);anchor.updateMatrixWorld()
  let center=place(h.s+18,h.u*.45,h.alt*.5)
  sun.target.position.copy(center);sun.position.copy(center).addScaledVector(dir,196)
  cars.update(poses,r.t);world.update(cam,h,r.t);road.update(cam,h,r.t)
  stamps.update(poses,cam,r);jets.update(poses,cam,r.t)
  if(!low||time-lastShadow>.054||time<lastShadow){renderer.shadowMap.needsUpdate=true;lastShadow=time}
  if(!low)road.reflect(renderer,cam)
  lens(scene,cam,time,anchor,0);rear.draw(cam,poses,r)
  return poses
 }
 return {draw,size,cam,renderer}
}
