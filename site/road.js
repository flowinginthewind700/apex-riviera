// Riviera circuit. World space highway, inlaid timing grid and a local planar wet reflection.
import * as T from 'three'
import {L, frame, point} from './course.mjs'
const {abs,min,max,sin,cos,floor,ceil,round,PI,sqrt}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const at=(s,u=0,h=0)=>V().copy(point(s,u,h))
const loop=s=>((s%L)+L)%L
const isBridge=s=>(s>=.20*L && s<=.32*L)||(s>=.81*L && s<=.975*L)
const align=(period)=>(L/round(L/period)).toFixed(6)
function pavement(scene,opts,aggregate,wear) {
 const {low,capture}=opts
 const width=low?288:capture?960:576
 const rt=new T.WebGLRenderTarget(width,width*9/16,{type:T.HalfFloatType,generateMipmaps:false})
 const lens=new T.PerspectiveCamera(),plane=new T.Plane(),cut=new T.Vector4(),corner=new T.Vector4()
 const mirrorMix={value:0},PV=new T.Matrix4(),N=V(),ahead=V(),foot=V(),toEye=V()
 const mat=new T.MeshStandardMaterial({roughness:.63})
 mat.onBeforeCompile=prog=>{
   Object.assign(prog.uniforms,{roadStone:{value:aggregate},roadWear:{value:wear},roadMirror:{value:rt.texture},roadProjection:{value:PV},roadGloss:mirrorMix})
   prog.vertexShader='varying vec3 roadPos,route;attribute vec3 pathUV;\n'+prog.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n roadPos=position;route=pathUV;')
   prog.fragmentShader=`
   varying vec3 roadPos,route;
   uniform sampler2D roadStone,roadWear,roadMirror;
   uniform mat4 roadProjection;
   uniform float roadGloss;
   float inlay(float x,float w,float blur){
     return (1.-smoothstep(w-blur,w+blur,abs(x)))*min(1.,1.7*w/blur);
   }
   float randTrack(vec2 p) {
     vec3 v=fract(p.xyx*vec3(.121,.118,.111));
     v+=dot(v,v.zyx+28.89);return fract((v.x+v.z)*v.y);
   }
   `+prog.fragmentShader.replace('#include <map_fragment>',`
     vec2 st=route.xy;
     float h=st.y, u=st.x,d=abs(u);
     float aa=clamp(fwidth(u)*.56,.004,.97),bb=clamp(fwidth(h)*.56,.008,3.);
     // Graded aggregate, two scales of polished bitumen, mended sections and tar edges.
     vec3 p=texture2D(roadStone,st/${align(7.3)}).rgb;
     vec3 b=texture2D(roadStone,st.yx/${align(2.71)}).rgb;
     vec3 e=texture2D(roadWear,st/${align(31.)}).rgb;
     vec3 m=texture2D(roadWear,st.yx/${align(9.5)}).rgb;
     float stone=p.r*.78+b.r*.58-.132;
     float lane=mod(u+2.25,4.5)-2.25;
     float tireU=mod(u+.049*sin(h*.61)+.21*sin(h*.075),4.5)-2.25;
     float tracks=1.-smoothstep(.145,.63,abs(abs(tireU)-.847));
     float bead=inlay(abs(lane)+.036*(m.r-.5)+.015*(p.r-.4),.011,aa);
     float slabH=${align(37.)};
     vec2 slabId=floor((st+vec2(0.,6.))/vec2(4.5,slabH));
     vec2 repairUV=vec2(tireU,h+6.-(slabId.y+.5)*slabH);
     float patchRand=randTrack(slabId);
     repairUV-=vec2(patchRand-.47,(fract(patchRand*167.)-.5)*19.);
     vec2 patchDist=abs(repairUV+vec2(m.r-.5,m.g-.5)*.16)-vec2(.62+patchRand,1.35+5.*fract(29.*patchRand));
     float patchD=max(patchDist.x,patchDist.y);
     float patchAA=patchDist.x>patchDist.y?aa:bb;
     float patchW=step(.57,patchRand);
     float repair=(1.-smoothstep(-patchAA,patchAA,patchD))*patchW;
     float bond=inlay(patchD,.034,patchAA)*patchW;
     float wet=smoothstep(.529,.709,e.r*.84+.16*m.g+.11*(p.r-.42)+.075*smoothstep(7.7,9.2,d)-.032*tracks);
     vec3 bitumen=vec3(.267,.294,.319)*stone*stone*(.74+.52*e.g)*(.84+.31*m.g);
     bitumen*= (1.-.175*tracks)*(1.-.37*bead)*(1.-.28*repair)*(1.-.62*bond);
     bitumen*= (1.-.5*smoothstep(8.96,10.,d))*(.84+.16*smoothstep(.07,.29,stone));
     float edge=inlay(d-9.,.107,aa);
     float marks=inlay(lane,.082,aa)*inlay(mod(h+2.,${align(9.4)})-3.,1.91,bb)*(1.-smoothstep(8.,8.9,d));
     float amber=inlay(d-9.36,.052,aa);
     float straight=h>${(L*.5).toFixed(5)}?h-${L.toFixed(5)}:h;
     float gridMask=1.-smoothstep(.9-bb*.25,.9+bb*.25,abs(straight));
     float check=mod(floor((u+9.)/.45)+floor(straight/.45),2.);
     float grid=inlay(mod(u,4.5)-2.25,1.4,aa)*inlay(mod(straight+1.5*step(0.,u),9.)-5.,.105,bb);
     grid+=inlay(abs(mod(u,4.5)-2.25)-1.34,.067,aa)*inlay(mod(straight+1.5*step(0.,u),9.)-4.48,.54,bb);
     grid*=step(-85.,straight)*step(straight,-3.);
     float joint=mod(h+8.,${align(34.)})-.35;
     float expansion=inlay(joint,.103,bb)*route.z;
     bitumen=mix(bitumen,vec3(.04,.042,.044)*(.19+abs(sin(joint*38.))),expansion);
     float chip=smoothstep(.115,.37,stone)*(.81+.29*m.r);
     float white=max(max(edge,grid),marks);
     white=mix(white,check,gridMask);
     white=max(white,inlay(abs(straight)-1.13,.081,bb));
     bitumen*=1.-.69*gridMask;
     float paint=clamp(max(white,amber)*chip,0.,1.);
     vec3 dye=mix(vec3(.804,.811,.783),vec3(1.,.464,.022),amber);
     diffuseColor.rgb=mix(bitumen,dye*(.6+.92*stone),paint)*(1.-.30*wet);
     vec2 ripple=.41*(p.gb-.5)+.21*(b.bg-.5);
   `).replace('#include <roughnessmap_fragment>',`
     float roughnessFactor=mix(.746-.13*m.x-.074*tracks-.11*bond,.253,.93*wet)*(1.-paint*.16);
   `).replace('#include <normal_fragment_maps>',`
     normal=normalize(normal+mat3(viewMatrix)*vec3(ripple.x,0.,ripple.y)*(1.-.913*wet));
   `).replace('#include <opaque_fragment>',`
     vec4 clip=roadProjection*vec4(roadPos,1.);
     vec2 screen=clip.xy/max(.0001,clip.w)*.5+.5;
     vec2 lim=min(screen,1.-screen);
     float valid=smoothstep(0.,.08,min(lim.x,lim.y))*(1.-smoothstep(34.,93.,clip.w));
     vec2 distort=(ripple*vec2(.21,.71)+(m.xy-.5)*vec2(.015,.079))*(1.-.878*wet);
     vec2 probe=screen+distort,smudge=vec2(.001,.022)*(1.-.87*wet);
     vec3 gloss=.42*texture2D(roadMirror,probe).rgb+.29*(texture2D(roadMirror,probe-smudge).rgb+texture2D(roadMirror,probe+smudge).rgb);
     float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),.001,1.),3.);
     float mixLevel=(.019+.19*wet+.356*grazing)*(.158+.59*e.g+.49*wet);
     outgoingLight=mix(outgoingLight,min(gloss,vec3(1.8))*vec3(.90,.976,1.),valid*roadGloss*min(.68,mixLevel)*(1.-.8*paint));
     #include <opaque_fragment>
   `)
 }
 const geom=new T.BufferGeometry(),positions=[],normals=[],coords=[],index=[]
 const steps=ceil(L/1.75)
 for(let i=0;i<=steps;i++){
   const s=L*i/steps
   for(const u of [-10.27,0,10.27]){
     const v=at(s,u),dir=at(s+.1,u).sub(at(s-.1,u)),right=at(s,1).sub(at(s,-1))
     const norm=right.cross(dir).normalize()
     positions.push(v.x,v.y,v.z);normals.push(norm.x,norm.y,norm.z);coords.push(u,s,isBridge(s)?1:0)
   }
   if(i)for(let a=i*3-3;a<i*3-1;a++)index.push(a,a+1,a+3,a+3,a+1,a+4)
 }
 for(const [key,values] of Object.entries({position:positions,normal:normals,pathUV:coords}))geom.setAttribute(key,new T.Float32BufferAttribute(values,3))
 geom.setIndex(index)
 const road=new T.Mesh(geom,mat)
 road.name='Riviera • asphalt';road.receiveShadow=true;scene.add(road)
 let focus=0
 function update(s){focus=s}
 function reflect(renderer,camera){
   mirrorMix.value=0
   if(!Number.isFinite(focus))return
   let s=focus
   for(let i=0;i<2;i++){
     const f=frame(s)
     s+=T.MathUtils.clamp((camera.position.x-f.x)*f.dx+(camera.position.z-f.z)*f.dz,-50,50)
   }
   const f=frame(s)
   foot.set(f.x,f.y,f.z)
   N.copy(at(s,1)).sub(foot).cross(ahead.set(f.dx,f.grade,f.dz)).normalize()
   toEye.copy(camera.position).sub(foot)
   const height=toEye.dot(N)
   if(height<.11||height>=18||toEye.lengthSq()>32*32)return
   lens.copy(camera,false)
   lens.position.copy(camera.position).addScaledVector(N,-2*height)
   camera.getWorldDirection(ahead).reflect(N).add(lens.position)
   lens.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(N).negate()
   lens.lookAt(ahead);lens.updateMatrixWorld()
   // Oblique near plane trims the island and the bridge foundations below the asphalt.
   plane.setFromNormalAndCoplanarPoint(N,foot).applyMatrix4(lens.matrixWorldInverse)
   cut.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant+.053)
   const P=lens.projectionMatrix.elements
   corner.set((Math.sign(cut.x)+P[8])/P[0],(Math.sign(cut.y)+P[9])/P[5],-1,(1+P[10])/P[14])
   cut.multiplyScalar(2/cut.dot(corner))
   P[2]=cut.x;P[6]=cut.y;P[10]=cut.z+1;P[14]=cut.w
   lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
   PV.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse)
   const prev=renderer.getRenderTarget(),update=renderer.shadowMap.autoUpdate,needs=renderer.shadowMap.needsUpdate
   road.visible=false;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false
   try {
     renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,lens)
   }finally{
     renderer.setRenderTarget(prev);road.visible=true;renderer.shadowMap.autoUpdate=update;renderer.shadowMap.needsUpdate=needs
   }
   mirrorMix.value=1-T.MathUtils.smoothstep(height,7,18)
 }
 return {reflect,update}
}
async function graphics() {
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=2048
 const cr=canvas.getContext('2d'),tiles={}
 const navy='#08162a',frost='#edf9ff',red='#ff3c22',gold='#ffc619'
 let family='Arial Black, sans-serif'
 try {
   const face=await new FontFace('TrackBold','url('+new URL('./bold.ttf',import.meta.url).href+')').load()
   document.fonts.add(face)
   family='TrackBold, sans-serif'
 }catch{}
 function tile(key,x,y,w,h,color,fn) {
   tiles[key]=[(x+3)/2048,1-(y+h-3)/2048,(x+w-3)/2048,1-(y+3)/2048]
   cr.save();cr.translate(x,y);cr.beginPath();cr.rect(0,0,w,h);cr.clip()
   cr.fillStyle=color;cr.fillRect(0,0,w,h);fn(w,h);cr.restore()
 }
 function fill(x,y,w,h,c){cr.fillStyle=c;cr.fillRect(x,y,w,h)}
 function text(v,x,y,w,h,c,skew=-.19){
   cr.save();cr.translate(x,y);cr.transform(1,0,skew,1,0,0)
   cr.textAlign='center';cr.textBaseline='middle';cr.font='180px '+family
   const dim=cr.measureText(v)
   cr.scale(w/dim.width,h/(dim.actualBoundingBoxAscent+dim.actualBoundingBoxDescent||132))
   cr.fillStyle=c;cr.fillText(v,0,(dim.actualBoundingBoxAscent-dim.actualBoundingBoxDescent)/2)
   cr.restore()
 }
 function chevron(x,y,w,h,c,d=1) {
   cr.save();cr.translate(x,y);cr.scale(d*w,h);cr.beginPath()
   for(const [a,b] of [[-.50,-.50],[.05,-.50],[.50,0],[.05,.50],[-.50,.50],[-.05,0]])cr.lineTo(a,b)
   cr.closePath();cr.fillStyle=c;cr.fill();cr.restore()
 }
 function stripe(x,w,h,c) {cr.save();cr.translate(x,0);cr.transform(1,0,-.29,1,0,0);fill(0,0,w,h,c);cr.restore()}
 function squares(x,y,n,k,r,c) {
   cr.save();cr.translate(x,y);cr.transform(1,0,-.23,1,0,0)
   for(let i=0;i<n;i++)for(let j=0;j<r;j++)if((i+j)%2===0)fill(i*k,j*k,k,k,c)
   cr.restore()
 }
 tile('finish',0,0,2048,256,navy,(w,h)=>{
   squares(-12,0,8,43,6,'#f2fafb');squares(1768,0,9,43,6,'#f2fafb')
   for(const x of [360,1714]){stripe(x,16,h,red);stripe(x+24,9,h,red)}
   text('APEX',691,128,474,149,frost);stripe(1025,39,h,red);text('RIVIERA',1349,128,604,149,frost)
 })
 for(let i=0;i<2;i++){
   const c=i?frost:red
   tile('race'+i,0,256+256*i,1536,256,i?red:navy,(w,h)=>{
     for(let j=0;j<3;j++)stripe(48+j*55,31,256,c)
     text('APEX',502,128,464,144,frost);text('/',788,128,74,144,c);text('RIVIERA',1161,128,574,144,frost)
   })
   tile('flag'+i,1536+256*i,256,256,1024,i?navy:red,(w,h)=>{
     cr.translate(0,1024);cr.rotate(-PI/2)
     squares(-24,0,6,42,7,frost);text('APEX',617,128,634,151,frost)
   })
   tile('turn'+i,512*i,768,512,512,navy,(w,h)=>{
     fill(6,6,500,500,gold);fill(23,23,466,466,navy)
     chevron(256,256,358,410,gold,i?1:-1)
   })
 }
 tile('mark',1024,768,512,512,red,()=>{squares(-74,-50,10,88,8,frost)})
 for(let i=0;i<3;i++)tile('stop'+i,i*512,1280,512,333,frost,(w,h)=>{
   fill(8,8,w-16,h-16,navy);fill(21,21,w-42,h-42,frost);text([150,100,50][i],w/2,h*.5,385-i*36,190,navy,0)
 })
 tile('stripes',1536,1280,512,333,navy,(w,h)=>{for(let j=0;j<6;j++)stripe(120*j,60,h,gold)})
 tile('coast',0,1613,2048,435,frost,(w,h)=>{
   fill(0,0,w,46,navy);fill(0,h-46,w,46,red)
   for(let i=0;i<3;i++)chevron(170+i*148,h/2,203,261,red)
   text('RIVIERA',1291,h/2,1267,244,navy)
 })
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8
 return {texture,tiles}
}

