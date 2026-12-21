// @ts-nocheck
// Note: this file is the same code as the readable source, compacted to a single-statement-per-line form for transfer.
export type CarKind = 'sedan' | 'sports' | 'van' | 'taxi' | 'police' | 'gt';

export interface CarSpec {
  kind: CarKind;
  name: string;
  length: number;
  width: number;
  wheelBase: number;
  wheelRadius: number;
  maxSpeed: number;

  accel: number;
  brake: number;
  grip: number;
  steerMax: number;
  health: number;
  mass: number;
}
export type CarRole = 'traffic' | 'parked' | 'police' | 'player' | 'mission' | 'rival';

export interface CarInput {
  throttle: number;
  steer: number;
  handbrake: boolean;
}
import*as M from"three";import{Color3 as p,Mesh as _,
MeshBuilder as w0,StandardMaterial as P,Texture as f0,TransformNode as h0}from"./needle";import{CAR_NAMES as $}from"./constants";import{createCarDetailTexture as p0}
from"./skins";export const CAR_SPECS={sedan:{kind:"sedan",name:$.sedan,length:4.6,width:1.9,wheelBase:2.8,wheelRadius:.36,maxSpeed:36,accel:10,
brake:24,grip:8.6,steerMax:.62,health:100,mass:1.2},sports:{kind:"sports",name:$.sports,length:4.5,width:2,wheelBase:2.7,wheelRadius:.37,maxSpeed:47,
accel:15,brake:28,grip:9.4,steerMax:.6,health:95,mass:1.1},van:{kind:"van",name:$.van,length:5.3,width:2.15,wheelBase:3.3,wheelRadius:.42,maxSpeed:29,
accel:7.5,brake:18,grip:7.4,steerMax:.58,health:150,mass:1.9},taxi:{kind:"taxi",name:$.taxi,length:4.6,width:1.9,wheelBase:2.8,wheelRadius:.36,
maxSpeed:35,accel:9.5,brake:24,grip:8.4,steerMax:.62,health:100,mass:1.2},police:{kind:"police",name:$.police,length:4.85,width:1.98,wheelBase:2.95,
wheelRadius:.39,maxSpeed:43,accel:14,brake:28,grip:9.2,steerMax:.62,health:140,mass:1.5},gt:{kind:"gt",name:$.gt,length:4.6,width:2.08,wheelBase:2.75,
wheelRadius:.38,maxSpeed:50,accel:17,brake:30,grip:9.8,steerMax:.58,health:100,mass:1.1}},PAINT_COLORS=["#d9dde3","#1b1e25","#8a9099","#243a5e",
"#7a1f24","#e9e5da","#39463a","#1f6f78","#c9a227","#4b2a6b","#ff4fa3","#ff7a45","#b8bcc8","#2fd0b5"],NO_INPUT={throttle:0,steer:0,handbrake:!1}
;export class Car{id;spec;root;body;wheels=[];frontPivots=[];tailMat;lightbar=null;beams=[];color;role;x=0;z=0;yaw=0;vx=0;vz=0;vf=0;vl=0;steer=0;
yawRate=0;health;maxHealth;occupied=!1;wrecked=!1;wreckT=0;lastHit=-10;roll=0;pitch=0;ai="none";nodeI=0;nodeJ=0;nextI=0;nextJ=0;aiTarget=null;
aiSpeed=12;aiStuck=0;aiReversed=0;aiHorn=0;aiTurn=0;isPlayer=!1;marker=null;constructor(t,s,l,a,h,x,y,r){this.id=t,this.spec=s,this.color=l,
this.role=a,this.root=h,this.body=x,this.wheels=y,this.frontPivots=[y[0].pivot,y[1].pivot],this.tailMat=r,this.health=s.health,this.maxHealth=s.health}
get radius(){return this.spec.width*.6}get speed(){return Math.hypot(this.vx,this.vz)}place(t,s,l){this.x=t,this.z=s,this.yaw=l,this.vx=0,this.vz=0,
this.vf=0,this.vl=0,this.steer=0,this.yawRate=0,this.wrecked=!1,this.wreckT=0,this.health=this.maxHealth,this.root.setEnabled(!0),this.sync(
0)}sync(t){this.root.position.set(this.x,0,this.z),this.root.rotation.y=this.yaw,this.body.rotation.z=this.roll,this.body.rotation.x=this.pitch;
const s=this.vf/this.spec.wheelRadius*t;for(const a of this.wheels)a.mesh.rotation.x+=s;for(const a of this.frontPivots)a.rotation.y=this.steer*.9;
const l=this.isPlayer&&this.vf>1&&this.health>0;this.tailMat.emissiveColor.set(l?4.5:1.7,l?.4:.1,l?.3:.08)}dispose(){this.root.dispose(!1,!0)
}get forward(){return[Math.sin(this.yaw),Math.cos(this.yaw)]}get right(){return[Math.cos(this.yaw),-Math.sin(this.yaw)]}}function d0(R){const{
yB:t,yS:s,yT:l,wB:a,wS:h,wT:x}=R;return[[a*.6,t],[a,t+(s-t)*.07],[a+(h-a)*.62,t+(s-t)*.36],[h,t+(s-t)*.76],[h+(x-h)*.5,s],[x,s+(l-s)*.8],[x*.9,
l],[0,l+.012]]}function b0(R){const{yBase:t,yRoof:s,wBase:l,wRoof:a}=R,h=Math.max(.02,s-t);return[[l,t],[l+(a-l)*.55,t+h*.55],[a+.015,s-Math.min(
.07,h*.3)],[a*.68,s],[0,s+.015]]}function y0(R,t,s){return[[R,t],[R,s-.035],[R*.8,s],[0,s+.01]]}function r0(R,t,s){const l=[],a=[],h=[];let x=1/0,
y=-1/0;for(const o of R)for(const c of o.ring)c[1]<x&&(x=c[1]),c[1]>y&&(y=c[1]);const r=Math.max(.001,y-x),i=[];let d=0;for(const o of R){const c=[];
for(let u=0;u<o.ring.length;u++)c.push([o.ring[u][0],o.ring[u][1]]);for(let u=o.ring.length-2;u>=0;u--)c.push([-o.ring[u][0],o.ring[u][1]]);
i.push(c),d=c.length}for(let o=0;o<R.length;o++){const c=i[o];for(let u=0;u<c.length;u++)l.push(c[u][0],c[u][1],R[o].z),a.push(u/Math.max(1,
d-1),(c[u][1]-x)/r)}for(let o=0;o<R.length-1;o++)for(let c=0;c<d-1;c++){const u=o*d+c,w=o*d+c+1,b=(o+1)*d+c,E=(o+1)*d+c+1;h.push(u,b,w,w,b,E)
}const S=(o,c)=>{const u=i[o],w=R[o].z;let b=0,E=0;for(const v of u)b+=v[0],E+=v[1];b/=u.length,E/=u.length;const H=l.length/3;l.push(b,E,w)
,a.push(.5,(E-x)/r);const k=o*d;for(let v=0;v<d-1;v++)c?h.push(H,k+v,k+v+1):h.push(H,k+v+1,k+v)};t&&S(0,!0),s&&S(R.length-1,!1);const z=new M.BufferGeometry;
return z.setAttribute("position",new M.Float32BufferAttribute(l,3)),z.setAttribute("uv",new M.Float32BufferAttribute(a,2)),z.setIndex(h),z.computeVertexNormals(
),z.computeBoundingSphere(),z}function s0(R,t,s,l,a=2){const h=Math.max(.002,Math.min(l,R/2-.002,t/2-.002,s/2-.002)),x=new M.BoxGeometry(R,t,
s,a,a,a),y=x.attributes.position,r=R/2-h,i=t/2-h,d=s/2-h,S=new M.Vector3,z=new M.Vector3;for(let o=0;o<y.count;o++){S.fromBufferAttribute(y,
o),z.set(Math.max(-r,Math.min(r,S.x)),Math.max(-i,Math.min(i,S.y)),Math.max(-d,Math.min(d,S.z))),S.sub(z);const c=S.length();c>1e-6&&S.multiplyScalar(
h/c),S.add(z),y.setXYZ(o,S.x,S.y,S.z)}return x.computeVertexNormals(),x}function g0(R,t){const[s,l,a,h]=R,x=new M.Vector3(l[0]-s[0],l[1]-s[1],
l[2]-s[2]),y=new M.Vector3(a[0]-s[0],a[1]-s[1],a[2]-s[2]),r=x.clone().cross(y);let i=[s,l,a,h];r.x*t[0]+r.y*t[1]+r.z*t[2]<0&&(i=[s,h,a,l]);const d=[];
for(const o of i)d.push(o[0],o[1],o[2]);const S=[0,0,1,0,1,1,0,1],z=new M.BufferGeometry;return z.setAttribute("position",new M.Float32BufferAttribute(
d,3)),z.setAttribute("uv",new M.Float32BufferAttribute(S,2)),z.setIndex([0,1,2,0,2,3]),z.computeVertexNormals(),z}const B0={L:4.6,W:1.9,wr:.36,
sections:[{z:2.3,yB:.3,yS:.56,yT:.72,wB:.6,wS:.78,wT:.64},{z:2.18,yB:.22,yS:.62,yT:.8,wB:.8,wS:.9,wT:.78},{z:1.72,yB:.19,yS:.7,yT:.86,wB:.88,
wS:.95,wT:.83},{z:1.1,yB:.18,yS:.76,yT:.9,wB:.9,wS:.95,wT:.85},{z:.4,yB:.18,yS:.8,yT:.92,wB:.9,wS:.95,wT:.86},{z:-.5,yB:.18,yS:.82,yT:.93,wB:.9,
wS:.95,wT:.86},{z:-1.35,yB:.19,yS:.84,yT:.94,wB:.89,wS:.94,wT:.84},{z:-1.95,yB:.23,yS:.82,yT:.92,wB:.82,wS:.9,wT:.79},{z:-2.2,yB:.28,yS:.7,yT:.86,
wB:.68,wS:.82,wT:.7},{z:-2.3,yB:.34,yS:.58,yT:.74,wB:.58,wS:.72,wT:.6}],glass:[{z:.98,yBase:.88,yRoof:.955,wBase:.83,wRoof:.77},{z:.33,yBase:.9,
yRoof:1.44,wBase:.86,wRoof:.68},{z:-.25,yBase:.91,yRoof:1.46,wBase:.86,wRoof:.69},{z:-.86,yBase:.92,yRoof:1.43,wBase:.85,wRoof:.66},{z:-1.38,
yBase:.93,yRoof:1,wBase:.82,wRoof:.75}],roof:[{z:.31,yB:1.41,yT:1.475,w:.705},{z:-.25,yB:1.435,yT:1.505,w:.715},{z:-.88,yB:1.405,yT:1.47,w:.685}
]},S0={L:4.5,W:2,wr:.37,sections:[{z:2.25,yB:.26,yS:.52,yT:.66,wB:.66,wS:.84,wT:.68},{z:2.12,yB:.19,yS:.58,yT:.74,wB:.86,wS:.95,wT:.8},{z:1.68,
yB:.15,yS:.64,yT:.8,wB:.95,wS:1,wT:.86},{z:1.05,yB:.15,yS:.7,yT:.82,wB:.96,wS:1,wT:.87},{z:.3,yB:.15,yS:.74,yT:.84,wB:.96,wS:1,wT:.88},{z:-.55,
yB:.15,yS:.76,yT:.85,wB:.96,wS:1,wT:.88},{z:-1.3,yB:.16,yS:.78,yT:.86,wB:.96,wS:1,wT:.86},{z:-1.92,yB:.2,yS:.78,yT:.85,wB:.88,wS:.96,wT:.8},
{z:-2.18,yB:.25,yS:.68,yT:.8,wB:.72,wS:.86,wT:.7},{z:-2.25,yB:.3,yS:.56,yT:.7,wB:.62,wS:.76,wT:.6}],glass:[{z:.98,yBase:.82,yRoof:.875,wBase:.84,
wRoof:.8},{z:.28,yBase:.84,yRoof:1.25,wBase:.88,wRoof:.66},{z:-.42,yBase:.85,yRoof:1.27,wBase:.88,wRoof:.67},{z:-1,yBase:.86,yRoof:1.24,wBase:.87,
wRoof:.64},{z:-1.8,yBase:.86,yRoof:.9,wBase:.82,wRoof:.72}],roof:[{z:.26,yB:1.225,yT:1.29,w:.68},{z:-.42,yB:1.245,yT:1.315,w:.69},{z:-1.02,yB:1.215,
yT:1.278,w:.66}]},T0={L:5.3,W:2.15,wr:.42,sections:[{z:2.65,yB:.36,yS:.72,yT:.98,wB:.74,wS:.94,wT:.8},{z:2.5,yB:.28,yS:.8,yT:1.06,wB:.92,wS:1.02,
wT:.92},{z:2.05,yB:.24,yS:.88,yT:1.14,wB:1,wS:1.075,wT:1},{z:1.55,yB:.22,yS:.92,yT:2.12,wB:1.02,wS:1.075,wT:1},{z:.6,yB:.22,yS:.94,yT:2.18,wB:1.02,
wS:1.075,wT:1.03},{z:-1,yB:.22,yS:.94,yT:2.2,wB:1.02,wS:1.075,wT:1.04},{z:-2.3,yB:.24,yS:.92,yT:2.18,wB:1,wS:1.06,wT:1.02},{z:-2.58,yB:.3,yS:.8,
yT:2.1,wB:.94,wS:1,wT:.9},{z:-2.65,yB:.38,yS:.7,yT:2.02,wB:.82,wS:.9,wT:.8}],glass:[],roof:[]};export class CarFactory{constructor(t,s){this.scene=t;
this.shadow=s;this.detail=p0(t),this.glass=new P("carGlass",t),this.glass.diffuseColor=new p(.008,.011,.018),this.glass.specularColor=new p(
.95,.97,1),this.glass.specularPower=300,this.glass.emissiveColor=new p(.006,.009,.016),this.trim=new P("carTrim",t),this.trim.diffuseColor=new p(
.035,.035,.042),this.trim.specularColor=new p(.3,.3,.35),this.trim.specularPower=44,this.plastic=new P("carPlastic",t),this.plastic.diffuseColor=new p(
.022,.022,.026),this.plastic.specularColor=new p(.16,.16,.18),this.plastic.specularPower=26,this.chrome=new P("carChrome",t),this.chrome.diffuseColor=new p(
.56,.58,.63),this.chrome.specularColor=new p(1,1,1),this.chrome.specularPower=220,this.tire=new P("carTire",t),this.tire.diffuseColor=new p(
.022,.022,.025),this.tire.specularColor=new p(.06,.06,.07),this.rim=new P("carRim",t),this.rim.diffuseColor=new p(.52,.54,.6),this.rim.specularColor=new p(
1,1,1),this.rim.specularPower=190,this.headlight=new P("carHeadlight",t),this.headlight.diffuseColor=new p(.2,.2,.2),this.headlight.emissiveColor=new p(
2.6,2.4,1.9),this.headlight.disableLighting=!0,this.amber=new P("carAmber",t),this.amber.disableLighting=!0,this.amber.emissiveColor=new p(1.7,
.72,.12),this.plate=new P("carPlate",t),this.plate.diffuseColor=new p(.82,.83,.8),this.plate.specularColor=new p(.3,.3,.3),this.plate.specularPower=40,
this.white=new P("carWhite",t),this.white.diffuseColor=new p(.8,.82,.86),this.white.specularColor=new p(.6,.6,.65),this.white.specularPower=140,
this.signMat=new P("carSign",t),this.signMat.disableLighting=!0,this.signMat.emissiveColor=new p(1.7,1.5,.95),this.barRed=new P("barRed",t),
this.barRed.disableLighting=!0,this.barRed.emissiveColor=new p(.4,.05,.05),this.barBlue=new P("barBlue",t),this.barBlue.disableLighting=!0,this.barBlue.emissiveColor=new p(
.05,.08,.4),this.beamMat=new P("carBeam",t),this.beamMat.diffuseTexture=this.makeBeamTexture(),this.beamMat.emissiveTexture=this.beamMat.diffuseTexture,
this.beamMat.diffuseColor=new p(0,0,0),this.beamMat.specularColor=new p(0,0,0),this.beamMat.emissiveColor=new p(.62,.56,.42),this.beamMat.alpha=.22,
this.beamMat.alphaMode=1,this.beamMat.disableLighting=!0,this.beamMat.backFaceCulling=!1}scene;shadow;paints=new Map;glass;trim;plastic;chrome;
tire;rim;headlight;amber;plate;white;signMat;cube=null;beamMat;barRed;barBlue;detail;nextId=1;makeBeamTexture(){const t=document.createElement(
"canvas");t.width=64,t.height=128;const s=t.getContext("2d"),l=s.createLinearGradient(0,0,0,128);l.addColorStop(0,"rgba(255,235,190,0.95)"),
l.addColorStop(.45,"rgba(255,225,170,0.35)"),l.addColorStop(1,"rgba(255,220,160,0)"),s.fillStyle=l,s.fillRect(0,0,64,128);const a=s.createLinearGradient(
0,0,64,0);a.addColorStop(0,"rgba(0,0,0,1)"),a.addColorStop(.2,"rgba(0,0,0,0)"),a.addColorStop(.8,"rgba(0,0,0,0)"),a.addColorStop(1,"rgba(0,0,0,1)")
,s.globalCompositeOperation="destination-out",s.fillStyle=a,s.fillRect(0,0,64,128);const h=new f0(t.toDataURL("image/png"),this.scene,!1,!0)
;return h.hasAlpha=!0,h}setReflection(t){this.cube=t,this.glass.reflectionTexture=t,this.chrome.reflectionTexture=t,this.rim.reflectionTexture=t,
this.plastic.reflectionTexture=t,this.white.reflectionTexture=t;for(const s of this.paints.values())s.reflectionTexture=t}paint(t){let s=this.paints.get(
t);return s||(s=new P("paint_"+t,this.scene),s.diffuseColor=p.FromHexString(t),s.diffuseTexture=this.detail,s.specularColor=new p(.82,.84,.9)
,s.specularPower=235,s.emissiveColor=p.FromHexString(t).scale(.035),s.reflectionTexture=this.cube,s.reflectionTexture&&(s.reflectionTexture.level=.42)
,this.paints.set(t,s),s)}create(t,s,l="parked"){const a=CAR_SPECS[t],h=this.scene,x=s??(t==="police"?"#141a2e":t==="taxi"?"#f2b705":t==="gt"?"#ff4fa3":PAINT_COLORS[this.nextId%PAINT_COLORS.length])
,y=this.paint(x),r=a.length,i=a.width,d=a.wheelRadius,S=new h0(`car${this.nextId}`,h),z=[],o=new P(`tail${this.nextId}`,h);o.disableLighting=!0,
o.emissiveColor=new p(1.7,.1,.08);const c=(e,n,T)=>{const g=new _(e,h,n);return g.material=T,g.isPickable=!1,z.push(g),g},u=(e,n,T,g,B,f,G,C)=>{
const I=c(e,new M.BoxGeometry(n,T,g),C);return I.position.set(B,f,G),I},w=(e,n,T,g,B,f,G,C,I,O=0)=>{const Y=c(e,s0(n,T,g,B,2),I);return Y.position.set(
f,G,C),O&&(Y.rotation.x=O),Y},b=(e,n,T,g,B,f,G,C,I,O)=>{const Y=B-n,n0=f-T,l0=G-g,D=Math.hypot(Y,n0,l0)||.001,m0=new M.BoxGeometry(C,D,I),t0=c(
e,m0,O);t0.position.set((n+B)/2,(T+f)/2,(g+G)/2);const J=new M.Quaternion().setFromUnitVectors(new M.Vector3(0,1,0),new M.Vector3(Y/D,n0/D,l0/D)
);return t0.rotationQuaternion={x:J.x,y:J.y,z:J.z,w:J.w},t0},E=(e,n,T,g,B,f,G)=>c(e,g0([n,T,g,B],G),f),H=t==="van",k=t==="sports"||t==="gt",
v=H?T0:k?S0:B0,Z=r/v.L,F=i/v.W,m=(d-v.wr)*.6,c0=v.sections.map(e=>({z:e.z*Z,yB:e.yB+m,yS:e.yS+m,yT:e.yT+m,wB:e.wB*F,wS:e.wS*F,wT:e.wT*F}));c(
"shell",r0(c0.map(e=>({z:e.z,ring:d0(e)})),!0,!0),y);const A=v.glass.map(e=>({z:e.z*Z,yBase:e.yBase+m,yRoof:e.yRoof+m,wBase:e.wBase*F,wRoof:e.wRoof*F}
)),L=v.roof.map(e=>({z:e.z*Z,yB:e.yB+m,yT:e.yT+m,w:e.w*F}));let N=0;if(A.length>=5){c("glass",r0(A.map(f=>({z:f.z,ring:b0(f)})),!0,!0),this.glass)
,L.length&&(c("roof",r0(L.map(f=>({z:f.z,ring:y0(f.w,f.yB,f.yT)})),!0,!0),y),N=Math.max(...L.map(f=>f.yT)));const e=A[0],n=A[1],T=A[2],g=A[3],
B=A[4];for(const f of[-1,1])b("pillarA",f*(e.wRoof+.02),e.yRoof,e.z,f*(n.wRoof+.022),n.yRoof-.015,n.z,.06,.085,y),b("pillarB",f*(T.wBase+.005)
,T.yBase+.02,T.z,f*(T.wRoof+.02),T.yRoof-.03,T.z,.05,.1,this.plastic),b("pillarC",f*(g.wRoof+.02),g.yRoof,g.z,f*(B.wRoof+.015),B.yRoof+.01,B.z,
.065,.11,y)}const K=i/2-(H?.15:.13),Q=a.wheelBase/2,j=-a.wheelBase/2,a0=(e,n,T,g)=>{const B=new M.TorusGeometry(d+T,g,4,14,Math.PI);B.rotateY(
Math.PI/2),B.scale(1,1,1.1),c("arch",B,this.plastic).position.set(e*(i/2-.035),d+.005,n)};for(const e of[-1,1])a0(e,Q,.075,H?.06:.05),a0(e,j,
.075,H?.06:.05);const u0=k?-.04:0;if(H){w("bumperF",i*.99,.3,.34,.08,0,.46,r/2-.16,y),w("lipF",i*.96,.16,.28,.05,0,.275,r/2-.12,this.plastic)
,w("bumperR",i*.99,.3,.3,.08,0,.5,-r/2+.14,y),w("lipR",i*.96,.14,.24,.05,0,.31,-r/2+.1,this.plastic),u("step",i*.68,.045,.16,0,.375,-r/2+.03,
this.plastic),w("grille",i*.46,.2,.06,.03,0,.66,r/2+.02,this.plastic),u("grilleBar",i*.48,.03,.035,0,.775,r/2+.04,this.chrome);for(const e of[-1,
1])w("headL",.4,.17,.14,.035,e*i*.31,.76,r/2-.06,this.headlight),w("indicator",.12,.07,.12,.02,e*i*.44,.73,r/2-.12,this.amber),w("tail",.17,
.44,.09,.03,e*i*.335,1.08,-r/2+.015,o),w("mirror",.2,.15,.14,.04,e*(i/2+.1),1.3,1.98,this.plastic),b("mirrorStalk",e*(i/2-.02),1.25,2.02,e*(
i/2+.05),1.3,1.98,.045,.06,this.plastic),b("doorSeam",e*1.058,.36,.5,e*1.03,2,.5,.02,.05,this.plastic),b("doorSeam2",e*1.058,.36,-.85,e*1.03,
2.02,-.85,.02,.05,this.plastic),u("handleF",.024,.045,.18,e*1.058,1.05,1.1,this.plastic),w("skirt",.08,.15,r*.55,.025,e*(i/2-.015),.25,0,this.plastic)
,E("cabWindow",[e*1.062,1.22,1.8],[e*1.062,1.22,.5],[e*1.032,1.86,.5],[e*1.032,1.86,1.47],this.glass,[e,0,0]),b("cabFrameF",e*1.068,1.2,1.82,
e*1.036,1.88,1.47,.05,.055,this.plastic),b("cabFrameR",e*1.068,1.2,.49,e*1.036,1.88,.49,.05,.055,this.plastic),b("cabFrameB",e*1.068,1.2,.5,
e*1.068,1.2,1.82,.05,.055,this.plastic),b("cabFrameT",e*1.036,1.88,.49,e*1.036,1.88,1.48,.05,.055,this.plastic),E("rearWindow",[e*.1,1.36,-r/2-.025],
[e*.62,1.36,-r/2-.025],[e*.62,1.92,-r/2-.025],[e*.1,1.92,-r/2-.025],this.glass,[0,0,-1]);E("windscreen",[-.86,1.2,2.075],[.86,1.2,2.075],[.78,
2.05,1.625],[-.78,2.05,1.625],this.glass,[0,.3,1]);for(const e of[-1,1])b("wScreenPillar",e*.87,1.19,2.085,e*.79,2.06,1.62,.06,.06,this.plastic)
;b("wScreenTop",-.79,2.06,1.605,.79,2.06,1.605,.05,.06,this.plastic),b("wScreenBase",-.87,1.19,2.09,.87,1.19,2.09,.05,.06,this.plastic),b("rearSeam",
0,.42,-r/2-.005,0,1.98,-r/2-.005,.03,.03,this.plastic);for(const e of[-1,1])b("rackRail",e*.7,2.21,1.25,e*.7,2.21,-2.25,.04,.04,this.chrome)
;for(const e of[.9,-.5,-1.9])b("rackBar",-.7,2.218,e,.7,2.218,e,.035,.04,this.chrome);u("plateF",.44,.11,.02,0,.42,r/2+.028,this.plate),u("plateR",
.44,.11,.02,0,.58,-r/2-.022,this.plate)}else{w("bumperF",i*.99,.24,.34,.08,0,.47+m,r/2-.17,y),w("lipF",i*.95,.14,.26,.05,0,.285+m,r/2-.13,this.plastic)
,w("bumperR",i*.99,.24,.34,.08,0,.47+m,-r/2+.17,y),w("lipR",i*.95,.14,.26,.05,0,.285+m,-r/2+.13,this.plastic),w("grille",i*.4,.15,.06,.025,0,
.555+m,r/2+.01,this.plastic),u("grilleBar",i*.42,.022,.035,0,.648+m,r/2+.03,this.chrome),u("badge",.09,.05,.02,0,.555+m,r/2+.048,this.chrome)
;const e=i*(k?.33:.32),n=(k?.61:.64)+m;for(const C of[-1,1])w("headL",.4,.13,.16,.035,C*e,n,r/2-.075,this.headlight),w("indicator",.13,.055,
.12,.02,C*(i*.435),n-.02,r/2-.14,this.amber);const T=i*.31,g=(k?.68:.69)+m;w("tailL",.48,.12,.12,.03,-T,g,-r/2+.05,o),w("tailR",.48,.12,.12,
.03,T,g,-r/2+.05,o),u("plateF",.44,.11,.02,0,.41+m,r/2+.043,this.plate),u("plateR",.44,.11,.02,0,.46+m,-r/2-.012,this.plate);for(const C of[-1,
1]){const I=new M.CylinderGeometry(.045,.05,.22,10);I.rotateX(Math.PI/2),c("exhaust",I,this.chrome).position.set(C*i*.26,.225+m,-r/2+.04)}const B=(
k?.9:.95)+m,f=(k?1:.92)*Z,G=(k?.66:.68)+u0+m;for(const C of[-1,1])w("mirror",.18,.1,.13,.035,C*(i/2+.035),B,f,y),b("mirrorStalk",C*(i/2-.03)
,B-.05,f+.03,C*(i/2-.005),B-.01,f,.04,.055,this.plastic),u("handleF",.024,.038,.17,C*(i/2+.004),G,r*.085,this.chrome),u("handleR",.024,.038,
.17,C*(i/2+.004),G,-r*.155,this.chrome),w("skirt",.055,.13,r*.56,.022,C*(i/2-.035),.215+m,0,this.plastic);b("antenna",.22*F,N+.06,-r*.2,.24*F,
N+.42,-r*.215,.016,.016,this.plastic)}let q=null,e0=null,V=[0,0,0];if(k){const e=A[3].yRoof;w("wing",i*.88,.05,.32,.02,0,e-.18,-r/2+.34,y,.14)
;for(const n of[-1,1])b("wingL",n*i*.36,.86+m,-r/2+.35,n*i*.36,e-.18,-r/2+.35,.05,.13,this.plastic),u("vent",.34,.02,.42,n*i*.24,.795+m,r*.31,
this.plastic);w("splitter",i*.9,.04,.22,.02,0,.225+m,r/2-.06,this.plastic);for(const n of[-1,1])w("intake",.04,.16,.42,.02,n*(i/2-.01),.54+m,
-r*.22,this.plastic)}if(t==="taxi"){const e=L[1]?L[1].z:0;w("taxiSign",.62,.17,.26,.05,0,N+.105,e,this.signMat),u("taxiSignBase",.68,.04,.3,
0,N+.02,e,this.plastic)}if(t==="police"){for(const n of[-1,1])b("pushV",n*.5,.34+m,r/2+.12,n*.46,.76+m,r/2+.07,.05,.05,this.plastic);b("pushH1",
-.62,.48+m,r/2+.14,.62,.48+m,r/2+.14,.055,.06,this.plastic),b("pushH2",-.56,.67+m,r/2+.115,.56,.67+m,r/2+.115,.055,.06,this.plastic);for(const n of[-1,
1])w("doorPanel",.06,.32,r*.3,.02,n*(i/2-.02),.61+m,-r*.03,this.white);const e=L[1]?L[1].z:-.2;w("barBase",1.02,.06,.3,.025,0,N+.04,e,this.plastic)
,V=[0,N+.14,e],q=s0(.44,.13,.26,.03,2),e0=s0(.44,.13,.26,.03,2)}const W=_.MergeMeshes(z,!0,!0,void 0,!1,!0);if(!W)throw new Error("car merge failed")
;W.name=`carBody${this.nextId}`,W.parent=S,W.isPickable=!1,this.shadow&&this.shadow.addShadowCaster(W,!1),W.receiveShadows=!1;const i0=[],o0=[[-K,
Q],[K,Q],[-K,j],[K,j]],U=this.makeWheel(d);for(let e=0;e<o0.length;e++){const[n,T]=o0[e],g=new h0(`wheelPivot${e}`,h);g.parent=S,g.position.set(
n,d,T);let B;if(e===0)U.parent=g,U.position.set(0,0,0),B=U;else{if(B=U.clone(`wheel${this.nextId}_${e}`),!B)throw new Error("wheel clone failed")
;B.parent=g,B.position.set(0,0,0)}B.isPickable=!1,i0.push({pivot:g,mesh:B})}const X=new Car(this.nextId++,a,x,l,S,W,i0,o);if(t==="police"&&q&&e0)
{const e=new _("barRed",h,q);e.parent=S,e.position.set(V[0]-.26,V[1],V[2]),e.material=this.barRed,e.isPickable=!1;const n=new _("barBlue",h,
e0);n.parent=S,n.position.set(V[0]+.26,V[1],V[2]),n.material=this.barBlue,n.isPickable=!1,X.lightbar={red:e,blue:n}}for(const e of[-1,1]){const n=w0.CreateGround(
`beam${X.id}_${e}`,{width:2.1,height:9},h);n.parent=S,n.position.set(e*.58,.05,r/2+4.1),n.material=this.beamMat,n.isPickable=!1,n.setEnabled(
!1),X.beams.push(n)}return X}makeWheel(t){const s=this.scene,l=[],a=(r,i)=>{const d=new _("wheelPart",s,r);d.material=i,d.isPickable=!1,l.push(
d)},h=new M.CylinderGeometry(t*.935,t*.935,.1,20);h.rotateZ(Math.PI/2),a(h,this.tire);for(const r of[-1,1]){const i=new M.TorusGeometry(t*.875,
.0625,4,18);i.rotateY(Math.PI/2),i.translate(r*.05,0,0),a(i,this.tire);const d=new M.TorusGeometry(t*.64,.022,3,16);d.rotateY(Math.PI/2),d.translate(
r*.088,0,0),a(d,this.rim);for(let z=0;z<5;z++){const o=new M.BoxGeometry(.03,t*.62,.06);o.translate(0,t*.3,0),o.rotateX(z*(Math.PI*2/5)+(r>0?0:.31)
),o.translate(r*.092,0,0),a(o,this.rim)}const S=new M.CylinderGeometry(t*.19,t*.21,.04,10);S.rotateZ(Math.PI/2),S.translate(r*.1,0,0),a(S,this.chrome)
}const x=new M.CylinderGeometry(t*.68,t*.68,.17,16);x.rotateZ(Math.PI/2),a(x,this.trim);const y=_.MergeMeshes(l,!0,!0,void 0,!1,!0);if(!y)throw new Error(
"wheel merge failed");return y.isPickable=!1,y}setHeadlights(t,s,l=0){for(let a=0;a<t.beams.length;a++)t.beams[a].setEnabled(s&&l>.2)}setSiren(
t,s,l){if(!t.lightbar)return;if(!l){this.barRed.emissiveColor.set(.25,.03,.03),this.barBlue.emissiveColor.set(.03,.05,.25);return}const a=s*6%1<.55;
this.barRed.emissiveColor.set(a?4.5:.3,a?.35:.02,a?.25:.02),this.barBlue.emissiveColor.set(a?.25:.3,a?.5:.03,a?5:.25)}}
