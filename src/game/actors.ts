// @ts-nocheck
// Second part of actors.ts. The first part is in actorsBase.ts.
import type { PhysicsAggregate } from './needle';
import type { HumanLook } from './skins';

export type HumanStyle = HumanLook;
export interface Human {
  root: any;
  torso: any;
  head: any;
  hair: any;
  armP: any;
  armN: any;
  elbowP: any;
  elbowN: any;

  legP: any;
  legN: any;
  kneeP: any;
  kneeN: any;
  gun: any;
  look: HumanLook;
}
export interface MoveInput {
  mx: number;
  mz: number;
  sprint: boolean;
  jump: boolean;

  crouch?: boolean;
  aim?: boolean;
  armed?: boolean;
}
export type PedState = 'walk' | 'idle' | 'flee' | 'down' | 'fight' | 'aim';
export type PedFaction = 'civilian' | 'cop' | 'thug';

export interface Ped {
  id: number;
  human: Human;
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: PedState;
  timer: number;
  corner: number;
  target: number;

  dir: 1 | -1;
  speed: number;
  phase: number;
  fleeX: number;
  fleeZ: number;
  agg: PhysicsAggregate | null;
  downVx: number;
  downVz: number;
  fallSpin: number;

  active: boolean;
  faction: PedFaction;
  look: HumanLook;
  health: number;
  maxHealth: number;
  dead: boolean;
  wounded: boolean;
  armed: boolean;
  hostile: boolean;

  provoked: number;
  gunCd: number;
  meleeCd: number;
  shootT: number;
  strafeDir: number;
  cash: number;
  dynamic: boolean;
  lastHit: number;
}
export interface PedDirector {

  px: number;
  pz: number;
  wanted: number;
  onCopShoot: (ped: Ped) => void;
  onPedPunch: (ped: Ped, dmg: number) => void;
  onCopArrived?: (ped: Ped) => void;
}
import*as f from"three";

