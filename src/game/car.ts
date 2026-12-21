// @ts-nocheck
// Second part of car.ts. The first part is in carBase.ts.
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
import*as z from"three";
import{Color3 as B,Mesh as Z,MeshBuilder as d0,StandardMaterial as E,Texture as b0,
TransformNode as m0}from"./needle";
import{CAR_NAMES as K,clamp as y0}from"./constants";
import{createCarDetailTexture as g0}from"./skins";
import{B0,u0,i0,R0,v0,z0,C0,a0,
T0,M0,x0,S0,F0}from'./carBase';
import{__carExtra0}from'./carBase';
interface I0{[k:string]:any}
class I0{constructor(t,s){this.scene=t;this.shadow=s;this.detail=g0(t),this.glass=new E(
"carGlass",t),this.glass.diffuseColor=new B(.03,.045,.07),this.glass.specularColor=new B(.95,.97,1),this.glass.specularPower=300,this.glass.emissiveColor=new B(.004,.006,
.012),this.glass.alpha=.55,this.glass.disableDepthWrite=!0,this.trim=new E("carTrim",t),this.trim.diffuseColor=new B(.035,.035,.042),this.trim.specularColor=new B(.3,.3,.35)
,this.trim.specularPower=44,this.plastic=new E("carPlastic",t),this.plastic.diffuseColor=new B(.022,.022,.026),this.plastic.specularColor=new B(.16,.16,.18),this.plastic.specularPower=26,
this.chrome=new E("carChrome",t),this.chrome.diffuseColor=new B(.56,.58,.63),this.chrome.specularColor=new B(1,1,1),this.chrome.specularPower=220,this.tire=new E("carTire",
t),this.tire.diffuseColor=new B(.022,.022,.025),this.tire.specularColor=new B(.06,.06,.07),this.rim=new E("carRim",t),this.rim.diffuseColor=new B(.52,.54,.6),this.rim.specularColor=new B(
1,1,1),this.rim.specularPower=190,this.rimDark=new E("carRimDark",t),this.rimDark.diffuseColor=new B(.1,.105,.125),this.rimDark.specularColor=new B(.8,.82,.9),this.rimDark.specularPower=120,
this.rimWhite=new E("carRimWhite",t),this.rimWhite.diffuseColor=new B(.78,.79,.82),this.rimWhite.specularColor=new B(.9,.9,.95),this.rimWhite.specularPower=160,this.headlight=new E(
"carHeadlight",t),this.headlight.diffuseColor=new B(.2,.2,.2),this.headlight.emissiveColor=new B(2.6,2.4,1.9),this.headlight.disableLighting=!0,this.amber=new E("carAmber",
t),this.amber.disableLighting=!0,this.amber.emissiveColor=new B(1.7,.72,.12),this.amberBus={mat:this.amber,until:0},this.plate=new E("carPlate",t),this.plate.diffuseColor=new B(
.82,.83,.8),this.plate.specularColor=new B(.3,.3,.3),this.plate.specularPower=40,this.white=new E("carWhite",t),this.white.diffuseColor=new B(.8,.82,.86),this.white.specularColor=new B(
.6,.6,.65),this.white.specularPower=140,this.signMat=new E("carSign",t),this.signMat.disableLighting=!0,this.signMat.emissiveColor=new B(1.7,1.5,.95),this.barRed=new E("barRed",
t),this.barRed.disableLighting=!0,this.barRed.emissiveColor=new B(.4,.05,.05),this.barBlue=new E("barBlue",t),this.barBlue.disableLighting=!0,this.barBlue.emissiveColor=new B(
.05,.08,.4),this.beamMat=new E("carBeam",t),this.beamMat.diffuseTexture=this.makeBeamTexture(),this.beamMat.emissiveTexture=this.beamMat.diffuseTexture,this.beamMat.diffuseColor=new B(
0,0,0),this.beamMat.specularColor=new B(0,0,0),this.beamMat.emissiveColor=new B(.62,.56,.42),this.beamMat.alpha=.22,this.beamMat.alphaMode=1,this.beamMat.disableLighting=!0,
this.beamMat.backFaceCulling=!1}scene;shadow;paints=new Map;glass;trim;plastic;chrome;tire;rim;headlight;amber;plate;white;signMat;cube=null;beamMat;barRed;barBlue;detail;
rimDark;rimWhite;amberBus;nextId=1;makeBeamTexture(){const t=document.createElement("canvas");t.width=64,t.height=128;const s=t.getContext("2d"),n=s.createLinearGradient(
0,0,0,128);n.addColorStop(0,"rgba(255,235,190,0.95)"),n.addColorStop(.45,"rgba(255,225,170,0.35)"),n.addColorStop(1,"rgba(255,220,160,0)"),s.fillStyle=n,s.fillRect(0,0,64,
128);const o=s.createLinearGradient(0,0,64,0);o.addColorStop(0,"rgba(0,0,0,1)"),o.addColorStop(.2,"rgba(0,0,0,0)"),o.addColorStop(.8,"rgba(0,0,0,0)"),o.addColorStop(1,"rgba(0,0,0,1)")
,s.globalCompositeOperation="destination-out",s.fillStyle=o,s.fillRect(0,0,64,128);const u=new b0(t.toDataURL("image/png"),this.scene,!1,!0);return u.hasAlpha=!0,u}setReflection(
t){this.cube=t,this.glass.reflectionTexture=t,this.chrome.reflectionTexture=t,this.rim.reflectionTexture=t,this.rimDark.reflectionTexture=t,this.rimWhite.reflectionTexture=t,
this.plastic.reflectionTexture=t,this.white.reflectionTexture=t;for(const s of this.paints.values())s.reflectionTexture=t}paint(t){let s=this.paints.get(t);return s||(s=new E(
"paint_"+t,this.scene),s.diffuseColor=B.FromHexString(t),s.diffuseTexture=this.detail,s.specularColor=new B(.82,.84,.9),s.specularPower=235,s.emissiveColor=B.FromHexString(
t).scale(.035),s.reflectionTexture=this.cube,s.reflectionTexture&&(s.reflectionTexture.level=.42),this.paints.set(t,s),s)}create(t,s,n="parked"){const o=B0[t],u=this.scene,
x=s??(t==="police"?"#141a2e":t==="taxi"?"#f2b705":t==="gt"?"#ff4fa3":u0[this.nextId%u0.length]),l=this.paint(x),r=o.length,a=o.width,S=o.wheelRadius,R=this.nextId%3,v=new m0(
`car${this.nextId}`,u),h=[],T=new E(`tail${this.nextId}`,u);T.disableLighting=!0,T.emissiveColor=new B(1.7,.1,.08);const d=(e,i,f)=>{const w=new Z(e,u,i);return w.material=f,
w.isPickable=!1,h.push(w),w},M=(e,i,f,w,y,p,A,G)=>{const F=d(e,new z.BoxGeometry(i,f,w),G);return F.position.set(y,p,A),F},c=(e,i,f,w,y,p,A,G,F,O=0)=>{const $=d(e,i0(i,f,
w,y,2),F);return $.position.set(p,A,G),O&&($.rotation.x=O),$},g=(e,i,f,w,y,p,A,G,F,O)=>{const $=y-i,h0=p-f,c0=A-w,j=Math.hypot($,h0,c0)||.001,p0=new z.BoxGeometry(G,j,F),
r0=d(e,p0,O);r0.position.set((i+y)/2,(f+p)/2,(w+A)/2);const q=new z.Quaternion().setFromUnitVectors(new z.Vector3(0,1,0),new z.Vector3($/j,h0/j,c0/j));return r0.rotationQuaternion={
x:q.x,y:q.y,z:q.z,w:q.w},r0},V=(e,i,f,w,y,p,A)=>d(e,R0([i,f,w,y],A),p),I=t==="van",C=t==="sports"||t==="gt",D=I?v0:C?z0:C0,k=r/D.L,b=a/D.W,m=(S-D.wr)*.6,f0=D.sections.map(
e=>({z:e.z*k,yB:e.yB+m,yS:e.yS+m,yT:e.yT+m,wB:e.wB*b,wS:e.wS*b,wT:e.wT*b}));d("shell",a0(f0.map(e=>({z:e.z,ring:T0(e)})),!0,!0),l);const L=D.glass.map(e=>({z:e.z*k,yBase:e.yBase+m,
yRoof:e.yRoof+m,wBase:e.wBase*b,wRoof:e.wRoof*b})),W=D.roof.map(e=>({z:e.z*k,yB:e.yB+m,yT:e.yT+m,w:e.w*b}));let H=0;if(L.length>=5){d("glass",a0(L.map(p=>({z:p.z,ring:M0(
p)})),!0,!0),this.glass),W.length&&(d("roof",a0(W.map(p=>({z:p.z,ring:x0(p.w,p.yB,p.yT)})),!0,!0),l),H=Math.max(...W.map(p=>p.yT)));const e=L[0],i=L[1],f=L[2],w=L[3],y=L[4];
for(const p of[-1,1])g("pillarA",p*(e.wRoof+.02),e.yRoof,e.z,p*(i.wRoof+.022),i.yRoof-.015,i.z,.06,.085,l),g("pillarB",p*(f.wBase+.005),f.yBase+.02,f.z,p*(f.wRoof+.02),f.yRoof-.03,
f.z,.05,.1,this.plastic),g("pillarC",p*(w.wRoof+.02),w.yRoof,w.z,p*(y.wRoof+.015),y.yRoof+.01,y.z,.065,.11,l)}const _=a/2-(I?.15:.13),X=o.wheelBase/2,J=-o.wheelBase/2,o0=(
e,i,f,w)=>{const y=new z.TorusGeometry(S+f,w,4,14,Math.PI);y.rotateY(Math.PI/2),y.scale(1,1,1.1),d("arch",y,this.plastic).position.set(e*(a/2-.035),S+.005,i)};for(const e of[-1,
1])o0(e,X,.075,I?.06:.05),o0(e,J,.075,I?.06:.05);const w0=C?-.04:0;if(I){c("bumperF",a*.99,.3,.34,.08,0,.46,r/2-.16,l),c("lipF",a*.96,.16,.28,.05,0,.275,r/2-.12,this.plastic)
,c("bumperR",a*.99,.3,.3,.08,0,.5,-r/2+.14,l),c("lipR",a*.96,.14,.24,.05,0,.31,-r/2+.1,this.plastic),M("step",a*.68,.045,.16,0,.375,-r/2+.03,this.plastic),c("grille",a*.46,
.2,.06,.03,0,.66,r/2+.02,this.plastic),M("grilleBar",a*.48,.03,.035,0,.775,r/2+.04,this.chrome);for(const e of[-1,1])c("headL",.4,.17,.14,.035,e*a*.31,.76,r/2-.06,this.headlight)
,c("indicator",.12,.07,.12,.02,e*a*.44,.73,r/2-.12,this.amber),c("tail",.17,.44,.09,.03,e*a*.335,1.08,-r/2+.015,T),c("mirror",.2,.15,.14,.04,e*(a/2+.1),1.3,1.98,this.plastic)
,g("mirrorStalk",e*(a/2-.02),1.25,2.02,e*(a/2+.05),1.3,1.98,.045,.06,this.plastic),g("doorSeam",e*1.058,.36,.5,e*1.03,2,.5,.02,.05,this.plastic),g("doorSeam2",e*1.058,.36,
-.85,e*1.03,2.02,-.85,.02,.05,this.plastic),M("handleF",.024,.045,.18,e*1.058,1.05,1.1,this.plastic),c("skirt",.08,.15,r*.55,.025,e*(a/2-.015),.25,0,this.plastic),V("cabWindow",
[e*1.062,1.22,1.8],[e*1.062,1.22,.5],[e*1.032,1.86,.5],[e*1.032,1.86,1.47],this.glass,[e,0,0]),g("cabFrameF",e*1.068,1.2,1.82,e*1.036,1.88,1.47,.05,.055,this.plastic),g("cabFrameR",
e*1.068,1.2,.49,e*1.036,1.88,.49,.05,.055,this.plastic),g("cabFrameB",e*1.068,1.2,.5,e*1.068,1.2,1.82,.05,.055,this.plastic),g("cabFrameT",e*1.036,1.88,.49,e*1.036,1.88,1.48,
.05,.055,this.plastic),V("rearWindow",[e*.1,1.36,-r/2-.025],[e*.62,1.36,-r/2-.025],[e*.62,1.92,-r/2-.025],[e*.1,1.92,-r/2-.025],this.glass,[0,0,-1]);V("windscreen",[-.86,
1.2,2.075],[.86,1.2,2.075],[.78,2.05,1.625],[-.78,2.05,1.625],this.glass,[0,.3,1]);for(const e of[-1,1])g("wScreenPillar",e*.87,1.19,2.085,e*.79,2.06,1.62,.06,.06,this.plastic)
;g("wScreenTop",-.79,2.06,1.605,.79,2.06,1.605,.05,.06,this.plastic),g("wScreenBase",-.87,1.19,2.09,.87,1.19,2.09,.05,.06,this.plastic),g("rearSeam",0,.42,-r/2-.005,0,1.98,
-r/2-.005,.03,.03,this.plastic);for(const e of[-1,1])g("rackRail",e*.7,2.21,1.25,e*.7,2.21,-2.25,.04,.04,this.chrome);for(const e of[.9,-.5,-1.9])g("rackBar",-.7,2.218,e,
.7,2.218,e,.035,.04,this.chrome);M("plateF",.44,.11,.02,0,.42,r/2+.028,this.plate),M("plateR",.44,.11,.02,0,.58,-r/2-.022,this.plate)}else{c("bumperF",a*.99,.24,.34,.08,0,
.47+m,r/2-.17,l),c("lipF",a*.95,.14,.26,.05,0,.285+m,r/2-.13,this.plastic),c("bumperR",a*.99,.24,.34,.08,0,.47+m,-r/2+.17,l),c("lipR",a*.95,.14,.26,.05,0,.285+m,-r/2+.13,
this.plastic),c("grille",a*.4,.15,.06,.025,0,.555+m,r/2+.01,this.plastic),M("grilleBar",a*.42,.022,.035,0,.648+m,r/2+.03,this.chrome),M("badge",.09,.05,.02,0,.555+m,r/2+.048,
this.chrome);const e=a*(C?.33:.32),i=(C?.61:.64)+m;for(const G of[-1,1])c("headL",.4,.13,.16,.035,G*e,i,r/2-.075,this.headlight),c("indicator",.13,.055,.12,.02,G*(a*.435)
,i-.02,r/2-.14,this.amber);const f=a*.31,w=(C?.68:.69)+m;c("tailL",.48,.12,.12,.03,-f,w,-r/2+.05,T),c("tailR",.48,.12,.12,.03,f,w,-r/2+.05,T),M("plateF",.44,.11,.02,0,.41+m,
r/2+.043,this.plate),M("plateR",.44,.11,.02,0,.46+m,-r/2-.012,this.plate);for(const G of[-1,1]){const F=new z.CylinderGeometry(.045,.05,.22,10);F.rotateX(Math.PI/2),d("exhaust",
F,this.chrome).position.set(G*a*.26,.225+m,-r/2+.04)}const y=(C?.9:.95)+m,p=(C?1:.92)*k,A=(C?.66:.68)+w0+m;for(const G of[-1,1])c("mirror",.18,.1,.13,.035,G*(a/2+.035),y,
p,l),g("mirrorStalk",G*(a/2-.03),y-.05,p+.03,G*(a/2-.005),y-.01,p,.04,.055,this.plastic),M("handleF",.024,.038,.17,G*(a/2+.004),A,r*.085,this.chrome),M("handleR",.024,.038,
.17,G*(a/2+.004),A,-r*.155,this.chrome),c("skirt",.055,.13,r*.56,.022,G*(a/2-.035),.215+m,0,this.plastic);g("antenna",.22*b,H+.06,-r*.2,.24*b,H+.42,-r*.215,.016,.016,this.plastic)
}let e0=null,t0=null,N=[0,0,0];if(C){const e=L[3].yRoof;c("wing",a*.88,.05,.32,.02,0,e-.18,-r/2+.34,l,.14);for(const i of[-1,1])g("wingL",i*a*.36,.86+m,-r/2+.35,i*a*.36,e-.18,
-r/2+.35,.05,.13,this.plastic),M("vent",.34,.02,.42,i*a*.24,.795+m,r*.31,this.plastic);c("splitter",a*.9,.04,.22,.02,0,.225+m,r/2-.06,this.plastic);for(const i of[-1,1])c(
"intake",.04,.16,.42,.02,i*(a/2-.01),.54+m,-r*.22,this.plastic)}if(t==="taxi"){const e=W[1]?W[1].z:0;c("taxiSign",.62,.17,.26,.05,0,H+.105,e,this.signMat),M("taxiSignBase",
.68,.04,.3,0,H+.02,e,this.plastic)}if(t==="police"){for(const i of[-1,1])g("pushV",i*.5,.34+m,r/2+.12,i*.46,.76+m,r/2+.07,.05,.05,this.plastic);g("pushH1",-.62,.48+m,r/2+.14,
.62,.48+m,r/2+.14,.055,.06,this.plastic),g("pushH2",-.56,.67+m,r/2+.115,.56,.67+m,r/2+.115,.055,.06,this.plastic);for(const i of[-1,1])c("doorPanel",.06,.32,r*.3,.02,i*(a/2-.02)
,.61+m,-r*.03,this.white);const e=W[1]?W[1].z:-.2;c("barBase",1.02,.06,.3,.025,0,H+.04,e,this.plastic),N=[0,H+.14,e],e0=i0(.44,.13,.26,.03,2),t0=i0(.44,.13,.26,.03,2)}if(
I){M("fuelCap",.014,.15,.16,a/2-.005,1,-r*.18,this.chrome);for(const e of[-1,1])M("mudFlap",.34,.26,.035,e*_,.34,X-S-.14,this.plastic),M("mudFlap",.34,.26,.035,e*_,.34,J-S-.14,
this.plastic)}else{for(const f of[-1,1]){for(const w of[.56*k,-.46*k])g("doorLine",f*(.905*b+.004),.23+m,w,f*(.951*b+.004),.81+m,w,.018,.026,this.plastic);M("fuelCap",.014,
.13,.15,f*(a/2-.008),.7+m,-r*.3,this.chrome)}const e=(C?.828:.908)+m,i=(C?.868:.941)+m;if(M("hoodSeam",a*.68*b,.012,.022,0,e,1.04*k,this.plastic),M("bootSeam",a*.64*b,.012,
.022,0,i,-1.42*k,this.plastic),L.length>=5){const f=L[0].z*.985,w=L[0].yBase+m+.02,y=d("wiperA",new z.BoxGeometry(.52,.014,.03),this.plastic);y.position.set(-.28*b,w,f),y.rotation.z=.07,
y.rotation.y=.16;const p=d("wiperB",new z.BoxGeometry(.46,.014,.03),this.plastic);p.position.set(.34*b,w-.004,f-.015),p.rotation.z=-.05,p.rotation.y=-.16}}if(I){for(const i of[-1,
1]){M("seatBase",.46,.12,.46,i*.44,1.02,1.2,this.trim);const f=c("seatBack",.46,.6,.11,.04,i*.44,1.38,.98,this.trim);f.rotation.x=-.12,c("headrest",.2,.16,.09,.035,i*.44,
1.76,.95,this.trim)}M("dash",1.72,.18,.36,0,1.12,1.9,this.plastic);const e=d("steerWheel",new z.TorusGeometry(.17,.026,6,14),this.plastic);e.position.set(-.46,1.42,1.6),e.rotation.x=-.3}
else{const e=(C?.865:.925)+m,i=Math.max(e+.3,H-.045),f=Math.max(.24,Math.min(.44,i-e-.34)),w=e+.09,y=Math.min(w+f+.09,i-.075);for(const F of[-1,1]){M("seatBase",.4*b,.1,.44,
F*.35*b,e+.05,.16*k,this.trim);const O=c("seatBack",.4*b,f,.11,.04,F*.35*b,w+f/2,-.05*k,this.trim);O.rotation.x=C?-.22:-.13,c("headrest",.19*b,.14,.09,.035,F*.35*b,y,-.09*k,
this.trim)}const p=(C?-.8:-.86)*k;M("benchBase",1.34*b,.1,.42,0,e+.05,p+.2*k,this.trim);const A=c("benchBack",1.34*b,f,.11,.04,0,w+f/2,p,this.trim);A.rotation.x=C?-.22:-.15;
for(const F of[-1,1])c("benchHead",.19*b,.13,.09,.035,F*.42*b,y,p-.03*k,this.trim);M("dash",1.5*b,.16,.3,0,e+.11,.78*k,this.plastic),c("binnacle",.42,.09,.2,.03,-.36*b,e+.225,
.66*k,this.plastic);const G=d("steerWheel",new z.TorusGeometry(.15,.024,6,14),this.plastic);G.position.set(-.36*b,e+(C?.17:.22),(C?.16:.4)*k),G.rotation.x=-.3}if(t==="sedan"||t==="taxi"||t==="police")
{if(t==="sedan"&&R===1&&H>0){for(const e of[-1,1])g("rackRail",e*.58*b,H+.055,.28*k,e*.58*b,H+.055,-.86*k,.04,.04,this.chrome),g("rackFoot",e*.58*b,H-.01,.2*k,e*.58*b,H+.055,
.24*k,.04,.04,this.plastic),g("rackFoot",e*.58*b,H-.01,-.8*k,e*.58*b,H+.055,-.82*k,.04,.04,this.plastic);for(const e of[.08,-.66])g("rackBar",-.58*b,H+.055,e*k,.58*b,H+.055,
e*k,.035,.04,this.chrome)}t==="sedan"&&R===2&&c("lipSpoiler",a*.82,.05,.16,.02,0,.952+m,-r/2+.2,l),t==="taxi"&&(M("scoop",.34,.05,.5,0,.918+m,r*.3,this.plastic),c("meterLamp",
.16,.05,.1,.015,0,.985+m,.74*k,this.signMat))}const s0=new Map;for(const e of h){const i=e.material;s0.set(e,i?i.name:"")}h.sort((e,i)=>{const f=s0.get(e),w=s0.get(i);return f<w?-1:f>w?1:0}
);const Y=Z.MergeMeshes(h,!0,!0,void 0,!1,!0);if(!Y)throw new Error("car merge failed");Y.name=`carBody${this.nextId}`,Y.parent=v,Y.isPickable=!1,this.shadow&&this.shadow.addShadowCaster(
Y,!1),Y.receiveShadows=!1;const n0=[],l0=[[-_,X],[_,X],[-_,J],[_,J]],Q=this.makeWheel(S,t==="van"||t==="police"?this.rimDark:C?R===1?this.rimDark:this.rim:R===2?this.rimWhite:this.rim)
;for(let e=0;e<l0.length;e++){const[i,f]=l0[e],w=new m0(`wheelPivot${e}`,u);w.parent=v,w.position.set(i,S,f);let y;if(e===0)Q.parent=w,Q.position.set(0,0,0),y=Q;else{if(y=Q.clone(
`wheel${this.nextId}_${e}`),!y)throw new Error("wheel clone failed");y.parent=w,y.position.set(0,0,0)}y.isPickable=!1,n0.push({pivot:w,mesh:y})}const U=new S0(this.nextId++,
o,x,n,v,Y,n0,T);if(U.amberBus=this.amberBus,t==="police"&&e0&&t0){const e=new Z("barRed",u,e0);e.parent=v,e.position.set(N[0]-.26,N[1],N[2]),e.material=this.barRed,e.isPickable=!1;
const i=new Z("barBlue",u,t0);i.parent=v,i.position.set(N[0]+.26,N[1],N[2]),i.material=this.barBlue,i.isPickable=!1,U.lightbar={red:e,blue:i}}for(const e of[-1,1]){const i=d0.CreateGround(
`beam${U.id}_${e}`,{width:2.1,height:9},u);i.parent=v,i.position.set(e*.58,.05,r/2+4.1),i.material=this.beamMat,i.isPickable=!1,i.setEnabled(!1),U.beams.push(i)}return U}
setHeadlights(t,s,n=0){t.beamOn=s&&n>.2;for(const o of t.beams)o.setEnabled(t.beamOn&&!t.wrecked)}}
Object.assign(I0.prototype,__carExtra0);
export{B0 as CAR_SPECS,S0 as Car,
I0 as CarFactory,F0 as NO_INPUT,u0 as PAINT_COLORS};