// Pack static hardware by course section to keep the number of draw calls independent of pole count.
function trimMaterial(wear) {
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.74,side:T.DoubleSide})
 m.onBeforeCompile=p=>{
   p.uniforms.blemish={value:wear}
   p.vertexShader='attribute float coat; varying vec4 surface;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurface=vec4(position,coat);')
   p.fragmentShader='varying vec4 surface;uniform sampler2D blemish;\n'+p.fragmentShader
   .replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 sampleAt=surface.xz+surface.y*vec2(.877,.673);
      vec3 mineral=texture2D(blemish,sampleAt*.109).rgb;
      vec3 grain=texture2D(blemish,sampleAt*.46).rgb;
      float metal=clamp(surface.w,0.,1.);
      diffuseColor.rgb*=(.56+.49*mineral.g+.39*grain.r);
   `)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=.786-.517*metal+.135*(grain.x-.5);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=metal*.707;')
   .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*max(0.,surface.w-1.);')
 }
 return m
}
class Packed {
 constructor(){this.p=[];this.c=[];this.uv=[];this.g=[];this.i=[];this.tint=new T.Color()}
 quad(a,b,c,d,color,coat=0,st=null){
   const j=this.p.length/3,tint=this.tint.set(color)
   for(const v of [a,b,c,d]){
     this.p.push(v.x,v.y,v.z)
     this.c.push(tint.r,tint.g,tint.b)
   }
   if(st)this.uv.push(st[0],st[1],st[2],st[1],st[2],st[3],st[0],st[3])
   else this.g.push(coat,coat,coat,coat)
   this.i.push(j,j+1,j+2,j,j+2,j+3)
 }
 mesh(scene,material,name,cast=true) {
   if(!this.p.length)return null
   const g=new T.BufferGeometry()
   for(const [key,v,n] of [['position',this.p,3],['color',this.c,3],['coat',this.g,1],['uv',this.uv,2]]){
     if(v.length)g.setAttribute(key,new T.Float32BufferAttribute(v,n))
   }
   g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere()
   const m=new T.Mesh(g,material)
   m.castShadow=cast;m.receiveShadow=true;m.name=name;scene.add(m)
   return m
 }
}
export async function createRoad(scene,opts={}){
 const loader=new T.TextureLoader()
 async function image(key){
   const pic=await loader.loadAsync(new URL('./track/'+key+'.webp',import.meta.url).href)
   pic.wrapS=pic.wrapT=T.RepeatWrapping;pic.anisotropy=opts.low?4:8
   return pic
 }
 const [stone,wear,art]=await Promise.all([image('paving'),image('wear'),graphics()])
 const deck=pavement(scene,opts,stone,wear)
 const finishMat=trimMaterial(wear)
 const labels=new T.MeshStandardMaterial({map:art.texture,roughness:.57,side:T.DoubleSide,emissive:0xffffff,emissiveMap:art.texture,emissiveIntensity:.315})
 const steel=0xb4bdc2,dark=0x465663,night=0x18263a,light=0xebe8db,white=0xf7f7ef,fire=0xe63419,amber=0xffae0c,mid=0x7a8996
 const up=V(0,1,0),sides=[-1,1],stream=[],signs=new Packed(),world=new Packed()
 let batch=world
 // Rigid frames for fixtures. The road is banked but light standards are plumb.
 const mount=s=>{
   const f=frame(s)
   return (u,h=0,d=0)=>V(f.x-f.dz*u+f.dx*d,f.y+h,f.z+f.dx*u+f.dz*d)
 }
 function box(m,u,h,d,w,y,z,c,mt=0){
   const o=[]
   for(let i=0;i<8;i++)o.push(m(u+(i&1?w:-w)*.5,h+(i&2?y:-y)*.5,d+(i&4?z:-z)*.5))
   for(const [a,b,r,t] of [[0,1,3,2],[5,4,6,7],[1,5,7,3],[4,0,2,6],[2,3,7,6],[4,5,1,0]])batch.quad(o[a],o[b],o[r],o[t],c,mt)
 }
 function tube(a,b,r,c,mt=.7,r2=r,n=6){
   const axis=b.clone().sub(a).normalize()
   const i=V().crossVectors(axis,abs(axis.y)>.975?V(1,0,0):up).normalize()
   const j=V().crossVectors(axis,i)
   let p=a.clone().addScaledVector(i,r),q=b.clone().addScaledVector(i,r2)
   for(let k=1;k<=n;k++){
     const angle=2*PI*k/n
     const s=i.clone().multiplyScalar(cos(angle)).addScaledVector(j,sin(angle))
     const t=a.clone().addScaledVector(s,r),u=b.clone().addScaledVector(s,r2)
     batch.quad(p,t,u,q,c,mt);p=t;q=u
   }
 }
 function sign(type,m,u,h,d,w,y){
   const l=u-w*.5,r=u+w*.5,b=h-y*.5,t=h+y*.5
   signs.quad(m(l,b,d),m(r,b,d),m(r,t,d),m(l,t,d),white,0,art.tiles[type])
 }
 const flagSites=[]
 const guard=(a,b,side)=>{
   const m=mount(a),base=frame(a).bank*side,bridge=isBridge(a)
   const inside=(u,v)=>at(a,u*side,v)
   const outside=(u,v)=>at(b,u*side,v)
   function strip(u,h,v,k,c,mt=0){
     batch.quad(inside(u,h),inside(v,k),outside(v,k),outside(u,h),c,mt)
   }
   const red=floor(a/2.55)%2===0
   const curb=red?0xde311a:0xe7e4da
   strip(9.58,-.037,9.74,.035,curb)
   strip(9.74,.035,10.16,.108,curb)
   strip(10.16,.108,10.27,.108,0xb7b4ac)
   strip(10.27,.108,10.36,.243,0x7e807d)
   strip(10.36,.243,11.58,.243,0xb3b3aa)
   strip(11.58,.243,11.58,-.43,0x959793)
   strip(11.58,-.43,11.25,-.43,0x656a6b)
   // Two raised beads pressed into the galvanized barrier.
   const profile=[[10.62,.426],[10.51,.49],[10.51,.59],[10.608,.66],[10.51,.73],[10.51,.827],[10.62,.91]]
   for(let j=0;j<profile.length-1;j++)strip(...profile[j],...profile[j+1],j%3===1?steel:j===0||j===3?mid:0xd9dfe0,.83)
   box(m,10.754*side,.56+base*10.75,0,.192,.78,.177,mid,.74)
   if(floor(a/(b-a)+.5)%3===0){
     box(m,10.708*side,1.008+base*10.7,0,.117,.277,.148,dark,.7)
     box(m,10.694*side,1.074+base*10.7,-.073,.119,.104,.019,side<0?amber:0xfaf8d6,1.57)
   }
   if(bridge){
     strip(11.27,.306,11.27,1.09,0x6a818c,.49)
     strip(11.1,1.09,11.49,1.09,steel,.67)
     strip(11.25,-.43,10.27,-1.67,0x636b76)
     strip(10.27,-1.67,10.27,-2.1,0xacb1b0)
     strip(10.27,-2.1,0,-2.1,0x6d7475)
     strip(11.61,-.34,11.61,-.146,fire,.13)
   }else{
     strip(11.25,-.43,11.25,-2.4,0x817e70)
     strip(11.25,-2.4,9.8,-2.4,0x797771)
   }
 }
 const pieces=2*round(L/4.76),pitch=L/pieces
 for(let start=0;start<pieces;start+=48){
   batch=new Packed()
   for(let i=start;i<min(start+48,pieces);i++)for(const side of sides)guard(i*pitch,(i+1)*pitch,side)
   stream.push(batch.mesh(scene,finishMat,'Riviera • barrier and curb'))
 }
 batch=world
 // Stained concrete hammerheads under the clifftop viaduct and harbor approaches.
 function foundation(s,main=false){
   const m=mount(s),h=frame(s).y
   const offset=main?10.86:6.64
   for(const side of sides){
     const u=side*offset
     box(m,u,-h-.4,0,main?4.21:4.77,5.8,main?10:6.33,0x888c89)
     box(m,u,-h+.54,0,main?4.22:4.81,1.24,main?10.1:6.36,0x687472)
     box(m,u,-h+2.48,0,main?4.33:4.86,.4,main?10.24:6.4,0xb7bbb6)
     box(m,u,-h*.5-.18,0,main?3.72:3.06,h-3.5,main?7.53:4.52,0xbac0bd)
     for(const d of sides)box(m,u,-h*.5-.2,d*(main?3.76:2.261),1.67,h-4.31,.12,0x949c9b)
     if(!main)for(const j of sides)tube(m(u,-10),m(u+j*3.86,-2.93),1.21,0xb2b6b0,0,1.89,8)
   }
   box(m,0,-2.81,0,main?25.39:21.15,1.59,main?7.88:4.88,0xb7bab9)
   box(m,0,-2.31,0,main?25.58:21.44,.245,main?8.1:5,0xdbdfdd)
 }
 const viaductStart=L*.20,viaductEnd=L*.32
 for(let i=0;i<=7;i++)foundation(viaductStart+(viaductEnd-viaductStart)*i/7)
 for(let i=0;i<47;i++){
   let s=viaductStart+i*(viaductEnd-viaductStart)/47,m=mount(s)
   for(const d of sides){
     tube(m(d*6.73,-3.83),m(d*10.94,-.55),.235,0x848f98,.59)
     tube(m(d*6.73,-3.83),m(d*6.73,-1.9),.179,steel,.62)
     tube(at(s,6.73*d,-3.82),at(s+(viaductEnd-viaductStart)/47,6.73*d,-3.82),.303,dark,.53)
   }
 }
 for(const s of [2180,2572,2600,2622])foundation(s)
 // Two angular portals frame the jump. Even the lowest diagonal stays outside the parapet.
 function tower(s,approach,exit){
   const m=mount(s)
   foundation(s,true)
   for(const side of sides){
     function profile(h){
       const a=max(0,h-12)/62
       return [side*(11.92-10.29*a),2.38-.69*a,6.09-1.8*a]
     }
     function section(h){
       const [u,w,b]=profile(h),X=w*.5,Z=b*.5
       return [[-X,-Z+.51],[-X+.37,-Z],[X-.37,-Z],[X,-Z+.51],[X,Z-.51],[X-.37,Z],[-X+.37,Z],[-X,Z-.51]].map(([x,z])=>m(u+x,h,z))
     }
     for(const [lo,hi,c] of [[-3.35,0,0xbfc4c2],[0,1.49,0xadb7bc],[1.49,12,light],[12,65.42,white],[65.42,66.47,fire],[66.47,74,white]]){
       const a=section(lo),b=section(hi)
       for(let k=0;k<8;k++){
         const j=(k+1)%8
         batch.quad(a[k],a[j],b[j],b[k],k%2?c:0xb1c3cf,.18)
       }
     }
     for(const d of sides){
       const line=(h)=>{const [u,w,z]=profile(h);return m(u,h,d*(z*.5+.039))}
       tube(line(1.39),line(12),.181,mid,.73)
       tube(line(12),line(74),.181,dark,.63)
       tube(line(66.5),line(74),.253,fire,.13)
     }
     for(const dir of sides){
       const reach=dir<0?approach:exit
       const cables=14
       for(let i=0;i<cables;i++){
         const height=31+2.81*i,[u,w,z]=profile(height)
         const socket=m(u,height,dir*(z*.5-.32))
         const d=18+(reach-18)*i/(cables-1)
         const anchor=s+dir*d
         const pad=mount(anchor),a=at(anchor,side*11.74,.28)
         const boot=a.clone().lerp(socket,.049)
         const collar=socket.clone().lerp(a,.037)
         tube(socket,a,.114,0xea3521,.285,.114,7)
         tube(socket,collar,.269,dark,.79,.166,7)
         tube(a,boot,.257,light,.23,.162,7)
         tube(boot,boot.clone().lerp(socket,.006),.183,night,.72)
         box(pad,11.72*side,.086+frame(anchor).bank*side*11.72,0,1.03,.98,1.49,0xc7cdcf,.29)
         box(pad,11.72*side,.639+frame(anchor).bank*side*11.72,0,.88,.162,1.253,mid,.83)
       }
     }
   }
   box(m,0,26.34,0,18.47,1.56,3.27,light,.22)
   box(m,0,25.48,0,18.5,.22,3.39,mid,.77)
   box(m,0,27.14,0,18.5,.12,3.4,0xd4dbdb,.54)
   box(m,0,74.4,0,4.88,.85,4.57,steel,.67)
   box(m,0,75.04,0,4.61,.45,4.18,fire,.41)
   box(m,0,69.22,0,5.04,8.84,3.24,0xc8d3d8,.35)
   tube(m(0,75),m(0,80.96),.174,dark,.75,.07,8)
   box(m,0,80.86,0,.284,.39,.284,0xff2507,3.8)
   for(const d of sides){
     tube(m(8.89*d,21),m(2.93*d,26),.233,steel,.78)
     tube(m(8.89*d,21),m(10.42*d,21),.236,steel,.72)
     tube(m(1.52*d,75.2),m(1.52*d,76.08),.172,dark,.68)
     box(m,1.52*d,76.19,0,.36,.31,.36,0xff2507,2.81)
   }
 }
 tower(2280,94,89)
 tower(2470,89,89)
 // The finish truss and the timing lamps have a separate support frame.
 function gantry(s){
   const m=mount(s)
   for(const side of sides){
     const u=11.46*side
     box(m,u,.24,0,1.46,2.15,2.47,0xb8c1bf)
     box(m,u,1.27,0,1.51,.31,2.52,fire,.21)
     box(m,u,9.46,0,1.06,3.04,1.88,night,.59)
     for(const x of sides)for(const z of sides)tube(m(u+x*.421,1.29,z*.79),m(u+x*.421,11.09,z*.79),.128,steel,.77)
     for(let i=0;i<5;i++){
       const l=i%2===0?1:-1,h=1.38+i*1.46
       for(const z of sides){
         tube(m(u-.44*l,h,z*.79),m(u+.44*l,h+1.46,z*.79),.072,mid,.76)
         tube(m(u+.44*z,h,.79*l),m(u+.44*z,h+1.46,-.79*l),.079,mid,.76)
       }
       box(m,u,h,0,1.07,.104,1.82,steel,.68)
     }
     for(const h of [8.166,10.915])tube(m(-11.78,h,.763*side),m(11.78,h,.763*side),.126,steel,.74)
     for(let j=0;j<5;j++){
       const x=side*(3+j*1.71)
       tube(m(x,10.94,-.3),m(x,11.41,-.94),.05,steel,.81)
       box(m,x,11.425,-.937,.85,.23,.461,dark,.59)
       box(m,x,11.295,-.93,.759,.044,.372,0xfff4d8,1.83)
     }
     tube(m(u,10.95),m(u,12.87),.078,mid,.7)
     box(m,u,12.99,0,.21,.23,.21,fire,2.3)
   }
   box(m,0,9.532,0,24.08,2.967,1.7,night,.23)
   for(const d of sides)box(m,0,9.532+d*1.472,-.903,24.1,.111,.148,fire,.23)
   sign('finish',m,0,9.532,-.866,24.04,2.84)
   sign('finish',m,0,9.532,.866,-24.04,2.84)
   box(m,0,7.714,0,4.14,.783,.823,night,.39)
   for(let j=-2;j<=2;j++){
     const x=j*.759
     tube(m(x,7.714,-.633),m(x,7.714,-.298),.294,dark,.45,.295,14)
     box(m,x,7.714,-.475,.514,.514,.127,0x23fa80,3.44)
     box(m,x,8.079,0,.688,.09,.826,mid,.59)
   }
 }
 gantry(0)
 // Monaco style race furniture. Boards follow the toe of the bank.
 function advertising(s,d,kind,h=1.37,w=8.35){
   const color=kind==='race1'?fire:night
   const m=mount(s),u=d*11.02,k=frame(s),y=k.bank*u+.94+h*.5
   w=min(w,8.94*(1-k.k*u))
   const rear=11.14*d
   for(const end of sides)tube(m(rear,k.bank*u+.057,end*w*.40),m(rear,k.bank*u+.91+h,end*w*.40),.062,dark,.62)
   box(m,rear,y,0,.188,h+.09,w+.105,color,.33)
   const j=-d*w*.5
   signs.quad(m(u,y-h*.5,-j),m(u,y-h*.5,j),m(u,y+h*.5,j),m(u,y+h*.5,-j),white,0,art.tiles[kind])
 }
 for(const [first,last,d] of [[-18,82,0],[148,197,-1],[310,379,1],[480,513,1],[829,938,1],[1036,1093,1],[1185,1265,-1],[1319,1360,-1],[1502,1598,1],[1633,1684,-1],[1769,1824,1],[1937,1964,1],[2025,2090,1],[2120,2164,-1],[2616,2668,1]]){
   for(let j=0,s=first;s<last;s+=9.23,j++)for(const side of sides)if(!d||d===side)advertising(s,side,j%6>3?'coast':'race'+(j%4>1?1:0))
 }
 // Exit arrows stand on the outside radius. Their faces turn inward towards approaching drivers.
 for(const [first,last,d] of [[85,111,1],[197,307,-1],[404,539,1],[946,1068,1],[1106,1170,1],[1224,1304,-1],[1388,1474,1],[1660,1750,-1],[1838,1980,1],[2589,2651,1]]){
   for(let s=first;s<=last;s+=15.2){
     const side=-d,u=side*11.675,m=mount(s),bank=frame(s).bank*u,p=(t,h,z)=>m(u+t*.887+z*.462*side,h+bank,-t*.462*side+z*.887)
     tube(p(0,.11,.10),p(0,2.29,.10),.076,mid,.76)
     box(p,0,2.15,.057,1.995,1.995,.132,dark,.5)
     sign('turn'+(d===1?1:0),p,0,2.15,-.025,1.93,1.93)
   }
 }
 for(const [corner,d] of [[246,1],[445,-1],[996,-1],[1426,1],[1703,1],[1873,-1],[2622,-1]]){
   for(let j=0;j<3;j++){
     const s=corner-(3-j)*50,u=d*11.85,m=mount(s),base=frame(s).bank*u
     tube(m(u,base+.12),m(u,base+3.973),.072,mid,.76)
     box(m,u,base+3.96,0,1.89,1.22,.103,dark,.61)
     sign('stop'+j,m,u,base+3.96,-.076,1.85,1.185)
   }
 }
 const fabric=new Packed()
 for(const [start,count,d] of [[-36,11,0],[293,5,-1],[584,6,0],[881,5,-1],[1065,5,1],[1278,4,-1],[1426,6,1],[1633,5,-1],[1768,6,1],[2030,7,1],[2134,4,0],[2578,6,1]]){
   for(let j=0;j<count;j++)for(const side of sides)if(!d||side===d){
     const s=start+10.62*j,u=11.12*side,m=mount(s),base=frame(s).bank*u
     tube(m(u,base+.06),m(u,base+7.65),.061,mid,.68,.047)
     tube(m(u,base+7.58),m(u+1.49*side,base+7.58,.263),.046,steel,.84)
     box(m,u,base+7.68,0,.13,.148,.13,fire,.37)
     const t=art.tiles['flag'+(j%2)]
     const v=(x,y)=>m(u+1.44*side*x,base+7.51-y*5.07-.49*x**7,.26*x+.14*sin(x*5.6+y+j)*x)
     for(let k=0;k<7;k++)for(let row=0;row<6;row++){
       const l=side>0?k/7:(k+1)/7,r=side>0?(k+1)/7:k/7,b=(row+1)/6,h=row/6
       let uv=x=>t[0]+(t[2]-t[0])*(side===1?x:1-x)
       fabric.quad(v(l,b),v(r,b),v(r,h),v(l,h),white,0,[uv(l),t[3]+(t[1]-t[3])*b,uv(r),t[3]+(t[1]-t[3])*h])
       flagSites.push(l,r,r,l)
     }
   }
 }
 const wind={value:0}
 const cloth=labels.clone()
 const wave=sh=>{
   sh.uniforms.gust=wind
   sh.vertexShader='attribute float freeEdge;uniform float gust;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float w=sin(position.x*.23+position.z*.33-3.8*gust+position.y*.87+4.9*freeEdge);
     transformed.xz+=vec2(.154,-.149)*w*freeEdge;
   `)
 }
 // The pennants are double-printed. The back face uses the opposite edge of the same atlas cell.
 cloth.onBeforeCompile=sh=>{
   wave(sh)
   sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
     vec2 clothCoord=vMapUv;
     if(!gl_FrontFacing)clothCoord.x=(floor(8.*clothCoord.x)*2.+1.)*.125-clothCoord.x;
     vec4 fabricInk=texture2D(map,clothCoord);
     diffuseColor*=fabricInk;
   `).replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=fabricInk.rgb;')
 }
 const flags=fabric.mesh(scene,cloth,'Riviera • flags')
 flags.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 flags.customDepthMaterial.onBeforeCompile=wave
 flags.geometry.setAttribute('freeEdge',new T.Float32BufferAttribute(flagSites,1))
 for(let s=12;s<L-10;s+=34.5){
   if(isBridge(s)||s>=1440&&s<1680)continue
   const town=s>930&&s<1730||s<=116||s>2600
   for(const d of sides){
     // The longest boosted edge launches run well beyond the center-line landing zone.
     if((!town&&d===-1)||(d===1&&s>=1680&&s<1790)||(d===-1&&s>860&&s<981))continue
     const u=11.34*d,m=mount(s),b=frame(s).bank*u
     tube(m(u,b+.09),m(u,b+8.94),.139,dark,.81,.084,8)
     tube(m(u,b+.22),m(u,b+1.136),.191,mid,.69,.149,8)
     tube(m(u,b+8.84),m(u-d*.49,b+9.26),.091,dark,.78)
     tube(m(u-d*.49,b+9.26),m(u-2.7*d,b+9.79),.087,mid,.81)
     tube(m(u,b+7.52),m(u-1.85*d,b+9.59),.052,dark,.84)
     const x=u-2.81*d,y=b+9.804
     box(m,x,y,0,1.393,.167,.445,dark,.66)
     box(m,x,y-.096,0,1.073,.072,.362,0xfff2cf,1.68)
     box(m,x+.65*d,y,0,.124,.168,.408,mid,.56)
   }
 }
 signs.mesh(scene,labels,'Riviera • timing and signage')
 world.mesh(scene,finishMat,'Riviera • trusses, lamps and cables')
 function update(cam,hero,t=0){
   wind.value=t
   deck.update(hero?.s??0)
   for(let k=0;k<stream.length;k++){
     const mesh=stream[k],sphere=mesh.geometry.boundingSphere
     mesh.visible=cam.position.distanceToSquared(sphere.center)<(sphere.radius+(opts.low?242:opts.capture?615:441))**2
   }
 }
 return {update,reflect:deck.reflect}
}
