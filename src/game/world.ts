// @ts-nocheck
// Second part of world.ts. The first part is in worldBase.ts.
export interface Box2 {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
export interface BuildingInfo extends Box2 {

  h: number;
  cx: number;
  cz: number;
  name?: string;
}
export interface ParkingSpot {
  x: number;
  z: number;
  yaw: number;
}
export interface World {
  [k: string]: any;

  parking: ParkingSpot[];
  buildings: BuildingInfo[];
}
export interface TrafficLight {
  ix: number;
  iz: number;
  ns: any;
  ew: any;
}
import*as bt from"three";
import{
Color3 as C,Mesh as Tt,MeshBuilder as g,StandardMaterial as W,Vector4 as tt}from"./needle";
import{BOUND as et,CITY_EDGE as N,HALF as U,N as st,NODES as nt,P as S,ROAD_HALF as Y,
SIDEWALK as gt,clamp as wt,groundY as Et,nodePos as ot}from"./constants";
import{makeRng as dt}from"./rng";
import{FACADE_STYLES as ft,createFacadeTextures as Ht,createLampPoolTexture as Ft,
createNeonTexture as Bt,createPuddleTexture as zt,createShopfrontTexture as It,createRoadTextures as Nt,createSignTextures as Zt}from"./textures";
import{Weather as Vt}from"./weather";

import{setEnvRain as Ut}from"./env";
import{xt,Dt,Yt,ct,Lt}from'./worldBase';
import{__worldExtra0}from'./worldBase';
interface Xt{[k:string]:any}
class Xt{constructor(t,
e){this.quality=e;this.scene=t,this.rng=dt(20261220),this.buildMaterials(),this.buildGround(),this.buildBlocks(),this.flushBuildings(),this.flushBuildingDetails(),this.buildSkyline(
),this.buildStreetFurniture(),this.buildPuddles(),this.buildLampPools(),this.buildTrafficLights(),this.collectParking(),this.weather=new Vt(t,e==="low"),this.rng=dt(9911)
}quality;scene;rng;buildings=[];facadeMats=[];neonMats=[];parking=[];lights=[];lightPhase=[];matsRed;matsGreen;matsYellow;lampMat;asphaltMat;lightTick=0;trimMat;roofMat;woodMat;
leafMat;curbMat;shopLitMat;shopDarkMat;hydrantMat;coneMat;awningMats=[];detailParts=[];weather;rain=0;roadCube=null;puddleMat=null;poolMat=null;buildingParts=[];signTex;lampHeads=[];
spawn={x:10.4,z:10.4};bscGarage={x:0,z:0,yaw:0};flushBuildings(){const t=xt(this.buildingParts,"cityBlocks");t&&(t.receiveShadows=!0,t.isPickable=!1,t.freezeWorldMatrix()
),this.buildingParts=[]}roadTex;buildMaterials(){const t=this.scene;this.roadTex=Nt(t);const e=new W("asphalt",t);e.diffuseTexture=this.roadTex.road,e.diffuseColor=new C(
1.5,1.5,1.55),e.specularColor=new C(.34,.36,.44),e.specularPower=72,this.asphaltMat=e;const s=e.clone("asphaltJ");s.diffuseTexture=this.roadTex.junction,s.specularPower=84,
this.junctionMat=s;const i=new W("sidewalk",t);i.diffuseTexture=this.roadTex.sidewalk,i.specularColor=new C(.24,.24,.32),i.specularPower=56,this.sidewalkMat=i;const a=new W(
"ground",t);a.diffuseTexture=this.roadTex.ground,a.diffuseColor=new C(1.25,1.25,1.3),a.specularColor=new C(.28,.3,.36),a.specularPower=70,this.groundMat=a;const c=new W("water",
t);c.diffuseColor=new C(.015,.05,.11),c.specularColor=new C(.6,.66,.88),c.specularPower=240,this.waterMat=c,this.reflectiveMats=[e,s,i,a,c];for(let o=0;o<ft.length;o++){const h=Ht(
t,ft[o],100+o*17),m=new W("facade_"+ft[o].key,t);m.diffuseTexture=h.diffuse,m.emissiveTexture=h.emissive,m.emissiveColor=new C(1,1,1),m.specularColor=new C(.25,.25,.3),m.specularPower=48,
this.facadeMats.push(m)}const d=new W("metal",t);d.diffuseColor=new C(.1,.11,.14),d.specularColor=new C(.4,.4,.45),this.metalMat=d,this.lampMat=new W("lamp",t),this.lampMat.diffuseColor=new C(
.1,.1,.1),this.lampMat.emissiveColor=new C(1.9,1.45,.85),this.lampMat.disableLighting=!0;const p=new W("trunk",t);p.diffuseColor=new C(.34,.25,.18),p.specularColor=new C(
.05,.05,.05),this.trunkMat=p;const u=new W("frond",t);u.diffuseColor=new C(.09,.33,.2),u.emissiveColor=new C(.02,.07,.04),u.specularColor=new C(.1,.2,.12),this.frondMat=u;
const l=(o,h)=>{const m=new W(o,t);return m.diffuseColor=new C(.05,.05,.05),m.emissiveColor=h,m.disableLighting=!0,m};this.matsRed=l("bulbRed",new C(2.6,.22,.16)),this.matsGreen=l(
"bulbGreen",new C(.2,2.4,.9)),this.matsYellow=l("bulbYellow",new C(2.4,1.7,.15)),this.trimMat=new W("trimStone",t),this.trimMat.diffuseColor=new C(.5,.48,.44),this.trimMat.specularColor=new C(
.14,.14,.14),this.trimMat.specularPower=24,this.roofMat=new W("roofDeck",t),this.roofMat.diffuseColor=new C(.24,.245,.26),this.roofMat.specularColor=new C(.26,.26,.3),this.roofMat.specularPower=40,
this.woodMat=new W("benchWood",t),this.woodMat.diffuseColor=new C(.3,.19,.11),this.woodMat.specularColor=new C(.06,.05,.04),this.woodMat.specularPower=16,this.leafMat=new W(
"leaf",t),this.leafMat.diffuseColor=new C(.07,.2,.08),this.leafMat.emissiveColor=new C(.012,.035,.012),this.leafMat.specularColor=new C(.05,.08,.05),this.leafMat.specularPower=14,
this.curbMat=new W("curb",t),this.curbMat.diffuseColor=new C(.47,.46,.44),this.curbMat.specularColor=new C(.12,.12,.13),this.curbMat.specularPower=30,this.shopLitMat=new W(
"shopLit",t),this.shopLitMat.diffuseTexture=It(t,!0),this.shopLitMat.emissiveTexture=this.shopLitMat.diffuseTexture,this.shopLitMat.diffuseColor=new C(1,1,1),this.shopLitMat.emissiveColor=new C(
.3,.24,.16),this.shopLitMat.specularColor=new C(.55,.55,.6),this.shopLitMat.specularPower=150,this.shopDarkMat=new W("shopDark",t),this.shopDarkMat.diffuseTexture=It(t,!1)
,this.shopDarkMat.emissiveTexture=this.shopDarkMat.diffuseTexture,this.shopDarkMat.diffuseColor=new C(1,1,1),this.shopDarkMat.emissiveColor=new C(.06,.08,.12),this.shopDarkMat.specularColor=new C(
.6,.62,.7),this.shopDarkMat.specularPower=190,this.hydrantMat=new W("hydrant",t),this.hydrantMat.diffuseColor=new C(.55,.1,.07),this.hydrantMat.specularColor=new C(.2,.1,
.08),this.hydrantMat.specularPower=40,this.coneMat=new W("cone",t),this.coneMat.diffuseColor=new C(.85,.32,.05),this.coneMat.emissiveColor=new C(.07,.025,0),this.coneMat.specularColor=new C(
.2,.15,.1);for(const o of["#6d1f1b","#1f4636","#1c3050","#a37a26","#2a2c31","#5e3419"]){const h=new W("awning_"+o,t);h.diffuseColor=C.FromHexString(o),h.specularColor=new C(
.06,.06,.06),h.specularPower=18,this.awningMats.push(h)}}flushBuildingDetails(){const t=xt(this.detailParts,"cityDetails");t&&(t.receiveShadows=!0,t.isPickable=!1,t.freezeWorldMatrix(
)),this.detailParts=[]}junctionMat;sidewalkMat;groundMat;waterMat;reflectiveMats=[];setReflection(t,e){this.roadCube=t;for(const s of this.reflectiveMats)s.reflectionTexture=s===this.waterMat?e:t;
this.puddleMat&&(this.puddleMat.reflectionTexture=t)}metalMat;trunkMat;frondMat;buildGround(){const t=this.scene,e=(N+24)*2,s=g.CreateGround("cityGround",{width:e,height:e}
,t);s.position.y=-.02,s.material=this.groundMat,s.receiveShadows=!0,s.isPickable=!1;const i=N*2,a=i/16;for(let d=0;d<nt;d++){const p=ot(d),u=g.CreateGround(`roadV${d}`,{width:16,
height:i},t);u.position.set(p,.012,0),u.material=this.asphaltMat,u.receiveShadows=!0,u.isPickable=!1,this.tileGroundUV(u,1,a);const l=g.CreateGround(`roadH${d}`,{width:i,
height:16},t);l.position.set(0,.022,p),l.material=this.asphaltMat,l.receiveShadows=!0,l.isPickable=!1,l.rotation.y=Math.PI/2,this.tileGroundUV(l,1,a)}for(let d=0;d<nt;d++)
for(let p=0;p<nt;p++){const u=g.CreateGround(`junc${d}_${p}`,{width:16,height:16},t);u.position.set(ot(d),.032,ot(p)),u.material=this.junctionMat,u.receiveShadows=!0,u.isPickable=!1}
const c=g.CreateGround("ocean",{width:4200,height:4200},t);c.position.y=-.55,c.material=this.waterMat,c.isPickable=!1}tileGroundUV(t,e,s){const i=t.getVerticesData("uv");
if(i){for(let a=0;a<i.length;a+=2)i[a]=i[a]*e,i[a+1]=i[a+1]*s;t.updateVerticesData("uv",i)}}buildBlocks(){const t=this.scene,e=S-Y*2,s=e/6;for(let u=0;u<st;u++)for(let l=0;
l<st;l++){const o=u*S-U,h=l*S-U,m=o+S/2,f=h+S/2,w=g.CreateBox(`slab${u}_${l}`,{width:e,height:.14,depth:e,wrap:!0,faceUV:[new tt(0,0,s,.02),new tt(0,0,s,.02),new tt(0,0,s,
.02),new tt(0,0,s,.02),new tt(0,0,s,s),new tt(0,0,1,1)]},t);w.position.set(m,.07,f),w.material=this.sidewalkMat,w.receiveShadows=!0,w.isPickable=!1,w.freezeWorldMatrix();
const k=e+.3,x=[[k,.36,m,f-e/2-.1],[k,.36,m,f+e/2+.1],[.36,k,m-e/2-.1,f],[.36,k,m+e/2+.1,f]];for(const[v,G,Q,Z]of x){const O=g.CreateBox("kerb",{width:v,height:.24,depth:G}
,t);O.position.set(Q,.035,Z),O.material=this.curbMat,O.isPickable=!1,this.detailParts.push(O)}if(u===1&&l===4){this.buildPark(m,f);continue}if(u===4&&l===1){this.buildParkingLot(
m,f);continue}this.populateBlock(u,l,o,h)}const i=20,a=(N+i)*2,c=(u,l,o,h)=>{const m=g.CreateBox("prom",{width:o,height:.3,depth:h},t);m.position.set(u,-.01,l),m.material=this.sidewalkMat,
m.receiveShadows=!0,m.isPickable=!1,m.freezeWorldMatrix()};c(0,N+i/2,a,i),c(0,-N-i/2,a,i),c(N+i/2,0,i,N*2),c(-N-i/2,0,i,N*2);const d=this.metalMat,p=N+i;for(const[u,l,o,h]of[[a,
.25,0,p],[a,.25,0,-p],[.25,a,p,0],[.25,a,-p,0]]){const m=g.CreateBox("rail",{width:u,height:1,depth:l},t);m.position.set(o,.62,h),m.material=d,m.isPickable=!1,m.freezeWorldMatrix(
)}}populateBlock(t,e,s,i){const a=this.rng,c=s+Y+gt+3,d=104-gt*2-6,p=t>=2&&t<=3&&e>=2&&e<=3,u=t>=1&&t<=4&&e>=1&&e<=4,l=()=>p?a.range(62,120):u?a.range(26,66):a.range(15,40)
,o=(w,k,x,v,G,Q,Z={})=>{t===3&&e===3&&w<20&&k<20&&(w+=4,k+=4,x-=4,v-=4);const O=w+x/2,L=k+v/2;this.addBuilding(O,L,x,v,G,Q,Z.name),Z.sign!==!1&&this.addSign(O,L,x,v,G,a)}
,h=p?a.pick(["tower","quad","quad","duo"]):a.pick(["quad","quad","duo","trio","tower"]),m=s+Y+gt+3,f=i+Y+gt+3;if(t===3&&e===3){const x=m+20,v=f+40/2,G=this.addBuilding(x,
v,40,40,52,1,"hotel");this.addBladeSign(x,v,40,40,52,"SUNSET","#ff4fa3","west"),this.addBladeSign(x,v,40,40,44,"HOTEL","#39d9ff","north"),o(m+46,f,44,44,l(),a.int(0,5)),o(
m,f+46,44,44,l(),a.int(0,5)),o(m+46,f+46,44,44,l(),a.int(0,5));return}if(h==="tower"){const x=m+a.pick([0,d-52]),v=f+a.pick([0,d-52]);o(x,v,52,52,l()*1.15,a.int(0,5));const G=x===m?m+52+8:m,
Q=v===f?f+52+8:f;o(G,Q,d-52-8,d-52-8,l()*.45,a.int(0,5))}else if(h==="duo"){const w=a.chance(.5),k=(d-8)/2;for(let x=0;x<2;x++){const v=l();w?o(m+x*(k+8),f,k,d,v,(x+t+e)%6)
:o(m,f+x*(k+8),d,k,v,(x+t+e)%6)}}else if(h==="trio"){const w=l();o(m,f,d,40,w,(t+e)%6);const k=d-48;o(m,f+48,k,k,l()*.8,(t+2)%6),o(m+k+8,f+48,k,k,l(),(e+3)%6)}else{const w=(
d-8)/2;for(let k=0;k<2;k++)for(let x=0;x<2;x++){const v=l()*(k+x===0?1.15:1);o(m+k*(w+8),f+x*(w+8),w,w,v,a.int(0,5))}}}addBuilding(t,e,s,i,a,c,d){const p=this.scene,u=g.CreateBox(
`bld${this.buildings.length}`,{width:s,height:a,depth:i,wrap:!0,faceUV:Dt(s,a,i,4*3.2,4*3.4)},p);u.position.set(t,a/2+.14,e),u.material=this.facadeMats[c%this.facadeMats.length],
u.receiveShadows=!0,u.isPickable=!1,this.buildingParts.push(u),this.addBuildingDetails(t,e,s,i,a,c,this.rng);const l={minX:t-s/2,maxX:t+s/2,minZ:e-i/2,maxZ:e+i/2,h:a,cx:t,
cz:e};return l.name=d,this.buildings.push(l),l}streetSides(t,e,s,i){const a=[],c=d=>{let p=1/0;for(let u=0;u<nt;u++)p=Math.min(p,Math.abs(d-ot(u)));return p>Y+1.5&&p<Y+13}
;return c(t-s/2)&&a.push("west"),c(t+s/2)&&a.push("east"),c(e-i/2)&&a.push("north"),c(e+i/2)&&a.push("south"),a}addBuildingDetails(t,e,s,i,a,c,d){const p=this.scene,u=.14,
l=u+a,o=this.detailParts,h=(L,A,T,F,q,_,K,J=0,rt=0)=>{const z=g.CreateBox("bd",{width:A,height:T,depth:F},p);z.position.set(q,_,K),J&&(z.rotation.x=J),rt&&(z.rotation.z=rt)
,z.material=L,z.isPickable=!1,o.push(z)};h(this.roofMat,s-.3,.14,i-.3,t,l+.05,e);const m=.4,f=.8;h(this.trimMat,s+m,f,m,t,l+f/2,e-i/2),h(this.trimMat,s+m,f,m,t,l+f/2,e+i/2)
,h(this.trimMat,m,f,i+m,t-s/2,l+f/2,e),h(this.trimMat,m,f,i+m,t+s/2,l+f/2,e);const w=Math.min(7,s*.28),k=Math.min(5.5,i*.24),x=t-s*.16,v=e+i*.14;h(this.trimMat,w,2.9,k,x,
l+1.45,v),h(this.roofMat,w+.3,.16,k+.3,x,l+2.95,v),h(this.roofMat,1,2,.12,x,l+1,v-k/2-.06);const G=1+(d.chance(.6)?1:0);for(let L=0;L<G;L++){const A=t+s*(.1+L*.2)+d.range(
-1,1),T=e-i*(.2-L*.14)+d.range(-1,1);if(Math.abs(A-x)<w*.6+1&&Math.abs(T-v)<k*.6+1)continue;const F=2.4+d.range(0,1.1),q=1.2+d.range(0,.5),_=1.7+d.range(0,.6);h(this.metalMat,
F,q,_,A,l+.14+q/2,T);const K=g.CreateCylinder("fan",{diameter:Math.min(F,_)*.66,height:.2,tessellation:10},p);K.position.set(A,l+.14+q+.1,T),K.material=this.roofMat,K.isPickable=!1,
o.push(K)}if(a<54&&s>22&&i>22&&d.chance(.4)){const L=t+s*.22,A=e+i*.2,T=g.CreateCylinder("tank",{diameter:2.6,height:2.7,tessellation:12},p);T.position.set(L,l+2.5,A),T.material=this.woodMat,
T.isPickable=!1,o.push(T);const F=g.CreateCylinder("tankCap",{diameterTop:.3,diameterBottom:2.9,height:.7,tessellation:12},p);F.position.set(L,l+4.2,A),F.material=this.roofMat,
F.isPickable=!1,o.push(F);for(const[q,_]of[[-.9,-.9],[.9,-.9],[-.9,.9],[.9,.9]])h(this.metalMat,.16,1.2,.16,L+q,l+.6,A+_)}if(a>58){const L=t-s*.2,A=e+i*.2;h(this.metalMat,
.26,12,.26,L,l+6,A),h(this.metalMat,2.2,.08,.08,L,l+8.4,A),h(this.metalMat,1.5,.08,.08,L,l+10,A);const T=g.CreateSphere("tip",{diameter:.7,segments:6},p);T.position.set(L,
l+12.2,A),T.material=this.matsRed,T.isPickable=!1,o.push(T)}const Q=this.streetSides(t,e,s,i),Z=d.chance(.7)?this.shopLitMat:this.shopDarkMat;for(const L of Q){const A=L==="north"||L==="south",
T=A?s:i;if(T<9)continue;const F=L==="east"?1:L==="west"?-1:0,q=L==="south"?1:L==="north"?-1:0,_=t+F*(s/2),K=e+q*(i/2),J=(it,at,j,lt,M,b=T,n=0)=>{A?h(at,b,M,it,_+n,lt,K+q*j)
:h(at,it,M,b,_+F*j,lt,K+n)},rt=T-2.2,z=Math.max(2,Math.min(5,Math.round(T/13)));J(.22,this.roofMat,.08,u+.15,.3),J(.16,Z,.06,u+1.7,2.9,rt);for(let it=0;it<=z;it++){const at=-T/2+.5+it*(
T-1)/z;J(.34,this.trimMat,.1,u+1.8,3.4,.7,at)}if(J(.6,this.trimMat,.18,u+3.72,.46,T+.3),J(.3,this.roofMat,.2,u+4.02,.14,T+.3),d.chance(.72)){const it=d.pick(this.awningMats)
,at=Math.max(3,Math.min(7,rt/z-.6)),j=-T/2+.5+(d.int(0,z-1)+.5)*(T-1)/z,lt=.32;A?h(it,at,.08,1.1,_+j,u+3.3,K+q*.62,q*lt,0):h(it,1.1,.08,at,_+F*.62,u+3.3,K+j,0,-F*lt)}const ut=-T/2+.5+(
d.int(0,z-1)+.5)*(T-1)/z;J(.3,this.roofMat,.1,u+1.25,2.5,1.9,ut),J(.34,this.trimMat,.1,u+2.56,.14,2.2,ut)}const O=ft[c%ft.length].mat;if((O==="stone"||O==="concrete"||O==="plaster")
&&a<60)for(let L=u+13.6;L<u+a-4;L+=13.6)h(this.trimMat,s+.24,.24,.26,t,L,e-i/2),h(this.trimMat,s+.24,.24,.26,t,L,e+i/2),h(this.trimMat,.26,.24,i+.24,t-s/2,L,e),h(this.trimMat,
.26,.24,i+.24,t+s/2,L,e)}addSign(t,e,s,i,a,c){if(a<14)return;const d=c.next(),[p,u]=c.pick(Yt);if(d<.45){const l=c.pick(["north","south","west","east"]);this.addFlatSign(
t,e,s,i,l,p,u,Math.min(4.4,a-2))}else if(d<.82){const l=c.pick(["north","south","west","east"]);this.addBladeSign(t,e,s,i,a,p,u,l)}}addFlatSign(t,e,s,i,a,c,d,p){const u=this.scene,
l=Bt(u,c,d,!1),o=new W("sign_"+c+Math.random(),u);o.emissiveTexture=l,o.diffuseColor=new C(0,0,0),o.specularColor=new C(0,0,0),o.emissiveColor=new C(1,1,1),o.useAlphaFromDiffuseTexture=!1,
o.emissiveTexture.hasAlpha=!0,o.useEmissiveAsIllumination=!0,o.backFaceCulling=!1;const h=2.4+c.length*2.05,m=h*(148/(96*c.length+80)),f=g.CreatePlane("flatSign",{width:Math.min(
h,Math.min(s,i)*.78),height:m},u);f.material=o,f.isPickable=!1;const w=p+m/2;a==="north"?f.position.set(t,w,e-i/2-.12):a==="south"?(f.position.set(t,w,e+i/2+.12),f.rotation.y=Math.PI)
:a==="west"?(f.position.set(t-s/2-.12,w,e),f.rotation.y=-Math.PI/2):(f.position.set(t+s/2+.12,w,e),f.rotation.y=Math.PI/2),f.freezeWorldMatrix(),this.neonMats.push({mat:o,
base:new C(1,1,1),phase:Math.random()*10})}buildSkyline(){const t=dt(555),e=this.scene,s=this.quality==="high"?70:40,i=[];for(let c=0;c<s;c++){const d=c/s*Math.PI*2+t.range(
-.03,.03),p=t.range(640,900),u=t.range(26,60),l=t.range(26,60),o=t.range(24,130)*(t.chance(.2)?1.5:1),h=g.CreateBox("far"+c,{width:u,height:o,depth:l,wrap:!0,faceUV:Dt(u,
o,l,4*3.4,4*3.6)},e);h.position.set(Math.cos(d)*p,o/2-.5,Math.sin(d)*p),h.rotation.y=t.next()*Math.PI,h.material=this.facadeMats[t.int(0,this.facadeMats.length-1)],h.isPickable=!1,
i.push(h)}const a=xt(i,"farSkyline");a&&(a.isPickable=!1,a.freezeWorldMatrix())}palmParts(t,e,s,i,a){const c=(Math.random()-.5)*.5,d=a,p=g.CreateCylinder("palmTrunk",{diameterTop:.26,
diameterBottom:.46,height:d,tessellation:6},this.scene);p.position.set(e+c*.9,i+d/2,s),p.rotation.z=-c*.16,p.material=this.trunkMat,p.isPickable=!1,t.push(p);const u=e+c*1.6,
l=i+d-.1,o=7;for(let m=0;m<o;m++){const f=m/o*Math.PI*2,w=g.CreateSphere("frond",{diameter:1,segments:4},this.scene);w.scaling.set(.55,.09,2.9),w.position.set(u+Math.cos(
f)*1.25,l-.15+Math.sin(f*2)*.1,s+Math.sin(f)*1.25),w.rotation.y=-f+Math.PI/2,w.rotation.x=.42,w.material=this.frondMat,w.isPickable=!1,t.push(w)}const h=g.CreateSphere("coconut",
{diameter:.5,segments:5},this.scene);h.position.set(u,l,s),h.material=this.trunkMat,h.isPickable=!1,t.push(h)}palmPartsSplit(t,e,s,i,a,c){const d=this.rng,p=d.range(-.9,.9)
,u=g.CreateCylinder("palmTrunk",{diameterTop:.26,diameterBottom:.46,height:c,tessellation:6},this.scene);u.position.set(s+p*.9,a+c/2,i),u.rotation.z=-p*.16,u.material=this.trunkMat,
u.isPickable=!1,t.push(u);const l=s+p*1.6,o=a+c-.1,h=6;for(let f=0;f<h;f++){const w=f/h*Math.PI*2+d.range(0,.4),k=g.CreateSphere("frond",{diameter:1,segments:4},this.scene)
;k.scaling.set(.5,.08,2.7+d.range(0,.6)),k.position.set(l+Math.cos(w)*1.2,o-.2+Math.sin(w*2)*.12,i+Math.sin(w)*1.2),k.rotation.y=-w+Math.PI/2,k.rotation.x=.45,k.material=this.frondMat,
k.isPickable=!1,e.push(k)}const m=g.CreateSphere("coconut",{diameter:.5,segments:5},this.scene);m.position.set(l,o,i),m.material=this.frondMat,m.isPickable=!1,e.push(m)}buildLampPools(
){const t=this.scene,e=new W("lampPool",t);e.disableLighting=!0,e.alphaMode=1,e.disableDepthWrite=!0,e.backFaceCulling=!1,e.fogEnabled=!0,e.emissiveTexture=Ft(t),e.emissiveColor=new C(
.1,.08,.05),e.diffuseColor=new C(0,0,0),e.specularColor=new C(0,0,0),this.poolMat=e;const s=[];for(const[a,c]of this.lampHeads){const d=g.CreateGround("lampPool",{width:10.5,
height:10.5},t);d.position.set(a,.04,c),d.material=e,d.isPickable=!1,s.push(d)}const i=ct(s,"lampPools");i&&(i.isPickable=!1,i.freezeWorldMatrix())}trafficLightGreen(t,e,
s){const i=e*nt+t;if(i<0||i>=this.lightPhase.length)return!0;const a=this.lightPhase[i]%16;return s?a<7||a>=9:a>=9&&a<15}isYellow(t,e,s){const i=e*nt+t;if(i<0||i>=this.lightPhase.length)
return!1;const a=this.lightPhase[i]%16;return s?a===7||a===8:a===15}collectParking(){const t=dt(31337);for(let i=0;i<st;i++)for(let a=0;a<st;a++){if(i===1&&a===4)continue;
const c=i*S-U,d=a*S-U;if(t.chance(.5))for(let p=0;p<3;p++)this.parking.push({x:c+Y-2.4,z:d+32+p*22+t.range(-2,2),yaw:Math.PI});if(t.chance(.5))for(let p=0;p<3;p++)this.parking.push(
{x:c+S-Y+2.4,z:d+32+p*22+t.range(-2,2),yaw:0})}const e=4*S-U,s=1*S-U;for(let i=0;i<2;i++)for(let a=0;a<5;a++)this.parking.push({x:e+30+a*13,z:s+34+i*46,yaw:i===0?Math.PI/2:-Math.PI/2}
)}collideCircle(t,e,s){let i=t,a=e,c=0,d=0,p=!1;const u=this.buildings;for(let l=0;l<u.length;l++){const o=u[l];if(i<o.minX-s-1||i>o.maxX+s+1||a<o.minZ-s-1||a>o.maxZ+s+1)
continue;const h=wt(i,o.minX,o.maxX),m=wt(a,o.minZ,o.maxZ);let f=i-h,w=a-m;const k=f*f+w*w;if(!(k>s*s))if(p=!0,k>1e-6){const x=Math.sqrt(k),v=s-x;f/=x,w/=x,i+=f*v,a+=w*v,
c+=f*v,d+=w*v}else{const x=i-o.minX,v=o.maxX-i,G=a-o.minZ,Q=o.maxZ-a,Z=Math.min(x,v,G,Q);Z===x?(i=o.minX-s,c-=Z+s):Z===v?(i=o.maxX+s,c+=Z+s):Z===G?(a=o.minZ-s,d-=Z+s):(a=o.maxZ+s,
d+=Z+s)}}return i>et?(c-=i-et,i=et,p=!0):i<-et&&(c+=-et-i,i=-et,p=!0),a>et?(d-=a-et,a=et,p=!0):a<-et&&(d+=-et-a,a=-et,p=!0),{x:i,z:a,nx:c,nz:d,hit:p}}blocked(t,e,s=0){const i=this.buildings;
for(let a=0;a<i.length;a++){const c=i[a];if(t>c.minX-s&&t<c.maxX+s&&e>c.minZ-s&&e<c.maxZ+s)return!0}return!1}randomParking(t,e,s=40){for(let i=0;i<40;i++){const a=t.pick(
this.parking);if(!(e&&Math.hypot(a.x-e.x,a.z-e.z)<s))return a}return t.pick(this.parking)}districtName(t,e){const s=wt(Math.floor((t+U)/S),0,st-1),i=wt(Math.floor((e+U)/S)
,0,st-1);return Lt[(s+i*2)%Lt.length]}groundY(t,e){return Et(t,e)}}
Object.assign(Xt.prototype,__worldExtra0);
export{Lt as DISTRICTS,Xt as World};
