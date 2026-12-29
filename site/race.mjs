import {point,frame,L} from './course.mjs'
export {point,frame,L}
const {max,min,abs,atan,sin,cos,sqrt,exp,PI,sign}=Math
export const clamp=(x,a=0,b=1)=>max(a,min(b,x))
export function ease(a,b,x){let y=clamp((x-a)/(b-a));return y*y*(3-2*y)}
export const ramps=[{s:690,side:-1,len:38,lo:-9.75,hi:-.25},{s:1500,side:1,len:38,lo:.25,hi:9.75},{s:2260,side:0,len:38,lo:-5,hi:5}]
export function height(r,s,u){
 let t=clamp(1+(s-r.s)/r.len),v=r.side*u-5
 return t*t*(r.side?2.92+.388*v+.034*v*v:3.025)
}
const PI2=PI*2,half=[2.427,2.27,2.44,2.17,2.27,2.44]
const cruise=[0,60,60.5,60,60.43,60.77]
const lanes=[.35,5.9,-5.8,3.05,-2.75,.1],grid=[0,8,21,15,24,30]
const path=[[0,.35],[55,2],[125,4.6],[211,5.25],[290,5.1],[406,-1.65],[496,.75],[595,-4.8],[820,-4.8],[927,2],[1014,5.23],[1150,.55],[1236,-4.7],[1320,-1],[1430,5.7],[1655,5.7],[1750,-1],[1811,-4.6],[1922,-3.8],[1999,4.2],[2010,5.2],[2140,-.82],[2430,-.82],[2517,-4],[2585,2],[2640,3],[2690,0]]
function line(s){
  for(let i=1;i<path.length;i++){
    let [a,u]=path[i-1],[b,v]=path[i]
    if(s<b)return u+(v-u)*ease(a,b,s)
  }return 0
}
function input(h){
 const s=h.s
 let turn=(line(s+9)-h.u)*.292
 return {turn:clamp(turn,-1,1),brake:(s>321&&s<365)||(s>975&&s<1044)||(s>1860&&s<1907)||(s>2601&&s<2641),boost:(s>82&&s<278)||(s>560&&s<755)||(s>1388&&s<1557)||(s>2150&&s<2450)}
}
function start(i){
 return {i,s:grid[i],d:grid[i],u:lanes[i],speed:i?cruise[i]:54,du:0,steer:0,brake:0,nitro:0,drift:0,slip:0,k:0,alt:0,squash:0,grade:0,roll:0,spin:0,pitch:0,launch:null,bump:0,hitSign:0,damage:0,landAge:10,boostAge:10,down:0,hidden:false}
}
const near=(x,y,rate,dt)=>x+(y-x)*(1-exp(-dt*rate))
function vertical(c,dt){
 let r=c.ramp
 c.landAge+=dt
 let load=c.landAge/.06; c.squash=min(.95,(c.lastJump?.impact||0)*.083)*load*exp(1-load)
 if(r&&c.s<r.s){
  c.alt=height(r,c.s,c.u)
  c.roll=atan((height(r,c.s,c.u-.83)-height(r,c.s,c.u+.83))/1.66)
  c.grade=2*sqrt(c.alt*height(r,r.s,c.u))/r.len
  return
 }
 if(r){
  let h=height(r,r.s,c.u),v=c.speed*2*h/r.len,g=9.81
  let bank=atan((height(r,r.s,c.u-.83)-height(r,r.s,c.u+.83))/1.66)
  let impact=sqrt(v*v+2*g*h),duration=(v+impact)/g
  c.launch={h,v,impact,bank,duration,w:sin(2*bank)*c.speed/r.len,t:(c.s-r.s)/c.speed,side:r.side,lip:r.s}
  c.ramp=null
 }else if(c.launch)c.launch.t+=dt
 let a=c.launch
 if(a){
  let t=a.t,A=a.duration-.10,q=clamp(t/a.duration),x=clamp(t/A)
  c.alt=max(0,a.h+a.v*t-4.905*t*t)
  c.grade=((a.v-9.81*t)/c.speed)*(1-ease(.71,1,q))
  c.roll=a.bank+(-a.side*PI2-a.bank)*ease(0,1,x)+a.w*A*x*(1-x)**2
  if(q>=1){c.lastJump=a;c.landAge=0;c.roll=0;c.grade=0;c.launch=null;c.alt=0}
 }
}
export class Race{
 constructor(demo=false,pace=cruise){
 this.demo=demo;this.pace=pace;this.t=0;this.time=0;this.cars=lanes.map((_,i)=>start(i));this.h=this.cars[0]
 this.events=[];this.hits=[];this.nos=1;this.last=-20;this.slow=1;this.lands=0;this.rolls=0;this.rank=6;this.finish=-1;this.wipe=null
 }
 note(kind,other=null){
  let e={kind,t:this.t,time:this.time,s:this.h.s,u:this.h.u,h:this.h.alt,car:other?.i,sign:other?.hitSign||0}
  this.events.push(e);return e
 }
 advance(delta,control={}){
  // Real-time dilation leaves suspension, turn and takeoff integrals on one clock.
  let n=Math.ceil(delta*120-.00001)
  for(let j=0;j<n;j++){
   this.time+=delta/n
   let age=this.time-this.last
   this.slow=1-.806*(1-ease(1.15,1.98,age))
   this.step(delta/n*this.slow,control)
  }
 }
 step(dt,control){
  this.t+=dt
  const h=this.h,cmd=this.demo?input(h):control
  if(this.finish>=0){cmd.turn=0;cmd.brake=0;cmd.boost=0}
  for(let c of this.cars){
   if(c.down){this.tumble(c,dt);continue}
   let f=frame(c.s),k=frame(c.s+9).k,i=c.i,s=c.s
   c.k=f.k
   if(i===0){
    const brake=cmd.brake&&!c.launch&&!c.ramp,boost=cmd.boost&&!brake&&this.nos>.002
    c.brake=near(c.brake,brake?1:0,14,dt)
    if(boost&&c.nitro<.05){c.boostAge=0;this.note('boost')}
    c.boostAge+=dt
    c.nitro=near(c.nitro,boost?1:0,boost?16:8,dt)
    let pull=(c.ramp||c.launch)?0:clamp(-f.k*c.speed*c.speed*.051,-3.1,3.1)
    let steer=clamp((cmd.turn||0)-(this.demo?pull/11.7:0),-1,1)
    c.du=near(c.du,steer*(c.launch?3.2:11.7)+pull,c.launch?3:7,dt)
    c.drift=near(c.drift,brake?ease(.002,.007,abs(f.k))*ease(29,42,c.speed):0,brake?9:4.1,dt)
    c.slip=near(c.slip,-sign(k)*c.drift*.41,8,dt)
    this.nos=clamp(this.nos+dt*(boost?-.239:(cmd.boost?0:.063)+c.drift*.25))
    let target=58.8-10*ease(.005,.021,abs(k))+c.nitro*11.8-c.brake*16
    if(!c.launch)c.speed=near(c.speed,target,boost?1.9:1.25,dt)
    let edge=8.78
    c.u+=dt*c.du
    if(abs(c.u)>edge){c.u=sign(c.u)*edge;c.du=0;c.speed*=exp(-.52*dt)}
   }else{
    let pace=this.pace[i]
    c.speed=near(c.speed,pace-7*ease(.006,.018,abs(k)),2,dt)
    let u=lanes[i]+.55*sin(.007*s+i*1.1)
    if(i===2)u+=.73*ease(480,620,s)*(1-ease(880,970,s));if(i===4)u-=.94*ease(2030,2170,s);let pass=ease(505,625,s)*(1-ease(866,970,s)); if(i===4)u+=4.82*pass; if(i===3)u+=4.08*pass
    if(i===3)u-=1.52*ease(1320,1420,s)*(1-ease(1670,1710,s))
    if(i===5)u+=4.38*pass-1.98*ease(1340,1440,s)*(1-ease(1670,1760,s))
    c.du=clamp((u-c.u)*4,-5,5)
    if(!c.launch)c.u+=dt*c.du
    c.brake=clamp(abs(k)*95-1)
   }
   if(!c.launch&&!c.ramp){
    for(let r of ramps)if(s>=r.s-r.len-21&&s<r.s){
      let lim=(r.lo+r.hi)/2, halfW=(r.hi-r.lo)/2
      let z=abs(c.u-lim)
      if(s<r.s-r.len){
       let gap=abs(z-halfW)
       if(gap<1.2){
          let approach=ease(r.s-r.len-21,r.s-r.len,s)
          c.u=near(c.u,lim+sign(c.u-lim)*(halfW+(z<halfW?-1.29:1.29)),35*approach,dt)
          c.du*=1-.28*approach
       }
      }else if(z<halfW)c.ramp=r
    }
   }
   for(let r of ramps)if(s>=r.s-r.len&&s<r.s+2&&!c.launch){
    if(c.ramp===r)c.u=clamp(c.u,r.lo+1.09,r.hi-1.09)
    else c.u=c.u<r.lo?min(c.u,r.lo-1.2):max(c.u,r.hi+1.2)
    c.du*=exp(-dt*15)
   }
   c.steer=near(c.steer,clamp(-k*3.1-c.du*.016+c.slip*.49,-.33,.33),13,dt)
   c.s+=c.speed*dt;c.d+=c.speed*dt
   vertical(c,dt)
   if(!i){
    if(c.landAge===0){this.lands++;this.nos=clamp(this.nos+.23);if(c.lastJump.side)this.rolls++;this.note('land')}
    if(c.launch&&c.launch.t<dt)this.note('launch')
   }
  }
  for(let c of this.cars.slice(1)){
    if(c.down||c.hidden)continue
    let gap=c.s-h.s,lateral=abs(c.u-h.u)
    let length=half[0]+half[c.i]-.11,span=1.974
    if(abs(gap)<length&&lateral<span&&abs(h.alt-c.alt)<.95&&this.finish<0){
      if(h.nitro>.44&&(gap>=0||abs(gap)<3.68)&&h.speed>c.speed){
        c.hitSign=sign(h.u-c.u)||1;c.down=this.t;c.start={...c};c.hitAt=this.time;let ev=this.note(h.launch?'AIR STRIKE':h.ramp?'LIP STRIKE':'TAKEDOWN',c)
        Object.assign(ev,{ix:c.u,iy:c.alt,iz:c.s,delta:h.speed-c.speed,axis:c.speed})
        this.last=this.time;this.hits.push(ev);this.nos=clamp(this.nos+.235)
      }else{
        // Use the shallower contact axis. A pass at the door never rewinds the car.
        let depth=length-abs(gap),side=sign(h.u-c.u)||1
        if(depth<span-lateral&&depth<.45){
         if(gap>=0){
          h.speed=min(h.speed,c.speed);h.s=c.s-length
          if(h.speed>=c.speed-.1)h.du+=side*.021
         }else{
          c.speed=min(c.speed,h.speed);c.s=h.s-length
         }
        }else{
         let push=span-lateral
         const bounds=(a,dir)=>{
           let left=-8.78,right=8.78
           for(let ramp of ramps){
            if(a.ramp===ramp){left=ramp.lo+1.09;right=ramp.hi-1.09}
            else if(a.s>=ramp.s-ramp.len&&a.s<=ramp.s+2&&!a.launch){
             if(a.u<ramp.lo)right=min(right,ramp.lo-1.19);else left=max(left,ramp.hi+1.19)
            }
           }
           return max(0,dir===1?right-a.u:a.u-left)
         }
         let x=min(bounds(h,side),push*.57)
         let y=min(bounds(c,-side),push-x)
         x=min(bounds(h,side),push-y)
         c.u-=side*y;h.u+=side*x
         if(h.du*side<0)h.du*=.34
         if(c.du*side>0)c.du*=.34
        }
        h.bump=this.t
      }
    }
  }
  if(this.finish<0){
   this.rank=1+this.cars.slice(1).filter(c=>!c.down&&c.s>h.s).length
   if(h.s>=L){this.finish=this.time;this.finishSim=this.t;this.note('finish')}
  }
 }
 tumble(c,dt){
  let t=this.t-c.down,m=c.start,side=-c.hitSign
  let rise=m.launch?(m.launch.v-9.81*m.launch.t)*.64+3.7:m.ramp?13.6:6.6
  c.speed=(m.speed+16)*exp(-t*.74)
  c.d+=c.speed*dt;c.s+=c.speed*dt
  c.alt=max(0,m.alt+t*(rise-6.42*t))
  c.u=clamp(m.u+side*8.1*t,-8.62,8.62)
  c.damage=ease(0,.062,t);c.spin=-side*min(t,1.19)*4.42
  c.roll=m.roll-side*min(t,1.41)*5.28
  c.pitch=-.56*sin(t*4.5);c.grade=m.grade*(1-ease(0,.27,t))
  c.split=t
  if(t>.48)c.hidden=true
  if(t>2.16){
   const lane=lanes[c.i]
   let best=null
   for(let g=22;g<120&&!best;g+=7){
    let z=this.h.s-g
    if(ramps.some(r=>z>r.s-50&&z<r.s+6))continue
    if(this.cars.some(o=>o!==c&&!o.down&&abs(o.s-z)<9))continue
    best={s:z,u:lane}
   }
   if(!best)return
   Object.assign(c,start(c.i),best,{d:best.s,hidden:false,down:0,start:null,split:0,ramp:null,launch:null,lastJump:null,spawn:this.time})
   let e=this.note('respawn',c);e.behind=this.h.s-c.s
  }
 }
 sound(){
 let h=this.h,d=this.cars.slice(1).map(c=>c.s-h.s).sort((a,b)=>abs(a)-abs(b))[0]
 return {time:this.time,simTime:this.t,speed:h.speed,k:h.k,brake:h.brake,nitro:h.nitro,drift:h.drift,alt:h.alt,smash:this.hits.length,land:this.lands,slow:this.slow,finish:this.finish>=0,mode:'run',pass:d}
 }
}
