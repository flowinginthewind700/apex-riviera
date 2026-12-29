import {Race} from './race.mjs'
import {stage} from './stage.js'
import {overlay} from './overlay.js'
const qp=new URL(location).searchParams,cap=qp.has('w')&&location.hostname==='127.0.0.1',low=qp.has('low')||!cap&&(matchMedia('(pointer:coarse)').matches||navigator.hardwareConcurrency<=4)
const canvas=document.querySelector('#screen'),hud=document.querySelector('#hud'),c=hud.getContext('2d'),screen=document.createElement('canvas'),g=screen.getContext('2d',{alpha:false})
const width=Math.max(320,Math.min(3840,Math.round((+qp.get('w')||1280)/16)*16))
let opts={w:width,h:width*9/16,low,capture:cap&&!low}
async function setup(){
 const [app]=await Promise.all([stage(canvas,opts),document.fonts.load('30px Bar')])
 hud.width=screen.width=opts.w;hud.height=screen.height=opts.h
 if(cap){
  let r=new Race(true),j=0,frames=1
  while(r.finish<0||r.time<r.finish+1.65){r.advance(1/60);frames++}
  r=new Race(true)
  window.snap=(i,ver=1)=>{
    if(i<j){j=0;r=new Race(true)}
    while(j<i){r.advance(1/60);j++}
    app.draw(r,ver);overlay(c,r)
    g.drawImage(canvas,0,0);g.drawImage(hud,0,0)
    return screen.toDataURL('image/jpeg',.971).split(',')[1]
  }
  window.stats=()=>({frames,finish:r.finish,events:r.events.map(e=>[e.time,e.kind])})
 }else{
  const {play}=await import('./live.js')
  play(app,c,opts)
 }
}
setup().catch(e=>{window.failure=String(e);window.failed?.('GRAPHICS UNAVAILABLE. RELOAD OR ENABLE WEBGL 2.');console.error(e.stack||e)})
