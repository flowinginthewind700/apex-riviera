import {Race,clamp} from './race.mjs'
import {overlay} from './overlay.js'
import {makeSound} from './sound.js'
export function play(app,c,opts){
 const sound=makeSound(),$=id=>document.getElementById(id),keys=new Set(),touch=new Set()
 let r=new Race(),mode='menu',paused=false,muted=false,previous=0,last=0,scale=1,best=0,lag=[],acc=0
 try{best=Number(localStorage.getItem('apex.fastest')||0)}catch{}
 function size(){
  let ratio=innerWidth/innerHeight,dpr=Math.min(devicePixelRatio,2)
  let w=Math.min(innerWidth*dpr,Math.sqrt((opts.low?746000:2170000)*ratio),opts.low?1296:2304)
  c.canvas.width=Math.round(Math.max(w,Math.min(innerWidth*dpr,2060)))
  c.canvas.height=Math.round(c.canvas.width/ratio)
  app.size(Math.round(w*scale),Math.round(w*scale/ratio))
 }
 size();addEventListener('resize',size)
 function panel(){
  let racing=mode==='run'
  $('actions').hidden=!racing||paused||r.demo||r.finish>=0
  $('bar').hidden=!racing||paused
  $('leave').textContent=r.demo?'Race':'Restart'
  $('audio').textContent=muted?'Sound off':'Sound on'
  $('menu').hidden=racing&&!paused
  $('credits').hidden=racing
  $('logo').hidden=mode!=='menu';$('after').hidden=mode==='menu'
  $('resume').hidden=!paused
  $('best').textContent=best?'PERSONAL BEST   '+best.toFixed(2)+' s':''
  if(paused||mode==='end'){
   $('strap').textContent=(r.demo?'SHOW RUN   /   ':'')+r.hits.length+' TAKEDOWNS    /    '+r.rolls+' ROLLS'
   $('after').textContent=paused?'Paused':r.rank===1?'Victory':'P'+r.rank+' / 6'
   $('tip').textContent=paused?'Boost into a rival. Hit the high side of a ramp for a barrel roll.':r.finishSim.toFixed(2)+' s  ·  '+(r.rank===1?'First across the line.':'Drift through turns to refill your nitro.')
   $('start').textContent=r.demo?'Race':'Race again'
  }
  sound.mute(paused||muted||!racing)
 }
 function reset(demo){
  keys.clear();touch.clear();r=new Race(demo);mode='run';paused=false
  acc=0;last=performance.now();sound.start();panel()
 }
 function pause(){
  if(mode!=='run'||r.finish>=0)return
  paused=!paused;keys.clear();touch.clear();last=performance.now();panel()
 }
 $('pause').onclick=$('resume').onclick=pause
 $('start').onclick=$('leave').onclick=()=>reset(false)
 $('watch').onclick=()=>reset(true)
 $('audio').onclick=()=>{muted=!muted;sound.start();panel()}
 for(let key of ['left','right','brake','boost']){
  let el=$(key)
  el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);touch.add(key);el.classList.add('active')}
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=()=>{touch.delete(key);el.classList.remove('active')}
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused)pause()})
 addEventListener('blur',()=>{keys.clear();touch.clear()})
 addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return
  if(['Space','ShiftLeft','ShiftRight','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(e.code))e.preventDefault()
  if(e.repeat)return
  if(e.code==='Escape'||e.code==='KeyP')pause()
  else if(e.code==='KeyR')reset(false)
  else if(e.code==='KeyM')$('audio').click()
  else if((e.code==='Enter'||e.code==='Space')&&(paused||mode!=='run'))paused?pause():reset(false)
  else keys.add(e.code)
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 function active(t,a,b){return touch.has(t)||keys.has(a)||keys.has(b)}
 function frame(now){
  requestAnimationFrame(frame)
  let dt=clamp((now-last)/1000,0,.12);last=now
  if(paused||mode==='end')return
  if(mode==='menu'){
    if(now-previous<48)return
    r.time=(previous=now)*.001;app.draw(r,-1);return
  }
  let control={turn:+active('right','KeyD','ArrowRight')-active('left','KeyA','ArrowLeft'),brake:active('brake','KeyS','ArrowDown'),boost:active('boost','ShiftLeft','Space')||keys.has('ShiftRight')}
  acc+=dt
  while(acc>=1/120){r.advance(1/120,{...control});acc-=1/120}
  app.draw(r,r.demo?1:0);overlay(c,r,true)
  sound.update(r.sound())
  if(r.finish>=0&&r.time>r.finish+1.65&&!r.cars.some(a=>a.down)){
    mode='end'
    if(!r.demo&&r.rank===1&&(!best||r.finishSim<best)){best=r.finishSim;try{localStorage.setItem('apex.fastest',best)}catch{}}
    c.clearRect(0,0,c.canvas.width,c.canvas.height);panel()
  }
  if(r.time>1.1&&scale>.6){
    lag.push(dt)
    if(lag.length>=52){
     if(lag.reduce((a,b)=>a+b)/lag.length>.034){scale=Math.max(.6,scale*.81);size()}
     lag.length=0
    }
  }
 }
 window.runState=()=>({mode,paused,time:r.time,s:r.h.s,u:r.h.u,roll:r.h.roll,speed:r.h.speed,nitro:r.h.nitro,rank:r.rank,alt:r.h.alt,hits:r.hits.length,respawns:r.events.filter(e=>e.kind==="respawn").length,rolls:r.rolls,demo:r.demo,landing:r.lands,finish:r.finish,scale})
 app.draw(r,-1);panel();document.body.classList.add('loaded');requestAnimationFrame(frame)
}
