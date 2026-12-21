// @ts-nocheck
// Note: this file is the same code as the readable source, compacted to a single-statement-per-line form for transfer.
import type {
 PhysicsAggregate } from './needle';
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
import{Color3 as G,Mesh as st,MeshBuilder as ot,PhysicsShapeType as rt,StandardMaterial as F,TransformNode as it}from"./needle";import{angleLerp as Q,
clamp as K,HALF as _,N as q,P as A,ROAD_HALF as U,wrapAngle as ht}from"./constants";import{makeRng as ut}from"./rng";import{LOOKS as et,createFabricTexture as ct,
createHairTexture as lt,createPantsTexture as mt,createSkinTexture as ft}from"./skins";export const COP_LOOK={key:"cop",build:"jacket",shirt:"#1b2544",
shirt2:"#d7e3ff",pants:"#141a2e",skin:"#d9a173",hair:"#16120f",hairStyle:"cap",logo:"VCPD",shorts:!1,capColor:"#10162a"},COP_LOOK_B={key:"cop_b",
build:"jacket",shirt:"#233056",shirt2:"#f2f4f8",pants:"#161c30",skin:"#a8703f",hair:"#16120f",hairStyle:"cap",logo:"VCPD",shorts:!1,capColor:"#0f1526"}
,THUG_LOOK={key:"thug",build:"hoodie",shirt:"#1f2430",shirt2:"#c2243a",pants:"#15151c",skin:"#c4885a",hair:"#16120f",hairStyle:"short",logo:"",
shorts:!1};const D=1.02,xt=.94,nt=.42,at=.27;function u(z,t=0,n=0,a=0,e=0,r=0,s=0,i=1,o=1,l=1){const x=new f.Matrix4,b=new f.Quaternion().setFromEuler(
new f.Euler(e,r,s,"YXZ"));return x.compose(new f.Vector3(t,n,a),b,new f.Vector3(i,o,l)),z.applyMatrix4(x),z}function R(z){const t=[],n=[],a=[];
for(const r of z){const s=r.index?r.toNonIndexed():r,i=s.attributes.position,o=s.attributes.normal,l=s.attributes.uv;for(let x=0;x<i.count;x++)
t.push(i.getX(x),i.getY(x),i.getZ(x)),o?n.push(o.getX(x),o.getY(x),o.getZ(x)):n.push(0,1,0),l?a.push(l.getX(x),l.getY(x)):a.push(0,0);s!==r&&s.dispose(
),r.dispose()}const e=new f.BufferGeometry;return e.setAttribute("position",new f.Float32BufferAttribute(t,3)),e.setAttribute("normal",new f.Float32BufferAttribute(
n,3)),e.setAttribute("uv",new f.Float32BufferAttribute(a,2)),e.computeBoundingSphere(),e.computeBoundingBox(),e}function J(z,t,n,a=8,e=0){const r=[];
return r.push(u(new f.CylinderGeometry(z,t,n,a,1,!1,-Math.PI,Math.PI*2),0,-n/2,0)),e>0&&r.push(u(g(e,a),0,-n,0)),R(r)}function g(z,t=8){return new f.SphereGeometry(
z,t,Math.max(5,Math.round(t*.65)))}function $(z,t,n,a=.1){const e=new F(t,z);return e.diffuseTexture=n,e.diffuseColor=new G(1,1,1),e.specularColor=new G(
a,a,a*1.1),e.specularPower=24,e}export class HumanFactory{constructor(t,n){this.scene=t;this.shadow=n;this.gunMat=new F("handGunMat",t),this.gunMat.diffuseColor=new G(
.07,.075,.09),this.gunMat.specularColor=new G(.5,.5,.55),this.gunMat.specularPower=80,this.stripeMat=new F("stripeMat",t),this.stripeMat.diffuseColor=new G(
.9,.95,1),this.stripeMat.emissiveColor=new G(.25,.45,.55),this.eyeMat=new F("eyeMat",t),this.eyeMat.diffuseColor=new G(.045,.035,.035),this.eyeMat.specularColor=new G(
.85,.85,.85),this.eyeMat.specularPower=140,this.bandMat=new F("reflBandMat",t),this.bandMat.diffuseColor=new G(.85,.88,.92),this.bandMat.emissiveColor=new G(
.12,.13,.14)}scene;shadow;looks=new Map;gunMat;stripeMat;eyeMat;bandMat;seed=100;matsFor(t){let n=this.looks.get(t.key);if(n)return n;const a=this.seed++,
e=new F("shoe_"+t.key,this.scene);e.diffuseColor=new G(.055,.055,.065),e.specularColor=new G(.18,.18,.2),e.specularPower=40;const r=new F("cap_"+t.key,
this.scene);return r.diffuseColor=G.FromHexString(t.capColor??t.hair),r.specularColor=new G(.15,.15,.18),r.specularPower=30,n={shirt:$(this.scene,
"shirt_"+t.key,ct(this.scene,t,a)),pants:$(this.scene,"pants_"+t.key,mt(this.scene,t,a)),skin:$(this.scene,"skin_"+t.key,ft(this.scene,t.skin,
a),.22),hair:$(this.scene,"hair_"+t.key,lt(this.scene,t.hair,a),.18),shoe:e,cap:r},this.looks.set(t.key,n),n}create(t){const n=this.scene,a=this.shadow,
e=this.matsFor(t),r=ot.CreateBox("humanRoot",{width:.52,height:1.76,depth:.36},n);r.isVisible=!1,r.isPickable=!1;const s=(H,C,P,I,N=!0)=>{const d=new st(
H,n,C);return d.parent=I,d.material=P,d.isPickable=!1,d.receiveShadows=!1,a&&N&&a.addShadowCaster(d,!1),d},i=(H,C,P,I,N=0)=>{const d=new it(
H,n);return d.parent=C,d.position.set(P,I,N),d},o=[[0,0],[.15,0],[.172,.03],[.158,.12],[.172,.22],[.198,.34],[.208,.42],[.186,.47],[.115,.51],
[.07,.54],[0,.55]],l=[],x=new f.LatheGeometry(o.map(([H,C])=>new f.Vector2(H,C)),12,-Math.PI,Math.PI*2);l.push(u(x,0,0,0,0,0,0,1,1,.64)),l.push(
u(g(.092,8),.198,.425,0,0,0,0,1,.95,.9)),l.push(u(g(.092,8),-.198,.425,0,0,0,0,1,.95,.9)),(t.build==="jacket"||t.build==="suit")&&(l.push(u(
new f.CylinderGeometry(.092,.118,.085,10,1,!0,-Math.PI,Math.PI*2),0,.5,-.008,0,0,0,1,1,.76)),l.push(u(new f.CylinderGeometry(.212,.206,.035,
12,1,!0,-Math.PI,Math.PI*2),0,.435,0,0,0,0,1,1,.645))),t.build==="hoodie"&&(l.push(u(g(.11,8),0,.485,-.105,0,0,0,1.28,.9,.72)),l.push(u(new f.BoxGeometry(
.25,.14,.05),0,.15,.108,-.08,0,0)));const b=s("torso",R(l),e.shirt,r);if(b.position.set(0,D,0),t.build==="hivis"){const H=s("reflBand",u(new f.CylinderGeometry(
.2,.206,.075,12,1,!0,-Math.PI,Math.PI*2),0,.28,0,0,0,0,1,1,.665),this.bandMat,b,!1)}const S=R([u(new f.CylinderGeometry(.16,.172,.2,12,1,!1,
-Math.PI,Math.PI*2),0,0,0,0,0,0,1,1,.66),u(g(.105,8),.092,-.075,0,0,0,0,1,.95,.74),u(g(.105,8),-.092,-.075,0,0,0,0,1,.95,.74)]);s("hips",S,e.pants,
r).position.set(0,.99,0);const k=[u(new f.CylinderGeometry(.05,.062,.11,8,1,!0,-Math.PI,Math.PI*2),0,.03,-.006),u(g(.105,12),0,.125,.002,0,0,
0,.88,1.08,.96),u(g(.075,10),0,.07,.018,0,0,0,.92,.8,.95),u(g(.03,6),0,.108,.098,0,0,0,.62,1.25,.75),u(g(.035,6),.092,.115,-.005,0,0,0,.35,.85,
.65),u(g(.035,6),-.092,.115,-.005,0,0,0,.35,.85,.65)],y=s("head",R(k),e.skin,b);y.position.set(0,.52,0);const B=R([u(g(.016,6),.036,.136,.097,
0,0,0,1.25,.82,.55),u(g(.016,6),-.036,.136,.097,0,0,0,1.25,.82,.55),u(new f.BoxGeometry(.042,.009,.012),.037,.164,.1,0,0,-.09),u(new f.BoxGeometry(
.042,.009,.012),-.037,.164,.1,0,0,.09),u(new f.BoxGeometry(.044,.007,.01),0,.058,.091)]);s("face",B,this.eyeMat,y,!1);const h=[],m=(H,C,P,I,
N)=>u(new f.SphereGeometry(.113,10,6,0,Math.PI*2,0,Math.PI*.56),0,C,0,H,0,0,P,I,N);let M=e.hair,w=!1;t.hairStyle==="bald"?(M=e.skin,h.push(m(
-.3,.128,.885,1.085,.965))):t.hairStyle==="cap"?(M=e.cap,w=!0,h.push(m(-.06,.132,.96,1.06,1)),h.push(u(new f.CylinderGeometry(.108,.108,.016,
10,1,!1,-Math.PI/2,Math.PI),0,.088,.062,.12,0,0,1.08,1,1.12)),h.push(u(g(.017,6),0,.255,.004))):t.hairStyle==="long"?(h.push(m(-.3,.128,.94,
1.1,.99)),h.push(u(g(.1,8),0,.035,-.068,0,0,0,1.02,1.75,.52)),h.push(u(g(.05,6),.086,.05,-.008,0,0,0,.5,2.2,.9)),h.push(u(g(.05,6),-.086,.05,
-.008,0,0,0,.5,2.2,.9))):t.hairStyle==="bun"?(h.push(m(-.3,.128,.94,1.1,.99)),h.push(u(g(.056,8),0,.222,-.072))):t.hairStyle==="mohawk"?(h.push(
u(g(.075,8),0,.19,-.012,0,0,0,.42,1.15,1.32)),h.push(u(new f.BoxGeometry(.1,.013,.03),0,.165,.088,.2,0,0))):(h.push(m(-.3,.128,.93,1.1,.99))
,h.push(u(g(.09,8),0,.192,.058,.28,0,0,1.02,.36,.62)),h.push(u(new f.BoxGeometry(.016,.062,.04),.083,.105,.012)),h.push(u(new f.BoxGeometry(
.016,.062,.04),-.083,.105,.012)));const T=s("hair",R(h),M,y,!1);w&&s("badge",u(new f.BoxGeometry(.06,.04,.014),0,.158,.101),this.stripeMat,T,
!1);const V=t.build==="tank"?e.skin:e.shirt,L=t.build!=="tank"&&t.build!=="tee",c=(H,C)=>{const P=i(C+"P",b,H*.238,.42),I=R([u(g(.086,8),0,0,
0,0,0,0,1,.96,.92),J(.074,.06,at,8,.061)]);s("upperArm",I,V,P);const N=i(C+"E",P,0,-at),d=[J(.059,.046,.25,8,0)];return L&&d.push(u(new f.CylinderGeometry(
.053,.056,.055,8,1,!1,-Math.PI,Math.PI*2),0,-.215,0)),s("foreArm",R(d),L?e.shirt:e.skin,N),s("hand",u(g(.048,8),0,-.292,.006,0,0,0,.82,1.16,
.95),e.skin,N),{pivot:P,elbow:N}},p=c(1,"armP"),E=c(-1,"armN"),O=s("handGun",R([u(new f.BoxGeometry(.034,.05,.22),0,-.3,.12),u(new f.BoxGeometry(
.032,.075,.046),0,-.335,.035,.3,0,0)]),this.gunMat,p.elbow,!1);O.setEnabled(!1);const Y=(H,C)=>{const P=i(C+"P",r,H*.105,xt),I=t.shorts?e.skin:e.pants;
s("thigh",J(.094,.068,nt,9,.068),I,P),t.shorts&&s("shortLeg",u(new f.CylinderGeometry(.101,.096,.21,9,1,!1,-Math.PI,Math.PI*2),0,-.105,0),e.pants,
P);const N=i(C+"K",P,0,-nt);s("shin",J(.066,.049,.38,9,0),I,N);const d=u(new f.CapsuleGeometry(.05,.13,3,8),0,-.475,.055,Math.PI/2,0,0,1.04,
1,.88);return s("shoe",R([d]),e.shoe,N),{pivot:P,knee:N}},X=Y(1,"legP"),j=Y(-1,"legN");return{root:r,torso:b,head:y,hair:T,armP:p.pivot,armN:E.pivot,
elbowP:p.elbow,elbowN:E.elbow,legP:X.pivot,legN:j.pivot,kneeP:X.knee,kneeN:j.knee,gun:O,look:t}}setGun(t,n){t.gun.setEnabled(n)}pose(t,n,a,e=!1)
{const r=Math.sin(n),s=Math.cos(n),i=K(a,0,1),o=e?1:.6,l=e?.92:.5;t.legP.rotation.x=r*o*i,t.legN.rotation.x=-r*o*i,t.legP.rotation.z=.035,t.legN.rotation.z=-.035,
t.legP.rotation.y=0,t.legN.rotation.y=0;const x=e?.3:.07,b=e?1.25:.62;t.kneeP.rotation.x=(x+Math.max(0,s)*b)*i,t.kneeN.rotation.x=(x+Math.max(
0,-s)*b)*i;const S=e?-.22:-.04;t.armP.rotation.x=-r*l*i+S*i,t.armN.rotation.x=r*l*i+S*i,t.armP.rotation.y=0,t.armN.rotation.y=0,t.armP.rotation.z=-.08-(
e?.05:0),t.armN.rotation.z=.08+(e?.05:0);const v=e?.85:.14,k=e?.55:.3;t.elbowP.rotation.x=-(.05+v*i+Math.max(0,r)*k*i),t.elbowN.rotation.x=-(
.05+v*i+Math.max(0,-r)*k*i);const y=Math.abs(s)*(e?.045:.022)*i+(1-i)*Math.sin(n*.5)*.004;t.torso.position.y=D+y,t.torso.rotation.x=(e?.16:.035)
*i,t.torso.rotation.y=-r*(e?.16:.08)*i,t.torso.rotation.z=s*(e?.045:.028)*i,t.head.rotation.x=-t.torso.rotation.x*.75,t.head.rotation.y=-t.torso.rotation.y*.7,
t.head.rotation.z=-t.torso.rotation.z*.6}poseAim(t,n,a=!0){n?(t.torso.position.y=D-.02,t.torso.rotation.x=.05,t.torso.rotation.y=-.22,t.torso.rotation.z=0,
t.armP.rotation.x=-Math.PI/2-.05,t.armP.rotation.y=0,t.armP.rotation.z=-.27,t.elbowP.rotation.x=-.08,t.armN.rotation.x=-Math.PI/2+.12,t.armN.rotation.y=0,
t.armN.rotation.z=.46,t.elbowN.rotation.x=-.6,t.legP.rotation.x=.16,t.legN.rotation.x=-.14,t.legP.rotation.z=-.05,t.legN.rotation.z=.05,t.legP.rotation.y=0,
t.legN.rotation.y=0,t.kneeP.rotation.x=.16,t.kneeN.rotation.x=.22,t.head.rotation.x=-.04,t.head.rotation.y=.2,t.head.rotation.z=0,t.gun.setEnabled(
a)):t.gun.setEnabled(!1)}poseFight(t,n){const a=Math.sin(n*14)*.5+.5;t.torso.position.y=D-.03,t.torso.rotation.x=.12,t.torso.rotation.y=-.2-a*.22,
t.torso.rotation.z=0,t.armP.rotation.x=-1.05-a*.55,t.armP.rotation.y=0,t.armP.rotation.z=-.14,t.elbowP.rotation.x=-1.35+a*.8,t.armN.rotation.x=-1.15,
t.armN.rotation.y=0,t.armN.rotation.z=.18,t.elbowN.rotation.x=-1.55,t.legP.rotation.x=.22+a*.05,t.legN.rotation.x=-.2,t.legP.rotation.z=-.06,
t.legN.rotation.z=.06,t.kneeP.rotation.x=.22,t.kneeN.rotation.x=.25,t.head.rotation.x=-.1,t.head.rotation.y=.16,t.head.rotation.z=0,t.gun.setEnabled(
!1)}posePunch(t,n){const a=Math.sin(Math.PI*K(n,0,1));t.torso.position.y=D-.015,t.torso.rotation.x=.07,t.torso.rotation.y=-.12-a*.34,t.torso.rotation.z=-a*.07,
t.armP.rotation.x=-1.2-a*.85,t.armP.rotation.y=0,t.armP.rotation.z=-.3-a*.14,t.elbowP.rotation.x=-.3-(1-a)*1,t.armN.rotation.x=-.95,t.armN.rotation.y=0,
t.armN.rotation.z=.2,t.elbowN.rotation.x=-1.5,t.legP.rotation.x=.18,t.legN.rotation.x=-.16,t.legP.rotation.z=-.05,t.legN.rotation.z=.05,t.kneeP.rotation.x=.16+a*.1,
t.kneeN.rotation.x=.22,t.head.rotation.x=-.05,t.head.rotation.y=.16+a*.2,t.head.rotation.z=0,t.gun.setEnabled(!1)}}export function randomHumanStyle(
z){return z.pick(et)}export class Player{human;x=10.4;z=10.4;y=.14;vy=0;yaw=Math.PI*.75;vx=0;vz=0;onGround=!0;phase=0;moveAmt=0;inCar=!1;lastHurt=-10;
crouched=!1;punchT=-1;constructor(t,n){this.human=n.create(et[0]);const a=ot.CreateBox("jacketStripe",{width:.409,height:.055,depth:.277},t)
;a.parent=this.human.torso,a.position.set(0,.3,0);const e=new F("jacketStripe",t);e.diffuseColor=new G(.9,.95,1),e.emissiveColor=new G(.25,.45,
.55),a.material=e,a.isPickable=!1}punch(){this.punchT=0}place(t,n,a){this.x=t,this.z=n,this.y=.14,this.vy=0,this.yaw=a,this.vx=0,this.vz=0,this.onGround=!0,
this.inCar=!1,this.crouched=!1,this.punchT=-1,this.human.root.setEnabled(!0),this.human.root.scaling.set(1,1,1),this.sync()}setInCar(t){this.inCar=t,
this.human.root.setEnabled(!t),t&&(this.vx=0,this.vz=0,this.crouched=!1,this.human.root.scaling.set(1,1,1))}sync(){this.human.root.position.set(
this.x,this.y,this.z),this.human.root.rotation.y=this.yaw,this.human.root.rotation.x=0}update(t,n,a,e,r,s){const i=Math.sin(a),o=Math.cos(a)
,l=Math.cos(a),x=-Math.sin(a);let b=i*n.mz+l*n.mx,S=o*n.mz+x*n.mx;const v=Math.hypot(b,S);v>.01&&(b/=v,S/=v),this.crouched=!!n.crouch&&this.onGround;
const k=this.crouched?.55:1,y=v>.01?(n.sprint&&!this.crouched?7.4:4.4)*k:0,B=1-Math.exp(-(v>.01?13:16)*t);this.vx+=(b*y-this.vx)*B,this.vz+=(
S*y-this.vz)*B;let h=this.x+this.vx*t,m=this.z+this.vz*t;const M=e.collideCircle(h,m,.36);M.hit&&(h=M.x,m=M.z);for(let c=0;c<r.length;c++){const p=r[c],
E=h-p.x,O=m-p.z;if(Math.abs(E)>4.5||Math.abs(O)>4.5)continue;const Y=Math.sin(p.yaw),X=Math.cos(p.yaw),j=Math.cos(p.yaw),H=-Math.sin(p.yaw),
C=E*j+O*H,P=E*Y+O*X,I=p.spec.width/2+.3,N=p.spec.length/2+.3;if(Math.abs(C)<I&&Math.abs(P)<N){const d=I-Math.abs(C),tt=N-Math.abs(P);if(d<tt)
{const Z=Math.sign(C)||1;h+=j*d*Z,m+=H*d*Z}else{const Z=Math.sign(P)||1;h+=Y*tt*Z,m+=X*tt*Z}}}this.x=h,this.z=m;const w=Math.hypot(this.vx,this.vz)
;if((n.aim&&!this.crouched?!0:!!n.aim)&&!this.inCar)this.yaw=Q(this.yaw,a,1-Math.exp(-18*t));else if(w>.2){const c=Math.atan2(this.vx,this.vz)
;this.yaw=Q(this.yaw,c,1-Math.exp(-15*t))}const V=e.groundY(this.x,this.z);n.jump&&this.onGround&&(this.vy=7.4,this.onGround=!1),this.y+=this.vy*t,
this.vy-=25*t,this.y<=V?(this.y=V,this.vy=0,this.onGround=!0):this.onGround&&this.y<V+.2?(this.y=V,this.vy=0):this.onGround=!1,this.phase+=t*(
2.2+w*1.35);const L=K(w/7.2+(w>.4?.22:0),0,1);if(this.moveAmt+=(L-this.moveAmt)*Math.min(1,10*t),this.human.root.scaling.y=1,this.punchT>=0&&(
this.punchT+=t/.28,this.punchT>=1&&(this.punchT=-1)),this.punchT>=0)s.posePunch(this.human,this.punchT);else if(n.aim&&n.armed)s.poseAim(this.human,
!0,!0);else{s.poseAim(this.human,!1,!1),s.pose(this.human,this.phase,this.moveAmt,w>5.5);const c=this.human;if(!this.onGround)c.legP.rotation.x=-.38,
c.legN.rotation.x=.22,c.kneeP.rotation.x=.6,c.kneeN.rotation.x=.78,c.armP.rotation.x=-.5,c.armN.rotation.x=.35,c.armP.rotation.z=-.32,c.armN.rotation.z=.32,
c.elbowP.rotation.x=-.7,c.elbowN.rotation.x=-.5,c.torso.rotation.x=.08,c.torso.rotation.y=0,c.head.rotation.x=-.06;else if(this.crouched){const p=Math.sin(
this.phase),E=this.moveAmt;c.legP.rotation.x=-.5+p*.32*E,c.legN.rotation.x=-.5-p*.32*E,c.kneeP.rotation.x=1.12+Math.max(0,Math.cos(this.phase)
)*.3*E,c.kneeN.rotation.x=1.12+Math.max(0,-Math.cos(this.phase))*.3*E,c.torso.position.y=D-.25,c.torso.rotation.x=.3,c.torso.rotation.y=-p*.08*E,
c.torso.rotation.z=0,c.armP.rotation.x=-.55-p*.3*E,c.armN.rotation.x=-.55+p*.3*E,c.armP.rotation.z=-.1,c.armN.rotation.z=.1,c.elbowP.rotation.x=-.95,
c.elbowN.rotation.x=-.95,c.head.rotation.x=-.24,c.head.rotation.y=.06*p*E,c.head.rotation.z=0}this.human.gun.setEnabled(!1)}this.sync()}}function W(
z,t,n){const a=z*A-_,e=t*A-_,r=a+U+2,s=a+A-U-2,i=e+U+2,o=e+A-U-2;switch(n&3){case 0:return[r,i];case 1:return[s,i];case 2:return[s,o];default:return[r,
o]}}export class PedSystem{peds=[];rng;physics;factory;scene;world;nextId=1e3;constructor(t,n,a,e,r){this.scene=t,this.factory=n,this.physics=a,
this.world=e,this.rng=ut(880022);for(let s=0;s<r;s++){const i=randomHumanStyle(this.rng),o=n.create(i),l=this.makePed(s,o,i,"civilian",!1);this.peds.push(
l),this.placeOnRing(l,0,0,20,150)}}makePed(t,n,a,e,r){return{id:t,human:n,x:0,y:.14,z:0,yaw:0,state:"walk",timer:0,corner:0,target:1,dir:1,speed:this.rng.range(
1.15,1.9),phase:this.rng.range(0,6),fleeX:0,fleeZ:0,agg:null,downVx:0,downVz:0,fallSpin:0,active:!0,faction:e,look:a,health:e==="civilian"?60:e==="cop"?90:75,
maxHealth:e==="civilian"?60:e==="cop"?90:75,dead:!1,wounded:!1,armed:r,hostile:e!=="civilian",provoked:0,gunCd:this.rng.range(.4,1.2),meleeCd:0,
shootT:0,strafeDir:this.rng.chance(.5)?1:-1,cash:Math.round(this.rng.range(8,55)),dynamic:e!=="civilian",lastHit:-10}}spawnHostile(t,n,a,e,r=!0)
{const s=t==="cop"?this.rng.chance(.5)?COP_LOOK:COP_LOOK_B:THUG_LOOK,i=this.factory.create(s),o=this.makePed(this.nextId++,i,s,t,e);return o.x=n,
o.z=a,o.y=this.world.groundY(n,a),o.state="walk",o.hostile=r,o.speed=t==="cop"?4.6:4.2,o.human.root.position.set(n,o.y,a),o.human.root.rotation.y=0,
o.human.root.setEnabled(!0),this.peds.push(o),o}removePed(t){const n=this.peds.indexOf(t);n>=0&&this.peds.splice(n,1),t.agg&&(this.physics.disposeAgg(
t.agg),t.agg=null),t.active=!1,t.human.root.dispose(!1,!0)}placeOnRing(t,n,a,e,r){for(let o=0;o<30;o++){const l=this.rng.int(0,q-1),x=this.rng.int(
0,q-1),b=l*A-_+A/2,S=x*A-_+A/2,v=Math.hypot(b-n,S-a);if(v<e||v>r)continue;const k=this.rng.int(0,3),y=this.rng.chance(.5)?1:-1,B=(k+y+4)%4,[h,
m]=W(l,x,k),[M,w]=W(l,x,B),T=this.rng.next();t.x=h+(M-h)*T,t.z=m+(w-m)*T,t.y=.14,t.corner=k,t.target=B,t.dir=y,t.state="walk",t.timer=0,t.yaw=Math.atan2(
M-h,w-m),t.speed=this.rng.range(1.15,1.9),t.phase=this.rng.range(0,6),t.agg&&(this.physics.disposeAgg(t.agg),t.agg=null),t.human.root.rotationQuaternion=null,
t.human.root.rotation.set(0,t.yaw,0),t.human.root.setEnabled(!0);return}const[s,i]=W(3,3,0);t.x=s+8,t.z=i,t.state="walk"}knockdown(t,n,a){if(
!(t.state==="down"||!t.active)){if(t.state="down",t.timer=0,t.fallSpin=0,t.human.gun.setEnabled(!1),t.downVx=n*.85,t.downVz=a*.85,this.physics.ready)
{t.human.root.rotation.set(0,t.yaw,0),t.human.root.position.set(t.x,Math.max(.2,t.y)+.88,t.z);const e=this.physics.addBox(this.scene,t.human.root,
55,rt.BOX,.6,.05);if(e){t.agg=e,this.physics.impulse(e,t.downVx*55,55*2.6,t.downVz*55,0,.3,0),this.physics.angularImpulse(e,t.downVz*22,(Math.random(
)-.5)*20,-t.downVx*22);return}}t.fallSpin=0}}damage(t,n,a,e,r=1,s=0){return!t.active||t.dead?!1:(t.health-=n,t.lastHit=s,t.faction==="civilian"&&(
this.panic(t.x,t.z,26,0,0),this.rng.chance(.22)&&t.health>0&&!t.provoked&&(t.provoked=6,t.state="fight",t.timer=6)),t.health<=0?(t.health=0,
t.dead=!0,t.hostile=!1,this.knockdown(t,a*5.5*r,e*5.5*r),!0):(t.health<t.maxHealth*.45&&(t.wounded=!0),t.faction==="civilian"&&t.provoked<=0&&(
this.scare(t,t.x-a*4,t.z-e*4),t.speed=2.4),!1))}panic(t,n,a,e=0,r=0){for(const s of this.peds)!s.active||s.faction!=="civilian"||s.state==="down"||Math.hypot(
s.x-t,s.z-n)>a||s.provoked>0||this.scare(s,t,n)}scare(t,n,a){if(t.state==="walk"||t.state==="idle"||t.state==="aim"){const e=t.x-n,r=t.z-a,s=Math.hypot(
e,r)||1;t.state="flee",t.timer=3.2+Math.random()*2.5,t.fleeX=e/s,t.fleeZ=r/s,t.speed=2.4+Math.random()*1.2}else t.state==="flee"&&(t.timer=Math.max(
t.timer,2.5))}update(t,n,a,e,r=null,s=0){const i=this.rng;for(const o of[...this.peds]){if(!o.active)continue;if(o.faction!=="civilian"){this.updateHostile(
o,t,r,s);continue}if(o.state==="down"){if(o.timer+=t,o.agg||(o.fallSpin=Math.min(1,o.fallSpin+t*4),o.human.root.rotation.x=-Math.PI/2*o.fallSpin,
o.x+=o.downVx*t,o.z+=o.downVz*t,o.downVx*=Math.exp(-3*t),o.downVz*=Math.exp(-3*t),o.human.root.position.set(o.x,.2+.25*o.fallSpin,o.z)),o.timer>(
o.dead?7:4.5)){const[h,m]=[o.x,o.z];o.agg&&(this.physics.disposeAgg(o.agg),o.agg=null),o.human.root.rotationQuaternion=null,o.human.root.rotation.set(
0,0,0),o.human.root.position.set(0,-50,0),o.dead=!1,o.health=o.maxHealth,o.wounded=!1,o.provoked=0,this.placeOnRing(o,n,a,45,160)}continue}if(
o.provoked>0&&o.state!=="flee"){o.provoked-=t,o.meleeCd-=t;const h=n-o.x,m=a-o.z,M=Math.hypot(h,m);if(o.yaw=Math.atan2(h,m),M>1.7){const w=4.2*(
o.wounded?.6:1),T=o.x+h/M*w*t,V=o.z+m/M*w*t,L=this.world.collideCircle(T,V,.36);o.x=L.x,o.z=L.z,o.phase+=t*12,this.factory.pose(o.human,o.phase,
1,!0)}else o.meleeCd<=0&&(o.meleeCd=1.1,r?.onPedPunch(o,6));this.factory.poseFight(o.human,o.phase),o.phase+=t*2,o.human.root.position.set(o.x,
o.y,o.z),o.human.root.rotation.y=o.yaw,o.provoked<=0&&this.scare(o,n,a);continue}if(o.state==="flee"){o.timer-=t;const h=o.wounded?2.6:4.9;let m=o.x+o.fleeX*h*t,
M=o.z+o.fleeZ*h*t;const w=this.world.collideCircle(m,M,.36);if(w.hit){m=w.x,M=w.z,o.fleeX+=-w.nz*.02,o.fleeZ+=w.nx*.02;const T=Math.hypot(o.fleeX,
o.fleeZ)||1;o.fleeX/=T,o.fleeZ/=T}if(o.x=m,o.z=M,o.y=this.world.groundY(o.x,o.z),o.yaw=Math.atan2(o.fleeX,o.fleeZ),o.phase+=t*(o.wounded?8:13)
,this.factory.pose(o.human,o.phase,o.wounded?.55:1,!o.wounded),o.human.root.position.set(o.x,o.y,o.z),o.human.root.rotation.y=o.yaw,o.timer<=0&&(
o.wounded=!1,o.health=o.maxHealth,this.placeOnRing(o,n,a,25,120)),e&&e.speed>9){const T=Math.hypot(o.x-e.x,o.z-e.z);T<11&&(o.fleeX=(o.x-e.x)
/(T||1),o.fleeZ=(o.z-e.z)/(T||1))}continue}if(o.state==="idle"){o.timer-=t,this.factory.pose(o.human,o.phase,.05),o.timer<=0&&(o.state="walk",
o.corner=o.target,o.target=(o.corner+o.dir+4)%4),o.human.root.position.set(o.x,o.y,o.z);continue}const l=K(Math.floor((o.x+_)/A),0,q-1),x=K(
Math.floor((o.z+_)/A),0,q-1),[b,S]=W(l,x,o.target),v=b-o.x,k=S-o.z,y=Math.hypot(v,k);if(y<.3){if(o.x=b,o.z=S,o.corner=o.target,i.chance(.16)
){o.state="idle",o.timer=i.range(1.2,3.5);continue}i.chance(.12)&&(o.dir=o.dir===1?-1:1),o.target=(o.corner+o.dir+4)%4;const[h,m]=W(l,x,o.target)
;o.yaw=Math.atan2(h-o.x,m-o.z)}else{const h=Math.min(y,o.speed*t);o.x+=v/y*h,o.z+=k/y*h,o.yaw=Q(o.yaw,Math.atan2(v,k),1-Math.exp(-8*t))}o.y=this.world.groundY(
o.x,o.z),o.phase+=t*(2.4+o.speed*2.4),this.factory.pose(o.human,o.phase,.8),o.human.root.position.set(o.x,o.y,o.z),o.human.root.rotation.y=o.yaw;
const B=Math.hypot(o.x-n,o.z-a);B>230?this.placeOnRing(o,n,a,55,160):B<5&&e&&e.speed>8&&this.scare(o,e.x,e.z)}}updateHostile(t,n,a,e){if(t.state==="down")
{t.timer+=n,t.agg||(t.fallSpin=Math.min(1,t.fallSpin+n*4),t.human.root.rotation.x=-Math.PI/2*t.fallSpin,t.x+=t.downVx*n,t.z+=t.downVz*n,t.downVx*=Math.exp(
-3*n),t.downVz*=Math.exp(-3*n),t.human.root.position.set(t.x,.2+.25*t.fallSpin,t.z)),t.timer>14&&this.removePed(t);return}if(t.faction==="thug"&&!t.hostile)
{t.phase+=n*1.6,t.yaw+=Math.sin(t.phase*.6)*n*.8,this.factory.pose(t.human,t.phase,.12),t.human.root.position.set(t.x,t.y,t.z),t.human.root.rotation.y=t.yaw;
return}const r=a?.px??t.x,s=a?.pz??t.z,i=r-t.x,o=s-t.z,l=Math.hypot(i,o)||.001,x=a?.wanted??0,b=t.armed&&t.faction==="cop"&&x>=3,S=Math.atan2(
i,o);if(t.yaw=Q(t.yaw,S,1-Math.exp(-10*n)),t.meleeCd-=n,t.gunCd-=n,t.faction==="cop"&&x===0){this.scare(t,r,s),t.human.root.position.set(t.x,
t.y,t.z),t.human.root.rotation.y=t.yaw;return}if(b&&l<26&&l>5&&t.hostile){t.state="aim";const k=-o/l*t.strafeDir,y=i/l*t.strafeDir,B=t.x+k*1.5*n,
h=t.z+y*1.5*n,m=this.world.collideCircle(B,h,.36);t.x=m.x,t.z=m.z,Math.random()<n*.4&&(t.strafeDir*=-1),this.factory.poseAim(t.human,!0,!0),
t.human.head.rotation.y=.2+Math.sin(e*2+t.id)*.04,t.gunCd<=0&&a&&(t.gunCd=.75+Math.random()*.8,t.shootT=.18,a.onCopShoot(t))}else{if(l>1.7){
const y=t.speed*(t.wounded?.65:1),B=t.x+i/l*y*n,h=t.z+o/l*y*n,m=this.world.collideCircle(B,h,.36);t.x=m.x,t.z=m.z,t.phase+=n*13,this.factory.pose(
t.human,t.phase,1,!0)}else this.factory.poseFight(t.human,t.phase),t.phase+=n*2,t.meleeCd<=0&&t.hostile&&(t.meleeCd=1,a&&a.onPedPunch(t,t.faction==="cop"?8:7)
);t.state="walk",t.armed&&t.faction==="cop"&&this.factory.poseAim(t.human,!1,!1)}t.y=this.world.groundY(t.x,t.z),t.human.root.position.set(t.x,
t.y,t.z),t.human.root.rotation.y=t.yaw,t.lastHit=t.lastHit||e}}
