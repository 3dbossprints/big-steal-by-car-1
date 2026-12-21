// @ts-nocheck
// First part of combat.ts. The rest is in combat.ts, which imports from here.
import{Color3 as h,Mesh as C,MeshBuilder as p,StandardMaterial as x,Texture as w,
Vector3 as I}from"./needle";
import{createBloodSplatTexture as P,createPuffTexture as y}from"./skins";
import{makeRng as z}from"./rng";
import{_}from'./combat';
function k(
u,e){const t=document.createElement("canvas");t.width=u,t.height=e;const s=t.getContext("2d");return{c:t,g:s}}
function v(u,e,t=!0,s=4){const i=new w(e.toDataURL("image/png")
,u,!1,!0,w.TRILINEAR_SAMPLINGMODE);return i.wrapU=w.CLAMP_ADDRESSMODE,i.wrapV=w.CLAMP_ADDRESSMODE,i.anisotropicFilteringLevel=s,t&&(i.hasAlpha=!0),i}
function E(u){const{
c:t,g:s}=k(128,128),i=z(313);s.clearRect(0,0,128,128),s.globalCompositeOperation="lighter";const a=7;for(let l=0;l<a;l++){const c=l/a*Math.PI*2+(i.next()-.5)*.55,d=(l%2?.32:.5)
*128*(.8+i.next()*.4),f=.05*128*(.8+i.next()*.5),b=128/2,g=128/2,m=b+Math.cos(c)*d,M=g+Math.sin(c)*d,o=-Math.sin(c)*f,n=Math.cos(c)*f,S=s.createLinearGradient(b,g,m,M);S.addColorStop(
0,"rgba(255,246,210,0.95)"),S.addColorStop(.5,"rgba(255,198,100,0.5)"),S.addColorStop(1,"rgba(255,140,40,0)"),s.fillStyle=S,s.beginPath(),s.moveTo(b+o,g+n),s.lineTo(m,M),
s.lineTo(b-o,g-n),s.closePath(),s.fill()}const r=s.createRadialGradient(128/2,128/2,1,128/2,128/2,128*.3);return r.addColorStop(0,"rgba(255,255,242,1)"),r.addColorStop(.35,
"rgba(255,226,156,0.85)"),r.addColorStop(1,"rgba(255,150,60,0)"),s.fillStyle=r,s.fillRect(0,0,128,128),v(u,t,!0)}
function T(u){const{c:t,g:s}=k(96,96);s.clearRect(0,0,96,
96);const i=s.createRadialGradient(96/2,96/2,1,96/2,96/2,96/2);return i.addColorStop(0,"rgba(255,240,205,0.95)"),i.addColorStop(.3,"rgba(255,196,110,0.55)"),i.addColorStop(
.65,"rgba(255,140,60,0.18)"),i.addColorStop(1,"rgba(255,110,40,0)"),s.fillStyle=i,s.fillRect(0,0,96,96),v(u,t,!0)}
function D(u){const{c:s,g:i}=k(16,64),a=i.createLinearGradient(
0,0,0,64);a.addColorStop(0,"rgba(255,214,140,0)"),a.addColorStop(.22,"rgba(255,232,180,0.7)"),a.addColorStop(.5,"rgba(255,255,240,1)"),a.addColorStop(.78,"rgba(255,232,180,0.7)")
,a.addColorStop(1,"rgba(255,214,140,0)"),i.fillStyle=a,i.fillRect(0,0,16,64),i.globalCompositeOperation="destination-in";const r=i.createLinearGradient(0,0,16,0);return r.addColorStop(
0,"rgba(0,0,0,0)"),r.addColorStop(.35,"rgba(0,0,0,1)"),r.addColorStop(.65,"rgba(0,0,0,1)"),r.addColorStop(1,"rgba(0,0,0,0)"),i.fillStyle=r,i.fillRect(0,0,16,64),v(u,s,!0)
}
function L(u){const{c:t,g:s}=k(96,96),i=z(4242);s.clearRect(0,0,96,96);for(let a=0;a<9;a++){const r=15+i.next()*17,l=96/2+(i.next()-.5)*28,c=96/2+(i.next()-.5)*28,d=160+Math.floor(
i.next()*70),f=s.createRadialGradient(l,c,1,l,c,r);f.addColorStop(0,`rgba(${d},${d},${d},0.5)`),f.addColorStop(.6,`rgba(${d-26},${d-26},${d-24},0.24)`),f.addColorStop(1,"rgba(70,70,74,0)")
,s.fillStyle=f,s.beginPath(),s.arc(l,c,r,0,Math.PI*2),s.fill()}return v(u,t,!0)}
function R(u){const{c:t,g:s}=k(128,128);s.clearRect(0,0,128,128);const i=s.createRadialGradient(
128*.5,128*.6,2,128*.5,128*.52,128*.5);return i.addColorStop(0,"rgba(255,250,224,0.96)"),i.addColorStop(.22,"rgba(255,214,96,0.9)"),i.addColorStop(.52,"rgba(255,124,34,0.58)")
,i.addColorStop(.8,"rgba(196,44,10,0.22)"),i.addColorStop(1,"rgba(120,20,0,0)"),s.fillStyle=i,s.fillRect(0,0,128,128),v(u,t,!0)}
function A(u){const{c:t,g:s}=k(64,64),i=z(
818);s.clearRect(0,0,64,64);const a=s.createRadialGradient(64/2,64/2,1,64/2,64/2,64/2);a.addColorStop(0,"rgba(8,8,10,0.95)"),a.addColorStop(.28,"rgba(16,15,17,0.9)"),a.addColorStop(
.46,"rgba(64,58,52,0.5)"),a.addColorStop(.7,"rgba(30,28,26,0.18)"),a.addColorStop(1,"rgba(0,0,0,0)"),s.fillStyle=a,s.fillRect(0,0,64,64);for(let r=0;r<7;r++){const l=i.next(
)*6.283,c=9+i.next()*17;s.strokeStyle="rgba(12,11,12,0.5)",s.lineWidth=1+i.next(),s.beginPath(),s.moveTo(64/2,64/2),s.lineTo(64/2+Math.cos(l)*c,64/2+Math.sin(l)*c),s.stroke(
)}return v(u,t,!0)}
function F(u){const{c:t,g:s}=k(64,64);s.clearRect(0,0,64,64);const i=s.createRadialGradient(64/2,64/2,2,64/2,64/2,64/2);return i.addColorStop(0,"rgba(6,6,8,0.82)")
,i.addColorStop(.45,"rgba(10,10,12,0.62)"),i.addColorStop(.8,"rgba(14,13,14,0.2)"),i.addColorStop(1,"rgba(0,0,0,0)"),s.fillStyle=i,s.fillRect(0,0,64,64),v(u,t,!0)}
function W(
u){const{c:s,g:i}=k(64,8);i.clearRect(0,0,64,8);const a=i.createLinearGradient(0,0,64,0);a.addColorStop(0,"rgba(8,8,10,0)"),a.addColorStop(.16,"rgba(8,8,10,0.5)"),a.addColorStop(
.5,"rgba(10,10,12,0.68)"),a.addColorStop(.84,"rgba(8,8,10,0.5)"),a.addColorStop(1,"rgba(8,8,10,0)"),i.fillStyle=a,i.fillRect(0,0,64,8),i.fillStyle="rgba(0,0,0,0.22)";for(
const r of[.34,.62])i.fillRect(Math.round(64*r),0,2,8);return v(u,s,!0,8)}
function B(u){const{c:t,g:s}=k(128,128);s.clearRect(0,0,128,128);const i=s.createRadialGradient(
128/2,128/2,128*.16,128/2,128/2,128*.5);return i.addColorStop(0,"rgba(255,220,160,0)"),i.addColorStop(.5,"rgba(255,214,150,0.5)"),i.addColorStop(.78,"rgba(255,180,110,0.34)")
,i.addColorStop(1,"rgba(255,150,80,0)"),s.fillStyle=i,s.fillRect(0,0,128,128),v(u,t,!0)}
const __combatExtra0={muzzleFlash(e,t=!1){const s=this.muzzle[this.muzzleIdx++%this.muzzle.length],
i=(t?2:1.3)*(.85+this.rng.next()*.3);s.star.position.copyFrom(e),s.star.scaling.set(i,i,i),s.star.setEnabled(!0),s.glow.position.copyFrom(e);const a=i*1.7;s.glow.scaling.set(
a,a,a),s.glow.setEnabled(!0),s.size=i,s.max=s.life=t?.07:.05,this.counts.muzzle++;const r=this.low?2:t?5:3;for(let l=0;l<r;l++){const c=5+this.rng.next()*(t?9:5);this.sparkIdx++,
this.emit(this.sparks,this.sparkIdx,e.x,e.y,e.z,(this.rng.next()-.5)*c,(this.rng.next()-.2)*c*.4,(this.rng.next()-.5)*c,.1+this.rng.next()*.12,.07+this.rng.next()*.05,9,0,
.3,.25)}this.low||(this.smokeIdx++,this.emit(this.smoke,this.smokeIdx,e.x,e.y+.05,e.z,(this.rng.next()-.5)*.5,.5+this.rng.next()*.4,(this.rng.next()-.5)*.5,.4+this.rng.next(
)*.25,t?.2:.14,0,1.2,0,2.4))},bloodBurst(e,t,s,i=!1){if(!this.bloodEnabled)return;const a=this.low?i?9:5:i?18:9;for(let l=0;l<a;l++){const c=i?3.2:2.2;this.bloodIdx++,this.emit(
this.blood,this.bloodIdx,e.x+(this.rng.next()-.5)*.3,e.y+(this.rng.next()-.5)*.5,e.z+(this.rng.next()-.5)*.3,t*c*(.4+this.rng.next())+(this.rng.next()-.5)*2.2,.6+this.rng.next(
)*(i?2.6:1.8),s*c*(.4+this.rng.next())+(this.rng.next()-.5)*2.2,.32+this.rng.next()*.38,(i?.17:.12)*(.7+this.rng.next()*.7),3.2,1.5,0,2)}const r=this.low?i?5:3:i?10:5;for(
let l=0;l<r;l++){const c=i?4.4:3.2;this.bloodIdx++,this.emit(this.blood,this.bloodIdx,e.x+(this.rng.next()-.5)*.15,e.y+(this.rng.next()-.3)*.3,e.z+(this.rng.next()-.5)*.15,
t*c*(.3+this.rng.next())+(this.rng.next()-.5)*1.8,.8+this.rng.next()*2.2,s*c*(.3+this.rng.next())+(this.rng.next()-.5)*1.8,.55+this.rng.next()*.4,.05+this.rng.next()*.03,
17,0,.2,.8)}this.counts.blood+=a+r},debris(e,t=14){if(this.debrisChunks.length===0)return;const s=this.low?Math.max(4,Math.round(t*.45)):t;for(let i=0;i<s;i++){const a=this.debrisChunks[this.debrisIdx++%this.debrisChunks.length],
r=this.rng.next()*6.283,l=3+this.rng.next()*9;a.mesh.position.set(e.x+(this.rng.next()-.5)*.4,e.y+.25+this.rng.next()*.5,e.z+(this.rng.next()-.5)*.4),a.mesh.rotation.set(
this.rng.next()*3,this.rng.next()*3,this.rng.next()*3),a.vx=Math.cos(r)*l,a.vy=3+this.rng.next()*7,a.vz=Math.sin(r)*l,a.life=a.max=2.4+this.rng.next()*1.6,a.spin=6+this.rng.next(
)*12,a.bounces=0,a.size=.6+this.rng.next()*.9,a.mesh.scaling.set(a.size,a.size,a.size),a.mesh.setEnabled(!0)}this.counts.debris+=s},tyreSmoke(e,t,s,i=1){const a=Math.max(
0,Math.min(1,i));if(a<=.02||this.tyrePuffs.length===0)return;this.tyreAcc+=a*(this.low?.2:.42);let r=0;for(;this.tyreAcc>=1&&r++<2;)this.tyreAcc-=1,this.tyreIdx++,this.emit(
this.tyrePuffs,this.tyreIdx,e+(this.rng.next()-.5)*.2,t+.05,s+(this.rng.next()-.5)*.2,(this.rng.next()-.5)*.8,.5+this.rng.next()*.9,(this.rng.next()-.5)*.8,.7+this.rng.next(
)*.6,(.3+this.rng.next()*.2)*(.7+.35*a),-.15,1.4,0,2.6),this.counts.smoke++},impactMark(e,t,s,i,a=.12){const r=this.marks[this.markIdx++%this.marks.length],l=Math.hypot(t,
s,i)||1,c=t/l,d=s/l,f=i/l;r.mesh.rotationQuaternion=null,Math.abs(d)>.85?(r.mesh.position.set(e.x,e.y+(d>0?.03:-.03),e.z),r.mesh.rotation.set(d>0?Math.PI/2:-Math.PI/2,0,0)
):(r.mesh.position.set(e.x+c*.03,e.y+d*.03,e.z+f*.03),r.mesh.rotation.set(0,0,0),this.tmp.set(e.x+c,e.y+d,e.z+f),r.mesh.lookAt(this.tmp));const b=a*(.8+this.rng.next()*.5)
;r.mesh.scaling.set(b,b,b),r.mesh.setEnabled(!0),r.life=r.max},explosion(e,t=1){const s=Math.max(.5,t),i=this.blasts[this.blastIdx++%this.blasts.length];i.mesh.position.copyFrom(
e),i.mesh.setEnabled(!0),i.life=i.max=.17,i.size=3.2*s,i.grow=1.6,i.mesh.scaling.set(i.size,i.size,i.size);const a=this.blasts[this.blastIdx++%this.blasts.length];a.mesh.position.copyFrom(
e),a.mesh.setEnabled(!0),a.life=a.max=.11,a.size=6.4*s,a.grow=1.25,a.mesh.scaling.set(a.size,a.size,a.size),this.debris(e,16);const r=this.rings[this.ringIdx++%this.rings.length];
r.mesh.position.set(e.x,.09,e.z),r.mesh.setEnabled(!0),r.life=r.max=.5,r.size=1.6*s,r.grow=4.2,r.mesh.scaling.set(r.size,1,r.size);const l=this.low?5:11;for(let g=0;g<l;g++)
{const m=this.rng.next()*6.283,M=this.rng.next()*.9*s;this.flameIdx++,this.emit(this.flames,this.flameIdx,e.x+Math.cos(m)*M,e.y+.2+this.rng.next()*.7*s,e.z+Math.sin(m)*M,
Math.cos(m)*1.2,1.4+this.rng.next()*2.6,Math.sin(m)*1.2,.32+this.rng.next()*.5,(.9+this.rng.next()*.9)*s,0,1.2,0,.35)}const c=this.low?8:18;for(let g=0;g<c;g++){const m=this.rng.next(
)*6.283,M=this.rng.next()*1.1*s;this.smokeIdx++,this.emit(this.smoke,this.smokeIdx,e.x+Math.cos(m)*M,e.y+.3+this.rng.next()*1.4*s,e.z+Math.sin(m)*M,Math.cos(m)*(.5+this.rng.next(
)),1.3+this.rng.next()*2.2,Math.sin(m)*(.5+this.rng.next()),1.8+this.rng.next()*1.6,(.7+this.rng.next()*.7)*s,0,.8,0,3),this.counts.smoke++}const d=this.low?14:32;for(let g=0;
g<d;g++){const m=this.rng.next()*6.283,M=5+this.rng.next()*13;this.sparkIdx++,this.emit(this.sparks,this.sparkIdx,e.x,e.y+.3,e.z,Math.cos(m)*M,2+this.rng.next()*8,Math.sin(
m)*M,.3+this.rng.next()*.6,.08+this.rng.next()*.08,15,.4,.4,.2)}this.counts.sparks+=d;const f=this.scorches[this.scorchIdx++%this.scorches.length];f.mesh.position.x=e.x,f.mesh.position.z=e.z;
const b=4.2*s;f.mesh.scaling.set(b,1,b),f.mesh.rotation.y=this.rng.next()*6.283,f.mesh.setEnabled(!0),f.life=f.max,this.counts.explosions++},stepPuffs(e,t){for(const s of e)
{if(s.life<=0)continue;if(s.life-=t,s.life<=0){s.mesh.setEnabled(!1);continue}if(s.vy-=s.grav*t,s.drag>0){const l=Math.max(0,1-s.drag*t);s.vx*=l,s.vz*=l}const i=s.mesh.position;
i.x+=s.vx*t,i.y+=s.vy*t,i.z+=s.vz*t,i.y<.035&&s.vy<0&&(i.y=.035,s.bounce>0?(s.vy=-s.vy*s.bounce,s.vx*=.55,s.vz*=.55,s.vy<.55&&(s.vy=0,s.bounce=0,s.grav=0,s.vx=0,s.vz=0)):(
s.vy=0,s.vx*=.4,s.vz*=.4));const a=s.life/s.max,r=s.size*(1+(1-a)*(s.grow-1));s.mesh.scaling.set(r,r,1)}}};
export{D,E,T,L,R,B,A,F,W,__combatExtra0};
