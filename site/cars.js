import {height,point,frame,clamp} from './race.mjs'
import {wreckage} from './breakup.js'
// Cars use local metres, +Z forward, +X driver's left. See autos/credits.txt.
import * as T from 'three'
const svj={model:'svj',length:4.854,width:2.054,height:1.122,front:1.221,rear:-1.4504,halfTrack:.831,frontTrack:.829,rearTrack:.8364,frontRadius:.3236,rearRadius:.358,exhaust:[[-.277,.594,-2.335],[.277,.594,-2.335]]}
const italia={model:'italia',length:4.54,width:1.96,height:1.236,front:1.155,rear:-1.496,halfTrack:.829,frontTrack:.8336,rearTrack:.822,frontRadius:.358,rearRadius:.358,exhaust:[[-.11,.412,-2.268],[.11,.412,-2.268]]}
const countach={model:'countach',length:4.88,width:2.01,height:1.115,front:1.354,rear:-1.57,halfTrack:.843,frontTrack:.84034,rearTrack:.846,frontRadius:.33465,rearRadius:.33467,exhaust:[[-.16,.37,-2.367],[.16,.37,-2.367]]}
const gallardo={model:'gallardo',length:4.34,width:1.915,height:1.17,front:1.158,rear:-1.418,halfTrack:.834,frontTrack:.8337,rearTrack:.8337,frontRadius:.3265,rearRadius:.3265,exhaust:[[-.587,.394,-2.132],[.587,.394,-2.132]]}
export const specs=[svj,italia,countach,gallardo,italia,countach].map((s,i)=>({...s,
 color:[0xe00006,0x00b5d1,0xffc003,0xc76112,0xf5f4ee,0x1642a8][i],
 number:['','27','14','83','05','62'][i]}))
