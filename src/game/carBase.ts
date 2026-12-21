// @ts-nocheck
// First part of car.ts. The rest is in car.ts, which imports from here.
import*as z from"three";
import{Color3 as B,Mesh as Z,MeshBuilder as d0,StandardMaterial as E,
Texture as b0,TransformNode as m0}from"./needle";
import{CAR_NAMES as K,clamp as y0}from"./constants";
import{createCarDetailTexture as g0}from"./skins";
import{I0}from'./car';

const B0={sedan:{kind:"sedan",name:K.sedan,length:4.6,width:1.9,wheelBase:2.8,wheelRadius:.36,maxSpeed:36,accel:10,brake:24,grip:8.6,steerMax:.62,health:100,mass:1.2},sports:{
kind:"sports",name:K.sports,length:4.5,width:2,wheelBase:2.7,wheelRadius:.37,maxSpeed:47,accel:15,brake:28,grip:9.4,steerMax:.6,health:95,mass:1.1},van:{kind:"van",name:K.van,
length:5.3,width:2.15,wheelBase:3.3,wheelRadius:.42,maxSpeed:29,accel:7.5,brake:18,grip:7.4,steerMax:.58,health:150,mass:1.9},taxi:{kind:"taxi",name:K.taxi,length:4.6,width:1.9,
wheelBase:2.8,wheelRadius:.36,maxSpeed:35,accel:9.5,brake:24,grip:8.4,steerMax:.62,health:100,mass:1.2},police:{kind:"police",name:K.police,length:4.85,width:1.98,wheelBase:2.95,
wheelRadius:.39,maxSpeed:43,accel:14,brake:28,grip:9.2,steerMax:.62,health:140,mass:1.5},gt:{kind:"gt",name:K.gt,length:4.6,width:2.08,wheelBase:2.75,wheelRadius:.38,maxSpeed:50,
accel:17,brake:30,grip:9.8,steerMax:.58,health:100,mass:1.1}},u0=["#d9dde3","#1b1e25","#8a9099","#243a5e","#7a1f24","#e9e5da","#39463a","#1f6f78","#c9a227","#4b2a6b","#ff4fa3",
"#ff7a45","#b8bcc8","#2fd0b5"],F0={throttle:0,steer:0,handbrake:!1};
class S0{id;spec;root;body;wheels=[];frontPivots=[];tailMat;lightbar=null;beams=[];color;role;x=0;z=0;
yaw=0;vx=0;vz=0;vf=0;vl=0;steer=0;yawRate=0;health;maxHealth;occupied=!1;wrecked=!1;wreckT=0;lastHit=-10;roll=0;pitch=0;tyres=[0,0,0,0];braking=!1;beamOn=!1;amberBus=null;
wheelT=0;ai="none";nodeI=0;nodeJ=0;nextI=0;nextJ=0;aiTarget=null;aiSpeed=12;aiStuck=0;aiReversed=0;aiHorn=0;aiTurn=0;isPlayer=!1;marker=null;constructor(t,s,n,o,u,x,l,r){
this.id=t,this.spec=s,this.color=n,this.role=o,this.root=u,this.body=x,this.wheels=l,this.frontPivots=[l[0].pivot,l[1].pivot],this.tailMat=r,this.health=s.health,this.maxHealth=s.health}
get radius(){return this.spec.width*.6}get speed(){return Math.hypot(this.vx,this.vz)}get flatTyres(){return(this.tyres[0]?1:0)+(this.tyres[1]?1:0)+(this.tyres[2]?1:0)+(this.tyres[3]?1:0)
}punctureTyres(t=1){let s=0;for(let n=0;n<4&&s<t;n++)this.tyres[n]||(this.tyres[n]=1,s++);return s}place(t,s,n){this.x=t,this.z=s,this.yaw=n,this.vx=0,this.vz=0,this.vf=0,
this.vl=0,this.steer=0,this.yawRate=0,this.wrecked=!1,this.wreckT=0,this.health=this.maxHealth,this.tyres[0]=0,this.tyres[1]=0,this.tyres[2]=0,this.tyres[3]=0,this.braking=!1,
this.beamOn=!1,this.root.setEnabled(!0),this.sync(0)}sync(t,s=0){this.root.position.set(this.x,0,this.z),this.root.rotation.y=this.yaw,this.body.rotation.z=this.roll,this.body.rotation.x=this.pitch,
this.wheelT+=t;const n=this.spec.wheelRadius,o=this.vf/n*t;for(let l=0;l<this.wheels.length;l++){const r=this.wheels[l],a=this.tyres[l]===1;a||(r.mesh.rotation.x+=o),r.pivot.position.y=n-(
a?.055:0)+(a?Math.sin(this.wheelT*23+l*1.7)*.008:0)}for(let l=0;l<this.frontPivots.length;l++){const r=this.tyres[l]===1;this.frontPivots[l].rotation.y=this.steer*.9*(r?.6:1)
}this.wrecked?this.tailMat.emissiveColor.set(.08,.012,.01):this.vf<-.5?this.tailMat.emissiveColor.set(5,4.8,4.4):this.braking?this.tailMat.emissiveColor.set(5,.42,.3):this.tailMat.emissiveColor.set(
1.7+s*1.1,.1,.08);const u=!this.wrecked&&(s>.35||this.beamOn);for(const l of this.beams)l.setEnabled(u);const x=this.amberBus;if(x){const l=performance.now();!this.wrecked&&Math.abs(
this.steer)>.35&&Math.abs(this.vf)>.8&&(this.isPlayer||this.role==="police")&&(x.until=l+160),l<x.until&&l%520<260?x.mat.emissiveColor.set(2.8,1.05,.12):x.mat.emissiveColor.set(
.75+s*.75,.3+s*.28,.05)}}dispose(){this.root.dispose(!1,!0)}get forward(){return[Math.sin(this.yaw),Math.cos(this.yaw)]}get right(){return[Math.cos(this.yaw),-Math.sin(this.yaw)
]}}
function T0(P){const{yB:t,yS:s,yT:n,wB:o,wS:u,wT:x}=P;return[[o*.6,t],[o,t+(s-t)*.07],[o+(u-o)*.62,t+(s-t)*.36],[u,t+(s-t)*.76],[u+(x-u)*.5,s],[x,s+(n-s)*.8],[x*.9,n],
[0,n+.012]]}
function M0(P){const{yBase:t,yRoof:s,wBase:n,wRoof:o}=P,u=Math.max(.02,s-t);return[[n,t],[n+(o-n)*.55,t+u*.55],[o+.015,s-Math.min(.07,u*.3)],[o*.68,s],[0,s+.015]]}