import{Color3 as b,Mesh as mt,MeshBuilder as st,PhysicsShapeType as ft,StandardMaterial as R,TransformNode as xt}from"./needle";
import{angleLerp as $,clamp as A,HALF as W,
N as tt,P as V,ROAD_HALF as ot,wrapAngle as rt}from"./constants";
import{makeRng as it}from"./rng";
import{LOOKS as ht,createFabricTexture as yt,createFaceTexture as wt,createHairTexture as gt,
createPantsTexture as bt,createSkinTexture as Mt}from"./skins";
import{vt,pt,dt,Pt,U,Gt,Tt}from'./actorsBase';
class Et{peds=[];rng;physics;factory;scene;world;nextId=1e3;
constructor(t,e,n,a,s){this.scene=t,this.factory=e,this.physics=n,this.world=a,this.rng=it(880022);for(let r=0;r<s;r++){const c=vt(this.rng),o=e.create(c,r%6),i=this.makePed(
r,o,c,"civilian",!1);this.peds.push(i),this.placeOnRing(i,0,0,20,150)}}makePed(t,e,n,a,s){return{id:t,human:e,x:0,y:.14,z:0,yaw:0,state:"walk",timer:0,corner:0,target:1,dir:1,
speed:this.rng.range(1.15,1.9),phase:this.rng.range(0,6),fleeX:0,fleeZ:0,agg:null,downVx:0,downVz:0,fallSpin:0,active:!0,faction:a,look:n,health:a==="civilian"?60:a==="cop"?90:75,
maxHealth:a==="civilian"?60:a==="cop"?90:75,dead:!1,wounded:!1,armed:s,hostile:a!=="civilian",provoked:0,gunCd:this.rng.range(.4,1.2),meleeCd:0,shootT:0,strafeDir:this.rng.chance(
.5)?1:-1,cash:Math.round(this.rng.range(8,55)),dynamic:a!=="civilian",lastHit:-10,flinch:0,lookYaw:0,lookSeed:this.rng.range(0,6.28)}}spawnHostile(t,e,n,a,s=!0){const r=t==="cop"?this.rng.chance(
.5)?pt:dt:Pt,c=this.factory.create(r,this.nextId%6),o=this.makePed(this.nextId++,c,r,t,a);return o.x=e,o.z=n,o.y=this.world.groundY(e,n),o.state="walk",o.hostile=s,o.speed=t==="cop"?4.6:4.2,
o.human.root.position.set(e,o.y,n),o.human.root.rotation.y=0,o.human.root.setEnabled(!0),this.peds.push(o),o}removePed(t){const e=this.peds.indexOf(t);e>=0&&this.peds.splice(
e,1),t.agg&&(this.physics.disposeAgg(t.agg),t.agg=null),t.active=!1,t.human.root.dispose(!1,!0)}placeOnRing(t,e,n,a,s){for(let o=0;o<30;o++){const i=this.rng.int(0,tt-1),
h=this.rng.int(0,tt-1),M=i*V-W+V/2,E=h*V-W+V/2,y=Math.hypot(M-e,E-n);if(y<a||y>s)continue;const I=this.rng.int(0,3),z=this.rng.chance(.5)?1:-1,v=(I+z+4)%4,[w,p]=U(i,h,I),
[m,g]=U(i,h,v),x=this.rng.next();t.x=w+(m-w)*x,t.z=p+(g-p)*x,t.y=.14,t.corner=I,t.target=v,t.dir=z,t.state="walk",t.timer=0,t.yaw=Math.atan2(m-w,g-p),t.speed=this.rng.range(
1.15,1.9),t.phase=this.rng.range(0,6),t.agg&&(this.physics.disposeAgg(t.agg),t.agg=null),t.human.root.rotationQuaternion=null,t.human.root.rotation.set(0,t.yaw,0),t.human.root.setEnabled(
!0);return}const[r,c]=U(3,3,0);t.x=r+8,t.z=c,t.state="walk"}knockdown(t,e,n){if(!(t.state==="down"||!t.active)){if(t.state="down",t.timer=0,t.fallSpin=0,t.human.gun.setEnabled(
!1),t.downVx=e*.85,t.downVz=n*.85,this.physics.ready){t.human.root.rotation.set(0,t.yaw,0),t.human.root.position.set(t.x,Math.max(.2,t.y)+.88,t.z);const a=this.physics.addBox(
this.scene,t.human.root,55,ft.BOX,.6,.05);if(a){t.agg=a,this.physics.impulse(a,t.downVx*55,55*2.6,t.downVz*55,0,.3,0),this.physics.angularImpulse(a,t.downVz*22,(Math.random(
)-.5)*20,-t.downVx*22);return}}t.fallSpin=0}}damage(t,e,n,a,s=1,r=0){if(!t.active||t.dead)return!1;t.health-=e,t.lastHit=r,t.flinch=.34;{const c=t.x+n*.24*s,o=t.z+a*.24*s,
i=this.world.collideCircle(c,o,.36);t.x=i.x,t.z=i.z}return t.faction==="civilian"&&(this.panic(t.x,t.z,26,0,0),this.rng.chance(.22)&&t.health>0&&!t.provoked&&(t.provoked=6,
t.state="fight",t.timer=6)),t.health<=0?(t.health=0,t.dead=!0,t.hostile=!1,this.knockdown(t,n*5.5*s,a*5.5*s),!0):(t.health<t.maxHealth*.45&&(t.wounded=!0),t.faction==="civilian"&&t.provoked<=0&&(
this.scare(t,t.x-n*4,t.z-a*4),t.speed=2.4),!1)}panic(t,e,n,a=0,s=0){for(const r of this.peds)!r.active||r.faction!=="civilian"||r.state==="down"||Math.hypot(r.x-t,r.z-e)>n||r.provoked>0||this.scare(
r,t,e)}scare(t,e,n){if(t.state==="walk"||t.state==="idle"||t.state==="aim"){const a=t.x-e,s=t.z-n,r=Math.hypot(a,s)||1;t.state="flee",t.timer=3.2+Math.random()*2.5,t.fleeX=a/r,
t.fleeZ=s/r,t.speed=2.4+Math.random()*1.2}else t.state==="flee"&&(t.timer=Math.max(t.timer,2.5))}update(t,e,n,a,s=null,r=0){const c=this.rng;for(const o of[...this.peds])
{if(!o.active)continue;if(o.flinch>0&&(o.flinch=Math.max(0,o.flinch-t)),o.faction!=="civilian"){this.updateHostile(o,t,s,r);continue}const i=this.lookYawFor(o,e,n,t,r,0),
h=A(o.flinch/.34,0,1);if(o.state==="down"){if(o.timer+=t,o.agg||(o.fallSpin=Math.min(1,o.fallSpin+t*4),o.human.root.rotation.x=-Math.PI/2*o.fallSpin,o.x+=o.downVx*t,o.z+=o.downVz*t,
o.downVx*=Math.exp(-3*t),o.downVz*=Math.exp(-3*t),o.human.root.position.set(o.x,.2+.25*o.fallSpin,o.z)),o.fallSpin<1&&this.factory.applyFlinch(o.human,.8*(1-o.fallSpin)),
o.timer>(o.dead?7:4.5)){const[m,g]=[o.x,o.z];o.agg&&(this.physics.disposeAgg(o.agg),o.agg=null),o.human.root.rotationQuaternion=null,o.human.root.rotation.set(0,0,0),o.human.root.position.set(
0,-50,0),o.dead=!1,o.health=o.maxHealth,o.wounded=!1,o.provoked=0,this.placeOnRing(o,e,n,45,160)}continue}if(o.provoked>0&&o.state!=="flee"){o.provoked-=t,o.meleeCd-=t;const m=e-o.x,
g=n-o.z,x=Math.hypot(m,g);if(o.yaw=Math.atan2(m,g),x>1.7){const k=4.2*(o.wounded?.6:1),O=o.x+m/x*k*t,l=o.z+g/x*k*t,P=this.world.collideCircle(O,l,.36);o.x=P.x,o.z=P.z,o.phase+=t*12,
this.factory.pose(o.human,o.phase,1,!0,i,0)}else o.meleeCd<=0&&(o.meleeCd=1.1,s?.onPedPunch(o,6));this.factory.poseFight(o.human,o.phase),this.factory.applyFlinch(o.human,
h),o.phase+=t*2,o.human.root.position.set(o.x,o.y,o.z),o.human.root.rotation.y=o.yaw,o.provoked<=0&&this.scare(o,e,n);continue}if(o.state==="flee"){o.timer-=t;const m=o.wounded?2.6:4.9;
let g=o.x+o.fleeX*m*t,x=o.z+o.fleeZ*m*t;const k=this.world.collideCircle(g,x,.36);if(k.hit){g=k.x,x=k.z,o.fleeX+=-k.nz*.02,o.fleeZ+=k.nx*.02;const l=Math.hypot(o.fleeX,o.fleeZ)
||1;o.fleeX/=l,o.fleeZ/=l}o.x=g,o.z=x,o.y=this.world.groundY(o.x,o.z),o.yaw=Math.atan2(o.fleeX,o.fleeZ),o.phase+=t*(o.wounded?8:13);const O=!o.wounded&&Math.sin(r*1.4+o.lookSeed)
>.55?.85:0;if(this.factory.pose(o.human,o.phase,o.wounded?.55:1,!o.wounded,i*.4+O,0),this.factory.applyFlinch(o.human,h),o.human.root.position.set(o.x,o.y,o.z),o.human.root.rotation.y=o.yaw,
o.timer<=0&&(o.wounded=!1,o.health=o.maxHealth,this.placeOnRing(o,e,n,25,120)),a&&a.speed>9){const l=Math.hypot(o.x-a.x,o.z-a.z);l<11&&(o.fleeX=(o.x-a.x)/(l||1),o.fleeZ=(
o.z-a.z)/(l||1))}continue}if(o.state==="idle"){o.timer-=t,this.factory.pose(o.human,o.phase,.05,!1,i,Math.sin(r*.5+o.lookSeed)*.04),this.factory.applyFlinch(o.human,h),o.timer<=0&&(
o.state="walk",o.corner=o.target,o.target=(o.corner+o.dir+4)%4),o.human.root.position.set(o.x,o.y,o.z);continue}const M=A(Math.floor((o.x+W)/V),0,tt-1),E=A(Math.floor((o.z+W)
/V),0,tt-1),[y,I]=U(M,E,o.target),z=y-o.x,v=I-o.z,w=Math.hypot(z,v);if(w<.3){if(o.x=y,o.z=I,o.corner=o.target,c.chance(.16)){o.state="idle",o.timer=c.range(1.2,3.5);continue}
c.chance(.12)&&(o.dir=o.dir===1?-1:1),o.target=(o.corner+o.dir+4)%4;const[m,g]=U(M,E,o.target);o.yaw=Math.atan2(m-o.x,g-o.z)}else{const m=Math.min(w,o.speed*t);o.x+=z/w*m,
o.z+=v/w*m,o.yaw=$(o.yaw,Math.atan2(z,v),1-Math.exp(-8*t))}o.y=this.world.groundY(o.x,o.z),o.phase+=t*(2.4+o.speed*2.4),this.factory.pose(o.human,o.phase,.8,!1,i,0),this.factory.applyFlinch(
o.human,h),o.human.root.position.set(o.x,o.y,o.z),o.human.root.rotation.y=o.yaw;const p=Math.hypot(o.x-e,o.z-n);p>230?this.placeOnRing(o,e,n,55,160):p<5&&a&&a.speed>8&&this.scare(
o,a.x,a.z)}}lookYawFor(t,e,n,a,s,r){let c=Math.sin(s*.55+t.lookSeed)*.5;if(Math.hypot(e-t.x,n-t.z)<16){const i=rt(Math.atan2(e-t.x,n-t.z)-t.yaw);Math.abs(i)<1.3&&(c=A(i*.8,
-.8,.8))}return c+=r,t.lookYaw+=(c-t.lookYaw)*Math.min(1,4*a),t.lookYaw}updateHostile(t,e,n,a){const s=A(t.flinch/.34,0,1);if(t.state==="down"){t.timer+=e,t.agg||(t.fallSpin=Math.min(
1,t.fallSpin+e*4),t.human.root.rotation.x=-Math.PI/2*t.fallSpin,t.x+=t.downVx*e,t.z+=t.downVz*e,t.downVx*=Math.exp(-3*e),t.downVz*=Math.exp(-3*e),t.human.root.position.set(
t.x,.2+.25*t.fallSpin,t.z)),t.timer>14&&this.removePed(t);return}if(t.faction==="thug"&&!t.hostile){t.phase+=e*1.6,t.yaw+=Math.sin(t.phase*.6)*e*.8,this.factory.pose(t.human,
t.phase,.12),t.human.root.position.set(t.x,t.y,t.z),t.human.root.rotation.y=t.yaw;return}const r=n?.px??t.x,c=n?.pz??t.z,o=r-t.x,i=c-t.z,h=Math.hypot(o,i)||.001,M=n?.wanted??0,
E=t.armed&&t.faction==="cop"&&M>=3,y=Math.atan2(o,i);if(t.yaw=$(t.yaw,y,1-Math.exp(-10*e)),t.meleeCd-=e,t.gunCd-=e,t.faction==="cop"&&M===0){this.scare(t,r,c),t.human.root.position.set(
t.x,t.y,t.z),t.human.root.rotation.y=t.yaw;return}if(E&&h<26&&h>5&&t.hostile){t.state="aim";const z=-i/h*t.strafeDir,v=o/h*t.strafeDir,w=t.x+z*1.5*e,p=t.z+v*1.5*e,m=this.world.collideCircle(
w,p,.36);t.x=m.x,t.z=m.z,Math.random()<e*.4&&(t.strafeDir*=-1),this.factory.poseAim(t.human,!0,!0),this.factory.applyFlinch(t.human,s),t.human.head.rotation.y=.2+Math.sin(
a*2+t.id)*.04,t.gunCd<=0&&n&&(t.gunCd=.75+Math.random()*.8,t.shootT=.18,n.onCopShoot(t))}else{if(h>1.7){const v=t.speed*(t.wounded?.65:1),w=t.x+o/h*v*e,p=t.z+i/h*v*e,m=this.world.collideCircle(
w,p,.36);t.x=m.x,t.z=m.z,t.phase+=e*13,this.factory.pose(t.human,t.phase,1,!0,0,0),this.factory.applyFlinch(t.human,s)}else this.factory.poseFight(t.human,t.phase),this.factory.applyFlinch(
t.human,s),t.phase+=e*2,t.meleeCd<=0&&t.hostile&&(t.meleeCd=1,n&&n.onPedPunch(t,t.faction==="cop"?8:7));t.state="walk",t.armed&&t.faction==="cop"&&this.factory.poseAim(t.human,
!1,!1)}t.y=this.world.groundY(t.x,t.z),t.human.root.position.set(t.x,t.y,t.z),t.human.root.rotation.y=t.yaw,t.lastHit=t.lastHit||a}}
export{pt as COP_LOOK,dt as COP_LOOK_B,
Gt as HumanFactory,Et as PedSystem,Tt as Player,Pt as THUG_LOOK,vt as randomHumanStyle};
