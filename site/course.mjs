const controls=[
 [0,0],[20,-75],[94,-165],[109,-243],[60,-338],[41,-405],
 [66,-478],[139,-534],[238,-577],[338,-620],[450,-654],
 [530,-638],[589,-563],[611,-446],[682,-364],[709,-291],
 [678,-200],[635,-102],[630,-31],[681,54],[688,121],[651,178],[555,212],[485,204],
 [364,171],[258,142],[150,113],[54,85],[9,53]]
const {PI,sin,cos,sqrt,atan2,abs,min,max,hypot,floor}=Math
const nodes=[],arcs=[0],len=controls.length
function raw(i,r){
 let a=controls[(i+len-1)%len],b=controls[i],c=controls[(i+1)%len],d=controls[(i+2)%len]
 const norm=(u,v)=>hypot(u[0]-v[0],u[1]-v[1]),m=norm(b,c)
 function val(j){
 let p=(c[j]-a[j])*m/(norm(a,b)+m),q=(d[j]-b[j])*m/(m+norm(c,d))
 return b[j]+p*r+((3*(c[j]-b[j])-2*p-q)+(2*(b[j]-c[j])+p+q)*r)*r*r
 }
 return {x:val(0),z:val(1)}
}
for(let i=0;i<len;i++)for(let j=0;j<220;j++)nodes.push(raw(i,j/220))
nodes.push(nodes[0])
for(let i=1;i<nodes.length;i++)arcs.push(arcs[i-1]+hypot(nodes[i].x-nodes[i-1].x,nodes[i].z-nodes[i-1].z))
export const L=arcs.at(-1)
export const wrap=s=>((s%L)+L)%L
function xz(s){
 s=wrap(s)
 let lo=0,hi=nodes.length-1
 while(hi>lo+1){let m=(lo+hi)>>1;if(arcs[m]<=s)lo=m;else hi=m}
 let t=(s-arcs[lo])/(arcs[hi]-arcs[lo]),a=nodes[lo],b=nodes[hi]
 return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}
}
function smooth(a,b,t){let u=max(0,min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
function height(s){
 const u=wrap(s)/L
 return 17+23*smooth(.0,.155,u)-14*smooth(.19,.325,u)-17*smooth(.32,.42,u)+5*smooth(.425,.49,u)-4*smooth(.61,.675,u)+19*smooth(.681,.741,u)-12*smooth(.75,.81,u)
}
function direction(s,d=1.4){let a=xz(s-d),b=xz(s+d),u=b.x-a.x,v=b.z-a.z,r=hypot(u,v);return [u/r,v/r]}
function calc(s){
 let {x,z}=xz(s),y=height(s),[dx,dz]=direction(s),[ax,az]=direction(s-6,5),[bx,bz]=direction(s+6,5)
 let k=atan2(ax*bz-az*bx,ax*bx+az*bz)/12,bank=-max(-.063,min(.063,4.6*k)),grade=(height(s+.4)-height(s-.4))/.8
 return {x,z,y,dx,dz,grade,bank,k}
}
const N=Math.ceil(L*4),lut=Array.from({length:N+1},(_,i)=>calc(i*L/N))
export function frame(s){
 let v=wrap(s)*N/L,i=floor(v),a=lut[i],b=lut[i+1]||lut[0],w=v-i,h=1-w
 return {x:a.x*h+b.x*w,z:a.z*h+b.z*w,y:a.y*h+b.y*w,dx:a.dx*h+b.dx*w,dz:a.dz*h+b.dz*w,grade:a.grade*h+b.grade*w,bank:a.bank*h+b.bank*w,k:a.k*h+b.k*w}
}
export function point(s,u=0,h=0){
 let q=frame(s);return {x:q.x-q.dz*u,z:q.z+q.dx*u,y:q.y+q.bank*u+h}
}