function x0(P,t,s){return[[P,t],[P,s-.035],[P*.8,s],[0,s+.01]]}
function a0(P,t,s){const n=[],o=[],u=[];let x=1/0,l=-1/0;for(const h of P)for(const T of h.ring)T[1]<x&&(
x=T[1]),T[1]>l&&(l=T[1]);const r=Math.max(.001,l-x),a=[];let S=0;for(const h of P){const T=[];for(let d=0;d<h.ring.length;d++)T.push([h.ring[d][0],h.ring[d][1]]);for(let d=h.ring.length-2;
d>=0;d--)T.push([-h.ring[d][0],h.ring[d][1]]);a.push(T),S=T.length}for(let h=0;h<P.length;h++){const T=a[h];for(let d=0;d<T.length;d++)n.push(T[d][0],T[d][1],P[h].z),o.push(
d/Math.max(1,S-1),(T[d][1]-x)/r)}for(let h=0;h<P.length-1;h++)for(let T=0;T<S-1;T++){const d=h*S+T,M=h*S+T+1,c=(h+1)*S+T,g=(h+1)*S+T+1;u.push(d,c,M,M,c,g)}const R=(h,T)=>{
const d=a[h],M=P[h].z;let c=0,g=0;for(const C of d)c+=C[0],g+=C[1];c/=d.length,g/=d.length;const V=n.length/3;n.push(c,g,M),o.push(.5,(g-x)/r);const I=h*S;for(let C=0;C<S-1;
C++)T?u.push(V,I+C,I+C+1):u.push(V,I+C+1,I+C)};t&&R(0,!0),s&&R(P.length-1,!1);const v=new z.BufferGeometry;return v.setAttribute("position",new z.Float32BufferAttribute(n,
3)),v.setAttribute("uv",new z.Float32BufferAttribute(o,2)),v.setIndex(u),v.computeVertexNormals(),v.computeBoundingSphere(),v}
function i0(P,t,s,n,o=2){const u=Math.max(.002,
Math.min(n,P/2-.002,t/2-.002,s/2-.002)),x=new z.BoxGeometry(P,t,s,o,o,o),l=x.attributes.position,r=P/2-u,a=t/2-u,S=s/2-u,R=new z.Vector3,v=new z.Vector3;for(let h=0;h<l.count;
h++){R.fromBufferAttribute(l,h),v.set(Math.max(-r,Math.min(r,R.x)),Math.max(-a,Math.min(a,R.y)),Math.max(-S,Math.min(S,R.z))),R.sub(v);const T=R.length();T>1e-6&&R.multiplyScalar(
u/T),R.add(v),l.setXYZ(h,R.x,R.y,R.z)}return x.computeVertexNormals(),x}
function R0(P,t){const[s,n,o,u]=P,x=new z.Vector3(n[0]-s[0],n[1]-s[1],n[2]-s[2]),l=new z.Vector3(
o[0]-s[0],o[1]-s[1],o[2]-s[2]),r=x.clone().cross(l);let a=[s,n,o,u];r.x*t[0]+r.y*t[1]+r.z*t[2]<0&&(a=[s,u,o,n]);const S=[];for(const h of a)S.push(h[0],h[1],h[2]);const R=[0,
0,1,0,1,1,0,1],v=new z.BufferGeometry;return v.setAttribute("position",new z.Float32BufferAttribute(S,3)),v.setAttribute("uv",new z.Float32BufferAttribute(R,2)),v.setIndex(
[0,1,2,0,2,3]),v.computeVertexNormals(),v}
const C0={L:4.6,W:1.9,wr:.36,sections:[{z:2.3,yB:.3,yS:.56,yT:.72,wB:.6,wS:.78,wT:.64},{z:2.18,yB:.22,yS:.62,yT:.8,wB:.8,wS:.9,
wT:.78},{z:1.72,yB:.19,yS:.7,yT:.86,wB:.88,wS:.95,wT:.83},{z:1.1,yB:.18,yS:.76,yT:.9,wB:.9,wS:.95,wT:.85},{z:.4,yB:.18,yS:.8,yT:.92,wB:.9,wS:.95,wT:.86},{z:-.5,yB:.18,yS:.82,
yT:.93,wB:.9,wS:.95,wT:.86},{z:-1.35,yB:.19,yS:.84,yT:.94,wB:.89,wS:.94,wT:.84},{z:-1.95,yB:.23,yS:.82,yT:.92,wB:.82,wS:.9,wT:.79},{z:-2.2,yB:.28,yS:.7,yT:.86,wB:.68,wS:.82,
wT:.7},{z:-2.3,yB:.34,yS:.58,yT:.74,wB:.58,wS:.72,wT:.6}],glass:[{z:.98,yBase:.88,yRoof:.955,wBase:.83,wRoof:.77},{z:.33,yBase:.9,yRoof:1.44,wBase:.86,wRoof:.68},{z:-.25,
yBase:.91,yRoof:1.46,wBase:.86,wRoof:.69},{z:-.86,yBase:.92,yRoof:1.43,wBase:.85,wRoof:.66},{z:-1.38,yBase:.93,yRoof:1,wBase:.82,wRoof:.75}],roof:[{z:.31,yB:1.41,yT:1.475,
w:.705},{z:-.25,yB:1.435,yT:1.505,w:.715},{z:-.88,yB:1.405,yT:1.47,w:.685}]},z0={L:4.5,W:2,wr:.37,sections:[{z:2.25,yB:.26,yS:.52,yT:.66,wB:.66,wS:.84,wT:.68},{z:2.12,yB:.19,
yS:.58,yT:.74,wB:.86,wS:.95,wT:.8},{z:1.68,yB:.15,yS:.64,yT:.8,wB:.95,wS:1,wT:.86},{z:1.05,yB:.15,yS:.7,yT:.82,wB:.96,wS:1,wT:.87},{z:.3,yB:.15,yS:.74,yT:.84,wB:.96,wS:1,
wT:.88},{z:-.55,yB:.15,yS:.76,yT:.85,wB:.96,wS:1,wT:.88},{z:-1.3,yB:.16,yS:.78,yT:.86,wB:.96,wS:1,wT:.86},{z:-1.92,yB:.2,yS:.78,yT:.85,wB:.88,wS:.96,wT:.8},{z:-2.18,yB:.25,
yS:.68,yT:.8,wB:.72,wS:.86,wT:.7},{z:-2.25,yB:.3,yS:.56,yT:.7,wB:.62,wS:.76,wT:.6}],glass:[{z:.98,yBase:.82,yRoof:.875,wBase:.84,wRoof:.8},{z:.28,yBase:.84,yRoof:1.25,wBase:.88,
wRoof:.66},{z:-.42,yBase:.85,yRoof:1.27,wBase:.88,wRoof:.67},{z:-1,yBase:.86,yRoof:1.24,wBase:.87,wRoof:.64},{z:-1.8,yBase:.86,yRoof:.9,wBase:.82,wRoof:.72}],roof:[{z:.26,
yB:1.225,yT:1.29,w:.68},{z:-.42,yB:1.245,yT:1.315,w:.69},{z:-1.02,yB:1.215,yT:1.278,w:.66}]},v0={L:5.3,W:2.15,wr:.42,sections:[{z:2.65,yB:.36,yS:.72,yT:.98,wB:.74,wS:.94,
wT:.8},{z:2.5,yB:.28,yS:.8,yT:1.06,wB:.92,wS:1.02,wT:.92},{z:2.05,yB:.24,yS:.88,yT:1.14,wB:1,wS:1.075,wT:1},{z:1.55,yB:.22,yS:.92,yT:2.12,wB:1.02,wS:1.075,wT:1},{z:.6,yB:.22,
yS:.94,yT:2.18,wB:1.02,wS:1.075,wT:1.03},{z:-1,yB:.22,yS:.94,yT:2.2,wB:1.02,wS:1.075,wT:1.04},{z:-2.3,yB:.24,yS:.92,yT:2.18,wB:1,wS:1.06,wT:1.02},{z:-2.58,yB:.3,yS:.8,yT:2.1,
wB:.94,wS:1,wT:.9},{z:-2.65,yB:.38,yS:.7,yT:2.02,wB:.82,wS:.9,wT:.8}],glass:[],roof:[]};
const __carExtra0={makeWheel(t,s){const n=this.scene,o=[],u=(a,S)=>{const R=new Z(
"wheelPart",n,a);R.material=S,R.isPickable=!1,o.push(R)},x=new z.CylinderGeometry(t*.935,t*.935,.1,20);x.rotateZ(Math.PI/2),u(x,this.tire);for(const a of[-1,1]){const S=new z.TorusGeometry(
t*.875,.0625,4,18);S.rotateY(Math.PI/2),S.translate(a*.05,0,0),u(S,this.tire)}const l=new z.CylinderGeometry(t*.68,t*.68,.17,16);l.rotateZ(Math.PI/2),u(l,this.tire);for(const a of[-1,
1]){const S=new z.TorusGeometry(t*.64,.022,3,16);S.rotateY(Math.PI/2),S.translate(a*.088,0,0),u(S,s);for(let v=0;v<5;v++){const h=new z.BoxGeometry(.03,t*.62,.06);h.translate(
0,t*.3,0),h.rotateX(v*(Math.PI*2/5)+(a>0?0:.31)),h.translate(a*.092,0,0),u(h,s)}const R=new z.CylinderGeometry(t*.19,t*.21,.04,10);R.rotateZ(Math.PI/2),R.translate(a*.1,0,
0),u(R,s)}const r=Z.MergeMeshes(o,!0,!0,void 0,!1,!0);if(!r)throw new Error("wheel merge failed");return r.isPickable=!1,r},setNight(t){const s=y0(t,0,1),n=.4+s*1.15;this.headlight.emissiveColor.set(
2.7*n,2.5*n,2*n),this.signMat.emissiveColor.set(1.7*(.45+s*.85),1.5*(.45+s*.85),.95*(.45+s*.85)),this.beamMat.emissiveColor.set(.62*(.45+s*1.25),.56*(.45+s*1.25),.42*(.45+s*1.25)
)},setSiren(t,s,n){if(!t.lightbar)return;if(!n){this.barRed.emissiveColor.set(.25,.03,.03),this.barBlue.emissiveColor.set(.03,.05,.25);return}const o=s*6%1<.55;this.barRed.emissiveColor.set(
o?4.5:.3,o?.35:.02,o?.25:.02),this.barBlue.emissiveColor.set(o?.25:.3,o?.5:.03,o?5:.25)}};
export{B0,u0,i0,R0,v0,z0,C0,a0,T0,M0,x0,S0,F0,__carExtra0};