const surfaces={
 halo:[0x640009,.18,.49,21],ledCover:[0x162027,.128,.58,22],roundRear:[0x780004,.165,.35,23],
 red:[0xe00006,.174,.35,1],skin:[0xb5bfc3,.186,.42,1],glass:[0x0c1924,.107,.42,3],
 steel:[0x313438,.348,.57],carbon:[0x1b1f26,.29,.44,4],dark:[0x090a0c,.87,.13],matte:[0x15171b,.66,.16],silver:[0xacafb4,.224,.81],
 chrome:[0xbec1c7,.149,.92],white:[0xf0ede9,.27,.31],gold:[0xf5bd37,.23,.62],green:[0x009756,.28,.33],
 stop:[0x720005,.211,.28,19],head:[0xabbcce,.156,.49,5],beam:[0xe3fcff,.18,.25,6],tail:[0x9c000c,.22,.34,7],lensRed:[0x470006,.193,.31],redLed:[0xe2000d,.225,.28,8],
 marker:[0x98240b,.2,.19],lens:[0x7f8d95,.125,.69],bucket:[0x181d23,.24,.48],grille:[0x15181c,.417,.38,20],
 tag:[0xeee2bd,.36,.2,14],tire:[0x29292a,.746,.034,16],rim:[0x6f6155,.236,.824,17],
 disc:[0x878481,.417,.67,18],caliper:[0xf3370d,.258,.41]
}
// Race plate, enamel registration and a deterministic laminated-glass fracture
// pattern share the same mipmapped decal atlas. No external brand artwork.
function decals(cars){
 const paper=document.createElement('canvas');paper.width=paper.height=2048
 const c=paper.getContext('2d'),ink='#10151c',cream='#faf8f3'
 function fill(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function word(txt,x,y,w,h,color=ink,style=''){
  c.save();c.fillStyle=color;c.translate(x,y);c.font=style+' 900 186px Arial Black,Arial,sans-serif';let m=c.measureText(txt)
  c.scale(w/m.width,h/Math.max(1,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent));c.fillText(txt,-m.width/2,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);c.restore()
 }
 for(let j=0;j<6;j++){
  let accent=['#ffc34c','#01d3df','#ffba00','#ed9535','#b92524','#ebeae5'][j]
  c.save();c.translate(j%3*672,Math.floor(j/3)*672)
  let face=j===2||j===4?ink:cream,print=face===ink?cream:ink
  fill(0,0,672,672,ink);fill(8,8,656,654,cream);fill(14,14,644,644,face)
  fill(14,14,644,114,ink);fill(14,120,644,8,accent)
  word('CORSA  /  GT',336,68,432,58,cream,'italic')
  word(cars[j].number||'00',325,388,532,396,print,'italic')
  fill(13,621,646,37,ink);fill(13,621,298,37,accent)
  c.restore()
  c.save();c.translate(j%3*672,1344+Math.floor(j/3)*328)
  if(j===0){
    fill(0,0,672,328,'#ffc34c');fill(0,0,672,52,'#132748')
    word('NEW  YORK',336,27,285,34,cream);word('VXK  7621',336,161,580,160,'#121e33')
    word('THE  EMPIRE  STATE',336,285,313,29);fill(0,310,672,18,'#142746')
  }else{
    fill(0,0,672,328,'#12191e');fill(16,16,640,296,'#eeefed');fill(26,26,620,276,'#10191f')
    word('GT  •  '+cars[j].number,336,164,520,153,cream,'italic')
    fill(36,274,600,15,accent)
  }
  c.restore()
 }
 const map=new T.CanvasTexture(paper);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const pane=document.createElement('canvas');pane.width=pane.height=1024
 const p=pane.getContext('2d');p.fillStyle='black';p.fillRect(0,0,1024,1024)
 let seed=39472;function rnd(){return (seed=Math.imul(16807,seed)>>>0)/4294967296}
 function fracture(x,y,a,l,w,depth){
   p.beginPath();p.moveTo(x,y)
   let forks=[]
   for(let q=0;q<l;q+=16){
    let b=a+.68*(rnd()-.5);x+=16*Math.cos(b);y+=16*Math.sin(b);a+=.21*(rnd()-.5)
    p.lineTo(x,y)
    if(depth>0&&rnd()>.79)forks.push([x,y,a+(rnd()>.5?1:-1)*(.52+rnd()),(l-q)*(.21+.29*rnd()),w*.64,depth-1])
   }
   p.lineWidth=w;p.strokeStyle='rgba(255,255,255,'+(.47+rnd()*.53)+')';p.stroke();for(let f of forks)fracture(...f)
 }
 for(let j=0;j<27;j++)fracture(485,519,.233*j,200+525*rnd(),1.4+rnd()*2.4,3)
 const shards=new T.CanvasTexture(pane);shards.wrapS=shards.wrapT=T.RepeatWrapping;return {map,shards}
}
// Use exactly the same on-body deformation in the PBR and depth passes.
const crush=`
 attribute vec4 signals;
 vec3 crushed(vec3 p) {
  if(signals.x<=0.)return p;
  float s=signals.y,x=p.x*s;
  float side=smoothstep(-.41,.88,x),nose=smoothstep(1.12,2.28,p.z),tail=smoothstep(1.29,2.24,-p.z);
  float belt=(1.-smoothstep(.76,1.09,p.y))*smoothstep(.06,.29,p.y);
  float roll=(sin(p.z*6.8+3.1*x+p.y*4.6)*.045+sin(p.z*17.5-9.*p.y)*.014)*belt;
  float hit=signals.x*side;
  p.x-=s*hit*(.092+.061*tail+.133*nose+roll);
  p.y+=hit*(roll*.98-.112*smoothstep(.79,1.18,p.y)+.091*nose+.048*tail);
  p.z+=signals.x*(.2+.8*side)*(.29*tail-.376*nose);
  return p;
 }`
function paint(atlas,cars,low){
 const mat=low?new T.MeshStandardMaterial({vertexColors:true}):new T.MeshPhysicalMaterial({vertexColors:true,clearcoat:.55,clearcoatRoughness:.102})
 mat.onBeforeCompile=s=>{
  s.uniforms.lettering={value:atlas.map};s.uniforms.fracture={value:atlas.shards}
  s.uniforms.enamel={value:cars.map(v=>new T.Color(v.color))}
  const vary='varying vec3 localP,localN,coat;varying vec4 action;\n'
  s.vertexShader=vary+crush+'\nattribute vec3 coatData;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    vec3 transformed=crushed(position);localP=position;localN=normal;coat=coatData;action=signals;
    if(signals.x>0.){
      float s=signals.x*smoothstep(-.2,.84,position.x*signals.y);
      float fold=cos(position.z*6.8+3.1*position.x*signals.y+position.y*4.6);
      vec3 bend=vec3(.18*fold,.103*fold,.038*sin(position.z*21.));
      vNormal=normalize(vNormal+s*normalMatrix*mat3(instanceMatrix)*bend);
    }`)
  s.fragmentShader=vary+'uniform sampler2D lettering,fracture;uniform vec3 enamel[6];\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 p=localP;float ax=abs(p.x),ay=p.y,az=abs(p.z),mode=floor(coat.z+.5);
   float damage=action.x,side=action.y,brake=action.z,unit=floor(action.w+.5);
   float hit=damage*smoothstep(-.47,.83,p.x*side);
   float wear=0.,foil=0.;
   vec3 glow=vec3(0.);
   vec2 atlas=vec2(mod(unit,3.)*672.,floor(unit/3.)*672.);
   if(mode==1.){
    diffuseColor.rgb=enamel[int(unit)];
    if(unit>0.){
     float q=abs(p.x+.088);
     bool bonnet=ay>.51&&(ax<.61||ay>.92);
     if(bonnet){
      if(unit==1.){
       if(q<.105||abs(q-.139)<.009)diffuseColor.rgb=vec3(.009,.017,.024);
       if(abs(q-.116)<.011)diffuseColor.rgb=vec3(.95,.84,.68);
      }else if(unit==2.&&ax<.16){
       if(ax>.019&&ax<.131||ax>.15)diffuseColor.rgb=vec3(.008,.011,.015);
      }else if(unit==4.){
       if(ax<.138)diffuseColor.rgb=vec3(.031,.057,.122);
       if(ax<.05)diffuseColor.rgb=vec3(.72,.013,.003);
       if(abs(ax-.063)<.008)diffuseColor.rgb=vec3(.93,.89,.73);
      }else if(unit==5.&&abs(ax-.398)<.034)diffuseColor.rgb=vec3(.84,.68,.42);
     }
     if(ax>.758&&ay<.82&&az<.816){
      float stripe=ay+.046*p.z;
      if(unit==3.||unit==5.){
       if(stripe<.324||abs(stripe-.36)<.011)diffuseColor.rgb=unit==3.?vec3(.018,.011,.006):vec3(.88,.69,.381);
      }
      bool wedge=unit==2.||unit==5.;
      float dx=(p.z-(wedge?.588:.077))*sign(p.x);
      vec2 mark=vec2(.5-dx/(wedge?.314:.438),.5-(ay-(wedge?.528:.537))/(wedge?.31:.386));
      if(min(mark.x,mark.y)>.0&&max(mark.x,mark.y)<1.){diffuseColor.rgb=texture2D(lettering,vec2(0.,1.)+vec2(1.,-1.)*(atlas+mark*672.)/2048.).rgb;foil=1.;}
     }
    }
   }else if(mode==4.){
    vec2 v=vec2(p.x+p.y*.7,p.z-p.y*.7)*816.;
    diffuseColor.rgb*=1.+.185*sin(v.x-v.y)*cos(v.x+v.y)*(1.-smoothstep(.14,2.9,length(fwidth(v))));
   }else if(mode==5.)glow=vec3(.44,.56,.69)*(.42+.15*abs(cos(p.x*235.)));
   else if(mode==6.)glow=vec3(2.85,4.34,5.8);
   else if(mode==7.)glow=vec3(1.,.002,.001)*(.35+brake*1.78);
   else if(mode==8.)glow=vec3(1.,.01,.004)*(1.37+brake*4.7);
   else if(mode==14.){
    float plateY=unit==0.?.617:(unit==3.?.398:(unit==1.||unit==4.?.632:.526));
    vec2 uv=vec2(.5-p.x/(unit==0.?.328:.366),.5-(ay-plateY)/(unit==0.?.161:.126));
    vec2 pix=vec2(atlas.x,1344.+floor(unit/3.)*328.)+vec2(672.,328.)*clamp(uv,.001,.999);
    diffuseColor.rgb=texture2D(lettering,vec2(0.,1.)+vec2(1.,-1.)*pix/2048.).rgb;
   }else if(mode==16.){
    float rad=length(p.yz);
    float reg=smoothstep(.45,.71,abs(localN.x));
    float tread=1.-.57*step(.79,cos(p.x*208.))-.21*step(.77,cos(atan(p.y,p.z)*86.+ax*63.));
    diffuseColor.rgb*=mix(tread,mix(1.,.68,step(.84,sin(rad*460.))),reg);
   }else if(mode==17.){
    if(unit==1.||unit==3.)diffuseColor.rgb=vec3(.18,.198,.216);
    if(unit==2.)diffuseColor.rgb=vec3(.084,.09,.1);
    if(unit==4.||unit==5.)diffuseColor.rgb=vec3(.41,.241,.087);
   }else if(mode==19.)glow=vec3(1.,.003,.001)*(.014+3.34*brake);
   else if(mode==18.){
    float d=length(p.yz);
    diffuseColor.rgb*=.98+.16*sin(d*823.);
    if(d>.117&&d<.194&&sin(d*333.)>.78&&sin(atan(p.y,p.z)*31.+d*68.)>.78)diffuseColor.rgb*=.12;
   }else if(mode==20.){
    vec2 pattern=vec2(p.x+p.z*.58,p.y)*79.;
    float mesh=step(.15,cos(pattern.x-pattern.y)*cos(pattern.x+pattern.y));
    diffuseColor.rgb*=.45+.8*mesh;
   }
   if(mode==3.&&(unit==1.||unit==4.)&&p.z>1.39){
    float d=length(vec2(ax-.663,(p.z-1.921)*.74));
    float strip=abs(ax-(.806-.285*(p.z-1.46)));
    float lights=step(.014,mod(p.z,.045))*step(p.z,1.813)*step(strip,.017);
    diffuseColor.rgb=vec3(.024,.031,.043)+vec3(.18)*step(d,.04);
    glow=vec3(2.6,3.56,4.43)*(lights+step(d,.027)+.14*step(d,.048));
   }else if(mode==3.&&(unit==1.||unit==4.)&&p.z< -1.9){
    diffuseColor.rgb=vec3(.38,.37,.36);glow=vec3(.043)*(.6+.4*sin(ax*455.));
   }else if(mode==21.){
    float dx=ax-(ax<.55?.465:ax<.72?.637:.804);
    float ring=max(abs(ay-.708)*1.92,abs(dx)*.83+abs(ay-.708)*.74);
    float led=smoothstep(.031,.038,ring)*(1.-smoothstep(.051,.06,ring));
    diffuseColor.rgb=mix(vec3(.018,.002,.002),vec3(.37,.002,.004),led);
    glow=vec3(1.,.001,.003)*led*(.61+3.9*brake);
   }else if(mode==22.){
    float band=unit==3.?abs(ax-(.864-.404*(p.z-1.57))):abs(p.z-(2.066-.622*(ax-.58)));
    float lamp=unit==3.?length(vec2(ax-.699,(p.z-1.815)*.72)):length(vec2(ax-.643,(p.z-2.014)*.76));
    float element=step(lamp,.021)+step(band,.006)*.61;
    diffuseColor.rgb+=vec3(.14,.14,.13)*step(lamp,.048);
    glow=vec3(1.8,2.51,3.17)*element;
   }else if(mode==23.){
    float d=length(vec2(ax-.771,ay-.875));
    float ring=1.-smoothstep(.009,.016,abs(d-.067));
    glow=vec3(1.,.001,.001)*(.121+(ax<.4?.18:ring)*(.651+3.94*brake));
   }
   if(damage>0.){
    if(mode==3.){
     vec2 uv=vec2(p.x*side+p.z*.54-.217,ay*1.47-.866);
     float splinter=texture2D(fracture,uv).r;
     float shatter=damage*mix(.63,1.,smoothstep(.04,.72,hit))*splinter;
     diffuseColor.rgb+=vec3(.66,.81,.89)*shatter;
     glow+=vec3(.28,.34,.46)*shatter;
     wear=shatter;
    }else{
     float rake=sin(p.y*289.+sin(p.z*7.+p.x*38.)*2.+p.z*32.);
     float sand=sin(p.x*183.+p.z*36.)*sin(p.z*41.+p.y*96.);
     float scour=1.-smoothstep(.06,.277,abs(p.y-.53+.092*sin(p.z*4.)+.027*sand));
     wear=smoothstep(.22,1.,hit*(.72+sand*.27+rake*.12))*scour;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.033,.03,.027),wear*.81);
     diffuseColor.rgb+=vec3(.28,.27,.26)*wear*smoothstep(.91,1.,rake+sand*.56)*smoothstep(.09,.58,sin(ay*58.+p.z*2.3+ax*5.4)+sand+.12);
     glow*=1.-smoothstep(.14,.61,hit);
    }
   }
   `).replace('#include <roughnessmap_fragment>','float roughnessFactor=min(1.,coat.x+wear*.5+foil*.06);').replace('#include <metalnessmap_fragment>','float metalnessFactor=coat.y*(1.-foil*.65);').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=glow;')
    .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
     #ifdef USE_CLEARCOAT
      material.clearcoat=(mode==1.?.84:mode==3.?.87:mode==4.?.32:mode==17.?.14:.018)*(1.-wear*.84);
     #endif`)
    .replace('#include <opaque_fragment>',`
     if(mode==17.)outgoingLight*=mix(.25,.91,smoothstep(.028,.12,p.x));
     if(mode==18.)outgoingLight*=.72;
     if(mode==0.&&unit==0.&&p.z< -2.18&&ay>.527&&ay<.677&&ax<.362)outgoingLight*=mix(.052,.53,smoothstep(.047,.064,length(vec2(ax-.277,ay-.594))));
     if(mode==1.||mode==3.||mode==4.){
      outgoingLight*=mix(.426,1.,smoothstep(.129,.607,p.y));
      if(mode==4.&&p.z< -2.0&&ay<.75)outgoingLight*=.46;
      if(mode==1.)outgoingLight+=.021*diffuseColor.rgb;
     }
     if(unit==0.&&localN.y<-.48&&ay<.28&&mode!=1.) {
       // Moulded carbon undertray. Exposed heat shields and longitudinal strakes.
       float rim=step(.685,ax);
       float shield=(1.-smoothstep(.22,.24,ax))*smoothstep(-1.87,-1.8,p.z)*(1.-smoothstep(1.41,1.54,p.z));
       float crease=step(.93,fract(1.83*p.z+ax*.21));
       float slits=smoothstep(.22,.246,ax)*(1.-smoothstep(.49,.507,ax))*step(.40,fract(16.*p.z))*step(p.z,-.71);
       float rib=step(.84,fract(ax*8.8))*step(.24,ax);
       float rivet=1.-smoothstep(.045,.068,length(fract(vec2(4.7*p.x,2.0*p.z))-.5));
       vec3 carbon=mix(vec3(.027,.033,.045),vec3(.158,.164,.172)*(1.+.15*sin(p.z*76.)),shield);
       outgoingLight+=carbon*(1.-.48*crease+.42*rib-.52*slits-.51*rim)+.33*rivet;
     }
     #include <opaque_fragment>`)
 }
 return mat
}
async function unpack(id){
 const res=await fetch(new URL('./autos/'+id+'.bin',import.meta.url))
 if(!res.ok)throw Error('Vehicle '+id+' '+res.status)
 const buf=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const length=new Uint32Array(buf,0,1)[0],parts=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,length)))
 let pos=4+length, out={}
 for(const [name,groups,n,m] of parts){
  const a=new Int16Array(buf,pos,n*6),index=new Uint32Array(buf,pos+n*12,m);pos+=n*12+m*4
  const v=new Float32Array(n*3),norm=new Float32Array(n*3),col=new Float32Array(n*3),data=new Float32Array(n*3)
  for(let i=0,j=0;i<n*6;i+=6,j+=3){
   v[j]=a[i]/11000;v[j+1]=a[i+2]/11000;v[j+2]=-a[i+1]/11000
   norm[j]=a[i+3]/4096;norm[j+1]=a[i+5]/4096;norm[j+2]=-a[i+4]/4096
  }
  let off=0
  for(const [label,count] of groups){
   let [hex,r,metal,mode=0]=surfaces[label],c=new T.Color(hex)
   for(let i=0;i<count;i++){
    c.toArray(col,off);data[off++]=r;data[off++]=metal;data[off++]=mode
   }
  }
  const g=new T.BufferGeometry()
  for(const [label,b] of [['position',v],['normal',norm],['color',col],['coatData',data]])g.setAttribute(label,new T.BufferAttribute(b,3))
  g.setIndex(new T.BufferAttribute(n<65536?new Uint16Array(index):index,1));g.computeBoundingSphere();out[name]=g
 }
 return out
}
function softMap(shadow){
 const c=document.createElement('canvas');c.width=256;c.height=256
 const ctx=c.getContext('2d'),img=ctx.createImageData(256,256)
 for(let j=0,k=0;j<256;j++)for(let i=0;i<256;i++,k+=4){
  const x=Math.abs((i-127.5)/128),y=Math.abs((j-127.5)/128)
  let a
  if(shadow){
   const d=Math.pow((x*1.18)**5+(y*1.135)**5,.2)
   a=(.886/(1+Math.exp(17*(d-.766)))+.08*Math.max(0,1-d))
  }else{const r=Math.hypot(x,y);a=Math.exp(-r*5.28)*.85+.235*Math.exp(-x*3.1-y*26.7)+.24*Math.exp(-r*r*124.)}
  img.data[k]=img.data[k+1]=img.data[k+2]=255;img.data[k+3]=Math.min(255,a*255)
 }
 ctx.putImageData(img,0,0);return new T.CanvasTexture(c)
}
export async function createCars(scene,opts={}){
 const low=!!opts.low,near=opts.capture?33:low?0:23
 const keys=low?['svj1','italia1','countach1','gallardo1']:['svj0','italia0','countach0','gallardo0','italia1','countach1','gallardo1']
 const bins=await Promise.all(keys.map(unpack))
 const cars=specs.map((v,i)=>({...v,...opts.finishes?.[i]}))
 const debris=wreckage(scene,Object.fromEntries(keys.map((id,i)=>[id,bins[i]])),cars,low)
 const material=paint(decals(cars),cars,low),objects=[]
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 depth.onBeforeCompile=s=>{s.vertexShader=crush+'\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=crushed(position);')}
 function pool(g,mat,n,name,shadow){
  const o=new T.InstancedMesh(g,mat,n)
  if(mat===material){
   g.setAttribute('signals',new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage))
   o.customDepthMaterial=depth
  }
  o.name=name;o.frustumCulled=false;o.castShadow=shadow;o.receiveShadow=mat===material
  o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.count=0;o.visible=false;scene.add(o);objects.push(o);return o
 }
 const rig={}
 for(let i=0;i<keys.length;i++){
  const id=keys[i];let m=rig[id]={}
  for(let [part,g] of Object.entries(bins[i]))m[part]=pool(g,material,part==='shell'?2:4,id+' '+part,part==='shell'||(!low&&id.endsWith('0')&&part.length>4))
 }
 const shade=new T.MeshBasicMaterial({map:softMap(true),color:0x030507,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1})
 shade.onBeforeCompile=s=>{
  s.vertexShader='attribute float intensity;varying float contactVisibility;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncontactVisibility=intensity;')
  s.fragmentShader='varying float contactVisibility;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.a*=contactVisibility;')
 }
 const contact=pool(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),shade,30,'Grounding',false)
 contact.renderOrder=2
 const opacity=new T.InstancedBufferAttribute(new Float32Array(30),1).setUsage(T.DynamicDrawUsage)
 contact.geometry.setAttribute('intensity',opacity)
 const base=new T.Matrix4(),floor=new T.Matrix4(),body=new T.Matrix4(),tmp=new T.Matrix4(),turn=new T.Matrix4(),spin=new T.Matrix4(),tilt=new T.Matrix4(),identity=new T.Quaternion()
 function set(o,m,index,brake=0,damage=0,sign=1){
  o.setMatrixAt(o.count,m)
  o.geometry.attributes.signals.setXYZW(o.count++,damage,sign,brake,index)
 }
 function shadow(x,h,z,w,l,a){
  tmp.makeScale(w,1,l).setPosition(x,h,z).premultiply(floor)
  opacity.setX(contact.count,a);contact.setMatrixAt(contact.count++,tmp)
 }
 function update(poses,time=0){
  debris.update(poses)
  for(const m of objects)m.count=0
  const viewer=opts.camera?.position||poses[0]||{x:0,y:0,z:0}
  for(let i=0;i<6;i++){
   const p=poses[i];if(!p||p.hidden||p.split>.088)continue
   const {x,y=0,z,quat=identity,groundQ=quat,ground,alt=0,steer=0,brake=0,d=0,squash=0}=p
   const dist=Math.hypot(x-viewer.x,y-(viewer.y||0),z-viewer.z)
   if(i&&dist>(low?145:254))continue
   const spec=cars[i],hi=!low&&(!i||dist<near),mesh=rig[spec.model+(hi?'0':'1')]
   const damage=i?Math.max(0,Math.min(1,p.damage||0)):0,sign=p.hitSign<0?-1:1
   base.makeRotationFromQuaternion(quat).setPosition(x,y,z)
   floor.makeRotationFromQuaternion(groundQ)
   if(ground)floor.setPosition(ground.x,ground.y,ground.z)
   else floor.setPosition(x,y-alt,z)
   body.makeTranslation(0,-Math.min(1,Math.max(0,squash))*.09,0).premultiply(base)
   set(mesh.shell,body,i,brake,damage,sign)
   const airborne=Math.max(0,alt)
   if(airborne<2.2)shadow(0,.014,0,spec.width*1.54+airborne*.28,spec.length*1.34+airborne*.28,.94*Math.exp(-airborne*1.662))
   for(const s of [-1,1])for(const f of [true,false]){
    const radius=f?spec.frontRadius:spec.rearRadius,axle=f?spec.front:spec.rear,track=f?spec.frontTrack:spec.rearTrack
    const angle=f?Math.atan(Math.tan(steer)/(1-s*track*Math.tan(steer)/(spec.front-spec.rear))):0
    let failed=s===sign?damage:0
    const wobble=failed*(.17+.074*Math.cos(2.7*time+d*2.64))
    turn.makeRotationY((s<0?Math.PI:0)+angle+s*failed*(f?.201:-.13)).setPosition(s*(track-.091*failed),radius+.015*failed,axle+(f?-.087:.051)*failed).premultiply(base)
    if(failed)turn.multiply(tilt.makeRotationZ(wobble))
    if(airborne<.23&&dist<45)shadow(s*track,.017,axle,.583,.655,.99*Math.exp(-17*airborne))
    if(p.ramp&&!p.damage){
      let a=p.ramp,l=frame(p.s),ds=(turn.elements[12]-x)*l.dx+(turn.elements[14]-z)*l.dz
      let u=p.u-(turn.elements[12]-x)*l.dz+(turn.elements[14]-z)*l.dx
      let ss=p.s+ds,t=1+(ss-a.s)/a.len,val=point(ss,u).y+height(a,a.s,u)*t*t+.015
      let delta=val+radius/Math.max(.7,base.elements[5])-turn.elements[13]
      turn.elements[13]+=clamp(delta,-.085,.085)*clamp((a.s-p.s)/1.55)
    }
    tmp.copy(turn).multiply(spin.makeRotationX(s*d/radius))
    set(f?mesh.front:mesh.back,tmp,i)
    if(hi||dist<14)set(f?mesh.calF:mesh.calR,s>0?turn:tmp.copy(turn).multiply(spin.makeRotationX(Math.PI)),i)
   }
  }
  for(let m of objects){
   m.visible=m.count>0;if(!m.visible)continue
   m.instanceMatrix.needsUpdate=true
   if(m.geometry.attributes.signals)m.geometry.attributes.signals.needsUpdate=true
  }
  opacity.needsUpdate=true
 }
 return {update,specs:cars,objects}
}
