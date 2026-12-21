// @ts-nocheck
// First part of world.ts. The rest is in world.ts, which imports from here.
import*as bt from"three";
import{Color3 as C,Mesh as Tt,MeshBuilder as g,StandardMaterial as W,
Vector4 as tt}from"./needle";
import{BOUND as et,CITY_EDGE as N,HALF as U,N as st,NODES as nt,P as S,ROAD_HALF as Y,SIDEWALK as gt,clamp as wt,groundY as Et,nodePos as ot}
from"./constants";
import{makeRng as dt}from"./rng";
import{FACADE_STYLES as ft,createFacadeTextures as Ht,createLampPoolTexture as Ft,createNeonTexture as Bt,createPuddleTexture as zt,
createShopfrontTexture as It,createRoadTextures as Nt,createSignTextures as Zt}from"./textures";
import{Weather as Vt}from"./weather";
import{setEnvRain as Ut}from"./env";

import{Xt}from'./world';
const Lt=["Harbor Row","Neon Mile","Palm Court","Coral Heights","Sunset Strip","Marina Walk"],Yt=[["HOTEL","#ff4fa3"],["CLUB","#39d9ff"],["PALMS",
"#5cff9d"],["DINER","#ffb347"],["MOTEL","#ff5b4d"],["ARCADE","#b06bff"],["SUNSET","#ff4fa3"],["AZURE","#39d9ff"],["LUX","#ffd166"],["NOVA","#b06bff"],["TIKI","#5cff9d"],["24H",
"#ffb347"],["HARBOR","#39d9ff"],["CORAL","#ff7a90"]];
function Dt($,t,e,s,i){const a=$/s,c=e/s,d=t/i;return[new tt(0,0,a,d),new tt(0,0,a,d),new tt(0,0,c,d),new tt(0,0,c,d)
,new tt(.004,.004,.02,.02),new tt(.004,.004,.02,.02)]}
function ct($,t){if($.length===0)return null;if($.length===1)return $[0].name=t,$[0];const e=Tt.MergeMeshes($,!0,!0,
void 0,!1,!0);return e?(e.name=t,e.isPickable=!1,e):null}
function xt($,t){if($.length===0)return null;const e=new Map;for(const s of $){const i=s.material;e.set(s,i?i.name:"")
}return $.sort((s,i)=>{const a=e.get(s),c=e.get(i);return a<c?-1:a>c?1:0}),ct($,t)}
const __worldExtra0={buildParkingLot(t,e){const s=this.scene,i=t-S/2,a=e-S/2,c=new W("bayPaint",
s);c.diffuseColor=new C(.86,.86,.8),c.emissiveColor=new C(.08,.08,.07),c.specularColor=new C(.1,.1,.1);const d=[];for(let u=0;u<2;u++)for(let l=0;l<5;l++){const o=i+30+l*13,
h=a+34+u*46;for(const m of[-1,1]){const f=g.CreateBox("bayLine",{width:.16,height:.02,depth:5.6},s);f.position.set(o+m*3.1,.155,h),f.material=c,f.isPickable=!1,d.push(f)}
}for(const[u,l]of[[-44,-44],[44,-44],[-44,44],[44,44]]){const o=g.CreateBox("lotKiosk",{width:4.2,height:3.2,depth:4.2},s);o.position.set(t+u,1.74,e+l),o.material=this.facadeMats[3],
o.isPickable=!1,o.freezeWorldMatrix(),this.buildings.push({minX:t+u-2.1,maxX:t+u+2.1,minZ:e+l-2.1,maxZ:e+l+2.1,h:3.2,cx:t+u,cz:e+l})}const p=ct(d,"bayLines");p&&p.freezeWorldMatrix(
)},buildPark(t,e){const s=this.rng,i=this.scene,a=g.CreateBox("parkGrass",{width:88,height:.2,depth:88},i);a.position.set(t,.17,e);const c=new W("grass",i);c.diffuseColor=new C(
.08,.24,.14),c.specularColor=new C(.02,.04,.02),a.material=c,a.receiveShadows=!0,a.isPickable=!1,a.freezeWorldMatrix();const d=g.CreateTorus("fountain",{diameter:9,thickness:.9,
tessellation:20},i);d.position.set(t,.75,e),d.material=this.sidewalkMat,d.isPickable=!1,d.freezeWorldMatrix();const p=g.CreateCylinder("pool",{diameter:8,height:.15,tessellation:20}
,i);p.position.set(t,.62,e),p.material=this.waterMat,p.isPickable=!1,p.freezeWorldMatrix();const u=[];for(let o=0;o<14;o++){const h=o/14*Math.PI*2,m=20+o%3*9;this.palmParts(
u,t+Math.cos(h)*m,e+Math.sin(h)*m,.14,s.range(6.5,9.5))}const l=ct(u,"parkPalms");l&&l.freezeWorldMatrix()},addBladeSign(t,e,s,i,a,c,d,p){const u=this.scene,l=Bt(u,c,d,!0)
,o=new W("blade_"+c+Math.random(),u);o.emissiveTexture=l,o.diffuseColor=new C(0,0,0),o.specularColor=new C(0,0,0),o.emissiveColor=new C(1,1,1),o.emissiveTexture.hasAlpha=!0,
o.useEmissiveAsIllumination=!0,o.backFaceCulling=!1;const h=Math.min(11,Math.max(5,a*.32)),m=h*(128/(96*c.length+60)),f=g.CreatePlane("bladeSign",{width:m,height:h},u);f.material=o,
f.isPickable=!1,p==="west"?f.position.set(t-s/2-m/2-.3,.14+Math.min(a-h*.6,6+h*.5),e):p==="east"?f.position.set(t+s/2+m/2+.3,.14+Math.min(a-h*.6,6+h*.5),e):p==="north"?(f.position.set(
t,.14+Math.min(a-h*.6,6+h*.5),e-i/2-m/2-.3),f.rotation.y=Math.PI/2):(f.position.set(t,.14+Math.min(a-h*.6,6+h*.5),e+i/2+m/2+.3),f.rotation.y=Math.PI/2),f.freezeWorldMatrix(
),this.neonMats.push({mat:o,base:new C(1,1,1),phase:Math.random()*10})},buildStreetFurniture(){const t=dt(4242),e=this.scene,s=[],i=[],a=[],c=[],d=[],p=[],u=[],l=[],o=[],
h=[],m=[],f=[],w=[],k=[],x=(M,b,n)=>{const r=Math.sin(n),P=Math.cos(n);this.lampHeads.push([M+r*2.45,b+P*2.45]);const y=g.CreateCylinder("lampBase",{diameter:.44,height:.9,
tessellation:10},e);y.position.set(M,.58,b),y.material=this.metalMat,s.push(y);const B=g.CreateCylinder("lampPole",{diameterTop:.11,diameterBottom:.2,height:7.9,tessellation:8}
,e);B.position.set(M,4.9,b),B.material=this.metalMat,s.push(B);const R=g.CreateBox("lampArm1",{width:.1,height:.1,depth:1.5},e);R.position.set(M+r*.62,9,b+P*.62),R.rotation.y=n,
R.rotation.x=-.32,R.material=this.metalMat,s.push(R);const I=g.CreateBox("lampArm2",{width:.1,height:.1,depth:1.3},e);I.position.set(M+r*1.75,9.28,b+P*1.75),I.rotation.y=n,
I.material=this.metalMat,s.push(I);const D=g.CreateBox("lampHead",{width:.36,height:.14,depth:.9},e);D.position.set(M+r*2.45,9.2,b+P*2.45),D.rotation.y=n,D.material=this.metalMat,
s.push(D);const E=g.CreateBox("lampGlow",{width:.3,height:.05,depth:.74},e);E.position.set(M+r*2.45,9.11,b+P*2.45),E.rotation.y=n,E.material=this.lampMat,i.push(E)},v=(M,
b)=>{const n=t.range(4.4,6.2),r=g.CreateCylinder("treeTrunk",{diameterTop:.2,diameterBottom:.34,height:n,tessellation:7},e);r.position.set(M,.14+n/2,b),r.material=this.trunkMat,
r.isPickable=!1,a.push(r);for(let P=0;P<4;P++){const y=P/4*Math.PI*2+t.range(0,.8),B=P===0?0:t.range(.55,1),R=P===0?2.9:t.range(1.9,2.6),I=g.CreateSphere("treeLeaf",{diameter:R,
segments:5},e);I.position.set(M+Math.cos(y)*B,.14+n+(P===0?.6:t.range(-.3,.6)),b+Math.sin(y)*B),I.scaling.y=.82,I.material=this.leafMat,I.isPickable=!1,d.push(I)}},G=(M,b,
n,r)=>{for(let P=0;P<3;P++){const y=(P-1)*.17+r*.12,B=g.CreateBox("benchSeat",{width:n?2.2:.15,height:.05,depth:n?.15:2.2},e);B.position.set(M+(n?0:y),.6,b+(n?y:0)),B.material=this.woodMat,
p.push(B)}for(const P of[.92,1.12]){const y=g.CreateBox("benchBack",{width:n?2.2:.06,height:.15,depth:n?.06:2.2},e);y.position.set(M+(n?0:r*.38),P,b+(n?r*.38:0)),y.material=this.woodMat,
p.push(y)}for(const P of[-.9,.9]){const y=g.CreateBox("benchLeg",{width:n?.08:.56,height:.62,depth:n?.56:.08},e);y.position.set(M+(n?P:0),.45,b+(n?0:P)),y.material=this.metalMat,
s.push(y)}},Q=(M,b)=>{const n=g.CreateCylinder("hydrant",{diameter:.32,height:.6,tessellation:8},e);n.position.set(M,.14+.3,b),n.material=this.hydrantMat,u.push(n);const r=g.CreateSphere(
"hydrantCap",{diameter:.36,segments:6},e);r.position.set(M,.14+.64,b),r.material=this.hydrantMat,u.push(r);const P=g.CreateCylinder("hydrantNozzle",{diameter:.14,height:.5,
tessellation:6},e);P.rotation.z=Math.PI/2,P.position.set(M,.14+.42,b),P.material=this.hydrantMat,u.push(P);const y=g.CreateCylinder("hydrantNozzle2",{diameter:.2,height:.16,
tessellation:6},e);y.position.set(M,.14+.42,b+.2),y.material=this.hydrantMat,u.push(y);const B=g.CreateCylinder("hydrantBase",{diameter:.4,height:.1,tessellation:8},e);B.position.set(
M,.19,b),B.material=this.metalMat,s.push(B)},Z=(M,b)=>{const n=g.CreateCylinder("bin",{diameter:.62,height:.9,tessellation:10},e);n.position.set(M,.14+.45,b),n.material=this.roofMat,
l.push(n);const r=g.CreateTorus("binRim",{diameter:.68,thickness:.1,tessellation:10},e);r.position.set(M,.14+.9,b),r.material=this.metalMat,s.push(r)},O=(M,b,n,r)=>{for(const R of[-1.9,
1.9]){const I=g.CreateBox("shelterPost",{width:.1,height:2.5,depth:.1},e);I.position.set(M+(n?R:0),.14+1.25,b+(n?0:R)),I.material=this.metalMat,s.push(I)}const P=g.CreateBox(
"shelterRoof",{width:n?4.6:1.7,height:.1,depth:n?1.7:4.6},e);P.position.set(M,.14+2.58,b),P.material=this.metalMat,s.push(P);const y=g.CreateBox("shelterGlass",{width:n?4.1:.06,
height:2,depth:n?.06:4.1},e);y.position.set(M+(n?0:r*.75),.14+1.35,b+(n?r*.75:0)),y.material=this.shopDarkMat,o.push(y);const B=g.CreateBox("shelterSeat",{width:n?3.2:.42,
height:.08,depth:n?.42:3.2},e);B.position.set(M+(n?0:r*.5),.14+.52,b+(n?r*.5:0)),B.material=this.woodMat,p.push(B)},L=(M,b)=>{const n=g.CreateCylinder("meterPole",{diameter:.07,
height:1.15,tessellation:6},e);n.position.set(M,.14+.575,b),n.material=this.metalMat,s.push(n);const r=g.CreateBox("meterHead",{width:.24,height:.34,depth:.16},e);r.position.set(
M,.14+1.28,b),r.material=this.metalMat,s.push(r)},A=(M,b)=>{const n=g.CreateCylinder("cone",{diameterTop:.06,diameterBottom:.34,height:.6,tessellation:8},e);n.position.set(
M,.14+.3,b),n.material=this.coneMat,h.push(n);const r=g.CreateCylinder("coneBand",{diameterTop:.13,diameterBottom:.19,height:.12,tessellation:8},e);r.position.set(M,.14+.36,
b),r.material=this.trimMat,h.push(r);const P=g.CreateBox("coneFoot",{width:.4,height:.04,depth:.4},e);P.position.set(M,.16,b),P.material=this.coneMat,h.push(P)},T=(M,b,n,
r)=>{const y=Math.cos(n),B=Math.sin(n),R=(V,H,X,ht,mt)=>{H.position.set(M+X*y+mt*B,.14+ht,b+mt*y-X*B),H.rotation.y=n+H.rotation.y,H.isPickable=!1,V.push(H)},I=r?.31:.33;for(
const V of[-.52,.52]){const H=g.CreateTorus("bikeWheel",{diameter:I*2,thickness:r?.13:.055,tessellation:14},e);if(H.rotation.z=Math.PI/2,R(l,H,0,I+.01,V),r){const X=g.CreateCylinder(
"motoHub",{diameter:.34,height:.12,tessellation:10},e);X.rotation.z=Math.PI/2,R(s,X,0,I+.01,V)}}const D=(V,H,X,ht,mt,St,vt,Wt)=>{const Ct=ht-V,yt=mt-H,kt=St-X,pt=Math.hypot(
Ct,yt,kt)||.01,Gt=Ct*y+kt*B,Rt=kt*y-Ct*B,At=new bt.BoxGeometry(vt,vt,pt),Mt=new bt.Quaternion().setFromUnitVectors(new bt.Vector3(0,0,1),new bt.Vector3(Gt/pt,yt/pt,Rt/pt)
),Pt=new Tt("bikeTube",e,At);Pt.material=r?this.metalMat:this.trimMat,Pt.rotationQuaternion={x:Mt.x,y:Mt.y,z:Mt.z,w:Mt.w},R(Wt,Pt,(V+ht)/2,(H+mt)/2,(X+St)/2)},E=s;if(r){D(
0,I,-.52,0,.82,.42,.07,E),D(0,.82,.42,0,.36,.08,.08,E),D(0,.36,.08,0,I,-.52,.08,E),D(0,.82,.42,0,.98,.44,.05,E);const V=g.CreateBox("motoBar",{width:.62,height:.045,depth:.045}
,e);R(E,V,0,.98,.44);const H=g.CreateSphere("motoTank",{diameter:1,segments:6},e);H.scaling.set(.32,.26,.52),R(l,H,0,.78,.16);const X=g.CreateBox("motoSeat",{width:.28,height:.1,
depth:.62},e);R(l,X,0,.76,-.26);const ht=g.CreateCylinder("motoPipe",{diameter:.075,height:.9,tessellation:8},e);ht.rotation.x=Math.PI/2-.12,R(s,ht,.17,.32,-.42)}else{D(0,
I,-.52,0,.62,-.06,.035,E),D(0,I,-.52,0,.36,.06,.03,E),D(0,.36,.06,0,.94,.34,.04,E),D(0,.62,-.06,0,.94,.34,.035,E),D(0,.36,.06,0,.62,-.06,.035,E),D(0,.94,.34,0,I,.52,.03,E)
;const V=g.CreateBox("bikeBar",{width:.5,height:.03,depth:.03},e);R(E,V,0,1,.32);const H=g.CreateBox("bikeSeat",{width:.14,height:.06,depth:.26},e);R(l,H,0,.95,-.2);const X=g.CreateBox(
"bikeBasket",{width:.32,height:.22,depth:.26},e);R(l,X,0,.92,.5)}},F=(M,b,n)=>{const r=g.CreateGround("leaf",{width:.1+t.range(0,.12),height:.07+t.range(0,.08)},e);r.position.set(
M,(n?.145:.041)+.002,b),r.rotation.y=t.range(0,6.28),r.isPickable=!1,r.material=this.leafMat,m.push(r)},q=(M,b,n)=>{const r=g.CreateCylinder("mailPole",{diameter:.09,height:.95,
tessellation:6},e);r.position.set(M,.14+.475,b),r.material=this.metalMat,r.isPickable=!1,s.push(r);const P=g.CreateBox("mailBox",{width:.52,height:.44,depth:.4},e);P.position.set(
M,.14+1.14,b),P.rotation.y=n,P.material=this.metalMat,P.isPickable=!1,s.push(P);const y=g.CreateCylinder("mailTop",{diameter:.4,height:.52,tessellation:10},e);y.rotation.z=Math.PI/2,
y.rotation.y=n,y.position.set(M,.14+1.36,b),y.material=this.metalMat,y.isPickable=!1,s.push(y);const B=g.CreateBox("mailFlag",{width:.03,height:.2,depth:.12},e);B.position.set(
M+Math.cos(n)*.28,.14+1.32,b-Math.sin(n)*.28),B.material=this.hydrantMat,B.isPickable=!1,u.push(B)};this.signTex=Zt(e);const _=(M,b)=>{const n=new W(b,e);return n.disableLighting=!0,
n.diffuseTexture=M,n.diffuseColor=new C(.94,.94,.94),n.emissiveTexture=M,n.emissiveColor=new C(.12,.12,.12),n.backFaceCulling=!1,n.useEmissiveAsIllumination=!0,n.specularColor=new C(
0,0,0),n},K=_(this.signTex.stop,"signStop"),J=_(this.signTex.streets[0],"signStreet"),rt=_(this.signTex.oneway,"signOneway"),z=(M,b,n)=>{const r=g.CreateCylinder("signPole",
{diameter:.07,height:n,tessellation:6},e);r.position.set(M,.14+n/2,b),r.material=this.metalMat,r.isPickable=!1,s.push(r)},ut=(M,b,n)=>{z(M,b,2.5);const r=g.CreatePlane("stopSign",
{width:.72,height:.72},e);r.position.set(M,.14+2.55,b),r.rotation.y=n,r.material=K,r.isPickable=!1,f.push(r)},it=(M,b,n)=>{z(M,b,3.1);const r=g.CreatePlane("streetSign",{
width:1.5,height:.38},e);r.position.set(M,.14+3.05,b),r.rotation.y=n,r.material=J,r.isPickable=!1,w.push(r)},at=(M,b,n)=>{z(M,b,2.3);const r=g.CreatePlane("onewaySign",{width:1.1,
height:.36},e);r.position.set(M,.14+2.32,b),r.rotation.y=n,r.material=rt,r.isPickable=!1,k.push(r)},j=[];for(let M=0;M<st;M++)for(let b=0;b<st;b++){const n=M*S-U,r=b*S-U;
x(n+9.6,r+9.4,0),x(n+S-9.6,r+S-9.4,Math.PI);const P=S/2;if((M+b)%2===0&&j.push([n+P,r+10,0]),(M+b)%3===0&&j.push([n+10,r+P,1]),(M+b)%2===1&&j.push([n+P,r+S-10,2]),(M+b)%3===1&&j.push(
[n+S-10,r+P,3]),t.chance(.6)&&v(n+30+t.range(-3,3),r+10.2),t.chance(.6)&&v(n+90+t.range(-3,3),r+S-10.2),t.chance(.6)&&v(n+10.2,r+88+t.range(-3,3)),t.chance(.6)&&v(n+S-10.2,
r+32+t.range(-3,3)),t.chance(.6)){const I=t.int(0,3),D=t.range(32,52);I===0?G(n+D,r+10.4,!0,1):I===1?G(n+D,r+S-10.4,!0,-1):I===2?G(n+10.4,r+D,!1,1):G(n+S-10.4,r+D,!1,-1)}
t.chance(.7)&&Z(n+13+t.range(0,3),r+10.2),t.chance(.4)&&Z(n+S-13-t.range(0,3),r+S-10.2),t.chance(.5)?Q(n+104+t.range(-4,4),r+10.4):t.chance(.5)&&Q(n+10.4,r+104+t.range(-4,
4));for(const I of[34,56,78])t.chance(.55)&&L(n+9.2,r+I+t.range(-1.5,1.5)),t.chance(.55)&&L(n+S-9.2,r+I+t.range(-1.5,1.5));const y=(M*3+b*5)%9;y===3?O(n+P+26,r+10.4,!0,1)
:y===5?O(n+10.4,r+P+26,!1,1):y===7&&O(n+P-26,r+S-10.4,!0,-1),t.chance(.25)&&A(n+t.range(16,104),r+(t.chance(.5)?9:S-9));const B=t.range(36,84);if(t.chance(.65)){const I=t.int(
0,3),D=-.14;I===0?(T(n+B,r+10.6,Math.PI/2+D,!1),t.chance(.5)&&T(n+B+.7,r+10.6,Math.PI/2-D,!1),t.chance(.35)&&T(n+B+1.9,r+10.9,Math.PI/2+.3,!0)):I===1?(T(n+B,r+S-10.6,Math.PI/2+D,
!1),t.chance(.35)&&T(n+B+1.6,r+S-10.9,Math.PI/2-.3,!0)):I===2?(T(n+10.6,r+B,D,!1),t.chance(.5)&&T(n+10.6,r+B+.7,-D,!1)):T(n+S-10.6,r+B,D,!0)}t.chance(.45)&&q(n+12.2,r+S-12.2,
t.chance(.5)?0:Math.PI/2);const R=this.quality==="high"?4:2;for(let I=0;I<R;I++){const D=t.chance(.7),E=(D?8.8:7.2)+t.range(0,.9),V=t.range(14,106),H=t.int(0,3);H===0?F(n+V,
r+E,D):H===1?F(n+V,r+S-E,D):F(H===2?n+E:n+S-E,r+V,D)}}for(let M=0;M<nt;M++)for(let b=0;b<nt;b++){const n=ot(M),r=ot(b),P=Y+1.1;it(n+P,r+P,0),(M+b)%2===0?(ut(n-P,r+P,0),ut(
n+P,r-P,Math.PI/2)):(ut(n-P,r-P,0),at(n-P,r+P,Math.PI/2),at(n+P,r-P,-Math.PI/2))}{const M=4*S-U,b=1*S-U;for(const[n,r]of[[-1,-1],[1,-1],[-1,1],[1,1]])A(M+S/2+n*(S/2-6.4),
b+S/2+r*(S/2-6.4))}for(let M=0;M<36;M++){const b=-N+14+M*((N*2-28)/35);if(j.push([b,N+10,0]),j.push([b,-N-10,1]),M<30){const n=-N+14+M*((N*2-28)/29);j.push([N+10,n,2]),j.push(
[-N-10,n,3])}}for(const[M,b]of j){const n=t.range(6.5,9.8);this.palmPartsSplit(a,c,M,b,.14,n)}const lt=[[s,"streetMetal"],[i,"streetLamps"],[a,"treeTrunks"],[c,"palmFronds"],
[d,"treeLeaves"],[p,"streetWood"],[u,"hydrants"],[l,"streetDark"],[o,"shelterGlass"],[h,"cones"],[m,"leaves"],[f,"stopSigns"],[w,"streetSigns"],[k,"onewaySigns"]];for(const[M,
b]of lt){const n=ct(M,b);n&&(n.isPickable=!1,n.freezeWorldMatrix())}},buildPuddles(){const t=this.scene,e=dt(8801),s=new W("puddle",t);s.diffuseTexture=zt(t),s.diffuseColor=new C(
.17,.19,.24),s.specularColor=new C(.78,.84,1),s.specularPower=300,s.alpha=.5,s.useAlphaFromDiffuseTexture=!0,s.backFaceCulling=!1,s.disableDepthWrite=!0,s.emissiveColor=new C(
.01,.012,.02),this.puddleMat=s,this.roadCube&&(s.reflectionTexture=this.roadCube);const i=[],a=this.quality==="high"?64:32,c=(o,h,m,f)=>{const w=g.CreateGround("puddle",{
width:1,height:1},t);w.position.set(o,f,h),w.rotation.y=e.range(0,6.28),w.scaling.set(m*e.range(.8,1.5),1,m*e.range(.55,1)),w.material=s,w.isPickable=!1,i.push(w)},d=Math.ceil(
a/(st*st));for(let o=0;o<st;o++)for(let h=0;h<st;h++){const m=o*S-U,f=h*S-U;for(let w=0;w<d;w++){const k=e.int(0,3),x=e.range(16,104),v=Y-e.range(.9,3.4),G=e.range(2.6,5.2)
;k===0?c(m+x,f+v,G,.043):k===1?c(m+x,f+S-v,G,.043):c(k===2?m+v:m+S-v,f+x,G,.043)}}const p=4*S-U,u=1*S-U;for(let o=0;o<6;o++)c(p+e.range(22,98),u+e.range(22,98),e.range(3,
6),.155);const l=ct(i,"puddles");l&&(l.isPickable=!1,l.freezeWorldMatrix())},buildTrafficLights(){const t=this.scene,e=[];for(let i=0;i<nt;i++)for(let a=0;a<nt;a++){const c=ot(
i),d=ot(a),p=(f,w)=>{const k=g.CreateCylinder("tlPole",{diameter:.16,height:5.2,tessellation:6},t);k.position.set(f,2.6,w),k.material=this.metalMat,k.isPickable=!1,e.push(
k);const x=g.CreateBox("tlBox",{width:.42,height:1.1,depth:.42},t);x.position.set(f,5.4,w),x.material=this.metalMat,x.isPickable=!1,e.push(x)},u=(f,w)=>{const k=g.CreateSphere(
"tlBulb",{diameter:.34,segments:6},t);return k.position.set(f,5.4,w),k.material=this.matsGreen,k.isPickable=!1,k},l=c+Y+1.3,o=d+Y+1.3;p(l,o);const h=u(l-.24,o);p(c-Y-1.3,
d-Y-1.3);const m=u(c-Y-1.3,d-Y-1.3+.24);this.lights.push({ix:i,iz:a,ns:h,ew:m}),this.lightPhase.push((i*7+a*3)%16)}const s=ct(e,"tlPoles");s&&s.freezeWorldMatrix()},update(
t,e){this.lightTick+=t;for(let h=0;h<this.lights.length;h++){const m=this.lightPhase[h]%16;this.lightPhase[h]=(this.lightPhase[h]+t)%16;const f=this.lightPhase[h],w=f<7||f>=9,
k=f===7||f===8,x=f===15,v=this.lights[h];v.ns.material=k?this.matsYellow:w?this.matsGreen:this.matsRed,v.ew.material=x?this.matsYellow:!w&&!k?this.matsGreen:this.matsRed}
const s=1+Math.sin(this.lightTick*37)*.03;for(const h of this.neonMats){const m=(.35+e*1.5)*(.9+.1*Math.sin(this.lightTick*13+h.phase))*s;h.mat.emissiveColor.set(m,m,m)}const i=.05+e*1.35;
for(const h of this.facadeMats)h.emissiveColor.set(i,i,i);const a=.05+e*.95;this.shopLitMat.emissiveColor.set(.35+.95*a,.28+.72*a,.18+.42*a),this.shopDarkMat.emissiveColor.set(
.08+.16*e,.1+.2*e,.14+.28*e),this.lampMat.emissiveColor.set(2*(.3+e),1.5*(.3+e),.85*(.3+e));const c=this.scene.activeCamera,d=c?c.position.x:this.spawn.x,p=c?c.position.z:this.spawn.z,
u=c?c.position.y:4,l=this.weather.update(t,e,d,p,u);this.rain=l,Ut(l);const o=l;if(this.asphaltMat.specularPower=72+84*o,this.asphaltMat.diffuseColor.set(1.5-.4*o,1.5-.38*o,
1.55-.36*o),this.junctionMat.specularPower=84+72*o,this.junctionMat.diffuseColor.set(1.5-.4*o,1.5-.38*o,1.55-.36*o),this.sidewalkMat.specularPower=56+70*o,this.sidewalkMat.diffuseColor.set(
1-.18*o,1-.17*o,1-.15*o),this.groundMat.specularPower=70+60*o,this.roadCube&&(this.roadCube.level=.3+.5*o),this.puddleMat&&(this.puddleMat.alpha=.1+.55*o+e*.08,this.puddleMat.specularPower=220+100*o,
this.puddleMat.diffuseColor.set(.17,.19,.24)),this.poolMat){const h=(.06+e*.94)*(1+o*.35);this.poolMat.emissiveColor.set(.62*h,.47*h,.27*h)}}};
export{xt,Dt,Yt,ct,Lt,__worldExtra0}
;
