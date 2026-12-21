// @ts-nocheck
// Note: this file is the same code as the readable source, compacted to a single-statement-per-line form for transfer.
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
  parking: ParkingSpot[];

  buildings: BuildingInfo[];
}
export interface TrafficLight {
  ix: number;
  iz: number;
  ns: any;
  ew: any;
}
import{Color3 as g,Mesh as ot,
MeshBuilder as w,StandardMaterial as I,Vector4 as H}from"./needle";import{BOUND as F,CITY_EDGE as G,HALF as U,N as Y,NODES as O,P as y,ROAD_HALF as A,
SIDEWALK as X,clamp as tt,groundY as rt,nodePos as j}from"./constants";import{makeRng as K}from"./rng";import{FACADE_STYLES as J,createFacadeTextures as ht,
createNeonTexture as it,createRoadTextures as lt}from"./textures";export const DISTRICTS=["Harbor Row","Neon Mile","Palm Court","Coral Heights",
"Sunset Strip","Marina Walk"];const ct=[["HOTEL","#ff4fa3"],["CLUB","#39d9ff"],["PALMS","#5cff9d"],["DINER","#ffb347"],["MOTEL","#ff5b4d"],["ARCADE",
"#b06bff"],["SUNSET","#ff4fa3"],["AZURE","#39d9ff"],["LUX","#ffd166"],["NOVA","#b06bff"],["TIKI","#5cff9d"],["24H","#ffb347"],["HARBOR","#39d9ff"],
["CORAL","#ff7a90"]];function nt(E,t,e,i,s){const a=E/i,r=e/i,c=t/s;return[new H(0,0,a,c),new H(0,0,a,c),new H(0,0,r,c),new H(0,0,r,c),new H(
.004,.004,.02,.02),new H(.004,.004,.02,.02)]}function Q(E,t){if(E.length===0)return null;if(E.length===1)return E[0].name=t,E[0];const e=ot.MergeMeshes(
E,!0,!0,void 0,!1,!0);return e?(e.name=t,e.isPickable=!1,e):null}function ut(E,t){if(E.length===0)return null;const e=new Map;for(const i of E)
{const s=i.material;e.set(i,s?s.name:"")}return E.sort((i,s)=>{const a=e.get(i),r=e.get(s);return a<r?-1:a>r?1:0}),Q(E,t)}export class World{
constructor(t,e){this.quality=e;this.scene=t,this.rng=K(20261220),this.buildMaterials(),this.buildGround(),this.buildBlocks(),this.flushBuildingDetails(
),this.buildSkyline(),this.buildStreetFurniture(),this.buildTrafficLights(),this.collectParking(),this.rng=K(9911)}quality;scene;rng;buildings=[];
facadeMats=[];neonMats=[];parking=[];lights=[];lightPhase=[];matsRed;matsGreen;matsYellow;lampMat;asphaltMat;lightTick=0;trimMat;roofMat;woodMat;
leafMat;curbMat;shopLitMat;shopDarkMat;hydrantMat;coneMat;awningMats=[];detailParts=[];spawn={x:10.4,z:10.4};bscGarage={x:0,z:0,yaw:0};roadTex;
buildMaterials(){const t=this.scene;this.roadTex=lt(t);const e=new I("asphalt",t);e.diffuseTexture=this.roadTex.road,e.diffuseColor=new g(1.5,
1.5,1.55),e.specularColor=new g(.34,.36,.44),e.specularPower=72,this.asphaltMat=e;const i=e.clone("asphaltJ");i.diffuseTexture=this.roadTex.junction,
i.specularPower=84,this.junctionMat=i;const s=new I("sidewalk",t);s.diffuseTexture=this.roadTex.sidewalk,s.specularColor=new g(.24,.24,.32),
s.specularPower=56,this.sidewalkMat=s;const a=new I("ground",t);a.diffuseTexture=this.roadTex.ground,a.diffuseColor=new g(1.25,1.25,1.3),a.specularColor=new g(
.28,.3,.36),a.specularPower=70,this.groundMat=a;const r=new I("water",t);r.diffuseColor=new g(.015,.05,.11),r.specularColor=new g(.6,.66,.88)
,r.specularPower=240,this.waterMat=r,this.reflectiveMats=[e,i,s,a,r];for(let l=0;l<J.length;l++){const p=ht(t,J[l],100+l*17),d=new I("facade_"+J[l].key,
t);d.diffuseTexture=p.diffuse,d.emissiveTexture=p.emissive,d.emissiveColor=new g(1,1,1),d.specularColor=new g(.25,.25,.3),d.specularPower=48,
this.facadeMats.push(d)}const c=new I("metal",t);c.diffuseColor=new g(.1,.11,.14),c.specularColor=new g(.4,.4,.45),this.metalMat=c,this.lampMat=new I(
"lamp",t),this.lampMat.diffuseColor=new g(.1,.1,.1),this.lampMat.emissiveColor=new g(1.9,1.45,.85),this.lampMat.disableLighting=!0;const u=new I(
"trunk",t);u.diffuseColor=new g(.34,.25,.18),u.specularColor=new g(.05,.05,.05),this.trunkMat=u;const o=new I("frond",t);o.diffuseColor=new g(
.09,.33,.2),o.emissiveColor=new g(.02,.07,.04),o.specularColor=new g(.1,.2,.12),this.frondMat=o;const h=(l,p)=>{const d=new I(l,t);return d.diffuseColor=new g(
.05,.05,.05),d.emissiveColor=p,d.disableLighting=!0,d};this.matsRed=h("bulbRed",new g(2.6,.22,.16)),this.matsGreen=h("bulbGreen",new g(.2,2.4,
.9)),this.matsYellow=h("bulbYellow",new g(2.4,1.7,.15)),this.trimMat=new I("trimStone",t),this.trimMat.diffuseColor=new g(.5,.48,.44),this.trimMat.specularColor=new g(
.14,.14,.14),this.trimMat.specularPower=24,this.roofMat=new I("roofDeck",t),this.roofMat.diffuseColor=new g(.11,.115,.13),this.roofMat.specularColor=new g(
.18,.18,.22),this.roofMat.specularPower=40,this.woodMat=new I("benchWood",t),this.woodMat.diffuseColor=new g(.3,.19,.11),this.woodMat.specularColor=new g(
.06,.05,.04),this.woodMat.specularPower=16,this.leafMat=new I("leaf",t),this.leafMat.diffuseColor=new g(.07,.2,.08),this.leafMat.emissiveColor=new g(
.012,.035,.012),this.leafMat.specularColor=new g(.05,.08,.05),this.leafMat.specularPower=14,this.curbMat=new I("curb",t),this.curbMat.diffuseColor=new g(
.47,.46,.44),this.curbMat.specularColor=new g(.12,.12,.13),this.curbMat.specularPower=30,this.shopLitMat=new I("shopLit",t),this.shopLitMat.diffuseColor=new g(
.06,.055,.05),this.shopLitMat.emissiveColor=new g(.08,.06,.04),this.shopLitMat.specularColor=new g(.55,.55,.6),this.shopLitMat.specularPower=150,
this.shopDarkMat=new I("shopDark",t),this.shopDarkMat.diffuseColor=new g(.025,.035,.05),this.shopDarkMat.emissiveColor=new g(.02,.03,.045),this.shopDarkMat.specularColor=new g(
.6,.62,.7),this.shopDarkMat.specularPower=190,this.hydrantMat=new I("hydrant",t),this.hydrantMat.diffuseColor=new g(.55,.1,.07),this.hydrantMat.specularColor=new g(
.2,.1,.08),this.hydrantMat.specularPower=40,this.coneMat=new I("cone",t),this.coneMat.diffuseColor=new g(.85,.32,.05),this.coneMat.emissiveColor=new g(
.07,.025,0),this.coneMat.specularColor=new g(.2,.15,.1);for(const l of["#6d1f1b","#1f4636","#1c3050","#a37a26","#2a2c31","#5e3419"]){const p=new I(
"awning_"+l,t);p.diffuseColor=g.FromHexString(l),p.specularColor=new g(.06,.06,.06),p.specularPower=18,this.awningMats.push(p)}}flushBuildingDetails(
){const t=ut(this.detailParts,"cityDetails");t&&(t.receiveShadows=!0,t.isPickable=!1,t.freezeWorldMatrix()),this.detailParts=[]}junctionMat;
sidewalkMat;groundMat;waterMat;reflectiveMats=[];setReflection(t,e){for(const i of this.reflectiveMats)i.reflectionTexture=i===this.waterMat?e:t}
metalMat;trunkMat;frondMat;buildGround(){const t=this.scene,e=(G+24)*2,i=w.CreateGround("cityGround",{width:e,height:e},t);i.position.y=-.02,
i.material=this.groundMat,i.receiveShadows=!0,i.isPickable=!1;const s=G*2,a=s/16;for(let c=0;c<O;c++){const u=j(c),o=w.CreateGround(`roadV${c}`,
{width:16,height:s},t);o.position.set(u,.012,0),o.material=this.asphaltMat,o.receiveShadows=!0,o.isPickable=!1,this.tileGroundUV(o,1,a);const h=w.CreateGround(
`roadH${c}`,{width:s,height:16},t);h.position.set(0,.022,u),h.material=this.asphaltMat,h.receiveShadows=!0,h.isPickable=!1,h.rotation.y=Math.PI/2,
this.tileGroundUV(h,1,a)}for(let c=0;c<O;c++)for(let u=0;u<O;u++){const o=w.CreateGround(`junc${c}_${u}`,{width:16,height:16},t);o.position.set(
j(c),.032,j(u)),o.material=this.junctionMat,o.receiveShadows=!0,o.isPickable=!1}const r=w.CreateGround("ocean",{width:4200,height:4200},t);r.position.y=-.55,
r.material=this.waterMat,r.isPickable=!1}tileGroundUV(t,e,i){const s=t.getVerticesData("uv");if(s){for(let a=0;a<s.length;a+=2)s[a]=s[a]*e,s[a+1]=s[a+1]*i;
t.updateVerticesData("uv",s)}}buildBlocks(){const t=this.scene,e=y-A*2,i=e/6;for(let o=0;o<Y;o++)for(let h=0;h<Y;h++){const l=o*y-U,p=h*y-U,
d=l+y/2,f=p+y/2,C=w.CreateBox(`slab${o}_${h}`,{width:e,height:.14,depth:e,wrap:!0,faceUV:[new H(0,0,i,.02),new H(0,0,i,.02),new H(0,0,i,.02)
,new H(0,0,i,.02),new H(0,0,i,i),new H(0,0,1,1)]},t);C.position.set(d,.07,f),C.material=this.sidewalkMat,C.receiveShadows=!0,C.isPickable=!1,
C.freezeWorldMatrix();const k=e+.3,S=[[k,.36,d,f-e/2-.1],[k,.36,d,f+e/2+.1],[.36,k,d-e/2-.1,f],[.36,k,d+e/2+.1,f]];for(const[B,W,Z,L]of S){const N=w.CreateBox(
"kerb",{width:B,height:.24,depth:W},t);N.position.set(Z,.035,L),N.material=this.curbMat,N.isPickable=!1,this.detailParts.push(N)}if(o===1&&h===4)
{this.buildPark(d,f);continue}if(o===4&&h===1){this.buildParkingLot(d,f);continue}this.populateBlock(o,h,l,p)}const s=20,a=(G+s)*2,r=(o,h,l,
p)=>{const d=w.CreateBox("prom",{width:l,height:.3,depth:p},t);d.position.set(o,-.01,h),d.material=this.sidewalkMat,d.receiveShadows=!0,d.isPickable=!1,
d.freezeWorldMatrix()};r(0,G+s/2,a,s),r(0,-G-s/2,a,s),r(G+s/2,0,s,G*2),r(-G-s/2,0,s,G*2);const c=this.metalMat,u=G+s;for(const[o,h,l,p]of[[a,
.25,0,u],[a,.25,0,-u],[.25,a,u,0],[.25,a,-u,0]]){const d=w.CreateBox("rail",{width:o,height:1,depth:h},t);d.position.set(l,.62,p),d.material=c,
d.isPickable=!1,d.freezeWorldMatrix()}}populateBlock(t,e,i,s){const a=this.rng,r=i+A+X+3,c=104-X*2-6,u=t>=2&&t<=3&&e>=2&&e<=3,o=t>=1&&t<=4&&e>=1&&e<=4,
h=()=>u?a.range(62,120):o?a.range(26,66):a.range(15,40),l=(C,k,S,B,W,Z,L={})=>{t===3&&e===3&&C<20&&k<20&&(C+=4,k+=4,S-=4,B-=4);const N=C+S/2,
m=k+B/2;this.addBuilding(N,m,S,B,W,Z,L.name),L.sign!==!1&&this.addSign(N,m,S,B,W,a)},p=u?a.pick(["tower","quad","quad","duo"]):a.pick(["quad",
"quad","duo","trio","tower"]),d=i+A+X+3,f=s+A+X+3;if(t===3&&e===3){const S=d+20,B=f+40/2,W=this.addBuilding(S,B,40,40,52,1,"hotel");this.addBladeSign(
S,B,40,40,52,"SUNSET","#ff4fa3","west"),this.addBladeSign(S,B,40,40,44,"HOTEL","#39d9ff","north"),l(d+46,f,44,44,h(),a.int(0,5)),l(d,f+46,44,
44,h(),a.int(0,5)),l(d+46,f+46,44,44,h(),a.int(0,5));return}if(p==="tower"){const S=d+a.pick([0,c-52]),B=f+a.pick([0,c-52]);l(S,B,52,52,h()*1.15,
a.int(0,5));const W=S===d?d+52+8:d,Z=B===f?f+52+8:f;l(W,Z,c-52-8,c-52-8,h()*.45,a.int(0,5))}else if(p==="duo"){const C=a.chance(.5),k=(c-8)/2;
for(let S=0;S<2;S++){const B=h();C?l(d+S*(k+8),f,k,c,B,(S+t+e)%6):l(d,f+S*(k+8),c,k,B,(S+t+e)%6)}}else if(p==="trio"){const C=h();l(d,f,c,40,
C,(t+e)%6);const k=c-48;l(d,f+48,k,k,h()*.8,(t+2)%6),l(d+k+8,f+48,k,k,h(),(e+3)%6)}else{const C=(c-8)/2;for(let k=0;k<2;k++)for(let S=0;S<2;
S++){const B=h()*(k+S===0?1.15:1);l(d+k*(C+8),f+S*(C+8),C,C,B,a.int(0,5))}}}buildParkingLot(t,e){const i=this.scene,s=t-y/2,a=e-y/2,r=new I(
"bayPaint",i);r.diffuseColor=new g(.86,.86,.8),r.emissiveColor=new g(.08,.08,.07),r.specularColor=new g(.1,.1,.1);const c=[];for(let o=0;o<2;
o++)for(let h=0;h<5;h++){const l=s+30+h*13,p=a+34+o*46;for(const d of[-1,1]){const f=w.CreateBox("bayLine",{width:.16,height:.02,depth:5.6},
i);f.position.set(l+d*3.1,.155,p),f.material=r,f.isPickable=!1,c.push(f)}}for(const[o,h]of[[-44,-44],[44,-44],[-44,44],[44,44]]){const l=w.CreateBox(
"lotKiosk",{width:4.2,height:3.2,depth:4.2},i);l.position.set(t+o,1.74,e+h),l.material=this.facadeMats[3],l.isPickable=!1,l.freezeWorldMatrix(
),this.buildings.push({minX:t+o-2.1,maxX:t+o+2.1,minZ:e+h-2.1,maxZ:e+h+2.1,h:3.2,cx:t+o,cz:e+h})}const u=Q(c,"bayLines");u&&u.freezeWorldMatrix(
)}buildPark(t,e){const i=this.rng,s=this.scene,a=w.CreateBox("parkGrass",{width:88,height:.2,depth:88},s);a.position.set(t,.17,e);const r=new I(
"grass",s);r.diffuseColor=new g(.08,.24,.14),r.specularColor=new g(.02,.04,.02),a.material=r,a.receiveShadows=!0,a.isPickable=!1,a.freezeWorldMatrix(
);const c=w.CreateTorus("fountain",{diameter:9,thickness:.9,tessellation:20},s);c.position.set(t,.75,e),c.material=this.sidewalkMat,c.isPickable=!1,
c.freezeWorldMatrix();const u=w.CreateCylinder("pool",{diameter:8,height:.15,tessellation:20},s);u.position.set(t,.62,e),u.material=this.waterMat,
u.isPickable=!1,u.freezeWorldMatrix();const o=[];for(let l=0;l<14;l++){const p=l/14*Math.PI*2,d=20+l%3*9;this.palmParts(o,t+Math.cos(p)*d,e+Math.sin(
p)*d,.14,i.range(6.5,9.5))}const h=Q(o,"parkPalms");h&&h.freezeWorldMatrix()}addBuilding(t,e,i,s,a,r,c){const u=this.scene,o=w.CreateBox(`bld${this.buildings.length}`,
{width:i,height:a,depth:s,wrap:!0,faceUV:nt(i,a,s,4*3.2,4*3.4)},u);o.position.set(t,a/2+.14,e),o.material=this.facadeMats[r%this.facadeMats.length],
o.receiveShadows=!0,o.isPickable=!1,o.freezeWorldMatrix(),this.addBuildingDetails(t,e,i,s,a,r,this.rng);const h={minX:t-i/2,maxX:t+i/2,minZ:e-s/2,
maxZ:e+s/2,h:a,cx:t,cz:e};return h.name=c,this.buildings.push(h),h}streetSides(t,e,i,s){const a=[],r=c=>{let u=1/0;for(let o=0;o<O;o++)u=Math.min(
u,Math.abs(c-j(o)));return u>A+1.5&&u<A+13};return r(t-i/2)&&a.push("west"),r(t+i/2)&&a.push("east"),r(e-s/2)&&a.push("north"),r(e+s/2)&&a.push(
"south"),a}addBuildingDetails(t,e,i,s,a,r,c){const u=this.scene,o=.14,h=o+a,l=this.detailParts,p=(m,b,n,M,P,x,v,T=0,D=0)=>{const R=w.CreateBox(
"bd",{width:b,height:n,depth:M},u);R.position.set(P,x,v),T&&(R.rotation.x=T),D&&(R.rotation.z=D),R.material=m,R.isPickable=!1,l.push(R)};p(this.roofMat,
i-.3,.14,s-.3,t,h+.05,e);const d=.4,f=.8;p(this.trimMat,i+d,f,d,t,h+f/2,e-s/2),p(this.trimMat,i+d,f,d,t,h+f/2,e+s/2),p(this.trimMat,d,f,s+d,
t-i/2,h+f/2,e),p(this.trimMat,d,f,s+d,t+i/2,h+f/2,e);const C=Math.min(7,i*.28),k=Math.min(5.5,s*.24),S=t-i*.16,B=e+s*.14;p(this.trimMat,C,2.9,
k,S,h+1.45,B),p(this.roofMat,C+.3,.16,k+.3,S,h+2.95,B),p(this.roofMat,1,2,.12,S,h+1,B-k/2-.06);const W=1+(c.chance(.6)?1:0);for(let m=0;m<W;
m++){const b=t+i*(.1+m*.2)+c.range(-1,1),n=e-s*(.2-m*.14)+c.range(-1,1);if(Math.abs(b-S)<C*.6+1&&Math.abs(n-B)<k*.6+1)continue;const M=2.4+c.range(
0,1.1),P=1.2+c.range(0,.5),x=1.7+c.range(0,.6);p(this.metalMat,M,P,x,b,h+.14+P/2,n);const v=w.CreateCylinder("fan",{diameter:Math.min(M,x)*.66,
height:.2,tessellation:10},u);v.position.set(b,h+.14+P+.1,n),v.material=this.roofMat,v.isPickable=!1,l.push(v)}if(a<54&&i>22&&s>22&&c.chance(
.4)){const m=t+i*.22,b=e+s*.2,n=w.CreateCylinder("tank",{diameter:2.6,height:2.7,tessellation:12},u);n.position.set(m,h+2.5,b),n.material=this.woodMat,
n.isPickable=!1,l.push(n);const M=w.CreateCylinder("tankCap",{diameterTop:.3,diameterBottom:2.9,height:.7,tessellation:12},u);M.position.set(
m,h+4.2,b),M.material=this.roofMat,M.isPickable=!1,l.push(M);for(const[P,x]of[[-.9,-.9],[.9,-.9],[-.9,.9],[.9,.9]])p(this.metalMat,.16,1.2,.16,
m+P,h+.6,b+x)}if(a>58){const m=t-i*.2,b=e+s*.2;p(this.metalMat,.26,12,.26,m,h+6,b),p(this.metalMat,2.2,.08,.08,m,h+8.4,b),p(this.metalMat,1.5,
.08,.08,m,h+10,b);const n=w.CreateSphere("tip",{diameter:.7,segments:6},u);n.position.set(m,h+12.2,b),n.material=this.matsRed,n.isPickable=!1,
l.push(n)}const Z=this.streetSides(t,e,i,s),L=c.chance(.7)?this.shopLitMat:this.shopDarkMat;for(const m of Z){const b=m==="north"||m==="south",
n=b?i:s;if(n<9)continue;const M=m==="east"?1:m==="west"?-1:0,P=m==="south"?1:m==="north"?-1:0,x=t+M*(i/2),v=e+P*(s/2),T=(V,z,q,$,et,st=n,at=0)=>{
b?p(z,st,et,V,x+at,$,v+P*q):p(z,V,et,st,x+M*q,$,v+at)},D=n-2.2,R=Math.max(2,Math.min(5,Math.round(n/13)));T(.22,this.roofMat,.08,o+.15,.3),T(
.16,L,.06,o+1.7,2.9,D);for(let V=0;V<=R;V++){const z=-n/2+.5+V*(n-1)/R;T(.34,this.trimMat,.1,o+1.8,3.4,.7,z)}if(T(.6,this.trimMat,.18,o+3.72,
.46,n+.3),T(.3,this.roofMat,.2,o+4.02,.14,n+.3),c.chance(.72)){const V=c.pick(this.awningMats),z=Math.max(3,Math.min(7,D/R-.6)),q=-n/2+.5+(c.int(
0,R-1)+.5)*(n-1)/R,$=.32;b?p(V,z,.08,1.1,x+q,o+3.3,v+P*.62,P*$,0):p(V,1.1,.08,z,x+M*.62,o+3.3,v+q,0,-M*$)}const _=-n/2+.5+(c.int(0,R-1)+.5)*(
n-1)/R;T(.3,this.roofMat,.1,o+1.25,2.5,1.9,_),T(.34,this.trimMat,.1,o+2.56,.14,2.2,_)}const N=J[r%J.length].mat;if((N==="stone"||N==="concrete"||N==="plaster")
&&a<60)for(let m=o+13.6;m<o+a-4;m+=13.6)p(this.trimMat,i+.24,.24,.26,t,m,e-s/2),p(this.trimMat,i+.24,.24,.26,t,m,e+s/2),p(this.trimMat,.26,.24,
s+.24,t-i/2,m,e),p(this.trimMat,.26,.24,s+.24,t+i/2,m,e)}addSign(t,e,i,s,a,r){if(a<14)return;const c=r.next(),[u,o]=r.pick(ct);if(c<.45){const h=r.pick(
["north","south","west","east"]);this.addFlatSign(t,e,i,s,h,u,o,Math.min(4.4,a-2))}else if(c<.82){const h=r.pick(["north","south","west","east"])
;this.addBladeSign(t,e,i,s,a,u,o,h)}}addFlatSign(t,e,i,s,a,r,c,u){const o=this.scene,h=it(o,r,c,!1),l=new I("sign_"+r+Math.random(),o);l.emissiveTexture=h,
l.diffuseColor=new g(0,0,0),l.specularColor=new g(0,0,0),l.emissiveColor=new g(1,1,1),l.useAlphaFromDiffuseTexture=!1,l.emissiveTexture.hasAlpha=!0,
l.useEmissiveAsIllumination=!0,l.backFaceCulling=!1;const p=2.4+r.length*2.05,d=p*(148/(96*r.length+80)),f=w.CreatePlane("flatSign",{width:Math.min(
p,Math.min(i,s)*.78),height:d},o);f.material=l,f.isPickable=!1;const C=u+d/2;a==="north"?f.position.set(t,C,e-s/2-.12):a==="south"?(f.position.set(
t,C,e+s/2+.12),f.rotation.y=Math.PI):a==="west"?(f.position.set(t-i/2-.12,C,e),f.rotation.y=-Math.PI/2):(f.position.set(t+i/2+.12,C,e),f.rotation.y=Math.PI/2)
,f.freezeWorldMatrix(),this.neonMats.push({mat:l,base:new g(1,1,1),phase:Math.random()*10})}addBladeSign(t,e,i,s,a,r,c,u){const o=this.scene,
h=it(o,r,c,!0),l=new I("blade_"+r+Math.random(),o);l.emissiveTexture=h,l.diffuseColor=new g(0,0,0),l.specularColor=new g(0,0,0),l.emissiveColor=new g(
1,1,1),l.emissiveTexture.hasAlpha=!0,l.useEmissiveAsIllumination=!0,l.backFaceCulling=!1;const p=Math.min(11,Math.max(5,a*.32)),d=p*(128/(96*r.length+60)
),f=w.CreatePlane("bladeSign",{width:d,height:p},o);f.material=l,f.isPickable=!1,u==="west"?f.position.set(t-i/2-d/2-.3,.14+Math.min(a-p*.6,
6+p*.5),e):u==="east"?f.position.set(t+i/2+d/2+.3,.14+Math.min(a-p*.6,6+p*.5),e):u==="north"?(f.position.set(t,.14+Math.min(a-p*.6,6+p*.5),e-s/2-d/2-.3)
,f.rotation.y=Math.PI/2):(f.position.set(t,.14+Math.min(a-p*.6,6+p*.5),e+s/2+d/2+.3),f.rotation.y=Math.PI/2),f.freezeWorldMatrix(),this.neonMats.push(
{mat:l,base:new g(1,1,1),phase:Math.random()*10})}buildSkyline(){const t=K(555),e=this.scene,i=this.quality==="high"?70:40;for(let s=0;s<i;s++)
{const a=s/i*Math.PI*2+t.range(-.03,.03),r=t.range(640,900),c=t.range(26,60),u=t.range(26,60),o=t.range(24,130)*(t.chance(.2)?1.5:1),h=w.CreateBox(
"far"+s,{width:c,height:o,depth:u,wrap:!0,faceUV:nt(c,o,u,4*3.4,4*3.6)},e);h.position.set(Math.cos(a)*r,o/2-.5,Math.sin(a)*r),h.rotation.y=t.next(
)*Math.PI,h.material=this.facadeMats[t.int(0,this.facadeMats.length-1)],h.isPickable=!1,h.freezeWorldMatrix()}}palmParts(t,e,i,s,a){const r=(
Math.random()-.5)*.5,c=a,u=w.CreateCylinder("palmTrunk",{diameterTop:.26,diameterBottom:.46,height:c,tessellation:6},this.scene);u.position.set(
e+r*.9,s+c/2,i),u.rotation.z=-r*.16,u.material=this.trunkMat,u.isPickable=!1,t.push(u);const o=e+r*1.6,h=s+c-.1,l=7;for(let d=0;d<l;d++){const f=d/l*Math.PI*2,
C=w.CreateSphere("frond",{diameter:1,segments:4},this.scene);C.scaling.set(.55,.09,2.9),C.position.set(o+Math.cos(f)*1.25,h-.15+Math.sin(f*2)
*.1,i+Math.sin(f)*1.25),C.rotation.y=-f+Math.PI/2,C.rotation.x=.42,C.material=this.frondMat,C.isPickable=!1,t.push(C)}const p=w.CreateSphere(
"coconut",{diameter:.5,segments:5},this.scene);p.position.set(o,h,i),p.material=this.trunkMat,p.isPickable=!1,t.push(p)}buildStreetFurniture(
){const t=K(4242),e=this.scene,i=[],s=[],a=[],r=[],c=[],u=[],o=[],h=[],l=[],p=[],d=(m,b,n)=>{const M=Math.sin(n),P=Math.cos(n),x=w.CreateCylinder(
"lampBase",{diameter:.44,height:.9,tessellation:10},e);x.position.set(m,.58,b),x.material=this.metalMat,i.push(x);const v=w.CreateCylinder("lampPole",
{diameterTop:.11,diameterBottom:.2,height:7.9,tessellation:8},e);v.position.set(m,4.9,b),v.material=this.metalMat,i.push(v);const T=w.CreateBox(
"lampArm1",{width:.1,height:.1,depth:1.5},e);T.position.set(m+M*.62,9,b+P*.62),T.rotation.y=n,T.rotation.x=-.32,T.material=this.metalMat,i.push(
T);const D=w.CreateBox("lampArm2",{width:.1,height:.1,depth:1.3},e);D.position.set(m+M*1.75,9.28,b+P*1.75),D.rotation.y=n,D.material=this.metalMat,
i.push(D);const R=w.CreateBox("lampHead",{width:.36,height:.14,depth:.9},e);R.position.set(m+M*2.45,9.2,b+P*2.45),R.rotation.y=n,R.material=this.metalMat,
i.push(R);const _=w.CreateBox("lampGlow",{width:.3,height:.05,depth:.74},e);_.position.set(m+M*2.45,9.11,b+P*2.45),_.rotation.y=n,_.material=this.lampMat,
s.push(_)},f=(m,b)=>{const n=t.range(4.4,6.2),M=w.CreateCylinder("treeTrunk",{diameterTop:.2,diameterBottom:.34,height:n,tessellation:7},e);
M.position.set(m,.14+n/2,b),M.material=this.trunkMat,M.isPickable=!1,a.push(M);for(let P=0;P<4;P++){const x=P/4*Math.PI*2+t.range(0,.8),v=P===0?0:t.range(
.55,1),T=P===0?2.9:t.range(1.9,2.6),D=w.CreateSphere("treeLeaf",{diameter:T,segments:5},e);D.position.set(m+Math.cos(x)*v,.14+n+(P===0?.6:t.range(
-.3,.6)),b+Math.sin(x)*v),D.scaling.y=.82,D.material=this.leafMat,D.isPickable=!1,c.push(D)}},C=(m,b,n,M)=>{for(let P=0;P<3;P++){const x=(P-1)
*.17+M*.12,v=w.CreateBox("benchSeat",{width:n?2.2:.15,height:.05,depth:n?.15:2.2},e);v.position.set(m+(n?0:x),.6,b+(n?x:0)),v.material=this.woodMat,
u.push(v)}for(const P of[.92,1.12]){const x=w.CreateBox("benchBack",{width:n?2.2:.06,height:.15,depth:n?.06:2.2},e);x.position.set(m+(n?0:M*.38)
,P,b+(n?M*.38:0)),x.material=this.woodMat,u.push(x)}for(const P of[-.9,.9]){const x=w.CreateBox("benchLeg",{width:n?.08:.56,height:.62,depth:n?.56:.08}
,e);x.position.set(m+(n?P:0),.45,b+(n?0:P)),x.material=this.metalMat,i.push(x)}},k=(m,b)=>{const n=w.CreateCylinder("hydrant",{diameter:.32,
height:.6,tessellation:8},e);n.position.set(m,.14+.3,b),n.material=this.hydrantMat,o.push(n);const M=w.CreateSphere("hydrantCap",{diameter:.36,
segments:6},e);M.position.set(m,.14+.64,b),M.material=this.hydrantMat,o.push(M);const P=w.CreateCylinder("hydrantNozzle",{diameter:.14,height:.5,
tessellation:6},e);P.rotation.z=Math.PI/2,P.position.set(m,.14+.42,b),P.material=this.hydrantMat,o.push(P);const x=w.CreateCylinder("hydrantNozzle2",
{diameter:.2,height:.16,tessellation:6},e);x.position.set(m,.14+.42,b+.2),x.material=this.hydrantMat,o.push(x);const v=w.CreateCylinder("hydrantBase",
{diameter:.4,height:.1,tessellation:8},e);v.position.set(m,.19,b),v.material=this.metalMat,i.push(v)},S=(m,b)=>{const n=w.CreateCylinder("bin",
{diameter:.62,height:.9,tessellation:10},e);n.position.set(m,.14+.45,b),n.material=this.roofMat,h.push(n);const M=w.CreateTorus("binRim",{diameter:.68,
thickness:.1,tessellation:10},e);M.position.set(m,.14+.9,b),M.material=this.metalMat,i.push(M)},B=(m,b,n,M)=>{for(const T of[-1.9,1.9]){const D=w.CreateBox(
"shelterPost",{width:.1,height:2.5,depth:.1},e);D.position.set(m+(n?T:0),.14+1.25,b+(n?0:T)),D.material=this.metalMat,i.push(D)}const P=w.CreateBox(
"shelterRoof",{width:n?4.6:1.7,height:.1,depth:n?1.7:4.6},e);P.position.set(m,.14+2.58,b),P.material=this.metalMat,i.push(P);const x=w.CreateBox(
"shelterGlass",{width:n?4.1:.06,height:2,depth:n?.06:4.1},e);x.position.set(m+(n?0:M*.75),.14+1.35,b+(n?M*.75:0)),x.material=this.shopDarkMat,
l.push(x);const v=w.CreateBox("shelterSeat",{width:n?3.2:.42,height:.08,depth:n?.42:3.2},e);v.position.set(m+(n?0:M*.5),.14+.52,b+(n?M*.5:0)
),v.material=this.woodMat,u.push(v)},W=(m,b)=>{const n=w.CreateCylinder("meterPole",{diameter:.07,height:1.15,tessellation:6},e);n.position.set(
m,.14+.575,b),n.material=this.metalMat,i.push(n);const M=w.CreateBox("meterHead",{width:.24,height:.34,depth:.16},e);M.position.set(m,.14+1.28,
b),M.material=this.metalMat,i.push(M)},Z=(m,b)=>{const n=w.CreateCylinder("cone",{diameterTop:.06,diameterBottom:.34,height:.6,tessellation:8}
,e);n.position.set(m,.14+.3,b),n.material=this.coneMat,p.push(n);const M=w.CreateCylinder("coneBand",{diameterTop:.13,diameterBottom:.19,height:.12,
tessellation:8},e);M.position.set(m,.14+.36,b),M.material=this.trimMat,p.push(M);const P=w.CreateBox("coneFoot",{width:.4,height:.04,depth:.4}
,e);P.position.set(m,.16,b),P.material=this.coneMat,p.push(P)},L=[];for(let m=0;m<Y;m++)for(let b=0;b<Y;b++){const n=m*y-U,M=b*y-U;d(n+9.6,M+9.4,
0),d(n+y-9.6,M+y-9.4,Math.PI);const P=y/2;if((m+b)%2===0&&L.push([n+P,M+10,0]),(m+b)%3===0&&L.push([n+10,M+P,1]),(m+b)%2===1&&L.push([n+P,M+y-10,
2]),(m+b)%3===1&&L.push([n+y-10,M+P,3]),t.chance(.6)&&f(n+30+t.range(-3,3),M+10.2),t.chance(.6)&&f(n+90+t.range(-3,3),M+y-10.2),t.chance(.6)
&&f(n+10.2,M+88+t.range(-3,3)),t.chance(.6)&&f(n+y-10.2,M+32+t.range(-3,3)),t.chance(.6)){const v=t.int(0,3),T=t.range(32,52);v===0?C(n+T,M+10.4,
!0,1):v===1?C(n+T,M+y-10.4,!0,-1):v===2?C(n+10.4,M+T,!1,1):C(n+y-10.4,M+T,!1,-1)}t.chance(.7)&&S(n+13+t.range(0,3),M+10.2),t.chance(.4)&&S(n+y-13-t.range(
0,3),M+y-10.2),t.chance(.5)?k(n+104+t.range(-4,4),M+10.4):t.chance(.5)&&k(n+10.4,M+104+t.range(-4,4));for(const v of[34,56,78])t.chance(.55)
&&W(n+9.2,M+v+t.range(-1.5,1.5)),t.chance(.55)&&W(n+y-9.2,M+v+t.range(-1.5,1.5));const x=(m*3+b*5)%9;x===3?B(n+P+26,M+10.4,!0,1):x===5?B(n+10.4,
M+P+26,!1,1):x===7&&B(n+P-26,M+y-10.4,!0,-1),t.chance(.25)&&Z(n+t.range(16,104),M+(t.chance(.5)?9:y-9))}{const m=4*y-U,b=1*y-U;for(const[n,M]of[[-1,
-1],[1,-1],[-1,1],[1,1]])Z(m+y/2+n*(y/2-6.4),b+y/2+M*(y/2-6.4))}for(let m=0;m<36;m++){const b=-G+14+m*((G*2-28)/35);if(L.push([b,G+10,0]),L.push([
[b,-G-10,1]),m<30){const n=-G+14+m*((G*2-28)/29);L.push([G+10,n,2]),L.push([-G-10,n,3])}}for(const[m,b]of L){const n=t.range(6.5,9.8);this.palmPartsSplit(
a,r,m,b,.14,n)}const N=[[i,"streetMetal"],[s,"streetLamps"],[a,"treeTrunks"],[r,"palmFronds"],[c,"treeLeaves"],[u,"streetWood"],[o,"hydrants"],
[h,"streetDark"],[l,"shelterGlass"],[p,"cones"]];for(const[m,b]of N){const n=Q(m,b);n&&(n.isPickable=!1,n.freezeWorldMatrix())}}palmPartsSplit(
t,e,i,s,a,r){const c=this.rng,u=c.range(-.9,.9),o=w.CreateCylinder("palmTrunk",{diameterTop:.26,diameterBottom:.46,height:r,tessellation:6},
this.scene);o.position.set(i+u*.9,a+r/2,s),o.rotation.z=-u*.16,o.material=this.trunkMat,o.isPickable=!1,t.push(o);const h=i+u*1.6,l=a+r-.1,p=6;
for(let f=0;f<p;f++){const C=f/p*Math.PI*2+c.range(0,.4),k=w.CreateSphere("frond",{diameter:1,segments:4},this.scene);k.scaling.set(.5,.08,2.7+c.range(
0,.6)),k.position.set(h+Math.cos(C)*1.2,l-.2+Math.sin(C*2)*.12,s+Math.sin(C)*1.2),k.rotation.y=-C+Math.PI/2,k.rotation.x=.45,k.material=this.frondMat,
k.isPickable=!1,e.push(k)}const d=w.CreateSphere("coconut",{diameter:.5,segments:5},this.scene);d.position.set(h,l,s),d.material=this.frondMat,
d.isPickable=!1,e.push(d)}buildTrafficLights(){const t=this.scene,e=[];for(let s=0;s<O;s++)for(let a=0;a<O;a++){const r=j(s),c=j(a),u=(f,C)=>{
const k=w.CreateCylinder("tlPole",{diameter:.16,height:5.2,tessellation:6},t);k.position.set(f,2.6,C),k.material=this.metalMat,k.isPickable=!1,
e.push(k);const S=w.CreateBox("tlBox",{width:.42,height:1.1,depth:.42},t);S.position.set(f,5.4,C),S.material=this.metalMat,S.isPickable=!1,e.push(
S)},o=(f,C)=>{const k=w.CreateSphere("tlBulb",{diameter:.34,segments:6},t);return k.position.set(f,5.4,C),k.material=this.matsGreen,k.isPickable=!1,
k},h=r+A+1.3,l=c+A+1.3;u(h,l);const p=o(h-.24,l);u(r-A-1.3,c-A-1.3);const d=o(r-A-1.3,c-A-1.3+.24);this.lights.push({ix:s,iz:a,ns:p,ew:d}),this.lightPhase.push(
(s*7+a*3)%16)}const i=Q(e,"tlPoles");i&&i.freezeWorldMatrix()}trafficLightGreen(t,e,i){const s=e*O+t;if(s<0||s>=this.lightPhase.length)return!0;
const a=this.lightPhase[s]%16;return i?a<7||a>=9:a>=9&&a<15}isYellow(t,e,i){const s=e*O+t;if(s<0||s>=this.lightPhase.length)return!1;const a=this.lightPhase[s]%16;
return i?a===7||a===8:a===15}update(t,e){this.lightTick+=t;for(let r=0;r<this.lights.length;r++){const c=this.lightPhase[r]%16;this.lightPhase[r]=(
this.lightPhase[r]+t)%16;const u=this.lightPhase[r],o=u<7||u>=9,h=u===7||u===8,l=u===15,p=this.lights[r];p.ns.material=h?this.matsYellow:o?this.matsGreen:this.matsRed,
p.ew.material=l?this.matsYellow:!o&&!h?this.matsGreen:this.matsRed}const i=1+Math.sin(this.lightTick*37)*.03;for(const r of this.neonMats){const c=(
.35+e*1.5)*(.9+.1*Math.sin(this.lightTick*13+r.phase))*i;r.mat.emissiveColor.set(c,c,c)}const s=.05+e*1.35;for(const r of this.facadeMats)r.emissiveColor.set(
s,s,s);const a=.05+e*.95;this.shopLitMat.emissiveColor.set(.4*a,.29*a,.17*a),this.shopDarkMat.emissiveColor.set(.03+.05*e,.045+.06*e,.07+.08*e)
,this.lampMat.emissiveColor.set(2*(.3+e),1.5*(.3+e),.85*(.3+e))}collectParking(){const t=K(31337);for(let s=0;s<Y;s++)for(let a=0;a<Y;a++){if(
s===1&&a===4)continue;const r=s*y-U,c=a*y-U;if(t.chance(.5))for(let u=0;u<3;u++)this.parking.push({x:r+A-2.4,z:c+32+u*22+t.range(-2,2),yaw:Math.PI}
);if(t.chance(.5))for(let u=0;u<3;u++)this.parking.push({x:r+y-A+2.4,z:c+32+u*22+t.range(-2,2),yaw:0})}const e=4*y-U,i=1*y-U;for(let s=0;s<2;
s++)for(let a=0;a<5;a++)this.parking.push({x:e+30+a*13,z:i+34+s*46,yaw:s===0?Math.PI/2:-Math.PI/2})}collideCircle(t,e,i){let s=t,a=e,r=0,c=0,
u=!1;const o=this.buildings;for(let h=0;h<o.length;h++){const l=o[h];if(s<l.minX-i-1||s>l.maxX+i+1||a<l.minZ-i-1||a>l.maxZ+i+1)continue;const p=tt(
s,l.minX,l.maxX),d=tt(a,l.minZ,l.maxZ);let f=s-p,C=a-d;const k=f*f+C*C;if(!(k>i*i))if(u=!0,k>1e-6){const S=Math.sqrt(k),B=i-S;f/=S,C/=S,s+=f*B,
a+=C*B,r+=f*B,c+=C*B}else{const S=s-l.minX,B=l.maxX-s,W=a-l.minZ,Z=l.maxZ-a,L=Math.min(S,B,W,Z);L===S?(s=l.minX-i,r-=L+i):L===B?(s=l.maxX+i,
r+=L+i):L===W?(a=l.minZ-i,c-=L+i):(a=l.maxZ+i,c+=L+i)}}return s>F?(r-=s-F,s=F,u=!0):s<-F&&(r+=-F-s,s=-F,u=!0),a>F?(c-=a-F,a=F,u=!0):a<-F&&(c+=-F-a,
a=-F,u=!0),{x:s,z:a,nx:r,nz:c,hit:u}}blocked(t,e,i=0){const s=this.buildings;for(let a=0;a<s.length;a++){const r=s[a];if(t>r.minX-i&&t<r.maxX+i&&e>r.minZ-i&&e<r.maxZ+i)
return!0}return!1}randomParking(t,e,i=40){for(let s=0;s<40;s++){const a=t.pick(this.parking);if(!(e&&Math.hypot(a.x-e.x,a.z-e.z)<i))return a}
return t.pick(this.parking)}districtName(t,e){const i=tt(Math.floor((t+U)/y),0,Y-1),s=tt(Math.floor((e+U)/y),0,Y-1);return DISTRICTS[(i+s*2)
%DISTRICTS.length]}groundY(t,e){return rt(t,e)}}
