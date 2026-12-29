// Capo Azzurro • terrain, port and islands
import * as T from 'three'
import {L,frame,point} from './course.mjs'
const {sin,cos,abs,pow,min,max,sqrt,round,floor,exp,PI,hypot}=Math
const TAU=2*PI, sat=x=>min(1,max(0,x)), mix=(a,b,t)=>a+(b-a)*t,
 sm=(a,b,x)=>{let t=sat((x-a)/(b-a));return t*t*(3-2*t)},
 band=(x,a,b,c,d)=>sm(a,b,x)*(1-sm(c,d,x))
const V=T.Vector3, C=T.Color, sun=new V(-.45,.62,-.6).normalize()
function seeded(n){return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}
function hash(x,z){let n=Math.imul(31217,x)^Math.imul(145507,z);n=Math.imul(n^(n>>>15),1597334677);return ((n^(n>>>16))>>>0)/4294967296}
function noise(x,z){let k=floor(x),j=floor(z),f=sm(0,1,x-k),g=sm(0,1,z-j)
 return mix(mix(hash(k,j),hash(k+1,j),f),mix(hash(k,j+1),hash(k+1,j+1),f),g)-.5}
function obj(scene,geometry,mat,cast=false,receive=true){
 let m=new T.Mesh(geometry,mat);m.castShadow=cast;m.receiveShadow=receive;scene.add(m);return m
}
function data(bytes,size){
 const t=new T.DataTexture(bytes,size,size)
 t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;return t
}
const vec=(x,y,z)=>new V(x,y,z)
function weather(scene,clock,tex,shore,opts){
 const fog=0xbcd5df
 scene.fog=new T.FogExp2(fog,.00164)
 tex.clear.mapping=T.EquirectangularReflectionMapping
 scene.environment=tex.clear;scene.environmentIntensity=.66
 scene.environmentRotation.y=-2.85
 const rng=seeded(129)
 // Opposing long swells and fine capillary waves, pre-filtered as slopes.
 let a=new Float32Array(256*256),b=new Uint8Array(4*a.length),lut=new Float32Array(256)
 for(let i=0;i<256;i++)lut[i]=sin(i*TAU/256)
 for(let k=0;k<83;k++){
  let dir=rng()*2.35-.68,f=2+53*rng()**2,dx=round(f*cos(dir)),dz=round(f*sin(dir)),w=f**-1.27,m=rng()*256|0
  for(let j=0;j<256;j++){let q=m+j*dz;for(let i=0;i<256;i++,q+=dx)a[j*256+i]+=lut[q&255]*w}
 }
 for(let i=0;i<a.length;i++){
  b[4*i]=255*sat(.5+1.67*(a[(i&65280)|((i+1)&255)]-a[(i&65280)|((i-1)&255)]))
  b[4*i+1]=255*sat(.5+1.67*(a[(i+256)&65535]-a[(i-256)&65535]))
  b[4*i+2]=255*sat(.5+a[i]*.49);b[4*i+3]=255*rng()
 }
 let u={light:{value:sun},clock,chart:{value:shore.map},domain:{value:shore.bounds},waves:{value:data(b,256)},clouds:{value:tex.horizon},haze:{value:new C(fog)}}
 const atmospheric=`
 uniform vec3 light,haze;
 uniform float clock;
 uniform sampler2D waves,clouds;
 float field(vec2 p){
   vec2 q=floor(p),g=fract(p);
   return texture2D(waves,(q+.5+g*g*(3.-2.*g))/256.,-7.).a;
 }
 vec3 air(vec3 ray){
   float alt=max(.0,ray.y);
   vec2 uv=vec2(atan(ray.z,ray.x)/6.283185+.954, .5+asin(clamp(alt,-.999,.999))*.31830988);
   vec3 c=texture2D(clouds,vec2(uv.x,min(.99,.5+(uv.y-.5)*1.37))).rgb*vec3(.66,.97,1.26);
   float s=max(0.,dot(light,ray));
   vec2 p=ray.xz/(alt+.073)*2.08+vec2(clock*.011,.0);
   float f=field(p)*.44+.25*field(p*2.1)+.17*field(p*4.1)+.09*field(p*9.)+.05*field(p*16.);
   float cloud=smoothstep(.562,.732,f)*smoothstep(.019,.129,alt);
   c=mix(c,vec3(1.18,1.11,1.01)*(.78+f*.46),cloud*.87);
   c=mix(haze*1.06,c,smoothstep(.0,.175,alt));
   return c+vec3(1.,.77,.46)*(.39*pow(s,12.)+1.4*pow(s,61.)+6.*pow(s,1900.)+16.*pow(s,29000.));
 }`
 const tail=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`
 const sky=obj(scene,new T.SphereGeometry(5,36,20),new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,vertexShader:`
 varying vec3 d;
 void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*d,1.);gl_Position.z=gl_Position.w;}`,
 fragmentShader:atmospheric+`
 varying vec3 d;
 void main(){gl_FragColor=vec4(air(normalize(d)),1.);`+tail}),false,false)
 sky.frustumCulled=false;sky.renderOrder=-10
 const sea=new T.PlaneGeometry(2,2,156,156),pos=sea.attributes.position
 const radial=x=>x*(68+x*x*344+x**8*3500)
 for(let i=0;i<pos.count;i++)pos.setXYZ(i,radial(pos.getX(i)),0,-radial(pos.getY(i)))
 const water=obj(scene,sea,new T.ShaderMaterial({uniforms:u,vertexShader:`
 uniform float clock;
 varying vec3 w;
 void main(){
 vec2 p=position.xz+cameraPosition.xz;
 float y=.158*sin(p.x*.294+.57*p.y+clock*1.87)+.087*sin(p.x*.932-.29*p.y+clock*2.4)+.04*sin(p.y*1.33-p.x*1.6+clock*2.5);
 w=vec3(p.x,y*(1.-smoothstep(85.,211.,length(position.xz))),p.y);
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 gl_Position.z=min(gl_Position.z,gl_Position.w*.999999);
 }`,fragmentShader:atmospheric+`
 uniform vec3 domain;
 uniform sampler2D chart;
 varying vec3 w;
 void main(){
 vec3 D=w-cameraPosition;
 float dist=length(D);
 vec3 ray=D/dist;
 vec2 p=w.xz;
 vec3 swell=texture2D(waves,p*.0083+clock*vec2(.004,.012)).xyz-.5;
 vec3 ripple=texture2D(waves,p.yx*.025+clock*vec2(-.036,.009)).xyz-.5;
 vec3 chop=texture2D(waves,p*.19+clock*vec2(.025,.106)).xyz-.5;
 vec2 cap=texture2D(waves,p.yx*1.02-clock*vec2(-.26,.197)).rg-.5;
 vec2 dv=swell.xy*.32+ripple.xy*.26+chop.xy*.23+cap*.18;
 vec3 n=normalize(vec3(dv.x,1.,dv.y));
 vec3 refl=reflect(ray,n);
 float F=.027+.52*pow(1.-max(.0,dot(n,-ray)),4.42);
 vec2 charts=(p-domain.xy)/domain.z;
 vec4 bath=texture2D(chart,charts+dv*.004);
 float sh=bath.r;
 float tall=bath.b;
 vec3 deep=mix(vec3(.001,.096,.128),vec3(.006,.242,.27),.36+.42*swell.z+.36*ripple.z);
 deep=mix(deep,vec3(.013,.553,.493),sh*.82);
 vec3 body=deep*(.85+.41*(dv.x+dv.y))*(1.-.69*bath.g);
 vec3 reflected=mix(vec3(.24,.48,.74),haze,1.-smoothstep(.0,.43,refl.y));
 vec3 col=mix(body,reflected,F);
 float s=max(0.,dot(light,refl));
 col+=vec3(1.,.83,.54)*(23.*pow(s,1580.)+1.43*pow(s,235.)+.17*pow(s,31.));
 float surge=.71+.061*sin(clock*1.99+sh*36.)+.37*swell.z+.24*ripple.x+.25*chop.z;
 float foam=bath.a*(.41+.7*chop.z)+(1.-smoothstep(.0,.04,abs(sh-surge)))*.55+smoothstep(.67,.9,sh)*(.52+ripple.y*.52+chop.y*.52);
 col=mix(col,vec3(.84,1.,1.),clamp(foam,0.,.92));
 col=mix(haze*1.05,col,exp(-.00000149*dist*dist));
 gl_FragColor=vec4(col,1.);`+tail}),false,false)
 water.frustumCulled=false;water.renderOrder=6
}
// Signed distance to the course in metres, plus a raster used by the surf shader.
// Terrain and vegetation read the same sampled surface under the road shoulders.
function island(scene,t,low){
 const N=512
 let samples=[],xmin=1e6,xmax=-1e6,zmin=1e6,zmax=-1e6
 for(let s=0;s<L;s+=2.2){
   let a=frame(s);samples.push({...a,f:s/L})
   xmin=min(xmin,a.x);xmax=max(xmax,a.x);zmin=min(zmin,a.z);zmax=max(zmax,a.z)
 }
 const res=max(1.98,(max(xmax-xmin,zmax-zmin)+237)/N),x0=(xmax+xmin-N*res)*.5,z0=(zmax+zmin-N*res)*.5
 const count=N*N,near=new Uint16Array(count),dist=new Float32Array(count).fill(1e9),height=new Float32Array(count),signed=new Float32Array(count),weights=new Float32Array(count)
 let R=Math.ceil(196/res)
 for(let k=0;k<samples.length;k++){
   let b=samples[k],px=(b.x-x0)/res,pz=(b.z-z0)/res
   for(let j=max(0,floor(pz-R));j<min(N,pz+R);j++){
    let q=(j-pz)**2,lo=max(0,floor(px-R)),hi=min(N,px+R)
    for(let i=lo;i<hi;i++){
     let d=q+(i-px)**2,idx=i+N*j
     if(d<dist[idx]){dist[idx]=d;near[idx]=k}
    }
   }
 }
 let ch=new Uint8Array(count*4),ix=[],pos=new Float32Array(count*3),shade=new Float32Array(count*3)
 const town=f=>max(band(f,.397,.433,.578,.628),band(f,.713,.753,.862,.869),band(f,.88,.92,1,1.01),1-sm(.018,.051,f))
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  let id=i+j*N,x=x0+i*res,z=z0+j*res
  if(dist[id]>1e8){
   for(let k=0;k<samples.length;k+=9){
    let b=samples[k],d=((x-b.x)**2+(z-b.z)**2)/(res*res)
    if(d<dist[id]){dist[id]=d;near[id]=k}
   }
  }
  let b=samples[near[id]],d=sqrt(dist[id])*res,dot=(z-b.z)*b.dx-(x-b.x)*b.dz,u=dot<0?-d:d
  let f=b.f,city=town(f),rim=1-city
  let bay=band(f,.786,.819,.968,.993),rift=band(f,.174,.208,.309,.351)
  let edge=max(bay,rift),q=noise(.025*x,.025*z),ridge=noise(.067*x,.067*z),grain=noise(.19*x,.19*z)
  let detail=q*21+ridge*11+grain*5
  let shore=-(17+city*14+rim*15+detail*.87)+bay*(150+q*18)+rift*(134+q*34)
  let side=sm(12.4,24+5*q,u),outer=sm(10,22,-u),deep=sm(35,136,u)
  let plateau=42+41*noise(x*.007,z*.007)+52*noise(x*.021,z*.021)+9*ridge+2*grain
  let mt=sm(.08,.51,noise(x*.006+37,z*.007)+.12)
  plateau+=mt*87
  let steep=sm(.25,.67,.49+noise(x*.013+52,z*.013))*.75+.25
  let y=b.y-1.25+min(11,max(-11,u))*b.bank
  y+=side*((1.2+2*q)*city+rim*(detail+steep*(26+sm(16,68,u)*46)))
  y+=outer*(min(1.3,detail*.65)-.34*max(0,d-13))
  y=mix(y,plateau,deep*(1-.65*city))
  let fall=sm(0,city*14+19+rift*32+q*13,u-shore)
  y=mix(-9-min(29,max(0,shore-u)*.53),y,fall)
  y=mix(y,11.4+15*q+9*ridge,rift*sm(79,106,u)*(1.-sm(152,234,u))*.88)
  if(edge>.01)y=mix(y,min(y,-8.),sm(.24,.45,edge)*(1.-sm(45,97,u)))
  y=min(y,min(min(i,j),min(N-i-1,N-j-1))*3.-19)
  signed[id]=u;weights[id]=city;height[id]=y
  pos[3*id]=x;pos[3*id+1]=y;pos[3*id+2]=z
  ch[id*4]=255*sm(-19.,4.,y)
  ch[id*4+1]=255*sm(-12.,10.,y)
 }
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   let h=i+N*j,y=height[h]
   if(i>0&&j>0&&max(y,height[h-1],height[h-N],height[h-N-1])>-1)ix.push(h-N-1,h-1,h,h-N-1,h,h-N)
   let occl=0
   if(i>7&&j>7&&i<N-7&&j<N-7){
    for(let k of [1,-1,N,-N])occl+=sat((height[h+3*k]-y)/9)*.13+sat((height[h+7*k]-y)/21)*.11
    if(y<2){
      for(let k=2;k<32;k+=3){
       let at=h-N*k-round(.75*k)
       if(at<0)break
       if(height[at]>res*k*1.02){ch[4*h+1]=190;break}
      }
    }
   }
   let f=1.-occl
   shade.set([f,f,f],h*3)
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(shade,3));g.setIndex(ix);g.computeVertexNormals()
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.95})
 m.onBeforeCompile=s=>{
   for(let nm of ['ledge','relief','face','pines','moss'])s.uniforms[nm]={value:t[nm]}
   s.vertexShader='varying vec3 wp,wn;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wp=position;wn=normal;')
   s.fragmentShader=`
   varying vec3 wp,wn;
   uniform sampler2D ledge,relief,face,pines,moss;
   `+s.fragmentShader.replace('#include <map_fragment>',`
    vec3 W=normalize(wn);
    vec3 a=abs(W);a*=a;a*=a;
    a/=max(.001,a.x+a.y+a.z);
    vec2 p=wp.xz;
    vec2 q=vec2(wp.z,wp.y+wp.z*.13);
    vec2 r=vec2(wp.x,wp.y-wp.x*.237);
    vec3 bark=texture2D(ledge,q*.062).rgb*a.x+texture2D(ledge,r*.069).rgb*a.z+texture2D(ledge,p*.071).rgb*a.y;
    vec3 noise=texture2D(face,q*.208).rgb*a.x+texture2D(face,r*.161).rgb*a.z+texture2D(face,p*.153).rgb*a.y;
    vec3 patina=texture2D(moss,(r+q*vec2(.8,.08))*.027).rgb;
    vec3 vary=texture2D(face,(r+q*vec2(.6,.1))*.019).rgb;
    vec3 rock=mix(bark*vec3(1.07,1.37,1.63),patina*vec3(.82,.87,1.18),.38)*(.60+noise*1.27);
    rock*=.49+1.93*vary.r;
    rock*=vec3(1.06,1.09,1.17);
    rock=mix(rock,patina*.53,smoothstep(.21,.49,patina.g*1.4));
    vec3 lichen=texture2D(moss,p*.036).rgb;
    vec3 leaves=texture2D(pines,p*.047).rgb;
    float green=smoothstep(.28,.83,W.y+lichen.x*.93-.12);
    float splash=smoothstep(.13,2.24,wp.y+noise.r*1.5);
    vec3 cliff=mix(rock,(.32*lichen+.85*leaves)*vec3(.47,.65,.39),green*smoothstep(1.3,4.1,wp.y));
    cliff=mix(cliff*vec3(.16,.27,.37),cliff,splash);
    diffuseColor.rgb=cliff;
   `).replace('#include <normal_fragment_maps>',`
    vec2 n1=texture2D(relief,q*.062).xy-.5,n2=texture2D(relief,r*.069).xy-.5;
    vec3 bump=vec3(n2.x*a.z,n1.y*a.x+n2.y*a.z,n1.x*a.x);
    normal=normalize(normal+mat3(viewMatrix)*bump*1.58);
   `)
 }
 obj(scene,g,m,true,true)
 const map=data(ch,N);map.wrapS=map.wrapT=T.ClampToEdgeWrapping
 function id(x,z){return max(0,min(N-1,round((x-x0)/res)))+max(0,min(N-1,round((z-z0)/res)))*N}
 function level(x,z){
  let a=max(0,min(N-1.01,(x-x0)/res)),b=max(0,min(N-1.01,(z-z0)/res))
  let i=floor(a)+floor(b)*N
  return mix(mix(height[i],height[i+1],a%1),mix(height[i+N],height[i+N+1],a%1),b%1)
 }
 return {map,bounds:vec(x0-res*.5,z0-res*.5,N*res),height:level,dist:(x,z)=>signed[id(x,z)],f:(x,z)=>samples[near[id(x,z)]].f,urban:(x,z)=>weights[id(x,z)],xmin,xmax,zmin,zmax}
}
export async function createWorld(scene,opts={}){
 const loader=new T.TextureLoader(),clock={value:0},tex={}
 await Promise.all('orchard trunk cement ledge relief pines moss face horizon clear facet001 facet006 facet019A facet024A'.split(' ').map(async n=>{
  const m=tex[n]=await loader.loadAsync(new URL('./scenery/'+n+'.webp',import.meta.url).href)
  if(n!=='relief')m.colorSpace=T.SRGBColorSpace
  m.wrapS=m.wrapT=T.RepeatWrapping;m.anisotropy=opts.low?2:4
 }))
 let land=island(scene,tex,opts.low)
 weather(scene,clock,tex,land,opts)
 let props=typeof coast==='function'?coast(scene,tex,land,clock,opts):null
 return {update(cam,hero,time){clock.value=time||0;props?.(cam)}}
}
function coast(scene,t,land,clock,{low,capture}){
 let rnd=seeded(4773),r=(x=0,y=1)=>x+rnd()*(y-x),pick=a=>a[rnd()*a.length|0]
 const unit=new T.BoxGeometry(1,1,1),tube=new T.CylinderGeometry(.81,1,1,7,1,false)
 const coat=p=>new T.MeshStandardMaterial(p),plain=coat({roughness:.84}),steel=coat({roughness:.33,metalness:.55}),window=coat({roughness:.15,metalness:.49}),bark=coat({map:t.trunk}),cement=coat({roughness:.88,map:t.cement})
 const axis=new V(0,1,0),dummy=new T.Object3D(),instances=new Map(),thin=[],all=[]
 function place(g,m,x,y,z,w,h,d,color=0xffffff,yaw=0,pitch=0,roll=0,detail=0,quat){
  let cx=detail?floor(x/180):0,cz=detail?floor(z/180):0
  let id=g.id+'_'+m.id+'_'+detail+'_'+cx+'_'+cz
  if(!instances.has(id))instances.set(id,{g,m,a:[],detail})
  dummy.position.set(x,y,z);dummy.rotation.set(pitch,yaw,roll,'YXZ');dummy.scale.set(w,h,d)
  if(quat)dummy.quaternion.copy(quat)
  dummy.updateMatrix()
  instances.get(id).a.push([dummy.matrix.clone(),new C(color)])
 }
 function box(x,y,z,w,h,d,c,a=0,m=plain,detail=0){
  place(unit,m,x,y,z,w,h,d,c,a,0,0,detail)
 }
 function rod(x,y,z,w,h,d,radius,c,m=steel,detail=0){
   let a=new V(w-x,h-y,d-z),q=new T.Quaternion().setFromUnitVectors(axis,a.clone().normalize())
   place(tube,m,(x+w)*.5,(y+h)*.5,(z+d)*.5,radius,a.length(),radius,c,0,0,0,detail,q)
 }
 let ground=land.height,dist=land.dist
 // Glass towers and terraced homes. Facades have metric UV repeats independent
 // of footprint and floor count. The crown lights remain behind the fins.
 let fmat=['facet001','facet006','facet019A','facet024A'].map((name,k)=>{
  let m=coat({map:t[name],roughness:k<2?.245:.395,metalness:k<2?.26:.13,vertexColors:true})
  m.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 pt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npt=position;')
   s.fragmentShader='varying vec3 pt;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec3 eye=normalize(pt-cameraPosition);
   vec3 outRay=reflect(eye,normalize(cross(dFdx(pt),dFdy(pt))));
   vec2 bay=floor(vMapUv*vec2(13.,8.));
   float blind=fract(52.982*fract(dot(bay+floor(pt.xz/19.),vec2(.0671,.005837))));
   float glint=pow(max(.0,dot(outRay,vec3(-.467,.637,-.618))),42.);
   float side=smoothstep(-.49,.43,outRay.y);
   diffuseColor.rgb*=.81+.38*blind;
   diffuseColor.rgb+=smoothstep(.08,.35,diffuseColor.g)*.044*blind;
   diffuseColor.rgb+=${k<2?'1.':'0.30'}*(mix(vec3(.009,.020,.025),vec3(.08,.17,.27),side)*(.62+blind*.59)+vec3(1.,.77,.55)*glint*.77);
   diffuseColor.rgb*=mix(.64,1.,smoothstep(6.,32.,pt.y));
   `)
  }
  return {m,p:[],u:[],c:[],idx:[]}
 })
 function screen(k,x0,z0,x1,z1,h0,h1,tint,seed){
  let f=fmat[k],i=f.p.length/3,a=hypot(x1-x0,z1-z0)/[19,24,13.5,19][k],b=(h1-h0)/[17,26,13,22][k],v=new C(tint)
  f.p.push(x0,h0,z0,x1,h0,z1,x1,h1,z1,x0,h1,z0)
  f.u.push(seed,0,a+seed,0,a+seed,b,seed,b)
  for(let n=0;n<4;n++)f.c.push(v.r,v.g,v.b)
  f.idx.push(i,i+1,i+2,i,i+2,i+3)
 }
 const lots=[],keys=new Map()
 function occupied(x,z,radius){
  let i=floor(x/64),j=floor(z/64)
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   let l=keys.get(1e3*a+b)
   if(l&&l.some(q=>(x-q.x)**2+(z-q.z)**2<(q.r+radius)**2))return true
  }return false
 }
 function reserve(x,z,rad){
  let id=floor(x/64)*1e3+floor(z/64);if(!keys.has(id))keys.set(id,[])
  let d={x,z,r:rad};keys.get(id).push(d);lots.push(d)
 }
 function tower(x,z,y,w,d,H,yaw,kind=0,zone='core'){
  let radial=kind===2, hotel=kind===1,villa=kind===3,marker=kind===4
  let ivory=pick([0xd3c8b5,0xd8cdc3,0xe9dfce,0xe3e1d6,0xc7b6a4])
  let rim=pick([0x6a787b,0xa5a8a4,0x90887b,0xe4d7c3]),tint=pick([0xa5bfd0,0xb4dfff,0xffeac7,0xb6cfe5,0xe0f1f5])
  let k=hotel?pick([1,2,3]):pick([0,0,1,2,3]),S=sin(yaw),B=cos(yaw),U=(a,b)=>x+B*a+S*b,D=(a,b)=>z-S*a+B*b
  const fit=(a,b,j,w,h,d,c,m=plain,det=0)=>box(U(a,b),j,D(a,b),w,h,d,c,yaw,m,det)
  const base=y+1.45
  let baseDepth=y+5
  fit(0,0,base-baseDepth*.5,w+1.4,baseDepth,d+1.4,0xc6c8bc,cement)
  fit(0,0,base,w+1.93,.46,d+1.93,ivory)
  let floors=max(2,round(H/3.48)),roof=base+floors*3.48
  if(villa){
   let stucco=pick([0xfff4d7,0xffe5cd,0xffcfad,0xf2e8cb,0xf8d6c7,0xbecbc1])
   fit(0,0,(roof+base)*.5,w,roof-base,d,stucco)
   let terra=pick([0x9d5034,0xb87047,0x85a2a6,0xb05b39,0xba8965])
   for(let s of [-1,1])place(unit,plain,U(0,s*d*.255),roof+.49,D(0,s*d*.255),w+.67,.32,d*.575+.2,terra,yaw,.27*s)
   fit(w*.3,.2,roof+.92,.93,2.5,.85,ivory)
   for(let q=0;q<floors;q++){
    let level=base+1.89+3.48*q
    for(let side of [-1,1]){
     for(let e of [-1,1])fit(w*side*.503,e*d*.227,level,.13,1.85,d*.22,0x405452,window)
     fit(w*side*.503,0,level-.99,.55,.19,d+.14,0xece2cf)
     if(q>0){
       fit(.001,side*(d*.5+.61),level-1.46,w+.29,.23,1.39,0xd2ccc4)
       fit(.001,side*(d*.5+1.22),level-.96,w+.27,.63,.091,0x586664,window)
     }
    }
    for(let side of [-1,1])for(let j=-1;j<=1;j++){
     fit(j*w*.3,side*d*.504,level,w*.16,1.78,.17,0x243839,window)
     fit(j*w*.3,side*d*.504,level-.97,w*.21,.16,.53,0xe9dcca)
     fit(j*w*.3,side*d*.504,level+.97,w*.22,.19,.46,0xc39165)
     if(side>0&&j===0)fit(0,side*d*.55,level+.85,w*.32,.16,d*.183,0x946043)
    }
   }
   return
  }
  let tiers=(!hotel&&!radial&&H>53)?1+floor(rnd()*3):1
  let verts=radial?22:4
  for(let j=0;j<tiers;j++){
   let frac=j/tiers
   let lo=base+(roof-base)*(j===0?0:.34+frac*.66),hi=base+(roof-base)*(.34+.66*(j+1)/tiers)
   let w1=w*(1-j*.132),d1=d*(1-j*.095)
   let corners=radial?Array.from({length:verts},(_,i)=>[w1*.5*cos(-i*TAU/verts),d1*.5*sin(-i*TAU/verts)]):[[-w1*.5,d1*.5],[w1*.5,d1*.5],[w1*.5,-d1*.5],[-w1*.5,-d1*.5]]
   for(let i=0;i<verts;i++){
    let [a,b]=corners[i],[c,e]=corners[(i+1)%verts]
    screen(k,U(a,b),D(a,b),U(c,e),D(c,e),lo,hi,tint,radial?i*.25:floor(rnd()*3)*.25)
    if(!radial){
     fit(a,b,(hi+lo)*.5,.55,hi-lo,.54,hotel?ivory:rim)
     if(marker||hotel)fit(a*.58+c*.42,b*.58+e*.42,(hi+lo)*.5,1.1,hi-lo,1.1,ivory)
    }
   }
   let color=hotel?ivory:rim
   function stripe(at,h,reach,shade){
    if(radial)place(drum,plain,x,at,z,w1*.5+reach,h,d1*.5+reach,shade,yaw)
    else fit(0,0,at,w1+reach,h,d1+reach,shade)
   }
   stripe(hi,.81,.74,color)
   for(let n=lo+3.48*(hotel?1:radial?3:6);n<hi-.65;n+=3.48*(hotel?1:radial?3:6)){
    stripe(n,.24,hotel?1.24:.48,color)
    if(hotel){
     for(let a of [-1,1]){
      fit(0,a*(d1*.5+.59),n+.55,w1+1.24,.83,.085,0x466475,window,1)
      fit(0,a*(d1*.5+.59),n+1.,w1+1.24,.09,.085,0xaaa798,steel,1)
     }
    }
   }
   if(j===tiers-1){
    let boxH=marker?13:2.2+rnd()*2
    fit(0,0,hi+.5*boxH,w1*.49,boxH,d1*.51,0x4a5a60,steel)
    fit(0,0,hi+boxH,w1*.52,.4,d1*.55,ivory)
    fit(w*.27,0,hi+.92,w*.15,1.8,d*.35,0x99968b)
    if(marker||rnd()<.24)rod(x,hi,z,x,hi+boxH+H*.114,z,.22,0xb3bcb9)
   }
  }
 }
 const drum=new T.CylinderGeometry(1,1,1,22)
 function site(x,z,w,d,h,yaw,k,external=false){
   let rad=.51*hypot(w+1,d+1),u=dist(x,z)
   if(!external&&abs(u)<rad+14)return false
   if(occupied(x,z,rad*.88))return false
   if(!external&&k===3&&dist(x,z)>64&&ground(x,z)>85)return false
   let y=external?2.6:ground(x,z)
   if(y<1)return false
   if(!external){
    let a=ground(x+w*.43,z),b=ground(x-w*.43,z),c=ground(x,z+d*.43),e=ground(x,z-d*.43)
    if(max(a,b,c,e)-min(a,b,c,e)>(k===3?4.5:6))return false
    y=max(y,(max(a,b,c,e)+y)*.5)-.32
   }
   reserve(x,z,rad*.88)
   if(external)box(x,-1.17,z,w+6.8,7.38,d+6.8,0x6c6860,yaw,cement)
   tower(x,z,y,w,d,h,yaw,k)
   return true
 }
 // Breakwater arms and a crescent of stepped high-rises west of the harbor.
 for(let j=0;j<5;j++){
  let cx=-47-45*j,z=94+22*j,ang=.25+.11*j
  box(cx,-2.5,z,98,8.64,188,0x655e50,ang,cement)
  box(cx,1.68,z,98.28,.85,188.35,0xbfb4a5,ang)
  for(let i=0;i<6;i++) {
   let x=cx+sin(ang)*(i-2.5)*26,Z=z+cos(ang)*(i-2.5)*26
   let H=(1.15-.135*j)*r(43,140)
   site(x,Z,r(17,24),r(16,23),H,ang,pick([0,0,1,2,4]),true)
  }
 }
 for(let j=0;j<6;j++) for(let s=5+rnd()*21;s<L;){
  let f=s/L
  let downtown=band(f,.692,.768,.969,1.025)+1-sm(.013,.058,f)
  let resort=band(f,.374,.437,.575,.68)
  let span=j===0?29:29+j*29+r(-6,7)
  let a=point(s,span),k=frame(s),urban=land.urban(a.x,a.z),y=ground(a.x,a.z)
  let style=downtown>.38&&j>0?pick([0,0,2,4]):resort>.4||urban>.41?1:3
  let W=style===3?r(7,12):r(15,24),D=style===3?r(6.5,10):r(13,21)
  if(style!==3||rnd()<.49)site(a.x,a.z,W,D,style===3?r(4,10):style===1?r(13,37):r(39,138),Math.atan2(-k.dz,k.dx)+r(-.16,.16),style)
  s+=W+r(6,14)
 }
 for(let j=0;j<680;j++){
  let x=r(65,654),z=r(-122,49),scale=r(15,28)
  if(ground(x,z)<58)site(x,z,scale,.83*scale,r(42,118),r(-.3,.3),pick([0,1,2,4]))
 }
 for(let b of fmat){
  if(!b.idx.length)continue
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.u,2));g.setAttribute('color',new T.Float32BufferAttribute(b.c,3))
  g.setIndex(b.idx);g.computeVertexNormals();obj(scene,g,b.m,true)
 }
 if(typeof trees==='function')trees({scene,t,clock,land,low,ground,dist,occupied,box,rod,place,bark,plain,steel,unit,tube})
 if(typeof harbor==='function')harbor({scene,t,clock,land,low,ground,dist,occupied,box,rod,place,plain,steel,window,unit,tube,cement})
 for(let {g,m,a,detail} of instances.values()){
  let o=new T.InstancedMesh(g,m,a.length)
  for(let i=0;i<a.length;i++){o.setMatrixAt(i,a[i][0]);o.setColorAt(i,a[i][1])}
  o.castShadow=o.receiveShadow=true
  scene.add(o)
  if(detail){o.computeBoundingSphere();thin.push(o)}
 }
 return cam=>{
  for(let m of thin)m.visible=cam.position.distanceTo(m.boundingSphere.center)-m.boundingSphere.radius<(low?103:205)
 }
}
function trees({scene,t,clock,land,low,ground,dist,occupied,box,rod,place,bark,plain,steel,unit,tube}){
 const rand=seeded(732541),r=(a,b)=>mix(a,b,rand()),pick=a=>a[(a.length*rand())|0]
 let mat=new T.MeshLambertMaterial({side:T.DoubleSide,map:t.orchard,alphaTest:.31,vertexColors:true,emissive:0x050806})
 mat.onBeforeCompile=s=>{
  s.uniforms.clock=clock
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight = diffuseColor.rgb * (.64 + .47 * clamp(dot(normal, mat3(viewMatrix)*vec3(-.45,.62,-.6)),0.,1.)) + .69*outgoingLight;
   outgoingLight += vec3(.018,.026,.012);
   #include <opaque_fragment>`)
  s.vertexShader='uniform float clock;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec3 root=instanceMatrix[3].xyz;
   float wind=sin(clock*2.1+root.x*.51+root.z*.13)+.4*sin(clock*3.27+position.z*7.+root.x);
   transformed+=vec3(.006,.001,.003)*position.y*position.y*wind;`)
 }
 // A canopy built from interlocking, pitched leaf clusters with lit top faces.
 function cluster(k){
  let p=[],n=[],c=[],u=[],ix=[]
  function pt(x,y,z,tx,ty,tile,b,N){
   p.push(x,y,z);u.push((tile%2+.016+.968*tx)*.5,(1-floor(tile/2)+.016+.968*ty)*.5);c.push(b,b,b);n.push(...N)
  }
  function card(x,y,z,a,w,h,pitch,id,brightness){
   let i=p.length/3
   for(let j=0;j<4;j++){
    let v=j>>1,b=j%2,X=(b-.5)*w,Z=sin(pitch)*v*h
    let nn=vec((b-.5)*cos(a),.51+v*.35,sin(a)*(b-.5)).normalize()
    pt(x+X*cos(a)-Z*sin(a),y+v*h*cos(pitch),z+Z*cos(a)+X*sin(a),b,v,id,brightness*(.37+.86*v),[nn.x,nn.y,nn.z])
   }
   ix.push(i,i+1,i+3,i+3,i+2,i)
  }
  if(k===3){
   for(let i=0;i<15;i++){
    let a=i*2.4,h=.98,l=r(.31,.46),b=r(.73,1.24),up=.135+.33*(i/15),curl=r(.15,.293)
    let first=p.length/3
    for(let j=0;j<=6;j++){
     let v=j/6
     for(let t of [-1,1]){
      let w=t*.074
      pt(sin(a)*v*l-w*cos(a),h+v*up-v*v*curl*1.76,cos(a)*v*l+w*sin(a),.5+t*.5,v,3,b*(.47+.84*v),[sin(a)*.48,.88,cos(a)*.48])
     }
     let idx=first+j*2;if(j)ix.push(idx-2,idx-1,idx+1,idx+1,idx,idx-2)
    }
   }
  }else{
   let count=[10,6,4,0,2,3][k]
   for(let j=0;j<count;j++){
    let a=j*2.4
    if(k===0)card(.11*sin(a),r(.32,.48),-.11*cos(a),a,r(.54,.77),r(.48,.71),r(-.54,.03),j%3,r(.67,1.05))
    if(k===1)card(.02*sin(a),r(-.06,.04),-.02*cos(a),a,.27,r(.83,1.11),-.089,j%3,r(.62,.84))
    if(k===2)card(0,0,0,a,.97,r(.76,1.11),-.36,j%3,r(.7,1.3))
    if(k===4)card(0,-.2,0,a,1,1.28,-.08,j%3,.88)
    if(k===5)card(0,.21,0,a,.94,.82,-.18,j%3,.84)
   }
  }
  let g=new T.BufferGeometry()
  for(let [key,val,s] of [['position',p,3],['normal',n,3],['uv',u,2],['color',c,3]])g.setAttribute(key,new T.Float32BufferAttribute(val,s))
  g.setIndex(ix);return g
 }
 const crowns=Array.from({length:6},(_,i)=>cluster(i))
 const palette=[0xfff7ce,0xe9ffdf,0xfffdc0,0xfffad7,0xe9feff,0xf4ffff]
 function tree(x,z,h,k,skip=false){
   let y=ground(x,z),u=dist(x,z)
   if(skip)y=2.13
   else if(y<1||abs(u)<12.1+h*.43||occupied(x,z,h*.23))return
   let a=r(0,TAU),b=r(.88,1.23),color=pick(palette),w=h*b
   // Shorten only overhanging branches beside the crash barrier. The distance
   // samples have a finite cell size, so allow another 1.45 m for the root.
   if(!skip&&abs(u)<24)w=min(w,max(.88,abs(u)-12.91-(k===3?h*.12:h*.095))*(k===3?2.07:1.39))
   if(k===3){
    let bend=r(-.12,.12)*h,ox=x+bend*cos(a),oz=z+bend*sin(a)
    rod(x,y-1.13,z,ox,y+h,oz,h*.0201,0x907255,bark)
    place(crowns[k],mat,ox,y,oz,w,h,w,color,a)
    place(tube,bark,ox,y+.968*h,oz,h*.035,.096*h,h*.035,0x775436)
    return
   }
   if(![1,2,4].includes(k))place(tube,bark,x,y+.261*h-.54,z,.03*h,h*.63+1.28,.031*h,0x86624b)
   place(crowns[k],mat,x,y-(k===1?.64:.22),z,w,h,w,color,a,r(-.08,.08),r(-.09,.09))
   if(k===0){
    for(let j=0;j<3;j++)rod(x,y+.32*h,z,x+sin(a+j*2)*.22*h,y+.63*h,z+cos(a+j*2)*.22*h,h*.014,0x664832,bark)
   }
 }
 // Meadows and wooded upper reaches follow local exposure. Keep the leading
 // ridge visible and reserve flat platforms for hotel gardens and cypresses.
 for(let x=land.xmin-62;x<land.xmax+60;x+=low?6:4.45)for(let z=land.zmin-62;z<land.zmax+62;z+=low?6:4.45){
   let X=x+r(-2.6,2.6),Z=z+r(-2.6,2.6),y=ground(X,Z),d=abs(dist(X,Z))
   if(y<1.7||d<15)continue
   let g=abs(ground(X+2,Z)-ground(X-2,Z))+abs(ground(X,Z+2)-ground(X,Z-2))
   if(g>10.8||noise(.013*X,.013*Z)+noise(.06*X,.06*Z)*.53+.31<rand()*.62-.21)continue
   let neat=land.urban(X,Z)>.35
   let k=d>56?(rand()<.19?1:4):neat?pick([3,1,1,0,2]):pick([0,2,2,1,5])
   tree(X,Z,k===2?r(1.5,4.7):r(4.7,13.5),k)
 }
 for(let s=0;s<L;s+=low?2.5:1.13){
  let f=s/L,city=land.urban(frame(s).x,frame(s).z)
  for(let side of [-1,1]){
   let u=side*r(13.68,18.8),a=point(s,u)
   if(ground(a.x,a.z)<2||rand()<.39)continue
   tree(a.x,a.z,r(.92,2.97),2)
   if(rand()<.21&&side>0){
    let p=point(s+r(-2,2),r(17,23))
    tree(p.x,p.z,r(3.1,7.2),pick([0,1,2]))
   }
  }
 }
 for(let s=2;s<L;s+=r(11.5,21)){
  let f=s/L
  for(let d of [-1,1]){
   let a=point(s+d*1.5,d*r(16.86,19.5))
   if(land.urban(a.x,a.z)>.34){
     if(rand()<.8)tree(a.x,a.z,r(8.2,12.4),3)
   }else if(d===1||rand()<.27)tree(a.x,a.z,r(4.7,9.4),pick([0,0,1,3]))
  }
 }
 for(let j=0;j<11;j++)tree(-20-3.7*j,43+10*j,r(7,14),3,true)
 // Rough limestone shelves, rotated fractures and scrub interrupt the cut face.
 const rockMat=new T.MeshStandardMaterial({map:t.moss,roughness:.9,bumpMap:t.moss,bumpScale:.34})
 const rocks=Array.from({length:4},(_,k)=>{
  const g=new T.IcosahedronGeometry(1,k<2?1:2)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    let x=p.getX(i),z=p.getZ(i),y=p.getY(i)
    let f=1+.25*noise(x*3.+.34*y+k,z*2.77+y*5)
    p.setXYZ(i,x*f+.28*y,y*f+.047*sin(z*17),z*f)
  }g.computeVertexNormals()
  return g
 })
 for(let i=0;i<(low?1130:2370);i++){
   let s=r(0,L),u=rand()<.62?r(16,38):r(-56,-20),p=point(s,u)
   let y=ground(p.x,p.z),f=s/L
   if(y<-.8||land.urban(p.x,p.z)>.73||occupied(p.x,p.z,2.4))continue
   let k=frame(s),w=min(r(.9,6.8),abs(u)-12)
   let d=min(w*.56,abs(u)-12)
   let h=w*r(.44,1.11),a=Math.atan2(-k.dz,k.dx)+r(-.24,.24)
   place(pick(rocks),rockMat,p.x,y-.58*h,p.z,w,h*.77,d*.85,pick([0xb3b5b8,0xccc1b9,0xc9c2bf,0xc9cabe,0xafb5af]),a,r(-.51,.51),r(-.22,.22))
 }
}
function harbor({scene,t,clock,land,low,ground,dist,occupied,box,rod,place,plain,steel,window,unit,tube,cement}){
 const rand=seeded(973264),r=(a,b)=>mix(a,b,rand()),pick=a=>a[floor(rand()*a.length)]
 // Submerged keel, rising bow and broad stern. A narrower version carries
 // the tinted salon and sun deck. All boats are at their moorings.
 function skin(glass){
  const g=new T.BufferGeometry(),p=[],ix=[],uv=[]
  let points=[[.01,.5],[.27,.39],[.42,.24],[.49,.09],[.50,-.25],[.44,-.46],[.34,-.5],[-.34,-.5],[-.44,-.46],[-.50,-.25],[-.49,.09],[-.42,.24],[-.27,.39],[-.01,.5]]
  let n=points.length
  for(let j=0;j<3;j++)for(let i=0;i<n;i++){
   let [x,z]=points[i],a=j*n+i,b=j*n+(i+1)%n,v=glass?1-.122*j:[.6,.88,1][j]
   let rise=glass?0:pow(max(0,z*2),2)*.28
   p.push(x*v,[-.68,.07,1][j]+rise,z*v-.5*(1-v))
   uv.push(i/n,j*.5)
   if(j>0)ix.push(a-n,b-n,a,b-n,b,a)
   if(j===2&&i>=2)ix.push(2*n,a-1,a)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
  return g
 }
 const hull=skin(false),salon=skin(true),paint=new T.MeshStandardMaterial({roughness:.24,metalness:.22,side:T.DoubleSide}),gloss=new T.MeshStandardMaterial({roughness:.16,metalness:.47,side:T.DoubleSide})
 const canvas=new T.MeshStandardMaterial({roughness:.75,side:T.DoubleSide})
 let cloth=new T.BufferGeometry(),tri=[],pts=[]
 for(let i=0;i<=9;i++)for(let j=0;j<=6;j++){
  let k=i*7+j,v=i/9,f=j/6
  pts.push(.16*sin(f*PI)*(1-v),v,.81*f*(1-v))
  if(i&&j)tri.push(k-8,k-7,k,k-8,k,k-1)
 }
 cloth.setAttribute('position',new T.Float32BufferAttribute(pts,3));cloth.setIndex(tri);cloth.computeVertexNormals()
 const dims=land.bounds,data=land.map.image.data
 function shade(x,z,w,d,a){
  let c=cos(a),s=sin(a),D=dims.z/512
  for(let i=-d;i<d;i+=D*.48)for(let j=-w;j<w;j+=D*.48){
   let X=round((x+j*c+i*s-dims.x)/D),Z=round((z-j*s+i*c-dims.y)/D)
   if(X<0||Z<0||Z>=512||X>=512)continue
   let f=(j/w)**2+(i/d)**2,k=(X+512*Z)*4
   data[k+1]=max(data[k+1],220*sat((1-f)*2));data[k+3]=max(data[k+3],237*sat(1.-5*abs(f-.41)))
  }
 }
 function yacht(x,z,a,l,type){
  if(ground(x,z)>-1.45||abs(dist(x,z))<18+l*.5||ground(x+.5*l*sin(a),z+.5*l*cos(a))>-.6||ground(x-.5*l*sin(a),z-.5*l*cos(a))>-.6)return
  let c=cos(a),s=sin(a),white=pick([0xfffbed,0xf7fbff,0xf3f0db]),dark=pick([0x122334,0x384e55,0x274456])
  let h=l*(type===0?.067:.088),w=l*(type===0?.21:.255)
  let X=(u,v)=>x+u*c+v*s,Z=(u,v)=>z+v*c-u*s
  const part=(u,y,v,W,H,D,tint,mat=paint)=>box(X(u,v),y,Z(u,v),W,H,D,tint,a,mat)
  const line=(u,y,v,U,Y,F,width,shade=white)=>rod(X(u,v),y,Z(u,v),X(U,F),Y,Z(U,F),width,shade,steel)
  let color=rand()<.72?white:dark
  place(hull,paint,x,0,z,w,h,l,color,a)
  place(hull,paint,x,h*.092,z,w*1.03,h*.98,l*1.02,white,a)
  place(hull,paint,x,h*.16,z,w*1.04,h*.78,l*1.025,dark,a)
  part(0,h*.81,-.49*l,w*.78,.17,l*.055,0xb78b68)
  shade(x,z,w*.87,l*.8,a)
  if(!type){
   part(0,h*1.18,0,.68*w,h*.45,l*.39,white)
   part(0,h*1.38,0,w*.69,h*.175,l*.38,dark,gloss)
   line(0,h,.054*l,0,l*1.18,.054*l,.092)
   line(0,l*.18,.054*l,0,l*.18,-l*.38,.104)
   line(0,h,.46*l,0,l*1.18,l*.054,.033)
   line(0,h,-.49*l,0,l*1.18,l*.054,.033)
   for(let d of [-1,1])line(d*w*.4,h,0,0,l*1.01,l*.054,.022)
   if(rand()<.4){
    place(cloth,canvas,X(0,l*.043),l*.18,Z(0,l*.043),l*.39,l*.98,-l*.49,pick([0xe7e8e3,0xebe8d2,0xf6f0dc]),a)
    place(cloth,canvas,X(0,l*.062),l*.145,Z(0,l*.062),l*.32,l*.90,l*.44,pick([white,0x124e76,white,0xdf643c]),a)
   }
  }else{
   let n=type===1?2:3
   for(let i=0;i<n;i++){
    let W=w*(.92-.135*i),D=l*(.81-i*.14),H=h*.64,y=h*(1.35+.68*i),v=-l*(.033+.018*i)
    place(salon,gloss,X(0,v),y,Z(0,v),W,.65*H,D,dark,a)
    place(salon,paint,X(0,v),y+.47*H,Z(0,v),W*1.04,.18*H,D*1.02,white,a)
    for(let d of [-1,1]){
     line(d*W*.44,y-.29*H,v-D*.24,d*W*.31,y+.46*H,v-D*.32,W*.036)
     line(d*W*.48,y-.29*H,v+D*.07,d*W*.35,y+.46*H,v-D*.05,W*.024)
    }
   }
   let htop=h*(1.29+.68*n)
   part(0,htop,-l*.18,w*.4,h*.74,l*.19,white)
   line(0,htop,-l*.18,0,htop+l*.13,-l*.14,.15)
   line(-w*.43,htop+1,-l*.17,w*.43,htop+1,-l*.17,.087)
   if(!low)for(let d of [-1,1]){
     line(d*w*.46,h+.64,-l*.38,d*w*.46,h+.64,l*.16,.032)
     for(let i=0;i<7;i++)line(d*w*.46,h,-l*.38+i*l*.09,d*w*.46,h+.64,-l*.38+i*l*.09,.025)
   }
  }
 }
 for(let j=0;j<3;j++){
  let x=127+107*j,z=53+28*j,yaw=1.309
  box(x,.40,z,2.53,1.2,85,0xcdbda8,yaw,cement)
  for(let i=-3;i<=3;i++){
   let u=i*11,x0=x+sin(yaw)*u,z0=z+cos(yaw)*u
   place(tube,plain,x0,.23,z0,.37,3.9,.33,0x5b4e40)
   for(let k of [-1,1]){
    let length=r(14.8,27.9),d=length*.51+2.17
    yacht(x0+k*cos(yaw)*d,z0-k*sin(yaw)*d,k>0?yaw+PI*.5:yaw-PI*.5,length,rand()<.61?0:1)
   }
  }
 }
 // Larger yachts lie off the beach and seaward of the finish spans.
 for(let [a,b] of [[260,411],[627,900],[1110,1640],[2110,2620]])for(let s=a;s<b;s+=r(54,110)){
   let k=frame(s),q=point(s,-r(48,99))
   yacht(q.x,q.z,Math.atan2(k.dx,k.dz)+r(-.77,.77),r(28,56),rand()<.41?0:2)
 }
 land.map.needsUpdate=true
 // Distant, separate landmasses close portions of the horizon. Air perspective
 // softens the ridgelines as they recede from the waterfront.
 const p=[],ix=[],uv=[],colors=[]
 function reef(x,z,w,d,height,k){
  let nx=76,nz=40
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
   let h=p.length/3,u=2*i/nx-1,v=2*j/nz-1,X=x+u*w,Z=z+v*d
   let islands=sat(1.-u*u-v*v)
   let y=-7+height*(islands**.84)*(.63+.47*noise(u*2.6+k,v*3.17)+.29*noise(u*6.13,v*4.22)+.12*noise(u*17,v*18)+.09*noise(u*28,v*26))
   p.push(X,y,Z);uv.push(X*.033,Z*.031)
   let lit=.74+.31*noise(X*.07,Z*.05)
   colors.push(.56*lit,.73*lit,.53*lit)
   if(i*j)ix.push(h-nz-2,h-nz-1,h,h-nz-2,h,h-1)
  }
 }
 reef(-380,-675,209,165,107,1)
 reef(-73,-1040,273,155,83,2)
 reef(637,-1080,308,141,94,3)
 reef(1180,-293,174,254,105,4)
 reef(1125,337,203,268,120,5)
 reef(469,726,205,186,149,6)
 reef(-449,435,250,164,132,7)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
 const mineral=new T.MeshLambertMaterial({map:t.pines,vertexColors:true,side:T.DoubleSide,color:0x99a7a3})
 mineral.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 remote;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nremote=position;')
   s.uniforms.lime={value:t.face}
   s.fragmentShader='varying vec3 remote;uniform sampler2D lime;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float air=distance(cameraPosition,remote);
    vec3 stone=texture2D(lime,vec2(remote.x*.76+remote.z*.49,remote.y)*.055).rgb;
    vec3 direct=outgoingLight*.7+stone*.18+vec3(.026,.054,.065);
    outgoingLight=mix(direct,vec3(.32,.51,.65),.22+.41*smoothstep(160.,960.,air));
    #include <opaque_fragment>`)
 }
 obj(scene,g,mineral,false,false)
}
