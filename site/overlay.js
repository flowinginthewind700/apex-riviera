import {mirrorBox} from './mirror.js'
import {specs} from './cars.js'
import {L,point,frame,clamp,ease} from './race.mjs'
const {PI,sin,cos,max,min,abs,round}=Math
const gold='#ffc23b',ice='#61e8ff',white='#fff',black='#061120',coral='#ff4e27'
const map=s=>{let {x,z}=frame(s);return [x*.22+9,z*.182+128]}
const line=new Path2D()
for(let i=0;i<480;i++)line.lineTo(...map(i/480*L))
line.closePath()
function fg(c,txt,x,y,size,color=white,align='left',slant=.18){
 c.save();c.translate(x,y);c.transform(1,0,-slant,1,0,0)
 c.textAlign=align;c.font=size+'px Bar, sans-serif';c.fillStyle=color;c.fillText(txt,0,0);c.restore()
}
function shape(c,x,y,w,h,col,sk=.3){
 c.save();c.transform(1,0,-sk,1,x,y);c.fillStyle=col;c.fillRect(0,0,w,h);c.restore()
}
function dot(c,x,y,r,col){c.beginPath();c.arc(x,y,r,0,2*PI);c.fillStyle=col;c.fill()}
export function overlay(c,r,live=false){
 let w=c.canvas.width,h=c.canvas.height,k=w/h,short=k<1.28
 c.clearRect(0,0,w,h)
 c.save()
 let z=short?min(w/840,h/1180):min(h/1080,w/1700)
 let W=w/z,H=h/z;c.scale(z,z)
 const a=r.h,t=r.time,dist=clamp(a.s/L),finish=r.finish<0?0:ease(.05,.56,t-r.finish),boost=a.nitro
 const pad=short?35:68,top=short?132:62
 c.shadowColor='rgba(2,10,18,.74)';c.shadowBlur=6*z;c.shadowOffsetY=2*z;c.globalAlpha=1-finish
 let fade=c.createLinearGradient(0,0,0,200)
 fade.addColorStop(0,'rgba(4,17,34,.42)');fade.addColorStop(1,'rgba(4,17,34,0)')
 c.fillStyle=fade;c.fillRect(0,0,W,200)
 fg(c,r.rank,pad,top+67,100,r.rank===1?gold:white)
 fg(c,'/ 6',pad+67,top+65,41)
 fg(c,'POS',pad+76,top+23,24,gold)
 if(!short){
  const x=live?W*.425:W*.5, y=top+5,span=live?396:490
  shape(c,x-span/2,y,span,6,'#09152995');shape(c,x-span/2,y,dist*span,6,white);shape(c,x-span/2+dist*span-4,y-5,10,16,gold)
  for(let lip of [690,1500,2260])shape(c,x-span/2+lip/L*span,y-3,4,12,gold)
  fg(c,'RIVIERA',x-span/2-3,y+40,25,white)
  fg(c,Math.floor(100*dist)+'%',x+span/2,y+40,26,white,'right')
 }
 if(!live&&!short){
  fg(c,'TAKEDOWNS',W-pad-56,top+50,27,white,'right')
  fg(c,r.hits.length,W-pad,top+53,58,gold,'right')
 }
 let bottom=live&&matchMedia('(pointer:coarse)').matches?H-254:H-66
 let dx=W-pad
 c.save();c.translate(dx,bottom)
 let color=boost>.35?ice:white
 fg(c,round(a.speed*3.6),-95,-43,101,color,'right')
 fg(c,'KM/H',0,-47,32,white,'right')
 for(let i=0;i<20;i++){shape(c,-239+i*11.9,-20,9.6,14,'#162639b5');shape(c,-239+i*11.9,-20,9.6*clamp(r.nos*20-i),14,boost>.15?ice:gold)}
 fg(c,'N₂O',-253,-6,23,white,'right')
 c.restore()
 if(!short){
  c.save();c.translate(pad+1,bottom-172)
  c.lineJoin='round';c.lineCap='round'
  c.strokeStyle='#0b172ec7';c.lineWidth=10;c.stroke(line)
  c.strokeStyle='#ffffffe6';c.lineWidth=4.8;c.stroke(line)
  for(let p of r.cars.slice(1))if(!p.down&&!p.hidden){let [x,y]=map(p.s);dot(c,x,y,7.6,black);dot(c,x,y,5.4,white)}
  const [x,y]=map(a.s),f=frame(a.s)
  c.translate(x,y);c.rotate(Math.atan2(f.dx,-f.dz))
  c.beginPath();c.moveTo(0,-15);c.lineTo(11,11);c.lineTo(0,6);c.lineTo(-11,11);c.closePath();c.strokeStyle=black;c.lineWidth=5;c.stroke();c.fillStyle=gold;c.fill();c.restore()
 }
 let age=t-r.last,ev=r.hits.at(-1)
 let Y=top+(short?177:169)
 let back=r.events.findLast(e=>e.kind==='respawn'&&t-e.time<1.50)
 let box=back&&mirrorBox(W,H,t-back.time)
 if(box){
   c.save()
   c.globalAlpha*=box.scale
   c.lineWidth=3;c.strokeStyle='#1b2230';c.strokeRect(box.x,box.y,box.w,box.h)
   shape(c,W/2-119,box.y+box.h-2,249,37,black)
   fg(c,'#'+specs[back.car].number+'  RESPAWNED',W/2,box.y+box.h+25,28,gold,'center')
   c.restore()
 }else if(ev&&age<1.95){
   let show=ease(0,.137,age)*(1-ease(1.51,1.95,age))
   let txt=['TAKEDOWN','RAMP TAKEDOWN','AIR TAKEDOWN'][ev.kind==='AIR STRIKE'?2:ev.kind==='LIP STRIKE'?1:0]
   c.save();c.globalAlpha*=show;c.translate(W/2+(1-show)*120,Y);c.scale(1+.15*(1-show),1+.15*(1-show))
   fg(c,txt,0,0,57,gold,'center',.24)
   c.restore()
 }else if(a.launch&&a.launch.side){
   const f=clamp(abs(a.roll)/(2*PI));fg(c,'BARREL ROLL    '+round(f*360)+'°',W*.5,Y,43,white,'center')
 }else if(a.landAge<.83){
   c.save();c.globalAlpha*=1-ease(.48,.83,a.landAge);fg(c,'CLEAN LANDING',W*.5,Y,39,ice,'center');c.restore()
 }else if(a.drift>.22){
   fg(c,'DRIFT   + NITRO',W*.5,Y,36,gold,'center')
 }
 if(finish){
  c.globalAlpha=finish
  let x=W/2,y=H*.235
  fg(c,r.rank===1?'1ST PLACE':'FINISH   P'+r.rank,x,y,96,gold,'center',.21)
  fg(c,r.hits.length+'  TAKEDOWNS     /     '+r.rolls+'  BARREL ROLLS',x,y+53,33,white,'center')
 }
 c.restore()
}
