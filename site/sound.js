// RIVIERA • original synthesized Web Audio effects.
// Game and timeline share one graph. Speeds are m/s. Time and simTime use seconds.
export function makeSound(offline) {
  let context, fx, muted=false
  return {
    start(){
      if(!context){
        const AC=window.AudioContext||window.webkitAudioContext
        if(!AC&&!offline)return
        context=offline||new AC({latencyHint:'interactive'})
      }
      if(!offline&&context.state!=='running')context.resume().catch(()=>{})
      if(!fx)fx=build(context,muted)
    },
    mute(v){muted=!!v;fx?.mute(muted)},
    update(s,t){fx?.update(s,t)}
  }
}

function build(ctx,muted){
  const {cos,sin,tanh,PI,exp,floor,min,max,abs,sqrt,round}=Math
  const tau=2*PI,sr=ctx.sampleRate,clamp=x=>min(1,max(0,x)),smooth=(a,b,x)=>{let f=clamp((x-a)/(b-a));return f*f*(3-2*f)}
  let seed=0x417CCA
  const dice=()=>((seed=(Math.imul(seed,22695477)+1)>>>0)/4294967296), rand=()=>2*dice()-1
  function connect(a,b){a.connect(b);return a}
  function gain(g,dst){let n=ctx.createGain();n.gain.value=g;return connect(n,dst)}
  function pan(p,dst){let n=ctx.createStereoPanner();n.pan.value=p;return connect(n,dst)}
  function filter(type,f,q,dst){let n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;return connect(n,dst)}
  function wave(duration,fn,ch=1){
    const b=ctx.createBuffer(ch,round(duration*sr),sr)
    for(let c=0;c<ch;c++)fn(b.getChannelData(c),c)
    return b
  }
  function loop(buffer,dst,offset=0){
    const n=ctx.createBufferSource()
    n.buffer=buffer;n.loop=true;connect(n,dst);n.start(0,offset)
    return n.playbackRate
  }
  const out=gain(muted?0:.794,ctx.destination)
  const curve=new Float32Array(4097)
  for(let i=0;i<curve.length;i++)curve[i]=.98*tanh((i/2048-1)*1.3)
  const sat=connect(ctx.createWaveShaper(),out)
  sat.curve=curve;sat.oversample='2x'
  const comp=connect(ctx.createDynamicsCompressor(),sat)
  comp.threshold.value=-11;comp.knee.value=8;comp.ratio.value=3.8
  comp.attack.value=.003;comp.release.value=.084
  const bus=filter('highpass',28,.1,filter('lowpass',13900,.2,comp))
  const coast=gain(1,bus)
  // Sparse, delayed reflections off the cliffside, with an open side facing the sea.
  for(let [ms,side,level,hz] of [[46,-.71,.138,4120],[83,.63,.078,3210],[124,-.4,.059,2360],[225,-.52,.033,1420]]){
    const d=ctx.createDelay(.25)
    d.delayTime.value=ms*.001
    coast.connect(d);connect(d,filter('lowpass',hz,.01,pan(side,gain(level,bus))))
  }
  const background=wave(2.42,a=>{for(let i=0;i<a.length;i++)a[i]=rand()})
  function band(lo,hi,side,q=0,dst=bus){
    const p=pan(side,dst),a=gain(0,p),f=filter('lowpass',hi,q,a)
    const rate=loop(background,filter('highpass',lo,0,f),dice()*2.41)
    return {amp:a.gain,hz:f.frequency,side:p.pan,rate}
  }
  const active=new Set()
  function hit(buf,t,val,side=0,rate=1,dst=coast){
    const n=ctx.createBufferSource()
    n.buffer=buf;n.playbackRate.value=rate
    const a=gain(val,side?pan(side,dst):dst)
    connect(n,a);n.start(t)
    active.add(n);n.onended=()=>active.delete(n)
  }
  function stopHits(t){
    for(let n of active)n.stop(t)
    active.clear()
  }
  // Loop the pressure at both headers, with a delay for the opposite bank.
  // At 3,600 rpm the V12 fires 360 times per second. The other engine has
  // a shorter manifold, fewer cylinders and a different collector resonance.
  const motor=(pairs,hz,stereo)=>wave(.5,(a,ch)=>{
    const periods=30,N=pairs*periods
    for(let n=0;n<N;n++){
      const direct=ch===(n&1),s=direct?1:.61
      const o=round(a.length*(n/N+.00019*rand()+.0011*(1-s)))
      const pressure=s*(.96+.104*rand()+.124*cos(n*3.12))
      let low=0
      for(let j=0;j<sr*.009;j++){
        let t=j/sr,u=t*hz*tau
        low+=.325*(rand()-low)
        const pulse=(1-exp(-t*17700))*exp(-t*1540)
        const tube=sin(u)*exp(-t*403)+.59*sin(1.72*u)*exp(-t*481)+.31*sin(u*3.71)*exp(-t*1040)
        a[(o+j+a.length)%a.length]+=pressure*(pulse*(1.593+.6*low)+.75*tube)
      }
    }
    let h=0
    for(let i=0;i<a.length;i++){
      h+=.009*(a[i]-h)
      const p=tau*periods*i/a.length
      let base=.37*sin(p+.12)+.19*sin(p*1.5+.27)+.25*sin(p*3+ch*.81)+.1*sin(2*p-1.21)
      a[i]=tanh(1.27*(base+(a[i]-h)*.72))
    }
  },stereo?2:1)
  const v12=motor(6,320,true),racer=motor(5,416,false)
  const filterEngine=filter('lowpass',4600,.12,coast),exhaust=gain(0,filterEngine),rev=loop(v12,exhaust)
  const rivalPan=pan(0,coast),other=gain(0,rivalPan),rival=loop(racer,other,.267)
  const intake=gain(0,filter('lowpass',4440,.15,coast)),valves=loop(wave(1,a=>{
    let rough=0
    for(let i=0;i<a.length;i++){
      const p=60*tau*i/sr
      rough+=.106*(rand()-rough)
      a[i]=(.35+rough)*(sin(6*p+.22*sin(2*p))+.59*sin(12*p+.41)+.197*sin(18*p+.13))+.12*sin(9*p+2.8)+.096*sin(15*p)
    }
  }),intake)
  const tyre=wave(1.7,a=>{
    let angle=0,w=0
    for(let j=0;j<a.length;j++){
      const t=j/sr
      w+=.083*(rand()-w)
      angle+=tau*(885+62*sin(12*t)+39*sin(57*t)+186*w)/sr
      a[j]=min(1,19*t,19*(1.7-t))*(.39+w)*(sin(angle)+.31*sin(angle*1.993)+.15*sin(angle*3.74))+w*.32
    }
  })
  const skidPan=pan(0,coast),skid=gain(0,skidPan),slipPitch=loop(tyre,skid)
  const chassis=band(55,208,0,2,coast),airbox=band(294,1630,.05,.39,coast)
  const tyreNoise=[-1,1].map(side=>({
   road:band(77,700,side*.8),air:band(73,615,side*.82),roar:band(270,1430,side*.68,.85),
   grit:band(750,5050,side*.86),slide:band(684,1085,side*.66,10.5,coast)
  }))
  const blow=band(125,3250,.07,2,coast),wash=band(65,740,0,1.23)
  // Short valve noise, a pressure hit below the body, a stepped intake bark.
  function pulse(duration,freq,decay,noise,drop=1){
   return wave(duration,a=>{
    let b=0
    for(let i=0;i<a.length;i++){
      const t=i/sr
      b+=.18*(rand()-b)
      let p=tau*(freq*t+drop*(1-exp(-t*81)))
      a[i]=tanh((sin(p)*.75+.29*sin(p*1.894)+noise*b)*exp(-t*decay)*min(1,1151*t))
    }
   })
  }
  const clap=pulse(.19,144,38,3.52,.645),bottom=pulse(.574,52,11.67,1.03,1.09),snap=pulse(.18,268,68,2.71,.51)
  const purge=wave(.618,(a,ch)=>{
    let x=0,l=0
    for(let j=0;j<a.length;j++){
     const t=j/sr,p=rand()
     x+=.23*(p-x);l+=.041*(x-l)
     const e=min(1,t*64)*exp(-t*8.8)
     a[j]=e*((.11*p+x-.52*l)*1.61+.117*sin(tau*((177+ch*11)*t+818*t*t)))+.52*exp(-t*14)*sin(tau*(69*t+.69*(1-exp(-t*82))))
    }
  },2)
  // Three independently voiced impacts. Parameterized resonances suggest
  // thin sheet metal flexing, the wheel well buckling, and glass scattering.
  const wrecks=[.879,1.08,.775].map((key,index)=>wave(1.352,(a,ch)=>{
   let b=0,l=0
   for(let j=0;j<a.length;j++){
     const t=j/sr,r=rand()
     b+=.23*(r-b);l+=.034*(b-l)
     const chest=sin(tau*((58.1-4*index)*t+1.53*(1-exp(-t*52))))*exp(-t*9.41)
     a[j]=min(1,2400*t)*(.743*chest+1.88*l*exp(-t*4.69)+b*1.32*exp(-t*9.8)+.28*r*exp(-t*23))
   }
   for(let q=0;q<11;q++){
    const onset=q===0?0:.021+.562*dice()**1.88
    const f=key*(.76+.443*dice())*tau,out=round(onset*sr)
    let state=0
    for(let j=0;j<.312*sr;j++){
     const t=j/sr,p=f*t*(1-.44*t)
     state+=.369*(rand()-state)
     const scrape=sin(p*236)+.81*sin(p*354)+.508*sin(p*521)+.322*sin(p*1206)+.21*sin(p*1745)
     a[out+j]+=exp(-5.74*onset)*(.177*scrape*exp(-24*t)+1.641*state*exp(-42*t))
    }
   }
   for(let j=0;j<a.length;j++)a[j]=.946*tanh(1.35*a[j])
  },2))
  const glass=wave(1.408,(a,ch)=>{
    for(let q=0;q<247;q++){
     const onset=.013+1.108*dice()**2.61,o=round(onset*sr)
     const f=tau*(1480+5180*dice()),decay=22+77*dice(),volume=(.051+.163*dice())*exp(-1.973*onset)
     for(let j=0;j<.155*sr;j++){
       const t=j/sr
       a[o+j]+=volume*((sin(f*t)+.46*sin(f*t*1.61))*exp(-decay*t)+rand()*1.59*exp(-327*t))
     }
    }
  },2)
  const skidTail=wave(.722,a=>{
    let b=0,phase=0
    for(let i=0;i<a.length;i++){
     const t=i/sr
     b+=.54*(rand()-b)
     phase+=tau*(974+183*sin(t*27)+173*b)/sr
     a[i]=min(1,t*41)*exp(-t*6.579)*(.774*b+.19*sin(phase)+.106*sin(phase*2.81))
    }
  })
  const flag=wave(.92,(a,ch)=>{
    let l=0,b=0
    for(let i=0;i<a.length;i++){
     const t=i/sr
     b+=.084*(rand()-b);l+=.028*(b-l)
     let slip=.6+.19*sin(t*21+ch)+.23*sin(36*t+ch*.265)
     a[i]=min(1,t*31)*exp(-t*5.5)*(slip*2.68*b+l+.142*sin(tau*(79*t+44*t*t)))
    }
  },2)
  // The second impact follows the on-screen breakup in real time. Keep its
  // random sequence separate so the existing engine and track mix is unchanged.
  const savedSeed=seed
  seed=0x524956
  const panels=[.91,1.065,.829].map((tuning,id)=>wave(.856,(a,ch)=>{
    const dir=ch?1:-1
    // A succession of loaded seams failing, culminating in a duller release
    // at +1.05 seconds. Each buckle excites inharmonic, falling sheet modes.
    for(let j=0;j<14;j++){
      const u=j/13,dt=j===0?0:j===13?.55:.55*(1-(1-u)**1.44)+.014*sin(3.48*j+id)
      const f=tuning*(.78+.26*sin(4.61*j+id)+.13*u)*tau
      const start=round((dt+.00024*ch)*sr),g=(.25+.53*u*u)*(1+dir*.26*sin(5.8*j+id))
      let b=0,m=0
      for(let k=0;k<.237*sr;k++){
        const t=k/sr,s=rand()
        b+=.37*(s-b);m+=.075*(b-m)
        const p=f*t*(1-.92*t)
        const flex=.33*sin(p*169)+.22*sin(p*314)+.18*sin(p*719)+.09*sin(p*1283)
        const split=1.04*b+.53*m+.12*s
        a[start+k]+=g*min(1,t*2660)*(flex*exp(-29*t)+split*exp(-53*t))
      }
    }
    // Release hardware in a widening stereo field, with multiple short bounces.
    for(let j=0;j<63;j++){
      const at=.192+.536*dice()**.59,amp=.035+.143*dice(),hz=tau*(579+2281*dice())
      const delay=.021+.037*dice()
      for(let bounce=0;bounce<2;bounce++){
       const start=round((at+bounce*delay)*sr)
       for(let k=0;k<.067*sr;k++){
        const t=k/sr,p=hz*t
        a[start+k]+=amp*(bounce?.36:1)*exp(-72*t)*(.82*sin(p)+.38*sin(2.295*p)+.65*rand()*exp(-290*t))
       }
      }
    }
    for(let j=0;j<a.length;j++){
      let t=j/sr,v=max(0,t-.493)
      let release=.4*sin(tau*(72*v+.71*(1-exp(-83*v))))*exp(-17*v)
      a[j]=.93*tanh((a[j]+release)*1.13)*(1-smooth(.735,.848,t))
    }
  },2))
  // A filtered burst of fine, individually timed snaps. Taper the hiss to zero
  // before the last particles vanish, with no cue when a car returns to the race.
  const ash=wave(.4,(a,ch)=>{
    let lo=0,hi=0
    for(let k=0;k<a.length;k++){
     const n=rand();lo+=.135*(n-lo);hi+=.761*(n-hi)
     a[k]=.426*(hi-lo)
    }
    for(let j=0;j<390;j++){
     const start=round(sr*.374*dice()**1.31),intensity=.13+.57*dice()**2
     const f=tau*(1956+3274*dice())
     for(let k=0;k<.011*sr;k++){
      let t=k/sr
      a[start+k]+=intensity*exp(-567*t)*(.63*rand()+.72*sin(f*t))
     }
    }
    for(let k=0;k<a.length;k++){
     const t=k/sr
     a[k]=tanh(a[k])*smooth(0,.044,t)*(1-smooth(.089,.399,t))*(.815+.164*sin(71*t+ch))
    }
  },2)
  seed=savedSeed
  let prev,gear=0,rpm=0,shift=-10,drive=.68,skating=0,braking=0,slow=1,watermark=0,side=-1,arrival=-10,landAt=-10,crashAt=-10,won=-10,distance=0,join=32
  const thresholds=[20,31,42,54,68,84,109]
  function mute(b){out.gain.setTargetAtTime(b?0:.794,ctx.currentTime,.012)}
  function update(state,t=ctx.currentTime){
    const {time=t,simTime=time,brake=0,drift=0,smash=0,land=0,slow:rate=1,alt=0,nitro=0,finish=false,mode='run',k=0}=state
    const speed=max(0,state.speed||0),pass=Number.isFinite(state.pass)?state.pass:1000
    const reset=!prev||time+.05<prev.time||simTime+.1<prev.simTime
    if(reset){
     stopHits(t);prev=null;rpm=0;shift=-10;drive=.65;skating=0;braking=0;slow=1;watermark=0
     side=-1;arrival=-10;landAt=-10;crashAt=-10;won=-10;distance=0;join=32
     gear=0;while(gear<6&&speed>thresholds[gear])gear++
    }
    const dt=prev?max(.001,min(.163,time-prev.time)):1/60
    const step=prev?max(.001,min(.2,simTime-prev.simTime)):dt
    const chase=!['title','menu','paused','pause','idle','garage'].includes(mode)
    function set(param,value){param.linearRampToValueAtTime(value,t+.022)}
    function level(param,value){set(param,chase?.574*value:0)}
    const airborne=smooth(.06,1.73,max(0,alt)),ground=1-airborne
    slow+=(max(.144,min(1,rate))-slow)*(1-exp(-dt*21))
    const clock=.354+.646*slow,world=.43+.57*slow
    const u=clamp(speed/68),accel=prev?(speed-prev.speed)/step:0
    const bank=clamp(k*speed*speed*.023+.5)*2-1
    const boost=clamp(nitro),grip=abs(k)*speed*speed/9.81
    braking+=(clamp(brake)-braking)*(1-exp(-dt*19))
    drive+=(clamp(.33+.055*accel+.44*u+.25*boost-.64*braking)-drive)*(1-exp(-dt*11))
    skating+=(clamp(abs(drift)+.178*braking+.061*max(0,grip-.88))*smooth(4,14,speed)-skating)*(1-exp(-dt*17))
    if(chase){
     if(time-shift>.42&&ground>.71){
      let n=gear
      if(gear<6&&speed>=thresholds[gear])n=gear+1
      if(gear>0&&speed<thresholds[gear-1]*.864)n=gear-1
      if(gear!==n){
       hit(clap,t,.151,.08,(n>gear?1:.83)*clock);hit(snap,t+.049,.075,-.17,1.31)
       shift=time;gear=n
      }
     }
     if(boost>.19&&watermark<=.19&&time-arrival>.39){
      arrival=time
      hit(purge,t,.542,0,.949*clock);hit(bottom,t+.024,.237,0,1.22)
     }
     if(prev&&smash>prev.smash){
      crashAt=time;let sign=smash%2?1:-1
      hit(wrecks[(smash-1)%3],t,.89,sign*.095,.962*max(.738,clock))
      hit(bottom,t+.013,.559,0,.79);hit(glass,t+.028,.391,sign*.48,.73+.162*slow)
      hit(skidTail,t+.103,.473,-sign*.53,.693+.12*slow);hit(clap,t+.235,.261,sign*.327,.722)
      // Unity playback rate keeps the breakup synchronized through slow motion.
      hit(panels[(smash-1)%3],t+.50,.584,sign*.153,1)
      hit(ash,t+1.30,.315,-sign*.21,1,bus)
     }
     if(prev&&land>prev.land){
      landAt=time;hit(bottom,t,.85,0,.964);hit(clap,t+.012,.416,-.3,1.06)
      hit(clap,t+.012+2.668/max(12,speed),.371,.27,.849);hit(skidTail,t+.022,.306,0,.813)
     }
     if(prev&&finish&&!prev.finish){
      won=time;hit(flag,t,.79,.11,1.06);hit(bottom,t+.075,.423,0,1.17)
      hit(clap,t+.294,.232,-.387,1.2);hit(snap,t+.344,.209,.38,1.475)
     }
    }
    watermark=boost
    const since=time-shift,cut=1-.716*(1-smooth(.051,.163,since))
    const goal=max(1120,min(8680,683+speed*7520/thresholds[gear]+drive*271+skating*391+boost*262+airborne*820+43*sin(simTime*7.4)))
    rpm+=(goal-rpm)*(rpm?1-exp(-dt*(since<.176?19:9)):1)
    const n=rpm/8420,duck=1-.573*(1-smooth(.063,.59,time-crashAt))-.29*(1-smooth(.048,.31,time-landAt))
    const crossed=won>0?smooth(.012,.846,time-won):0
    const fade=(1-.93*crossed)*max(.16,duck)
    const focus=(1-.86*airborne)*fade*world
    const rateEngine=rpm/3600*clock*(1-.384*crossed)
    set(rev,rateEngine);set(valves,rateEngine*(1.003+.00077*sin(simTime*7.6)))
    level(exhaust.gain,focus*cut*(.161+.109*drive))
    set(filterEngine.frequency,(1360+2470*drive+1240*n)*(.44+.56*ground)*clock)
    level(intake.gain,focus*cut*(.023+.079*drive)*n)
    level(chassis.amp,focus*(.166+.223*drive))
    level(airbox.amp,focus*cut*(.103+.171*drive))
    set(airbox.hz,(610+1360*n)*clock)
    level(blow.amp,boost*focus*(.251+.066*cos(22*simTime)))
    set(blow.hz,(571+2250*smooth(0,.51,time-arrival))*clock)
    if(prev&&abs(pass-prev.pass)>32)side*=-1
    const close=126/(126+pass*pass),doppler=1+.144*tanh(pass/5)
    set(rival,(1.37+.329*u+.088*cos(simTime*1.5))*clock*doppler)
    set(rivalPan.pan,side*(.32+.41*close))
    level(other.gain,.202*close*focus)
    set(wash.side,side*.63);set(wash.hz,685+1430*close)
    level(wash.amp,.292*close*focus)
    distance+=speed*step
    if(distance>join&&ground>.8&&chase){
     hit(clap,t,.021*u,.13*rand(),.86*clock)
     hit(clap,t+2.68/max(10,speed),.0165*u,-.08,.779*clock)
     join=distance+30+dice()*38
    }
    for(let i=0;i<2;i++){
     const v=tyreNoise[i],s=i*2-1
     const noise=(1+.091*sin(distance*.46+s)+.047*sin(distance*.206)+.03*sin(distance*2.4))*sqrt(u)*focus*(1+s*bank*.351)
     level(v.road.amp,noise*(.163+.063*skating))
     level(v.grit.amp,noise*(.048+.026*braking+.017*skating))
     level(v.slide.amp,noise*.153*skating)
     set(v.slide.hz,(907+263*skating+67*sin(19*simTime+s)+37*sin(32*simTime))*clock)
     level(v.air.amp,(.052+.12*u*u)*world*fade*(1-airborne*.58))
     level(v.roar.amp,noise*(.046+.121*boost))
     set(v.roar.hz,664+u*1070)
    }
    level(skid.gain,focus*.186*skating*(.805+.155*sin(17*simTime)))
    set(skidPan.pan,.467*bank);set(slipPitch,(.756+.367*skating+.053*sin(11.4*simTime))*clock)
    prev={time,speed,simTime,pass,land,smash,finish}
  }
  return {mute,update}
}
