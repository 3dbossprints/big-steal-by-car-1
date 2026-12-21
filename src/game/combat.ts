// @ts-nocheck
// Second part of combat.ts. The first part is in combatBase.ts.
import{Color3 as h,Mesh as C,MeshBuilder as p,StandardMaterial as x,Texture as w,Vector3 as I}
from"./needle";
import{createBloodSplatTexture as P,createPuffTexture as y}from"./skins";
import{makeRng as z}from"./rng";
import{D,E,T,L,R,B,A,F,W}from'./combatBase';
import{
__combatExtra0}from'./combatBase';
interface _{[k:string]:any}
class _{constructor(e,t=!1){this.scene=e;this.low=t,this.tracerMat=new x("fxTracer",e),this.tracerMat.disableLighting=!0,
this.tracerMat.diffuseColor=new h(0,0,0),this.tracerMat.specularColor=new h(0,0,0),this.tracerMat.emissiveTexture=D(e),this.tracerMat.emissiveColor=new h(3.6,2.9,1.5),this.tracerMat.alphaMode=1,
this.tracerMat.backFaceCulling=!1,this.tracerMat.disableDepthWrite=!0,this.flashMat=new x("fxFlash",e),this.flashMat.disableLighting=!0,this.flashMat.emissiveTexture=E(e)
,this.flashMat.emissiveColor=new h(2.8,2.2,1.3),this.flashMat.diffuseColor=new h(0,0,0),this.flashMat.specularColor=new h(0,0,0),this.flashMat.alphaMode=1,this.flashMat.backFaceCulling=!1,
this.flashMat.disableDepthWrite=!0,this.glowMat=new x("fxGlow",e),this.glowMat.disableLighting=!0,this.glowMat.emissiveTexture=T(e),this.glowMat.emissiveColor=new h(1.9,1.4,
.8),this.glowMat.diffuseColor=new h(0,0,0),this.glowMat.specularColor=new h(0,0,0),this.glowMat.alphaMode=1,this.glowMat.backFaceCulling=!1,this.glowMat.disableDepthWrite=!0,
this.bloodMat=new x("fxBlood",e),this.bloodMat.disableLighting=!0,this.bloodMat.emissiveTexture=y(e,"#b3111b"),this.bloodMat.emissiveColor=new h(1.2,.15,.13),this.bloodMat.diffuseColor=new h(
0,0,0),this.bloodMat.specularColor=new h(0,0,0),this.bloodMat.disableDepthWrite=!0,this.sparkMat=new x("fxSpark",e),this.sparkMat.disableLighting=!0,this.sparkMat.emissiveTexture=y(
e,"#ffe2a0"),this.sparkMat.emissiveColor=new h(3.4,2.6,1.3),this.sparkMat.diffuseColor=new h(0,0,0),this.sparkMat.specularColor=new h(0,0,0),this.sparkMat.alphaMode=1,this.sparkMat.disableDepthWrite=!0,
this.dustMat=new x("fxDust",e),this.dustMat.disableLighting=!0,this.dustMat.emissiveTexture=y(e,"#c9b9a2"),this.dustMat.emissiveColor=new h(.5,.46,.4),this.dustMat.diffuseColor=new h(
0,0,0),this.dustMat.specularColor=new h(0,0,0),this.dustMat.disableDepthWrite=!0;const s=L(e);this.smokeMat=new x("fxSmoke",e),this.smokeMat.disableLighting=!0,this.smokeMat.emissiveTexture=s,
this.smokeMat.emissiveColor=new h(.3,.3,.32),this.smokeMat.diffuseColor=new h(0,0,0),this.smokeMat.specularColor=new h(0,0,0),this.smokeMat.disableDepthWrite=!0,this.flameMat=new x(
"fxFlame",e),this.flameMat.disableLighting=!0,this.flameMat.emissiveTexture=R(e),this.flameMat.emissiveColor=new h(2.4,2,1.4),this.flameMat.diffuseColor=new h(0,0,0),this.flameMat.specularColor=new h(
0,0,0),this.flameMat.alphaMode=1,this.flameMat.backFaceCulling=!1,this.flameMat.disableDepthWrite=!0,this.ringMat=new x("fxRing",e),this.ringMat.disableLighting=!0,this.ringMat.emissiveTexture=B(
e),this.ringMat.emissiveColor=new h(1.6,1.2,.7),this.ringMat.diffuseColor=new h(0,0,0),this.ringMat.specularColor=new h(0,0,0),this.ringMat.alphaMode=1,this.ringMat.backFaceCulling=!1,
this.ringMat.disableDepthWrite=!0,this.holeMat=new x("fxHole",e),this.holeMat.disableLighting=!0,this.holeMat.diffuseTexture=A(e),this.holeMat.diffuseColor=new h(1,1,1),this.holeMat.specularColor=new h(
0,0,0),this.holeMat.backFaceCulling=!1,this.holeMat.disableDepthWrite=!0,this.scorchMat=new x("fxScorch",e),this.scorchMat.disableLighting=!0,this.scorchMat.diffuseTexture=F(
e),this.scorchMat.diffuseColor=new h(1,1,1),this.scorchMat.specularColor=new h(0,0,0),this.scorchMat.backFaceCulling=!1,this.scorchMat.disableDepthWrite=!0,this.skidMat=new x(
"fxSkid",e),this.skidMat.disableLighting=!0,this.skidMat.diffuseTexture=W(e),this.skidMat.diffuseColor=new h(1,1,1),this.skidMat.specularColor=new h(0,0,0),this.skidMat.backFaceCulling=!1,
this.skidMat.disableDepthWrite=!0,this.shellMat=new x("fxShell",e),this.shellMat.diffuseColor=new h(.85,.62,.22),this.shellMat.emissiveColor=new h(.3,.2,.05),this.shellMat.specularColor=new h(
1,.9,.6),this.shellMat.specularPower=90,this.glassMat=new x("fxGlass",e),this.glassMat.disableLighting=!0,this.glassMat.emissiveTexture=y(e,"#dff2ff"),this.glassMat.emissiveColor=new h(
1.7,2,2.3),this.glassMat.diffuseColor=new h(0,0,0),this.glassMat.specularColor=new h(0,0,0),this.glassMat.alphaMode=1,this.glassMat.disableDepthWrite=!0,this.debrisMat=new x(
"fxDebris",e),this.debrisMat.diffuseColor=new h(.07,.07,.08),this.debrisMat.specularColor=new h(.3,.3,.32),this.debrisMat.specularPower=40,this.tyreSmokeMat=new x("fxTyreSmoke",
e),this.tyreSmokeMat.disableLighting=!0,this.tyreSmokeMat.emissiveTexture=s,this.tyreSmokeMat.emissiveColor=new h(.62,.62,.63),this.tyreSmokeMat.diffuseColor=new h(0,0,0)
,this.tyreSmokeMat.specularColor=new h(0,0,0),this.tyreSmokeMat.disableDepthWrite=!0;const i=t?2:4;for(let o=0;o<i;o++){const n=new x("fxSplat"+o,e),S=P(e,300+o*17);n.diffuseTexture=S,
n.emissiveTexture=S,n.emissiveColor=new h(.32,.02,.02),n.diffuseColor=new h(.55,.55,.55),n.specularColor=new h(.25,.1,.1),n.useAlphaFromDiffuseTexture=!0,n.backFaceCulling=!1,
n.disableDepthWrite=!0,this.splatMats.push(n)}const a=t?10:20;for(let o=0;o<a;o++){const n=p.CreateBox("fxTracer"+o,{width:.045,height:.045,depth:1},e);n.material=this.tracerMat,
n.isPickable=!1,n.setEnabled(!1),this.tracers.push({mesh:n,life:0,max:.06})}const r=t?5:8;for(let o=0;o<r;o++){const n=p.CreatePlane("fxFlash"+o,{size:.62},e);n.material=this.flashMat,
n.billboardMode=C.BILLBOARDMODE_ALL,n.isPickable=!1,n.setEnabled(!1);const S=p.CreatePlane("fxFlashGlow"+o,{size:.62},e);S.material=this.glowMat,S.billboardMode=C.BILLBOARDMODE_ALL,
S.isPickable=!1,S.setEnabled(!1),this.muzzle.push({star:n,glow:S,life:0,size:1,max:.06})}const l=t?44:110;for(let o=0;o<l;o++){const n=p.CreatePlane("fxBlood"+o,{size:1},
e);n.material=this.bloodMat,n.billboardMode=C.BILLBOARDMODE_ALL,n.isPickable=!1,n.setEnabled(!1),this.blood.push({mesh:n,vx:0,vy:0,vz:0,life:0,max:1,size:.12,grav:12,drag:0,
bounce:0,grow:1})}const c=t?18:48;for(let o=0;o<c;o++){const n=p.CreatePlane("fxSpark"+o,{size:1},e);n.material=this.sparkMat,n.billboardMode=C.BILLBOARDMODE_ALL,n.isPickable=!1,
n.setEnabled(!1),this.sparks.push({mesh:n,vx:0,vy:0,vz:0,life:0,max:1,size:.08,grav:16,drag:0,bounce:.35,grow:.25})}this.makePuffs(this.dust,"fxDust",t?12:34,this.dustMat,
e),this.makePuffs(this.smoke,"fxSmoke",t?34:96,this.smokeMat,e),this.makePuffs(this.flames,"fxFlame",t?12:26,this.flameMat,e);for(let o=0;o<5;o++){const n=p.CreatePlane("fxBlast"+o,
{size:1},e);n.material=this.glowMat,n.billboardMode=C.BILLBOARDMODE_ALL,n.isPickable=!1,n.setEnabled(!1),this.blasts.push({mesh:n,life:0,max:.16,size:3,grow:1.5})}for(let o=0;
o<2;o++){const n=p.CreateGround("fxRing"+o,{width:1,height:1},e);n.material=this.ringMat,n.isPickable=!1,n.setEnabled(!1),this.rings.push({mesh:n,life:0,max:.5,size:4,grow:3.2}
)}const d=t?12:24;for(let o=0;o<d;o++){const n=p.CreateCylinder("fxShell"+o,{diameter:.024,height:.055,tessellation:8},e);n.material=this.shellMat,n.isPickable=!1,n.setEnabled(
!1),this.shells.push({mesh:n,vx:0,vy:0,vz:0,life:0,spin:0,bounces:0,rest:!1})}const f=t?24:48;for(let o=0;o<f;o++){const n=p.CreateGround("fxDecal"+o,{width:1,height:1},e)
;n.material=this.splatMats[o%this.splatMats.length],n.isPickable=!1,n.setEnabled(!1),n.position.y=.025+o*6e-4,this.decals.push({mesh:n,life:0,max:45})}const b=t?18:44;for(
let o=0;o<b;o++){const n=p.CreatePlane("fxHole"+o,{size:1},e);n.material=this.holeMat,n.isPickable=!1,n.setEnabled(!1),this.marks.push({mesh:n,life:0,max:14})}for(let o=0;
o<6;o++){const n=p.CreateGround("fxScorch"+o,{width:1,height:1},e);n.material=this.scorchMat,n.isPickable=!1,n.setEnabled(!1),n.position.y=.036+o*8e-4,this.scorches.push(
{mesh:n,life:0,max:40})}const g=t?160:300;for(let o=0;o<g;o++){const n=p.CreateGround("fxSkid"+o,{width:1,height:1},e);n.material=this.skidMat,n.isPickable=!1,n.setEnabled(
!1),n.position.y=.046+o%24*9e-4,this.skids.push({mesh:n,life:0,max:24,width:.28})}const m=t?20:44;this.makePuffs(this.glass,"fxGlass",m,this.glassMat,e);const M=t?12:26;for(
let o=0;o<M;o++){const n=p.CreateBox("fxDebris"+o,{width:.12,height:.07,depth:.16},e);n.material=this.debrisMat,n.isPickable=!1,n.setEnabled(!1),this.debrisChunks.push({mesh:n,
vx:0,vy:0,vz:0,life:0,max:3.2,spin:0,bounces:0,size:1})}this.makePuffs(this.tyrePuffs,"fxTyreSmoke",t?18:40,this.tyreSmokeMat,e)}scene;tracers=[];muzzle=[];blood=[];sparks=[];
dust=[];smoke=[];flames=[];blasts=[];rings=[];shells=[];decals=[];marks=[];scorches=[];skids=[];glass=[];debrisChunks=[];tyrePuffs=[];tracerMat;glassMat;debrisMat;tyreSmokeMat;
flashMat;glowMat;bloodMat;sparkMat;dustMat;smokeMat;flameMat;ringMat;holeMat;scorchMat;skidMat;shellMat;splatMats=[];rng=z(9001);tmp=new I;tracerIdx=0;bloodIdx=0;sparkIdx=0;
dustIdx=0;smokeIdx=0;flameIdx=0;blastIdx=0;ringIdx=0;shellIdx=0;decalIdx=0;markIdx=0;scorchIdx=0;skidIdx=0;muzzleIdx=0;glassIdx=0;debrisIdx=0;tyreIdx=0;footCd=0;smokeAcc=0;
flameAcc=0;tyreAcc=0;low;bloodEnabled=!0;counts={tracers:0,blood:0,decals:0,shells:0,muzzle:0,sparks:0,smoke:0,skids:0,explosions:0,glass:0,debris:0};makePuffs(e,t,s,i,a)
{for(let r=0;r<s;r++){const l=p.CreatePlane(t+r,{size:1},a);l.material=i,l.billboardMode=C.BILLBOARDMODE_ALL,l.isPickable=!1,l.setEnabled(!1),e.push({mesh:l,vx:0,vy:0,vz:0,
life:0,max:1,size:.2,grav:0,drag:0,bounce:0,grow:1})}}emit(e,t,s,i,a,r,l,c,d,f,b,g,m,M){const o=e[t%e.length];o.mesh.position.set(s,i,a),o.vx=r,o.vy=l,o.vz=c,o.life=o.max=d,
o.size=f,o.grav=b,o.drag=g,o.bounce=m,o.grow=M,o.mesh.scaling.set(f,f,1),o.mesh.setEnabled(!0)}tracer(e,t){const s=this.tracers[this.tracerIdx++%this.tracers.length],i=t.subtract(
e),a=i.length();a<.05||(s.mesh.position.copyFrom(e).addInPlace(i.scale(.5)),s.mesh.lookAt(t),s.mesh.scaling.set(1,1,a),s.mesh.setEnabled(!0),s.life=s.max,this.counts.tracers++)
}shell(e,t,s,i=0,a=0){const r=this.shells[this.shellIdx++%this.shells.length];r.mesh.position.copyFrom(e),r.vx=t*(1.8+this.rng.next()*1.4)+i*.8,r.vy=2+this.rng.next()*1.4,
r.vz=s*(1.8+this.rng.next()*1.4)+a*.8,r.life=2.4,r.spin=10+this.rng.next()*14,r.bounces=0,r.rest=!1,r.mesh.rotationQuaternion=null,r.mesh.setEnabled(!0),this.counts.shells++}
sparkBurst(e,t=6){const s=this.low?Math.max(2,Math.round(t*.6)):t;for(let i=0;i<s;i++)this.sparkIdx++,this.emit(this.sparks,this.sparkIdx,e.x,e.y,e.z,(this.rng.next()-.5)
*6,this.rng.next()*3.5,(this.rng.next()-.5)*6,.16+this.rng.next()*.22,.07+this.rng.next()*.06,16,0,.35,.25);this.counts.sparks+=s}sparkSpray(e,t,s,i,a=8){const r=this.low?Math.max(
3,Math.round(a*.5)):a;for(let l=0;l<r;l++){const c=3+this.rng.next()*8;this.sparkIdx++,this.emit(this.sparks,this.sparkIdx,e.x+t*.06,e.y+s*.06,e.z+i*.06,t*c+(this.rng.next(
)-.5)*4.5,s*c+.8+this.rng.next()*2.4,i*c+(this.rng.next()-.5)*4.5,.16+this.rng.next()*.3,.07+this.rng.next()*.07,17,0,.4,.2)}this.counts.sparks+=r}glassBurst(e,t=0,s=0){if(
this.glass.length===0)return;const i=this.low?7:15;for(let a=0;a<i;a++){const r=1.6+this.rng.next()*4.2;this.glassIdx++,this.emit(this.glass,this.glassIdx,e.x+(this.rng.next(
)-.5)*.3,e.y+(this.rng.next()-.5)*.3,e.z+(this.rng.next()-.5)*.3,t*r+(this.rng.next()-.5)*3.4,.8+this.rng.next()*3,s*r+(this.rng.next()-.5)*3.4,.45+this.rng.next()*.55,.045+this.rng.next(
)*.055,13,.4,.25,.55)}this.counts.glass+=i}footDust(e,t,s){this.footCd>0||(this.footCd=this.low?.42:.16,this.dustIdx++,this.emit(this.dust,this.dustIdx,e+(this.rng.next()
-.5)*.1,t+.04,s+(this.rng.next()-.5)*.1,(this.rng.next()-.5)*.5,.25+this.rng.next()*.3,(this.rng.next()-.5)*.5,.35+this.rng.next()*.2,.1+this.rng.next()*.06,-.1,2.2,0,2.2)
)}dustPuff(e,t,s,i,a=2){const r=this.low?1:a;for(let l=0;l<r;l++)this.dustIdx++,this.emit(this.dust,this.dustIdx,e.x+(this.rng.next()-.5)*.12,e.y+(this.rng.next()-.5)*.12,
e.z+(this.rng.next()-.5)*.12,t*(.6+this.rng.next())+(this.rng.next()-.5)*.9,.3+this.rng.next()*.7+Math.max(0,s)*.6,i*(.6+this.rng.next())+(this.rng.next()-.5)*.9,.45+this.rng.next(
)*.35,.14+this.rng.next()*.1,.4,1.8,0,2.4)}smokePuff(e,t=1,s=.5){this.smokeIdx++,this.emit(this.smoke,this.smokeIdx,e.x+(this.rng.next()-.5)*.3,e.y+this.rng.next()*.2,e.z+(
this.rng.next()-.5)*.3,(this.rng.next()-.5)*.7,1+this.rng.next()*1.2,(this.rng.next()-.5)*.7,1.2+this.rng.next()*1.1,s*(.75+this.rng.next()*.5)*(.8+.25*t),0,.7,0,2.8),this.counts.smoke++}
impact(e,t,s,i,a="concrete"){const r=Math.hypot(t,s,i)||1,l=t/r,c=s/r,d=i/r;a==="metal"?(this.sparkSpray(e,l,c,d,9),this.low||this.smokePuff(e,1.4,.16),this.impactMark(e,
l,c,d,.1)):a==="glass"?(this.sparkSpray(e,l,c,d,4),this.impactMark(e,l,c,d,.12)):(this.dustPuff(e,l,c,d,3),this.sparkBurst(e,2),this.impactMark(e,l,c,d,.12))}bloodDecal(e,
t,s=1.4,i=0){if(!this.bloodEnabled)return;const a=this.decals[this.decalIdx++%this.decals.length];a.mesh.position.x=e,a.mesh.position.z=t,a.mesh.position.y=i+.028+this.decalIdx%40*4e-4,
a.mesh.rotation.y=this.rng.next()*Math.PI*2;const r=s*(.8+this.rng.next()*.6);a.mesh.scaling.set(r,1,r),a.mesh.setEnabled(!0),a.life=a.max,this.counts.decals++}carSmoke(e,
t,s,i){const a=Math.max(0,Math.min(1,i));if(a<=.02)return;this.smokeAcc+=a*(this.low?.16:.34);let r=0;for(;this.smokeAcc>=1&&r++<3;)this.smokeAcc-=1,this.smokeIdx++,this.emit(
this.smoke,this.smokeIdx,e+(this.rng.next()-.5)*.35,t+this.rng.next()*.2,s+(this.rng.next()-.5)*.35,(this.rng.next()-.5)*.5,1+this.rng.next()*1.3+a*.9,(this.rng.next()-.5)
*.5,1.3+this.rng.next()*1.2,.34+this.rng.next()*.24+a*.2,0,.7,0,2.8),this.counts.smoke++;if(a>.68){this.flameAcc+=(a-.68)*(this.low?.5:1);let l=0;for(;this.flameAcc>=1&&l++<2;
)this.flameAcc-=1,this.flameIdx++,this.emit(this.flames,this.flameIdx,e+(this.rng.next()-.5)*.55,t+.05,s+(this.rng.next()-.5)*.55,(this.rng.next()-.5)*.5,1.5+this.rng.next(
)*1.5,(this.rng.next()-.5)*.5,.26+this.rng.next()*.3,.32+this.rng.next()*.22,0,1,0,.35)}}skidSegment(e,t,s,i,a=.28,r=1){const l=s-e,c=i-t,d=Math.hypot(l,c);if(d<.05||d>14)
return;const f=this.skids[this.skidIdx++%this.skids.length];f.mesh.position.set((e+s)*.5,f.mesh.position.y,(t+i)*.5),f.mesh.rotation.y=Math.atan2(l,c),f.width=a*(.72+.28*Math.max(
0,Math.min(1,r))),f.mesh.scaling.set(f.width,1,d+.08),f.mesh.setEnabled(!0),f.life=f.max,this.counts.skids++}skid(e,t,s,i=.28,a=1){const r=Math.sin(s)*.3,l=Math.cos(s)*.3;
this.skidSegment(e-r,t-l,e+r,t+l,i,a)}update(e){this.footCd>0&&(this.footCd-=e);for(const t of this.tracers)t.life<=0||(t.life-=e,t.life<=0&&t.mesh.setEnabled(!1));for(const t of this.muzzle)
{if(t.life<=0)continue;if(t.life-=e,t.life<=0){t.star.setEnabled(!1),t.glow.setEnabled(!1);continue}const s=t.life/t.max,i=t.size*(.45+.55*s);t.star.scaling.set(i,i,i);const a=i*1.7;
t.glow.scaling.set(a,a,a)}for(const t of this.blasts){if(t.life<=0)continue;if(t.life-=e,t.life<=0){t.mesh.setEnabled(!1);continue}const s=t.life/t.max,i=t.size*(1+(1-s)*(
t.grow-1));t.mesh.scaling.set(i,i,i)}for(const t of this.rings){if(t.life<=0)continue;if(t.life-=e,t.life<=0){t.mesh.setEnabled(!1);continue}const s=t.life/t.max,i=t.size*(
1+(1-s)*(t.grow-1));t.mesh.scaling.set(i,1,i)}this.stepPuffs(this.blood,e),this.stepPuffs(this.sparks,e),this.stepPuffs(this.dust,e),this.stepPuffs(this.smoke,e),this.stepPuffs(
this.flames,e),this.stepPuffs(this.glass,e),this.stepPuffs(this.tyrePuffs,e);for(const t of this.debrisChunks){if(t.life<=0)continue;if(t.life-=e,t.life<=0){t.mesh.setEnabled(
!1);continue}t.vy-=20*e;const s=t.mesh.position;s.x+=t.vx*e,s.y+=t.vy*e,s.z+=t.vz*e,t.mesh.rotation.x+=t.spin*e,t.mesh.rotation.z+=t.spin*.6*e,s.y<.05&&t.vy<0&&(s.y=.05,t.bounces++,
t.bounces>2||Math.abs(t.vy)<1.2?(t.vy=0,t.vx*=.3,t.vz*=.3,t.spin*=.3):(t.vy=-t.vy*.32,t.vx*=.6,t.vz*=.6,t.spin*=.6));const i=t.life/t.max,a=t.size*(i<.2?i/.2:1);t.mesh.scaling.set(
a,a,a)}for(const t of this.shells){if(t.life<=0)continue;if(t.life-=e,t.life<=0){t.mesh.setEnabled(!1);continue}if(t.rest)continue;t.vy-=14*e;const s=t.mesh.position;s.x+=t.vx*e,
s.y+=t.vy*e,s.z+=t.vz*e,t.mesh.rotation.x+=t.spin*e,t.mesh.rotation.z+=t.spin*.4*e,s.y<.03&&(s.y=.03,t.bounces++,t.bounces>2||Math.abs(t.vy)<.9?(t.vy=0,t.vx=0,t.vz=0,t.rest=!0,
t.mesh.rotation.x=Math.PI/2):(t.vy=Math.abs(t.vy)*.32,t.vx*=.55,t.vz*=.55,t.spin*=.5))}for(const t of this.decals)t.life<=0||(t.life-=e,t.life<=0&&t.mesh.setEnabled(!1));
for(const t of this.marks)t.life<=0||(t.life-=e,t.life<=0&&t.mesh.setEnabled(!1));for(const t of this.scorches)t.life<=0||(t.life-=e,t.life<=0&&t.mesh.setEnabled(!1));for(
const t of this.skids){if(t.life<=0)continue;if(t.life-=e,t.life<=0){t.mesh.setEnabled(!1);continue}const s=3;if(t.life<s){const i=t.life/s;t.mesh.scaling.x=t.width*(.3+.7*i)
}}}}
Object.assign(_.prototype,__combatExtra0);
export{_ as CombatFx};
