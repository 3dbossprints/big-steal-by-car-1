// @ts-nocheck
// Note: this file is the same code as the readable source, compacted to a single-statement-per-line form for transfer.
import{
Color3 as c,Mesh as k,MeshBuilder as M,StandardMaterial as b,Texture as C,Vector3 as I}from"./needle";import{createBloodSplatTexture as P,createPuffTexture as z}
from"./skins";import{makeRng as w}from"./rng";function p(u,s){const t=document.createElement("canvas");t.width=u,t.height=s;const e=t.getContext(
"2d");return{c:t,g:e}}function S(u,s,t=!0,e=4){const i=new C(s.toDataURL("image/png"),u,!1,!0,C.TRILINEAR_SAMPLINGMODE);return i.wrapU=C.CLAMP_ADDRESSMODE,
i.wrapV=C.CLAMP_ADDRESSMODE,i.anisotropicFilteringLevel=e,t&&(i.hasAlpha=!0),i}function E(u){const{c:t,g:e}=p(128,128),i=w(313);e.clearRect(
0,0,128,128),e.globalCompositeOperation="lighter";const a=7;for(let l=0;l<a;l++){const h=l/a*Math.PI*2+(i.next()-.5)*.55,f=(l%2?.32:.5)*128*(
.8+i.next()*.4),d=.05*128*(.8+i.next()*.5),g=128/2,x=128/2,o=g+Math.cos(h)*f,n=x+Math.sin(h)*f,m=-Math.sin(h)*d,y=Math.cos(h)*d,v=e.createLinearGradient(
g,x,o,n);v.addColorStop(0,"rgba(255,246,210,0.95)"),v.addColorStop(.5,"rgba(255,198,100,0.5)"),v.addColorStop(1,"rgba(255,140,40,0)"),e.fillStyle=v,
e.beginPath(),e.moveTo(g+m,x+y),e.lineTo(o,n),e.lineTo(g-m,x-y),e.closePath(),e.fill()}const r=e.createRadialGradient(128/2,128/2,1,128/2,128/2,
128*.3);return r.addColorStop(0,"rgba(255,255,242,1)"),r.addColorStop(.35,"rgba(255,226,156,0.85)"),r.addColorStop(1,"rgba(255,150,60,0)"),e.fillStyle=r,
e.fillRect(0,0,128,128),S(u,t,!0)}function T(u){const{c:t,g:e}=p(96,96);e.clearRect(0,0,96,96);const i=e.createRadialGradient(96/2,96/2,1,96/2,
96/2,96/2);return i.addColorStop(0,"rgba(255,240,205,0.95)"),i.addColorStop(.3,"rgba(255,196,110,0.55)"),i.addColorStop(.65,"rgba(255,140,60,0.18)")
,i.addColorStop(1,"rgba(255,110,40,0)"),e.fillStyle=i,e.fillRect(0,0,96,96),S(u,t,!0)}function L(u){const{c:e,g:i}=p(16,64),a=i.createLinearGradient(
0,0,0,64);a.addColorStop(0,"rgba(255,214,140,0)"),a.addColorStop(.22,"rgba(255,232,180,0.7)"),a.addColorStop(.5,"rgba(255,255,240,1)"),a.addColorStop(
.78,"rgba(255,232,180,0.7)"),a.addColorStop(1,"rgba(255,214,140,0)"),i.fillStyle=a,i.fillRect(0,0,16,64),i.globalCompositeOperation="destination-in";
const r=i.createLinearGradient(0,0,16,0);return r.addColorStop(0,"rgba(0,0,0,0)"),r.addColorStop(.35,"rgba(0,0,0,1)"),r.addColorStop(.65,"rgba(0,0,0,1)")
,r.addColorStop(1,"rgba(0,0,0,0)"),i.fillStyle=r,i.fillRect(0,0,16,64),S(u,e,!0)}function D(u){const{c:t,g:e}=p(96,96),i=w(4242);e.clearRect(
0,0,96,96);for(let a=0;a<9;a++){const r=15+i.next()*17,l=96/2+(i.next()-.5)*28,h=96/2+(i.next()-.5)*28,f=160+Math.floor(i.next()*70),d=e.createRadialGradient(
l,h,1,l,h,r);d.addColorStop(0,`rgba(${f},${f},${f},0.5)`),d.addColorStop(.6,`rgba(${f-26},${f-26},${f-24},0.24)`),d.addColorStop(1,"rgba(70,70,74,0)")
,e.fillStyle=d,e.beginPath(),e.arc(l,h,r,0,Math.PI*2),e.fill()}return S(u,t,!0)}function R(u){const{c:t,g:e}=p(128,128);e.clearRect(0,0,128,
128);const i=e.createRadialGradient(128*.5,128*.6,2,128*.5,128*.52,128*.5);return i.addColorStop(0,"rgba(255,250,224,0.96)"),i.addColorStop(
.22,"rgba(255,214,96,0.9)"),i.addColorStop(.52,"rgba(255,124,34,0.58)"),i.addColorStop(.8,"rgba(196,44,10,0.22)"),i.addColorStop(1,"rgba(120,20,0,0)")
,e.fillStyle=i,e.fillRect(0,0,128,128),S(u,t,!0)}function A(u){const{c:t,g:e}=p(64,64),i=w(818);e.clearRect(0,0,64,64);const a=e.createRadialGradient(
64/2,64/2,1,64/2,64/2,64/2);a.addColorStop(0,"rgba(8,8,10,0.95)"),a.addColorStop(.28,"rgba(16,15,17,0.9)"),a.addColorStop(.46,"rgba(64,58,52,0.5)")
,a.addColorStop(.7,"rgba(30,28,26,0.18)"),a.addColorStop(1,"rgba(0,0,0,0)"),e.fillStyle=a,e.fillRect(0,0,64,64);for(let r=0;r<7;r++){const l=i.next(
)*6.283,h=9+i.next()*17;e.strokeStyle="rgba(12,11,12,0.5)",e.lineWidth=1+i.next(),e.beginPath(),e.moveTo(64/2,64/2),e.lineTo(64/2+Math.cos(l)
*h,64/2+Math.sin(l)*h),e.stroke()}return S(u,t,!0)}function F(u){const{c:t,g:e}=p(64,64);e.clearRect(0,0,64,64);const i=e.createRadialGradient(
64/2,64/2,2,64/2,64/2,64/2);return i.addColorStop(0,"rgba(6,6,8,0.82)"),i.addColorStop(.45,"rgba(10,10,12,0.62)"),i.addColorStop(.8,"rgba(14,13,14,0.2)")
,i.addColorStop(1,"rgba(0,0,0,0)"),e.fillStyle=i,e.fillRect(0,0,64,64),S(u,t,!0)}function W(u){const{c:e,g:i}=p(64,8);i.clearRect(0,0,64,8);
const a=i.createLinearGradient(0,0,64,0);a.addColorStop(0,"rgba(8,8,10,0)"),a.addColorStop(.16,"rgba(8,8,10,0.5)"),a.addColorStop(.5,"rgba(10,10,12,0.68)")
,a.addColorStop(.84,"rgba(8,8,10,0.5)"),a.addColorStop(1,"rgba(8,8,10,0)"),i.fillStyle=a,i.fillRect(0,0,64,8),i.fillStyle="rgba(0,0,0,0.22)";
for(const r of[.34,.62])i.fillRect(Math.round(64*r),0,2,8);return S(u,e,!0,8)}function B(u){const{c:t,g:e}=p(128,128);e.clearRect(0,0,128,128)
;const i=e.createRadialGradient(128/2,128/2,128*.16,128/2,128/2,128*.5);return i.addColorStop(0,"rgba(255,220,160,0)"),i.addColorStop(.5,"rgba(255,214,150,0.5)")
,i.addColorStop(.78,"rgba(255,180,110,0.34)"),i.addColorStop(1,"rgba(255,150,80,0)"),e.fillStyle=i,e.fillRect(0,0,128,128),S(u,t,!0)}export class CombatFx{
constructor(s,t=!1){this.scene=s;this.low=t,this.tracerMat=new b("fxTracer",s),this.tracerMat.disableLighting=!0,this.tracerMat.diffuseColor=new c(
0,0,0),this.tracerMat.specularColor=new c(0,0,0),this.tracerMat.emissiveTexture=L(s),this.tracerMat.emissiveColor=new c(3.6,2.9,1.5),this.tracerMat.alphaMode=1,
this.tracerMat.backFaceCulling=!1,this.tracerMat.disableDepthWrite=!0,this.flashMat=new b("fxFlash",s),this.flashMat.disableLighting=!0,this.flashMat.emissiveTexture=E(
s),this.flashMat.emissiveColor=new c(2.8,2.2,1.3),this.flashMat.diffuseColor=new c(0,0,0),this.flashMat.specularColor=new c(0,0,0),this.flashMat.alphaMode=1,
this.flashMat.backFaceCulling=!1,this.flashMat.disableDepthWrite=!0,this.glowMat=new b("fxGlow",s),this.glowMat.disableLighting=!0,this.glowMat.emissiveTexture=T(
s),this.glowMat.emissiveColor=new c(1.9,1.4,.8),this.glowMat.diffuseColor=new c(0,0,0),this.glowMat.specularColor=new c(0,0,0),this.glowMat.alphaMode=1,
this.glowMat.backFaceCulling=!1,this.glowMat.disableDepthWrite=!0,this.bloodMat=new b("fxBlood",s),this.bloodMat.disableLighting=!0,this.bloodMat.emissiveTexture=z(
s,"#b3111b"),this.bloodMat.emissiveColor=new c(1.2,.15,.13),this.bloodMat.diffuseColor=new c(0,0,0),this.bloodMat.specularColor=new c(0,0,0)
,this.bloodMat.disableDepthWrite=!0,this.sparkMat=new b("fxSpark",s),this.sparkMat.disableLighting=!0,this.sparkMat.emissiveTexture=z(s,"#ffe2a0")
,this.sparkMat.emissiveColor=new c(3.4,2.6,1.3),this.sparkMat.diffuseColor=new c(0,0,0),this.sparkMat.specularColor=new c(0,0,0),this.sparkMat.alphaMode=1,
this.sparkMat.disableDepthWrite=!0,this.dustMat=new b("fxDust",s),this.dustMat.disableLighting=!0,this.dustMat.emissiveTexture=z(s,"#c9b9a2")
,this.dustMat.emissiveColor=new c(.5,.46,.4),this.dustMat.diffuseColor=new c(0,0,0),this.dustMat.specularColor=new c(0,0,0),this.dustMat.disableDepthWrite=!0;
const e=D(s);this.smokeMat=new b("fxSmoke",s),this.smokeMat.disableLighting=!0,this.smokeMat.emissiveTexture=e,this.smokeMat.emissiveColor=new c(
.3,.3,.32),this.smokeMat.diffuseColor=new c(0,0,0),this.smokeMat.specularColor=new c(0,0,0),this.smokeMat.disableDepthWrite=!0,this.flameMat=new b(
"fxFlame",s),this.flameMat.disableLighting=!0,this.flameMat.emissiveTexture=R(s),this.flameMat.emissiveColor=new c(2.4,2,1.4),this.flameMat.diffuseColor=new c(
0,0,0),this.flameMat.specularColor=new c(0,0,0),this.flameMat.alphaMode=1,this.flameMat.backFaceCulling=!1,this.flameMat.disableDepthWrite=!0,
this.ringMat=new b("fxRing",s),this.ringMat.disableLighting=!0,this.ringMat.emissiveTexture=B(s),this.ringMat.emissiveColor=new c(1.6,1.2,.7)
,this.ringMat.diffuseColor=new c(0,0,0),this.ringMat.specularColor=new c(0,0,0),this.ringMat.alphaMode=1,this.ringMat.backFaceCulling=!1,this.ringMat.disableDepthWrite=!0,
this.holeMat=new b("fxHole",s),this.holeMat.disableLighting=!0,this.holeMat.diffuseTexture=A(s),this.holeMat.diffuseColor=new c(1,1,1),this.holeMat.specularColor=new c(
0,0,0),this.holeMat.backFaceCulling=!1,this.holeMat.disableDepthWrite=!0,this.scorchMat=new b("fxScorch",s),this.scorchMat.disableLighting=!0,
this.scorchMat.diffuseTexture=F(s),this.scorchMat.diffuseColor=new c(1,1,1),this.scorchMat.specularColor=new c(0,0,0),this.scorchMat.backFaceCulling=!1,
this.scorchMat.disableDepthWrite=!0,this.skidMat=new b("fxSkid",s),this.skidMat.disableLighting=!0,this.skidMat.diffuseTexture=W(s),this.skidMat.diffuseColor=new c(
1,1,1),this.skidMat.specularColor=new c(0,0,0),this.skidMat.backFaceCulling=!1,this.skidMat.disableDepthWrite=!0,this.shellMat=new b("fxShell",
s),this.shellMat.diffuseColor=new c(.85,.62,.22),this.shellMat.emissiveColor=new c(.3,.2,.05),this.shellMat.specularColor=new c(1,.9,.6),this.shellMat.specularPower=90;
const i=t?2:4;for(let o=0;o<i;o++){const n=new b("fxSplat"+o,s),m=P(s,300+o*17);n.diffuseTexture=m,n.emissiveTexture=m,n.emissiveColor=new c(
.32,.02,.02),n.diffuseColor=new c(.55,.55,.55),n.specularColor=new c(.25,.1,.1),n.useAlphaFromDiffuseTexture=!0,n.backFaceCulling=!1,n.disableDepthWrite=!0,
this.splatMats.push(n)}const a=t?10:20;for(let o=0;o<a;o++){const n=M.CreateBox("fxTracer"+o,{width:.045,height:.045,depth:1},s);n.material=this.tracerMat,
n.isPickable=!1,n.setEnabled(!1),this.tracers.push({mesh:n,life:0,max:.06})}const r=t?5:8;for(let o=0;o<r;o++){const n=M.CreatePlane("fxFlash"+o,
{size:.62},s);n.material=this.flashMat,n.billboardMode=k.BILLBOARDMODE_ALL,n.isPickable=!1,n.setEnabled(!1);const m=M.CreatePlane("fxFlashGlow"+o,
{size:.62},s);m.material=this.glowMat,m.billboardMode=k.BILLBOARDMODE_ALL,m.isPickable=!1,m.setEnabled(!1),this.muzzle.push({star:n,glow:m,life:0,
size:1,max:.06})}const l=t?44:110;for(let o=0;o<l;o++){const n=M.CreatePlane("fxBlood"+o,{size:1},s);n.material=this.bloodMat,n.billboardMode=k.BILLBOARDMODE_ALL,
n.isPickable=!1,n.setEnabled(!1),this.blood.push({mesh:n,vx:0,vy:0,vz:0,life:0,max:1,size:.12,grav:12,drag:0,bounce:0,grow:1})}const h=t?18:48;
for(let o=0;o<h;o++){const n=M.CreatePlane("fxSpark"+o,{size:1},s);n.material=this.sparkMat,n.billboardMode=k.BILLBOARDMODE_ALL,n.isPickable=!1,
n.setEnabled(!1),this.sparks.push({mesh:n,vx:0,vy:0,vz:0,life:0,max:1,size:.08,grav:16,drag:0,bounce:.35,grow:.25})}this.makePuffs(this.dust,
"fxDust",t?12:34,this.dustMat,s),this.makePuffs(this.smoke,"fxSmoke",t?34:96,this.smokeMat,s),this.makePuffs(this.flames,"fxFlame",t?12:26,this.flameMat,
s);for(let o=0;o<3;o++){const n=M.CreatePlane("fxBlast"+o,{size:1},s);n.material=this.glowMat,n.billboardMode=k.BILLBOARDMODE_ALL,n.isPickable=!1,
n.setEnabled(!1),this.blasts.push({mesh:n,life:0,max:.16,size:3,grow:1.5})}for(let o=0;o<2;o++){const n=M.CreateGround("fxRing"+o,{width:1,height:1}
,s);n.material=this.ringMat,n.isPickable=!1,n.setEnabled(!1),this.rings.push({mesh:n,life:0,max:.5,size:4,grow:3.2})}const f=t?12:24;for(let o=0;
o<f;o++){const n=M.CreateCylinder("fxShell"+o,{diameter:.024,height:.055,tessellation:8},s);n.material=this.shellMat,n.isPickable=!1,n.setEnabled(
!1),this.shells.push({mesh:n,vx:0,vy:0,vz:0,life:0,spin:0,bounces:0,rest:!1})}const d=t?24:48;for(let o=0;o<d;o++){const n=M.CreateGround("fxDecal"+o,
{width:1,height:1},s);n.material=this.splatMats[o%this.splatMats.length],n.isPickable=!1,n.setEnabled(!1),n.position.y=.025+o*6e-4,this.decals.push(
{mesh:n,life:0,max:45})}const g=t?18:44;for(let o=0;o<g;o++){const n=M.CreatePlane("fxHole"+o,{size:1},s);n.material=this.holeMat,n.isPickable=!1,
n.setEnabled(!1),this.marks.push({mesh:n,life:0,max:14})}for(let o=0;o<6;o++){const n=M.CreateGround("fxScorch"+o,{width:1,height:1},s);n.material=this.scorchMat,
n.isPickable=!1,n.setEnabled(!1),n.position.y=.036+o*8e-4,this.scorches.push({mesh:n,life:0,max:40})}const x=t?160:300;for(let o=0;o<x;o++){
const n=M.CreateGround("fxSkid"+o,{width:1,height:1},s);n.material=this.skidMat,n.isPickable=!1,n.setEnabled(!1),n.position.y=.046+o%24*9e-4,
this.skids.push({mesh:n,life:0,max:24,width:.28})}}scene;tracers=[];muzzle=[];blood=[];sparks=[];dust=[];smoke=[];flames=[];blasts=[];rings=[];
shells=[];decals=[];marks=[];scorches=[];skids=[];tracerMat;flashMat;glowMat;bloodMat;sparkMat;dustMat;smokeMat;flameMat;ringMat;holeMat;scorchMat;
skidMat;shellMat;splatMats=[];rng=w(9001);tmp=new I;tracerIdx=0;bloodIdx=0;sparkIdx=0;dustIdx=0;smokeIdx=0;flameIdx=0;blastIdx=0;ringIdx=0;shellIdx=0;
decalIdx=0;markIdx=0;scorchIdx=0;skidIdx=0;muzzleIdx=0;smokeAcc=0;flameAcc=0;low;bloodEnabled=!0;counts={tracers:0,blood:0,decals:0,shells:0,
muzzle:0,sparks:0,smoke:0,skids:0,explosions:0};makePuffs(s,t,e,i,a){for(let r=0;r<e;r++){const l=M.CreatePlane(t+r,{size:1},a);l.material=i,
l.billboardMode=k.BILLBOARDMODE_ALL,l.isPickable=!1,l.setEnabled(!1),s.push({mesh:l,vx:0,vy:0,vz:0,life:0,max:1,size:.2,grav:0,drag:0,bounce:0,
grow:1})}}emit(s,t,e,i,a,r,l,h,f,d,g,x,o,n){const m=s[t%s.length];m.mesh.position.set(e,i,a),m.vx=r,m.vy=l,m.vz=h,m.life=m.max=f,m.size=d,m.grav=g,
m.drag=x,m.bounce=o,m.grow=n,m.mesh.scaling.set(d,d,1),m.mesh.setEnabled(!0)}tracer(s,t){const e=this.tracers[this.tracerIdx++%this.tracers.length],
i=t.subtract(s),a=i.length();a<.05||(e.mesh.position.copyFrom(s).addInPlace(i.scale(.5)),e.mesh.lookAt(t),e.mesh.scaling.set(1,1,a),e.mesh.setEnabled(
!0),e.life=e.max,this.counts.tracers++)}muzzleFlash(s,t=!1){const e=this.muzzle[this.muzzleIdx++%this.muzzle.length],i=(t?2:1.3)*(.85+this.rng.next(
)*.3);e.star.position.copyFrom(s),e.star.scaling.set(i,i,i),e.star.setEnabled(!0),e.glow.position.copyFrom(s);const a=i*1.7;e.glow.scaling.set(
a,a,a),e.glow.setEnabled(!0),e.size=i,e.max=e.life=t?.07:.05,this.counts.muzzle++;const r=this.low?2:t?5:3;for(let l=0;l<r;l++){const h=5+this.rng.next(
)*(t?9:5);this.sparkIdx++,this.emit(this.sparks,this.sparkIdx,s.x,s.y,s.z,(this.rng.next()-.5)*h,(this.rng.next()-.2)*h*.4,(this.rng.next()-.5)
*h,.1+this.rng.next()*.12,.07+this.rng.next()*.05,9,0,.3,.25)}this.low||(this.smokeIdx++,this.emit(this.smoke,this.smokeIdx,s.x,s.y+.05,s.z,
(this.rng.next()-.5)*.5,.5+this.rng.next()*.4,(this.rng.next()-.5)*.5,.4+this.rng.next()*.25,t?.2:.14,0,1.2,0,2.4))}shell(s,t,e,i=0,a=0){const r=this.shells[this.shellIdx++%this.shells.length];
r.mesh.position.copyFrom(s),r.vx=t*(1.8+this.rng.next()*1.4)+i*.8,r.vy=2+this.rng.next()*1.4,r.vz=e*(1.8+this.rng.next()*1.4)+a*.8,r.life=2.4,
r.spin=10+this.rng.next()*14,r.bounces=0,r.rest=!1,r.mesh.rotationQuaternion=null,r.mesh.setEnabled(!0),this.counts.shells++}bloodBurst(s,t,
e,i=!1){if(!this.bloodEnabled)return;const a=this.low?i?9:5:i?18:9;for(let l=0;l<a;l++){const h=i?3.2:2.2;this.bloodIdx++,this.emit(this.blood,
this.bloodIdx,s.x+(this.rng.next()-.5)*.3,s.y+(this.rng.next()-.5)*.5,s.z+(this.rng.next()-.5)*.3,t*h*(.4+this.rng.next())+(this.rng.next()-.5)
*2.2,.6+this.rng.next()*(i?2.6:1.8),e*h*(.4+this.rng.next())+(this.rng.next()-.5)*2.2,.32+this.rng.next()*.38,(i?.17:.12)*(.7+this.rng.next()
)*.7),3.2,1.5,0,2)}const r=this.low?i?5:3:i?10:5;for(let l=0;l<r;l++){const h=i?4.4:3.2;this.bloodIdx++,this.emit(this.blood,this.bloodIdx,s.x+(
this.rng.next()-.5)*.15,s.y+(this.rng.next()-.3)*.3,s.z+(this.rng.next()-.5)*.15,t*h*(.3+this.rng.next())+(this.rng.next()-.5)*1.8,.8+this.rng.next(
)*2.2,e*h*(.3+this.rng.next())+(this.rng.next()-.5)*1.8,.55+this.rng.next()*.4,.05+this.rng.next()*.03,17,0,.2,.8)}this.counts.blood+=a+r}sparkBurst(
s,t=6){const e=this.low?Math.max(2,Math.round(t*.6)):t;for(let i=0;i<e;i++)this.sparkIdx++,this.emit(this.sparks,this.sparkIdx,s.x,s.y,s.z,(
this.rng.next()-.5)*6,this.rng.next()*3.5,(this.rng.next()-.5)*6,.16+this.rng.next()*.22,.07+this.rng.next()*.06,16,0,.35,.25);this.counts.sparks+=e}
sparkSpray(s,t,e,i,a=8){const r=this.low?Math.max(3,Math.round(a*.5)):a;for(let l=0;l<r;l++){const h=3+this.rng.next()*8;this.sparkIdx++,this.emit(
this.sparks,this.sparkIdx,s.x+t*.06,s.y+e*.06,s.z+i*.06,t*h+(this.rng.next()-.5)*4.5,e*h+.8+this.rng.next()*2.4,i*h+(this.rng.next()-.5)*4.5,
.16+this.rng.next()*.3,.07+this.rng.next()*.07,17,0,.4,.2)}this.counts.sparks+=r}dustPuff(s,t,e,i,a=2){const r=this.low?1:a;for(let l=0;l<r;
l++)this.dustIdx++,this.emit(this.dust,this.dustIdx,s.x+(this.rng.next()-.5)*.12,s.y+(this.rng.next()-.5)*.12,s.z+(this.rng.next()-.5)*.12,t*(
.6+this.rng.next())+(this.rng.next()-.5)*.9,.3+this.rng.next()*.7+Math.max(0,e)*.6,i*(.6+this.rng.next())+(this.rng.next()-.5)*.9,.45+this.rng.next(
)*.35,.14+this.rng.next()*.1,.4,1.8,0,2.4)}smokePuff(s,t=1,e=.5){this.smokeIdx++,this.emit(this.smoke,this.smokeIdx,s.x+(this.rng.next()-.5)
*.3,s.y+this.rng.next()*.2,s.z+(this.rng.next()-.5)*.3,(this.rng.next()-.5)*.7,1+this.rng.next()*1.2,(this.rng.next()-.5)*.7,1.2+this.rng.next(
)*1.1,e*(.75+this.rng.next()*.5)*(.8+.25*t),0,.7,0,2.8),this.counts.smoke++}impact(s,t,e,i,a="concrete"){const r=Math.hypot(t,e,i)||1,l=t/r,
h=e/r,f=i/r;a==="metal"?(this.sparkSpray(s,l,h,f,9),this.low||this.smokePuff(s,1.4,.16),this.impactMark(s,l,h,f,.1)):a==="glass"?(this.sparkSpray(
s,l,h,f,4),this.impactMark(s,l,h,f,.12)):(this.dustPuff(s,l,h,f,3),this.sparkBurst(s,2),this.impactMark(s,l,h,f,.12))}impactMark(s,t,e,i,a=.12)
{const r=this.marks[this.markIdx++%this.marks.length],l=Math.hypot(t,e,i)||1,h=t/l,f=e/l,d=i/l;r.mesh.rotationQuaternion=null,Math.abs(f)>.85?(
r.mesh.position.set(s.x,s.y+(f>0?.03:-.03),s.z),r.mesh.rotation.set(f>0?Math.PI/2:-Math.PI/2,0,0)):(r.mesh.position.set(s.x+h*.03,s.y+f*.03,
s.z+d*.03),r.mesh.rotation.set(0,0,0),this.tmp.set(s.x+h,s.y+f,s.z+d),r.mesh.lookAt(this.tmp));const g=a*(.8+this.rng.next()*.5);r.mesh.scaling.set(
g,g,g),r.mesh.setEnabled(!0),r.life=r.max}bloodDecal(s,t,e=1.4,i=0){if(!this.bloodEnabled)return;const a=this.decals[this.decalIdx++%this.decals.length];
a.mesh.position.x=s,a.mesh.position.z=t,a.mesh.position.y=i+.028+this.decalIdx%40*4e-4,a.mesh.rotation.y=this.rng.next()*Math.PI*2;const r=e*(
.8+this.rng.next()*.6);a.mesh.scaling.set(r,1,r),a.mesh.setEnabled(!0),a.life=a.max,this.counts.decals++}explosion(s,t=1){const e=Math.max(.5,
t),i=this.blasts[this.blastIdx++%this.blasts.length];i.mesh.position.copyFrom(s),i.mesh.setEnabled(!0),i.life=i.max=.17,i.size=3.2*e,i.grow=1.6,
i.mesh.scaling.set(i.size,i.size,i.size);const a=this.rings[this.ringIdx++%this.rings.length];a.mesh.position.set(s.x,.09,s.z),a.mesh.setEnabled(
!0),a.life=a.max=.5,a.size=1.6*e,a.grow=4.2,a.mesh.scaling.set(a.size,1,a.size);const r=this.low?5:11;for(let g=0;g<r;g++){const x=this.rng.next(
)*6.283,o=this.rng.next()*.9*e;this.flameIdx++,this.emit(this.flames,this.flameIdx,s.x+Math.cos(x)*o,s.y+.2+this.rng.next()*.7*e,s.z+Math.sin(
x)*o,Math.cos(x)*1.2,1.4+this.rng.next()*2.6,Math.sin(x)*1.2,.32+this.rng.next()*.5,(.9+this.rng.next()*.9)*e,0,1.2,0,.35)}const l=this.low?8:18;
for(let g=0;g<l;g++){const x=this.rng.next()*6.283,o=this.rng.next()*1.1*e;this.smokeIdx++,this.emit(this.smoke,this.smokeIdx,s.x+Math.cos(x)
*o,s.y+.3+this.rng.next()*1.4*e,s.z+Math.sin(x)*o,Math.cos(x)*(.5+this.rng.next()),1.3+this.rng.next()*2.2,Math.sin(x)*(.5+this.rng.next()),
1.8+this.rng.next()*1.6,(.7+this.rng.next()*.7)*e,0,.8,0,3),this.counts.smoke++}const h=this.low?14:32;for(let g=0;g<h;g++){const x=this.rng.next(
)*6.283,o=5+this.rng.next()*13;this.sparkIdx++,this.emit(this.sparks,this.sparkIdx,s.x,s.y+.3,s.z,Math.cos(x)*o,2+this.rng.next()*8,Math.sin(
x)*o,.3+this.rng.next()*.6,.08+this.rng.next()*.08,15,.4,.4,.2)}this.counts.sparks+=h;const f=this.scorches[this.scorchIdx++%this.scorches.length];
f.mesh.position.x=s.x,f.mesh.position.z=s.z;const d=4.2*e;f.mesh.scaling.set(d,1,d),f.mesh.rotation.y=this.rng.next()*6.283,f.mesh.setEnabled(
!0),f.life=f.max,this.counts.explosions++}carSmoke(s,t,e,i){const a=Math.max(0,Math.min(1,i));if(a<=.02)return;this.smokeAcc+=a*(this.low?.16:.34)
;let r=0;for(;this.smokeAcc>=1&&r++<3;)this.smokeAcc-=1,this.smokeIdx++,this.emit(this.smoke,this.smokeIdx,s+(this.rng.next()-.5)*.35,t+this.rng.next(
)*.2,e+(this.rng.next()-.5)*.35,(this.rng.next()-.5)*.5,1+this.rng.next()*1.3+a*.9,(this.rng.next()-.5)*.5,1.3+this.rng.next()*1.2,.34+this.rng.next(
)*.24+a*.2,0,.7,0,2.8),this.counts.smoke++;if(a>.68){this.flameAcc+=(a-.68)*(this.low?.5:1);let l=0;for(;this.flameAcc>=1&&l++<2;)this.flameAcc-=1,
this.flameIdx++,this.emit(this.flames,this.flameIdx,s+(this.rng.next()-.5)*.55,t+.05,e+(this.rng.next()-.5)*.55,(this.rng.next()-.5)*.5,1.5+this.rng.next(
)*1.5,(this.rng.next()-.5)*.5,.26+this.rng.next()*.3,.32+this.rng.next()*.22,0,1,0,.35)}}skidSegment(s,t,e,i,a=.28,r=1){const l=e-s,h=i-t,f=Math.hypot(
l,h);if(f<.05||f>14)return;const d=this.skids[this.skidIdx++%this.skids.length];d.mesh.position.set((s+e)*.5,d.mesh.position.y,(t+i)*.5),d.mesh.rotation.y=Math.atan2(
l,h),d.width=a*(.72+.28*Math.max(0,Math.min(1,r))),d.mesh.scaling.set(d.width,1,f+.08),d.mesh.setEnabled(!0),d.life=d.max,this.counts.skids++}
skid(s,t,e,i=.28,a=1){const r=Math.sin(e)*.3,l=Math.cos(e)*.3;this.skidSegment(s-r,t-l,s+r,t+l,i,a)}stepPuffs(s,t){for(const e of s){if(e.life<=0)
continue;if(e.life-=t,e.life<=0){e.mesh.setEnabled(!1);continue}if(e.vy-=e.grav*t,e.drag>0){const l=Math.max(0,1-e.drag*t);e.vx*=l,e.vz*=l}const i=e.mesh.position;
i.x+=e.vx*t,i.y+=e.vy*t,i.z+=e.vz*t,i.y<.035&&e.vy<0&&(i.y=.035,e.bounce>0?(e.vy=-e.vy*e.bounce,e.vx*=.55,e.vz*=.55,e.vy<.55&&(e.vy=0,e.bounce=0,
e.grav=0,e.vx=0,e.vz=0)):(e.vy=0,e.vx*=.4,e.vz*=.4));const a=e.life/e.max,r=e.size*(1+(1-a)*(e.grow-1));e.mesh.scaling.set(r,r,1)}}update(s)
{for(const t of this.tracers)t.life<=0||(t.life-=s,t.life<=0&&t.mesh.setEnabled(!1));for(const t of this.muzzle){if(t.life<=0)continue;if(t.life-=s,
t.life<=0){t.star.setEnabled(!1),t.glow.setEnabled(!1);continue}const e=t.life/t.max,i=t.size*(.45+.55*e);t.star.scaling.set(i,i,i);const a=i*1.7;
t.glow.scaling.set(a,a,a)}for(const t of this.blasts){if(t.life<=0)continue;if(t.life-=s,t.life<=0){t.mesh.setEnabled(!1);continue}const e=t.life/t.max,
i=t.size*(1+(1-e)*(t.grow-1));t.mesh.scaling.set(i,i,i)}for(const t of this.rings){if(t.life<=0)continue;if(t.life-=s,t.life<=0){t.mesh.setEnabled(
!1);continue}const e=t.life/t.max,i=t.size*(1+(1-e)*(t.grow-1));t.mesh.scaling.set(i,1,i)}this.stepPuffs(this.blood,s),this.stepPuffs(this.sparks,
s),this.stepPuffs(this.dust,s),this.stepPuffs(this.smoke,s),this.stepPuffs(this.flames,s);for(const t of this.shells){if(t.life<=0)continue;
if(t.life-=s,t.life<=0){t.mesh.setEnabled(!1);continue}if(t.rest)continue;t.vy-=14*s;const e=t.mesh.position;e.x+=t.vx*s,e.y+=t.vy*s,e.z+=t.vz*s,
t.mesh.rotation.x+=t.spin*s,t.mesh.rotation.z+=t.spin*.4*s,e.y<.03&&(e.y=.03,t.bounces++,t.bounces>2||Math.abs(t.vy)<.9?(t.vy=0,t.vx=0,t.vz=0,
t.rest=!0,t.mesh.rotation.x=Math.PI/2):(t.vy=Math.abs(t.vy)*.32,t.vx*=.55,t.vz*=.55,t.spin*=.5))}for(const t of this.decals)t.life<=0||(t.life-=s,
t.life<=0&&t.mesh.setEnabled(!1));for(const t of this.marks)t.life<=0||(t.life-=s,t.life<=0&&t.mesh.setEnabled(!1));for(const t of this.scorches)
t.life<=0||(t.life-=s,t.life<=0&&t.mesh.setEnabled(!1));for(const t of this.skids){if(t.life<=0)continue;if(t.life-=s,t.life<=0){t.mesh.setEnabled(
!1);continue}const e=3;if(t.life<e){const i=t.life/e;t.mesh.scaling.x=t.width*(.3+.7*i)}}}}
