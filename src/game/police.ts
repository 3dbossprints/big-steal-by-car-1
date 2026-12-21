// @ts-nocheck
// Note: this file is the same code as the readable source, compacted to a single-statement-per-line form for transfer.
export type GamePoliceShape = Record<string, any>;
import{Color3 as k,DynamicTexture as W,Mesh as T,MeshBuilder as w,StandardMaterial as y,TransformNode as P,Vector3 as A}from"./needle";import{BOUND as D,NODES as H,
P as Z,ROAD_HALF as E,clamp as B,nodePos as v}from"./constants";import{aiDriveTo as I}from"./traffic";function U(t,i){for(let a=0;a<H;a++){const c=v(a);if(Math.abs(t-c)<=E-.6||Math.abs(
i-c)<=E-.6)return!0}return!1}function N(t){return B(Math.round((t+360)/Z),0,H-1)}function G(t,i,a,c){let e=null,d=1/0;for(let o=0;o<H;o++){const l=(v(o)-t)*i;l>=a&&l<=c&&l<d&&(
e=o,d=l)}return e===null?-1:e}const _={mkSpikeMats(){if(this.spikeMat)return;const t=this.scene,i=new y("spikeRubber",t);i.diffuseColor=new k(.035,.035,.04),i.specularColor=new k(
.08,.08,.09),i.specularPower=24,this.spikeMat=i;const a=new y("spikeWarn",t);a.diffuseColor=new k(.22,.1,.02),a.emissiveColor=new k(1.6,.62,.1),a.disableLighting=!0,this.spikeWarnMat=a;
const c=new y("spikeSteel",t);c.diffuseColor=new k(.5,.52,.58),c.specularColor=new k(1,1,1),c.specularPower=160,this.spikeMetalMat=c;const e=new y("rbCone",t);e.diffuseColor=new k(
.9,.36,.06),e.emissiveColor=new k(.28,.09,0),e.specularColor=new k(.2,.15,.1),this.rbConeMat=e},dropSpike(t,i,a){this.mkSpikeMats();const c=this.scene,e=new P("spikeStrip",
c);e.position.set(t,.056,i),e.rotation.y=a;const d=[],o=w.CreateBox("spikeBody",{width:4.4,height:.05,depth:.56},c);o.material=this.spikeMat,o.isPickable=!1,d.push(o);for(
const h of[-1,1]){const p=w.CreateBox("spikeCap",{width:.34,height:.075,depth:.6},c);p.position.x=h*2.08,p.material=this.spikeWarnMat,p.isPickable=!1,d.push(p)}const l=T.MergeMeshes(
d,!0,!0,void 0,!1,!0);l&&(l.parent=e,l.isPickable=!1);const n=[];for(let h=0;h<9;h++){const p=w.CreateCylinder("spikeTip",{diameterTop:.012,diameterBottom:.05,height:.15,
tessellation:5},c);p.position.set(-1.86+h*.465,.1,0),p.material=this.spikeMetalMat,p.isPickable=!1,n.push(p)}const s=T.MergeMeshes(n,!0,!0,void 0,!1,!0);s&&(s.parent=e,s.isPickable=!1,
this.shadowGen?.addShadowCaster(s,!1));const u={root:e,x:t,z:i,yaw:a,ttl:38,max:38,hits:new Set};this.spikes||(this.spikes=[]),this.spikes.push(u)},punctureCar(t,i){const a=t;
typeof a.punctureTyres=="function"?a.punctureTyres(i):a.flatTyres=Math.min(4,(a.flatTyres??0)+i)},updateSpikes(t){const i=this.spikes??(this.spikes=[]),a=this.px(),c=this.pz(
);this.spikeCd=(this.spikeCd??0)-t;const e=this.carObj;if(this.wanted>=2&&e&&e.speed>8&&i.length<4&&this.spikeCd<=0){let d=null;for(const o of this.cars){if(o.role!=="police"||o.wrecked)
continue;const l=Math.hypot(o.x-a,o.z-c);if(l>24&&l<150){d=o;break}}if(d){const o=Math.max(1,e.speed),l=e.vx/o,n=e.vz/o,s=58+this.rng.next()*40,u=a+l*s+(this.rng.next()-.5)
*5,h=c+n*s+(this.rng.next()-.5)*5,p=Math.atan2(e.vx,e.vz);U(u,h)&&!this.world.blocked(u,h,1.5)&&!i.some(f=>Math.hypot(f.x-u,f.z-h)<30)&&!this.cars.some(f=>Math.hypot(f.x-u,
f.z-h)<8)?(this.dropSpike(u,h,p),this.spikeCd=13-this.wanted,(!this.spikeToastT||this.time-this.spikeToastT>20)&&(this.spikeToastT=this.time,this.toast("Spike strip deployed ahead!",
"bad"))):this.spikeCd=1.2}else this.spikeCd=1.5}for(let d=i.length-1;d>=0;d--){const o=i[d];if(o.ttl-=t,o.ttl<=0){o.root.dispose(!1,!0),i.splice(d,1);continue}o.ttl<3&&o.root.scaling.set(
1,Math.max(.04,o.ttl/3),1);const l=Math.sin(o.yaw),n=Math.cos(o.yaw);for(const s of this.cars){if(s.wrecked||s.role==="police"||s.speed<3||o.hits.has(s.id))continue;const u=s.x-o.x,
h=s.z-o.z;if(Math.abs(u)>7||Math.abs(h)>7)continue;const p=u*l+h*n,C=u*n-h*l;if(!(Math.abs(p)>1.25||Math.abs(C)>2.45)){if(o.hits.add(s.id),this.punctureCar(s,2),this.fx){
const f=Math.sin(s.yaw),M=Math.cos(s.yaw);this.fx.sparkSpray(new A(s.x+f*1.2,.3,s.z+M*1.2),-f*.7,.35,-M*.7,7)}s.isPlayer&&(this.audio.crash(4),this.camShake=Math.max(this.camShake??0,
.55),this.toast("Tyres spiked! Grip is gone \u2014 slow down or swap cars.","bad"))}}}},disposeRoadblock(t){for(const i of t.cars)this.cars.indexOf(i)>=0&&this.removeCar(
i);t.cars=[],t.cones&&(t.cones.dispose(!1,!0),t.cones=null)},updateRoadblocks(t){const i=this.roadblocks??(this.roadblocks=[]),a=this.px(),c=this.pz();this.rbCd=(this.rbCd??0)
-t;for(let b=i.length-1;b>=0;b--){const r=i[b];Math.hypot(r.x-a,r.z-c)>230&&(this.disposeRoadblock(r),i.splice(b,1))}const e=this.carObj;if(this.wanted<3||!e||e.speed<6||i.length>=2||this.rbCd>0)
return;if(this.cars.filter(b=>b.role==="police").length>11){this.rbCd=3;return}const o=Math.abs(e.vz)>=Math.abs(e.vx);let l=0,n=0,s=0;if(o){const b=N(e.x),r=e.vz>=0?1:-1,
m=G(e.z,r,95,170);if(m<0){this.rbCd=1.5;return}l=v(b),n=v(m)-r*11,s=0}else{const b=N(e.z),r=e.vx>=0?1:-1,m=G(e.x,r,95,170);if(m<0){this.rbCd=1.5;return}n=v(b),l=v(m)-r*11,
s=1}if(Math.abs(l)>D-20||Math.abs(n)>D-20){this.rbCd=2;return}const u=o?[[l-4.6,n,Math.PI/2-.22],[l+4.6,n,-Math.PI/2+.22]]:[[l,n-4.6,.22],[l,n+4.6,Math.PI-.22]];for(const[b,
r]of u)if(this.world.blocked(b,r,1.3)||this.cars.some(m=>Math.hypot(m.x-b,m.z-r)<7)){this.rbCd=1.5;return}const h=[];for(const[b,r,m]of u){const x=this.carFactory.create(
"police","#141a2e","police");x.occupied=!0,x.ai="police",x.health=x.maxHealth=140+this.wanted*12,x.place(b,r,m),x.aiSpeed=24;const g=x;g.rbHome={x:b,z:r,yaw:m},g.tacRole="block",
g.copDropped=!1,this.cars.push(x),h.push(x)}this.mkSpikeMats();const p=this.scene,C=new P("rbCones",p);C.position.set(l,.14,n),C.rotation.y=s?Math.PI/2:0;const f=[];for(const b of[-2.6,
0,2.6]){const r=w.CreateCylinder("rbCone",{diameterTop:.05,diameterBottom:.36,height:.62,tessellation:8},p);r.position.set(b,.31,-1.9),r.material=this.rbConeMat,r.isPickable=!1,
f.push(r)}const M=T.MergeMeshes(f,!0,!0,void 0,!1,!0);M&&(M.parent=C,M.isPickable=!1),i.push({cars:h,cones:C,x:l,z:n,at:this.time}),this.rbCd=26,this.toast("Roadblock ahead! Cops are boxing you in.",
"bad")},ensureHeli(){if(this.heli)return this.heli;const t=this.scene;if(!this.heliMats){const r=new y("heliHull",t);r.diffuseColor=new k(.05,.07,.12),r.specularColor=new k(
.5,.55,.6),r.specularPower=120;const m=new y("heliWhite",t);m.diffuseColor=new k(.82,.85,.9),m.specularColor=new k(.6,.6,.65),m.specularPower=90;const x=new y("heliGlass",
t);x.diffuseColor=new k(.01,.015,.03),x.specularColor=new k(.9,.95,1),x.specularPower=260;const g=new y("heliDark",t);g.diffuseColor=new k(.02,.02,.025);const z=new y("heliRed",
t);z.disableLighting=!0,z.emissiveColor=new k(4,.3,.2);const S=new y("heliBlue",t);S.disableLighting=!0,S.emissiveColor=new k(.2,.4,4);const R={hull:r,white:m,glass:x,dark:g,
red:z,blue:S};this.heliMats=R}const i=this.heliMats,a=new P("policeHeli",t),c=[],e=(r,m,x=0,g=0,z=0,S=0,R=0,O=0,j=1,F=1,L=1)=>{r.position.set(x,g,z),r.rotation.set(S,R,O)
,r.scaling.set(j,F,L),r.material=m,r.isPickable=!1,c.push(r)};e(w.CreateSphere("hCabin",{diameter:2.1,segments:10},t),i.hull,0,0,.5,0,0,0,.95,.9,1.55),e(w.CreateSphere("hNose",
{diameter:1.5,segments:8},t),i.hull,0,-.05,1.75,0,0,0,.9,.72,1.15),e(w.CreateSphere("hGlass",{diameter:1.6,segments:8},t),i.glass,0,.12,1.55,0,0,0,.92,.72,1),e(w.CreateBox(
"hCowl",{width:1.25,height:.75,depth:1.5},t),i.hull,0,.42,-1.05),e(w.CreateBox("hBoom",{width:.32,height:.34,depth:4.6},t),i.hull,0,.38,-3.9),e(w.CreateBox("hFin",{width:.08,
height:1.25,depth:.75},t),i.white,0,.95,-6.05),e(w.CreateBox("hTailRotor",{width:.06,height:1.05,depth:.14},t),i.dark,.16,.95,-6.1),e(w.CreateBox("hStripe",{width:2.01,height:.28,
depth:1.2},t),i.white,0,-.12,.55),e(w.CreateCylinder("hMast",{diameter:.2,height:.5,tessellation:8},t),i.dark,0,1.05,-.75);for(const r of[-1,1]){e(w.CreateBox("hSkid",{width:.07,
height:.07,depth:3.1},t),i.dark,r*.85,-1.05,.3);for(const m of[-.8,.9])e(w.CreateBox("hStrut",{width:.06,height:.62,depth:.06},t),i.dark,r*.72,-.76,.35+m,0,0,r*.28)}const d=T.MergeMeshes(
c,!0,!0,void 0,!1,!0);d&&(d.parent=a,d.isPickable=!1);const o=new P("heliRotor",t);o.parent=a,o.position.set(0,1.36,-.75);const l=w.CreateBox("rotorBlade",{width:11,height:.03,
depth:.34},t);l.parent=o,l.material=i.dark,l.isPickable=!1;const n=w.CreateBox("rotorBlade",{width:9.6,height:.03,depth:.34},t);n.parent=o,n.rotation.y=Math.PI/2,n.material=i.dark,
n.isPickable=!1;const s=w.CreateSphere("heliNavRed",{diameter:.24,segments:6},t);s.parent=a,s.position.set(-1.12,.1,.4),s.material=i.red,s.isPickable=!1;const u=w.CreateSphere(
"heliNavBlue",{diameter:.24,segments:6},t);u.parent=a,u.position.set(1.12,.1,.4),u.material=i.blue,u.isPickable=!1;const h=new W("heliSpotTex",{width:128,height:128},t,!1)
,p=h.getContext(),C=p.createRadialGradient(64,64,4,64,64,64);C.addColorStop(0,"rgba(225,240,255,0.85)"),C.addColorStop(.45,"rgba(180,215,255,0.38)"),C.addColorStop(1,"rgba(140,190,255,0)")
,p.clearRect(0,0,128,128),p.fillStyle=C,p.fillRect(0,0,128,128),h.update(!1),h.wrapU=0,h.wrapV=0,h.hasAlpha=!0;const f=new y("heliSpotMat",t);f.disableLighting=!0,f.emissiveTexture=h,
f.emissiveColor=new k(.55,.72,1),f.diffuseColor=new k(0,0,0),f.specularColor=new k(0,0,0),f.alphaMode=1,f.backFaceCulling=!1,f.disableDepthWrite=!0;const M=w.CreateGround(
"heliSpot",{width:1,height:1},t);M.material=f,M.isPickable=!1,M.setEnabled(!1),a.setEnabled(!1);const b={active:!1,root:a,rotor:o,spot:M,angle:0};return this.heli=b,b},updateHeli(
t){const i=this.px(),a=this.pz(),c=this.time;if(this.wanted>=4){const e=this.ensureHeli();e.active||(e.active=!0,e.angle=Math.atan2(a-0,i-0),e.root.setEnabled(!0),e.spot.setEnabled(
!0),this.toast("Police helicopter inbound!","bad")),e.angle+=t*.42;const d=36,o=i+Math.cos(e.angle)*d,l=a+Math.sin(e.angle)*d,n=56+Math.sin(c*.6)*2.5;e.root.position.set(
o,n,l),e.root.rotation.y=Math.atan2(i-o,a-l),e.root.rotation.z=-.12,e.rotor.rotation.y+=t*42;const s=c*3.2%1<.5;this.heliMats.red.emissiveColor.set(s?5:.25,s?.35:.02,s?.25:.02)
,this.heliMats.blue.emissiveColor.set(.25,s?.45:.03,s?5:.25);const u=this.world.groundY(i,a),h=11+Math.sin(c*2.2)*.8;e.spot.position.set(i,u+.07,a),e.spot.scaling.set(h,1,
h)}else if(this.heli&&this.heli.active){const e=this.heli;e.active=!1,e.root.setEnabled(!1),e.spot.setEnabled(!1)}},clearPoliceTactics(){if(this.spikes){for(const t of this.spikes)
t.root.dispose(!1,!0);this.spikes.length=0}if(this.roadblocks){for(const t of this.roadblocks)this.disposeRoadblock(t);this.roadblocks.length=0}if(this.heli){const t=this.heli;
t.active=!1,t.root.setEnabled(!1),t.spot.setEnabled(!1)}this.camShake=0,this.spikeCd=2,this.rbCd=4,this.copDropCd=1,this.ramCd=0,this.pursuitCops=0,this.tyreFlats=0},updatePoliceTactics(
t){if(!this.ready||!this.world)return;const i=this.spikes&&this.spikes.length>0||this.roadblocks&&this.roadblocks.length>0||this.heli&&this.heli.active;if(this.wanted===0)
{i&&this.clearPoliceTactics();return}const a=this.px(),c=this.pz(),e=this.carObj,d=this.cars.filter(n=>n.role==="police"&&!n.wrecked);if(!this.tacT||this.time-this.tacT>2.2)
{this.tacT=this.time;const n=d.slice().sort((h,p)=>Math.hypot(h.x-a,h.z-c)-Math.hypot(p.x-a,p.z-c));let s=0,u=0;for(let h=0;h<n.length;h++){const p=n[h];if(p.rbHome){p.tacRole="block";
continue}this.wanted>=2&&e&&h===s&&s<1?(p.tacRole="block",s++):this.wanted>=2&&u<2?(p.tacRole="ram",u++):p.tacRole="chase"}}if(this.pursuitCops=d.length,this.updateSpikes(
t),this.updateRoadblocks(t),this.updateHeli(t),this.copDropCd=(this.copDropCd??0)-t,this.wanted>=2&&this.copDropCd<=0){const n=this.footCops.filter(s=>s.active&&!s.dead).length;
if(n<5)for(const s of d){const u=s;if(u.copDropped)continue;const h=Math.hypot(s.x-a,s.z-c);if(h>26||h<3||!s.wrecked&&s.speed>7)continue;const p=Math.cos(s.yaw),C=-Math.sin(
s.yaw);let f=s.x+p*(s.spec.width/2+.9),M=s.z+C*(s.spec.width/2+.9);const b=this.world.collideCircle(f,M,.4);f=b.x,M=b.z,u.copDropped=!0;const r=Math.min(this.wanted>=4?2:1,
5-n);for(let m=0;m<r;m++){const x=m===1?-p*(s.spec.width+1.8):0,g=m===1?-C*(s.spec.width+1.8):0,z=this.world.collideCircle(f+x,M+g,.4),S=this.peds.spawnHostile("cop",z.x,
z.z,this.wanted>=3);this.footCops.push(S)}this.copDropCd=2.2;break}}if(this.ramCd=(this.ramCd??0)-t,e&&this.ramCd<=0)for(const n of d){if(Math.hypot(n.x-e.x,n.z-e.z)>5.5)
continue;const s=Math.hypot(n.vx-e.vx,n.vz-e.vz);if(s>9){this.camShake=Math.max(this.camShake??0,Math.min(1,s/22)),this.ramCd=.8;break}}const o=this.fx?.counts.explosions??0;
if(this.prevExpl===void 0&&(this.prevExpl=o),o>this.prevExpl){this.prevExpl=o;let n=999;for(const s of this.cars)s.wrecked&&s.wreckT<.6&&(n=Math.min(n,Math.hypot(s.x-a,s.z-c)
));n<40&&(this.camShake=Math.max(this.camShake??0,Math.min(1,1.1-n/40)))}let l=0;for(const n of this.cars)l+=n.flatTyres??0;this.tyreFlats=l},roadblockHold(t){const i=t.rbHome;
if(!i||Math.hypot(this.px()-i.x,this.pz()-i.z)<34)return null;let c=B((i.yaw-t.yaw)*-1.6,-1,1);return Math.abs(i.yaw-t.yaw)>.6&&(c=Math.sign(i.yaw-t.yaw)),{throttle:t.vf>.5?-1:0,
steer:Math.abs(t.vf)>1.5?c*.4:0,handbrake:Math.abs(t.vf)<2.5}},policeTacticInput(t,i){const a=this.carObj;if(!a||this.wanted<2||a.wrecked)return null;const c=t.tacRole,e=t.x-a.x,
d=t.z-a.z,o=Math.hypot(e,d);if(o>42)return null;const l=Math.sin(a.yaw),n=Math.cos(a.yaw),s=Math.cos(a.yaw),u=-Math.sin(a.yaw),h=e*l+d*n,p=e*s+d*u,C=a.speed;if(c==="block"&&C>5)
{if(h>5&&h<16&&Math.abs(p)<2.6){const m=B(-p*.3,-.45,.45);return{throttle:t.vf>4.5?-1:.2,steer:m,handbrake:t.vf>7}}const f=a.x+a.vx*.55+l*11,M=a.z+a.vz*.55+n*11,b=28+this.wanted*1.8,
r=I(t,f,M,Math.min(b,C+11),!1,2.6);return o>10,r}if(c==="ram"&&o<36){const f=a.x+a.vx*.2,M=a.z+a.vz*.2,b=30+this.wanted*1.8,r=I(t,f,M,Math.min(b,C+16),!1,2.8);return{throttle:Math.max(
.35,r.throttle),steer:r.steer,handbrake:!1}}return null}};export{_ as GamePolice};
