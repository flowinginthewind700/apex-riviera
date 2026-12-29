import * as T from 'three'
const VS='varying vec2 q;void main(){q=uv;gl_Position=vec4(position,1.);}'
export function optics(renderer,opts){
 let sz=renderer.getSize(new T.Vector2()),dep=new T.DepthTexture(sz.x,sz.y,T.UnsignedIntType)
 const buf=new T.WebGLRenderTarget(sz.x,sz.y,{type:T.HalfFloatType,samples:opts.capture?4:opts.low?0:2,depthTexture:dep})
 const lcd=new T.WebGLRenderTarget(sz.x,sz.y,{type:T.HalfFloatType,samples:opts.low?0:opts.capture?4:2})
 const glow=new T.WebGLRenderTarget(sz.x>>1,sz.y>>1,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearMipMapLinearFilter,generateMipmaps:true})
 const veil=new T.WebGLRenderTarget(sz.x>>1,sz.y>>1,{type:T.HalfFloatType,depthBuffer:false})
 const vf=new T.Scene(),cc=new T.OrthographicCamera(-1,1,1,-1,0,1),mat=frag=>new T.ShaderMaterial({vertexShader:VS,uniforms:{screenInk:{value:lcd.texture},dissolve:{value:0},pic:{value:buf.texture},glow:{value:glow.texture},env:{value:veil.texture},dmap:{value:dep},tm:{value:0},screen:{value:sz},inv:{value:new T.Matrix4()},last:{value:new T.Matrix4()},car:{value:new T.Matrix4()},iris:{value:0}},fragmentShader:`varying vec2 q;uniform sampler2D screenInk;uniform float dissolve;uniform sampler2D pic,glow,env,dmap;uniform vec2 screen;uniform float tm;uniform mat4 inv,last,car;uniform float iris;
 float zAt(vec2 uv){float t=texture2D(dmap,uv).r;return .16/(1.-t*(1.-.16/1050.));}
 vec3 pos(vec2 uv){vec4 v=inv*vec4(uv*2.-1.,texture2D(dmap,uv).r*2.-1.,1.);return v.xyz/v.w;}
 `+frag,depthTest:false,depthWrite:false})
 const shadow=mat(`void main(){
 vec2 dx=vec2(1./screen.x,0.),dy=vec2(0.,1./screen.y),uv=(floor(q*screen)+.5)/screen;
 vec3 p=pos(uv);float z=-p.z;
 if(z>112.){gl_FragColor=vec4(1.,z,0.,1.);return;}
 vec3 tx=pos(uv+dx)-p,bx=p-pos(uv-dx),ty=pos(uv+dy)-p,by=p-pos(uv-dy);
 vec3 N=normalize(cross(abs(tx.z)<abs(bx.z)?tx:bx,abs(ty.z)<abs(by.z)?ty:by));
 float radius=clamp(.24+.027*z,.39,1.66);
 vec2 lim=1./screen*min(95.,radius*screen.y/(z*1.02));
 float random=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
 float phase=random*6.283;
 vec2 rot=vec2(cos(phase),sin(phase));
 float occ=0.;
 const int cnt=${opts.capture?24:12};
 for(int k=0;k<cnt;k++){
   float f=(float(k)+.6)/float(cnt);
   vec2 tap=uv+lim*rot*(.019+.98*f*f);
   tap=(floor(tap*screen)+.5)/screen;
   vec3 dv=pos(tap)-p;
   float d=length(dv);
   float comp=max(0.,dot(dv,N)-.002-.085*d)/(.022+d);
   occ+=comp*(1.-smoothstep(.06,radius*1.35,d));
   rot=mat2(-.73737,.67549,-.67549,-.73737)*rot;
 }
 gl_FragColor=vec4(clamp(1.-occ*3.3/float(cnt),.32,1.),z,0.,1.);
 }`)
 const m1=mat(`void main(){
 vec3 f=texture2D(pic,q).rgb;
 float l=dot(f,vec3(.22,.66,.12));
 gl_FragColor=vec4(min(f,vec3(7.5))*smoothstep(.56,1.54,l),1.);
 }`),m2=mat(`
 float random(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 void main(){
 vec2 v=q-.5;
 vec3 c=texture2D(pic,q).rgb;
 vec2 dx=vec2(1./screen.x,0.),dy=vec2(0.,1./screen.y);
 float z=zAt(q);
 ${opts.low?'':`
 if(iris>0.001){
 vec4 p=vec4(pos(q),1.);vec4 proj=last*p;
 vec3 loc=(car*p).xyz;
 float carMask=1.-step(1., max(abs((loc.y-.63)*1.54),max(abs(loc.x)*.88,abs(loc.z)*.401)));
 vec2 delta=(.5+.5*proj.xy/proj.w-q)*iris*(1.-carMask);
 float a=length(delta*screen);
 if(a>.52){
   delta*=min(1.,.0083*screen.x/max(.01,a));
   vec3 col=c; float sum=1.;
   for(int i=-4;i<=4;i++){
    if(i==0)continue;vec2 tap=q+delta*float(i)*.123;
    float dz=abs(zAt(tap)-z);
    float weight=.90*(1.-smoothstep(.05,.23,dz/max(.5,z)));
    col+=weight*texture2D(pic,tap).rgb;sum+=weight;
   }
   c=mix(c,col/sum,smoothstep(.52,2.2,a));
 }
 }
 if(z<113.){
 float wt=.04,sum=.04;
 for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){
    vec2 ao=texture2D(env,q+vec2(float(a),float(b))*2./screen).rg;
    float f=1./(1.+abs(z-ao.y)/(.02+.014*z));
    sum+=f*ao.x; wt+=f;
 }
 c*=mix(1.,sum/wt,.88);
 }`}
 vec3 gl=textureLod(glow,q,1.75).rgb*.111+textureLod(glow,q,3.45).rgb*.13+textureLod(glow,q,5.4).rgb*.158+textureLod(glow,q,6.91).rgb*.10;
 c+=gl*.54;
 if(dissolve>0.){
   float x=dissolve;
   float width=.31;
   float grid=random(floor(q*vec2(112.,63.)));
   float amount=smoothstep(.0,.35,(x*1.35)-(.64*length(v)*1.493+.36*grid));
   vec3 glass=texture2D(screenInk,q).rgb;
   c=mix(mix(c,vec3(.58,.86,.226)*dot(c,vec3(.36,.9,.21)),.63*4.*x*(1.-x)),glass,amount);
   c+=max(0.,.14-abs(x-.49))*.56;
 }
 
 c*=1.0-dot(v,v)*.44;
 c*=vec3(1.014,1.01,1.012);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 vec3 outc=gl_FragColor.rgb;
 float L=dot(outc,vec3(.24,.67,.09));
 outc=mix(vec3(L),outc,1.02);
 outc+=vec3(-.017,.004,.024)*clamp(1.-L*1.87,0.,1.);
 outc+=vec3(.023,.006,-.018)*smoothstep(.48,.96,L);
 outc=outc*1.027-.004;
 outc+=.010*(random(gl_FragCoord.xy+tm)-.5);
 gl_FragColor.rgb=clamp(outc,.003,1.);
 }`)
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),m1);mesh.frustumCulled=false;vf.add(mesh)
 let hist=new T.Matrix4(),time=-1
 return (scene,cam,t,body,weight,phone)=>{
 renderer.getSize(sz)
 if(buf.width!==sz.x||buf.height!==sz.y){lcd.setSize(sz.x,sz.y);buf.setSize(sz.x,sz.y);glow.setSize(sz.x>>1,sz.y>>1);veil.setSize(sz.x>>1,sz.y>>1)}
 if(weight>0){renderer.setRenderTarget(lcd);phone()}
 renderer.setRenderTarget(buf);renderer.render(scene,cam)
 if(!opts.low){
   mesh.material=shadow;shadow.uniforms.inv.value.copy(cam.projectionMatrixInverse);renderer.setRenderTarget(veil);renderer.render(vf,cc)
 }
 let dt=t-time,u=m2.uniforms
 u.dissolve.value=weight;u.inv.value.copy(cam.projectionMatrixInverse);u.last.value.copy(hist).multiply(cam.matrixWorld)
 u.iris.value=dt>.0001&&dt<.09?Math.min(.71,.0083/dt):0
 u.car.value.copy(body.matrixWorld).invert().multiply(cam.matrixWorld)
 hist.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);time=t
 mesh.material=m1;renderer.setRenderTarget(glow);renderer.render(vf,cc)
 mesh.material=m2;m2.uniforms.tm.value=t*280;renderer.setRenderTarget(null);renderer.render(vf,cc)
 }
}
