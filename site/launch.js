// Steel kickers. Both the visual deck and the vehicle contact patch use height().
import * as T from 'three'
import {point} from './course.mjs'
import {ramps,height} from './race.mjs'
const {min,max,sin,cos,PI}=Math
const V=(...args)=>new T.Vector3(...args)
const at=(s,u,h)=>V().copy(point(s,u,h))
function alloy(){
 const m=new T.MeshStandardMaterial({roughness:.54,metalness:.68,side:T.DoubleSide})
 m.onBeforeCompile=p=>{
   p.vertexShader='varying vec3 pad;attribute vec3 address;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npad=address;')
   p.fragmentShader=`
     varying vec3 pad;
     float band(float d,float w,float aa){return (1.-smoothstep(w-aa,w+aa,abs(d)))*min(1.,w*1.7/aa);}
     float grit(vec2 p){
       vec3 r=fract(p.xyx*vec3(.1027,.137,.104));
       r+=dot(r,r.zxy+33.2);return fract((r.x+r.y)*r.z);
     }
   `+p.fragmentShader.replace('#include <map_fragment>',`
     float u=pad.x,s=pad.y,width=pad.z;
     float x=abs(u),edge=width-x;
     float dx=clamp(fwidth(u)*.6,.003,.4),ds=clamp(fwidth(s)*.6,.004,.8);
     float fade=1.-smoothstep(.016,.079,ds);
     float grain=grit(floor(pad.xy*vec2(173.,39.)));
     float smudge=grit(floor(pad.xy*vec2(34.,1.3)));
     vec2 sheet=vec2(u/1.15+.5,s/2.);
     vec2 f=fract(sheet),m=min(f,1.-f);
     float slot=max(band(m.x,.006,.87*dx),band(m.y,.004,.5*ds));
     float dust=grit(floor(sheet));
     float join=max(band(m.x-.013,.004,.87*dx),band(m.y-.008,.002,.5*ds));
     vec2 p=(mat2(.707,-.707,.707,.707)*pad.xy)*7.3;
     vec2 v=abs(fract(p)-.5);
     float ridge=step(.5,mod(floor(p.x)+floor(p.y),2.));
     float pattern=mix(dot(v,vec2(1.,.35)),dot(v,vec2(.35,1.)),ridge);
     float diamond=(1.-smoothstep(.102,.206,pattern))*fade;
     float intensity=(.81+.36*dust+fade*(.61*grain+.23*smudge-.43))*(1.-.84*slot)+.36*join+.77*diamond;
     vec3 base=vec3(.048,.064,.088)*intensity;
     float service=1.-smoothstep(1.03-dx,1.03+dx,edge);
     base=mix(base,vec3(.013,.018,.027)*intensity,service);
     // Powder-coated segmented arrows under a narrow strip of illuminated acrylic.
     float phase=mod(s+1.33*x+1.52,6.333333)-3.166667;
     float soft=clamp(.59*fwidth(s+1.33*x),.006,1.);
     float arc=1.-smoothstep(.36+soft,.86+soft,abs(phase));
     float body=band(phase,1.09,soft);
     float bar=band(phase-.789,.167,soft);
     float gap=band(phase-.485,.103,soft);
     float on=smoothstep(1.09-dx,1.09+dx,edge)*(1.-smoothstep(37.36,37.52,s));
     float arrow=clamp(body-gap,0.,1.)*on;
     float scratch=fade*max(0.,smudge+grain-1.75)*2.;
     vec3 vermilion=mix(vec3(1.,.035,.001),vec3(1.,.122,.004),arc*.97);
     vec3 face=mix(base,vermilion*(1.-scratch),arrow);
     float hatch=band(mod(s+edge*1.36,1.45)-.725,.354,ds+dx);
     float margin=band(edge-.736,.235,dx);
     face=mix(face,vec3(.85,.111,.004)*(.57+.43*intensity),margin*hatch);
     float lip=band(38.-s,.416,ds);
     float rim=max(max(band(edge-1.033,.038,dx),band(edge-.389,.045,dx)),lip);
     face=mix(face,vec3(.4,.475,.56)*intensity,rim);
     float rivet=length((m-.057)*vec2(1.15,2.));
     float nut=band(rivet,.027,max(dx,ds));
     face=mix(face,vec3(.445,.487,.51),nut);
     float fin=band(edge-.173,.088,dx);
     float tick=1.-band(mod(s,1.9)-.95,.083,ds);
     float led=max(max(tick*fin,band(38.-s-.23,.062,ds)),bar*on);
     float inlay=max(max(arrow,led),margin*hatch);
     face=mix(face,vec3(1.,.289,.013),led);
     diffuseColor.rgb=face;
   `).replace('#include <emissivemap_fragment>',`
     totalEmissiveRadiance+=vec3(1.,.079,.002)*(arrow*.39+.2*margin*hatch);
     totalEmissiveRadiance+=vec3(1.,.226,.011)*led*2.94;
   `).replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(.729,.241,inlay);')
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=.372+.18*dust-.129*inlay;')
   .replace('#include <normal_fragment_maps>',`
     normal=normalize(normal+vec3((grain-.5)*.088*fade,(smudge-.5)*fade*.047,.116*diamond));
   `)
 }
 return m
}
function deck(scene){
 const p=[],aux=[],ix=[]
 for(const ramp of ramps){
   const {lo,hi,len,s:lip}=ramp,start=lip-len
   const rows=96,cols=24,base=p.length/3
   for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
     const u=lo+(hi-lo)*j/cols,s=i===rows?lip:start+len*i/rows
     let v=at(s,u,height(ramp,s,u)+.013)
     p.push(v.x,v.y,v.z);aux.push(u-(lo+hi)*.5,s-start,(hi-lo)*.5)
     if(i&&j){
       const a=base+(i-1)*(cols+1)+j-1
       ix.push(a,a+1,a+cols+1,a+cols+1,a+1,a+cols+2)
     }
   }
 }
 const g=new T.BufferGeometry()
 g.setIndex(ix);g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('address',new T.Float32BufferAttribute(aux,3))
 g.computeVertexNormals()
 const o=new T.Mesh(g,alloy());o.castShadow=true;o.receiveShadow=true
 o.name='Riviera • ramp plates';scene.add(o)
}
function structure(scene){
 const p=[],c=[],ix=[],gloss=[],col=new T.Color()
 const iron=0x334258,black=0x18202e,edge=0x7b8c98,hot=0xf74805,chrome=0xbdc7cd,lamp=0xff7815
 function face(a,b,d,e,tint,k=.82){
   const i=p.length/3
   col.set(tint)
   for(const v of [a,b,d,e]){
     p.push(v.x,v.y,v.z);c.push(col.r,col.g,col.b);gloss.push(k)
   }
   ix.push(i,i+1,i+2,i,i+2,i+3)
 }
 const up=V(0,1,0)
 function beam(a,b,w,h,tint,k=.75){
   const z=V().subVectors(b,a)
   if(z.lengthSq()<.0001)return
   z.normalize()
   const x=V().crossVectors(z,Math.abs(z.y)>.991?V(1,0,0):up).normalize()
   const y=V().crossVectors(x,z).multiplyScalar(h*.5);x.multiplyScalar(w*.5)
   const q=[a,b].map(o=>[o.clone().sub(x).sub(y),o.clone().add(x).sub(y),o.clone().add(x).add(y),o.clone().sub(x).add(y)])
   for(let i=0;i<4;i++){
     const j=(i+1)%4
     face(q[0][i],q[0][j],q[1][j],q[1][i],tint,k)
   }
   face(q[0][3],q[0][2],q[0][1],q[0][0],tint,k)
   face(...q[1],tint,k)
 }
 for(const r of ramps){
   const {lo,hi,len,s:lip}=r,start=lip-len,width=hi-lo
   const top=(s,u,d=0)=>at(s,u,height(r,s,u)+.01-d)
   const base=(s,u,d)=>at(s,u,min(height(r,s,u),d))
   // Triangulated trusses meet all five stringers, including the shallow edge of the twisted decks.
   for(let k=0;k<=4;k++){
     const u=lo+.155+k*(width-.31)/4,outer=k===0||k===4
     for(let j=0;j<10;j++){
       const a=start+len*j/10,b=j===9?lip-.104:start+len*(j+1)/10
       const hs=height(r,a,u),he=height(r,b,u)
       if(hs<.179)continue
       beam(base(a,u,.035),base(b,u,.035),.271,.102,black)
       const deck=(s,h)=>top(s,u,min(h*.42,.247))
       const foot=s=>base(s,u,.083)
       if(he>.297){
         beam(foot(b),deck(b,he),.178,.166,outer?iron:edge)
         beam(at(b-.232,u,.071),at(b+.063,u,.071),.315,.113,chrome)
       }
       if(he>.361){
         const m=(a+b)*.5
         beam(deck(a,hs),foot(m),.093,.086,outer?hot:edge,outer?.32:.78)
         beam(foot(m),deck(b,he),.093,.086,outer?hot:edge,outer?.32:.78)
       }
       for(let q=0;q<4;q++){
         const s0=a+(b-a)*q/4,s1=a+(b-a)*(q+1)/4
         const v=(s,t)=>top(s,u,min(height(r,s,u)*.6,t))
         beam(v(s0,.151),v(s1,.151),.19,.177,iron)
         if(he>.254)beam(v(s0,.252),v(s1,.252),.227,.051,outer?hot:edge,.41)
       }
     }
   }
   for(let j=1;j<=10;j++){
     const s=j===10?lip-.096:start+len*j/10
     for(let k=0;k<12;k++){
       const u=lo+width*k/12,v=lo+width*(k+1)/12
       const step=(x,h)=>top(s,x,min(h,height(r,s,x)*.73))
       if(min(height(r,s,u),height(r,s,v))>.151)beam(step(u,.119),step(v,.119),.183,.164,iron)
       if(j===10)beam(step(u,.234),step(v,.234),.214,.066,hot,.4)
     }
     if(j>=6){
       for(let k=0;k<4;k++){
         const a=lo+.15+k*(width-.3)/4,b=lo+.15+(k+1)*(width-.3)/4
         const low=k%2===0?a:b,high=k%2===0?b:a
         beam(base(s,low,.052),top(s,high,.242),.082,.088,j===10?hot:edge,.58)
       }
     }
   }
   for(const side of [-1,1]){
     const u=side<0?lo:hi
     const lipAt=(s,h)=>top(s,u,min(height(r,s,u)*.98,h))
     for(let n=0;n<40;n++){
       const a=start+len*n/40,b=start+len*(n+1)/40
       face(lipAt(a,0),lipAt(b,0),lipAt(b,.242),lipAt(a,.242),black)
       if(height(r,a,u)>.094){
         beam(lipAt(a,.041),lipAt(b,.041),.079,.081,hot,.39)
         beam(lipAt(a+.073,.049),lipAt(b-.073,.049),.089,.05,lamp,3.58)
       }
       if(height(r,a,u)>.242){
         beam(lipAt(a,.208),lipAt(b,.208),.061,.034,chrome,.88)
         if(n%2===0)beam(lipAt(a,.04),lipAt(a,.229),.082,.089,edge)
       }
     }
   }
   for(let j=0;j<40;j++){
     const a=start+len*j/40,b=start+len*(j+1)/40
     for(let k=0;k<10;k++){
       const u=lo+width*k/10,v=lo+width*(k+1)/10
       const low=(s,x)=>top(s,x,min(.096,.72*height(r,s,x)))
       face(low(a,u),low(b,u),low(b,v),low(a,v),black)
     }
   }
 }
 const g=new T.BufferGeometry(),m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals()
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('sheenLevel',new T.Float32BufferAttribute(gloss,1))
 m.onBeforeCompile=p=>{
   p.vertexShader='attribute float sheenLevel;varying float metallicLevel;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmetallicLevel=sheenLevel;')
   p.fragmentShader='varying float metallicLevel;\n'+p.fragmentShader
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=min(1.,metallicLevel)*.76;')
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=.61-min(1.,metallicLevel)*.38;')
   .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*max(0.,metallicLevel-1.);')
 }
 const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true
 o.name='Riviera • launch trusses';scene.add(o)
}
export function createLaunch(scene,opts={}){
 deck(scene)
 structure(scene)
}
