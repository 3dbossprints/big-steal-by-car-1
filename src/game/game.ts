// @ts-nocheck
// Note: same code as the readable source, compacted to single statements for transfer.
import{Color3 as c,Color4 as A,DefaultRenderingPipeline as O,Engine as L,
FreeCamera as N,GlowLayer as I,ImageProcessingConfiguration as k,Mesh as R,MeshBuilder as f,PhysicsShapeType as z,Scene as W,ShadowGenerator as _,StandardMaterial as g,TransformNode as U,
Vector3 as v}from"./needle";import{HALF as B,P as D,START_HOUR as Y,clamp as j,wrapAngle as K}from"./constants";import{CarFactory as V}from"./car";import{Player as $,PedSystem as J,
HumanFactory as Q}from"./actors";import{WEAPONS as x,WEAPON_ORDER as F,freshArsenal as Z}from"./weapons";import{CombatFx as X}from"./combat";import{Hud2d as q}from"./hud2d";
import{createNeonTexture as ee}from"./textures";import{Environment as te}from"./env";import{Input as se}from"./input";import{Minimap as ie}from"./minimap";import{MissionSystem as ae}
from"./missions";import{Physics as ne}from"./physics";import{GameAudio as re}from"./audio";import{makeRng as H}from"./rng";import{loadSave as oe}from"./save";import{DEFAULT_SETTINGS as he,
DEFAULT_STATS as le}from"./types";import{World as ce}from"./world";import{GameExtras as pe}from"./gameExtras";import{GameExtras2 as me}from"./gameExtras2";import{GameExtras3 as de}
from"./gameExtras3";import{GamePolice as ue}from"./police";const nt=["sedan","sedan","sedan","taxi","van","sports","sedan","taxi","sports","van","gt","taxi"];class fe{constructor(
e,s,i){this.canvas=e;this.cb=i;this.engine=new L(e,s),this.engine.setHardwareScalingLevel(1/Math.min(1.5,window.devicePixelRatio||1)),this.scene=new W(this.engine),this.camera=new N(
"camera",new v(0,40,-150),this.scene),this.camera.minZ=.25,this.camera.maxZ=2800,this.camera.fov=.92,this.scene.activeCamera=this.camera,this.input=new se(e),this.input.onEscape=(
)=>{this.screen==="playing"?this.cb.onPause():(this.screen==="paused"||this.screen==="jobs"||this.screen==="controls")&&this.cb.onEscapeBack()},this.input.onLockLost=()=>{
this.screen==="playing"&&document.hasFocus()&&this.cb.onPause()},e.addEventListener("click",()=>{this.screen==="playing"&&!this.input.locked&&this.input.requestLock()}),window.addEventListener(
"beforeunload",this.beforeUnload),window.__GVH__=this,window.__BSC__=this,this.engine.runRenderLoop(()=>this.frame()),this.init(s)}canvas;cb;engine;scene;camera;input;env;
world;carFactory;player;humans;peds;missions;physics=new ne;audio=new re;shadowGen=null;glow=null;pipeline=null;rng=H(1337);minimap=null;cars=[];carObj=null;props=[];screen="title";
loading=!0;loadProgress=0;ready=!1;clock=Y;money=500;stats={...le};settings={...he};wanted=0;heat=0;heatTimer=0;health=100;time=0;realTime=0;toasts=[];toastId=1;result=null;
resultUntil=0;prompt="";nearCar=null;arsenal=Z();weapon="pistol";reloadT=0;fireCd=0;aiming=!1;recoil=0;armour=0;hitT=0;hitKill=!1;hurtFlash=0;hurtDir=null;fx=null;hud2d=null;
hud2dCanvas=null;footCops=[];footCopCd=0;hitTargetPeds=new Set;pickups=[];cashDrops=[];storePos={x:9.6,z:28};lastGunWanted=-20;dryClickT=0;hasSave=!1;savedMoney=0;saveNote="";
saveTimer=0;copSpawnCd=0;bustT=0;downTimer=0;downReason="busted";hpHurtCd=0;pedHitCd=0;crashCd=0;hornCd=0;recycleT=0;newWantedNotice=0;wasLocked=!1;camYaw=0;camPitch=.24;
camOrbit=0;camOrbitT=0;camPos=new v(0,12,-14);camTarget=new v(0,1.6,0);camFov=.92;attractT=0;hudTimer=0;hudDirty=!0;lastT=0;beforeUnload=()=>{(this.screen==="playing"||this.screen==="paused")
&&this.saveNow(!1)};async init(e){const s=async t=>{this.loadProgress=t,this.pushHud(!0),await new Promise(r=>setTimeout(r,16))},i=oe();if(i&&(this.hasSave=!0,this.savedMoney=i.money,
this.money=i.money,this.stats=i.stats,this.settings=i.settings,this.clock=i.clock),this.audio.soundOn=this.settings.audio,this.audio.musicOn=this.settings.music,await s(.08)
,this.env=new te(this.scene,null),this.shadowGen=new _(e==="high"?2048:1024,this.env.sun),this.shadowGen.usePercentageCloserFiltering=!0,this.shadowGen.filteringQuality=_.QUALITY_MEDIUM,
this.shadowGen.bias=.0015,this.shadowGen.normalBias=.02,this.shadowGen.setDarkness(.35),e==="high"){try{this.glow=new I("glow",this.scene,{blurKernelSize:40}),this.glow.intensity=.62}
catch{this.glow=null}try{const t=new O("bscPipe",!0,this.scene,[this.camera]);t.fxaaEnabled=!0,t.bloomEnabled=!1,t.imageProcessingEnabled=!0,t.imageProcessing.toneMappingEnabled=!0,
t.imageProcessing.toneMappingType=k.TONEMAPPING_ACES,t.imageProcessing.exposure=1.12,t.imageProcessing.contrast=1.14,t.imageProcessing.vignetteEnabled=!0,t.imageProcessing.vignetteWeight=1.35,
t.imageProcessing.vignetteStretch=.35,t.imageProcessing.vignetteColor=new A(.03,0,.08,1),t.imageProcessing.vignetteBlendMode=k.VIGNETTEMODE_MULTIPLY,this.pipeline=t}catch(
t){console.warn("[GVH] post pipeline unavailable",t),this.pipeline=null}}await s(.24),this.world=new ce(this.scene,e),this.carFactory=new V(this.scene,this.shadowGen),this.humans=new Q(
this.scene,this.shadowGen),this.env.onCubes=(t,r,n)=>{this.world.setReflection(t,r),this.carFactory.setReflection(n)},this.env.refreshNow(),await s(.5),await this.physics.init(
this.scene),await s(.62),this.player=new $(this.scene,this.humans),this.player.place(this.world.spawn.x,this.world.spawn.z,.6),this.peds=new J(this.scene,this.humans,this.physics,
this.world,e==="high"?44:24),this.missions=new ae(this),this.spawnStaticWorld(e),this.fx=new X(this.scene,e==="low"),this.fx.bloodEnabled=this.settings.blood,this.buildStore(
),this.spawnPickups();const a=document.getElementById("gvh-fx");a&&(this.hud2dCanvas=a,this.hud2d=new q(a)),await s(.82);const o=e==="high"?16:10,h=[...this.world.parking];
for(let t=h.length-1;t>0;t--){const r=Math.floor(this.rng.next()*(t+1));[h[t],h[r]]=[h[r],h[t]]}for(let t=0;t<o&&t<h.length;t++){const r=h[t],n=this.rng.pick(["sedan","sedan",
"sports","van","taxi","sedan"]),l=this.carFactory.create(n,void 0,"parked");l.place(r.x,r.z,r.yaw),this.cars.push(l)}const d=e==="high"?14:9;for(let t=0;t<d;t++)this.spawnTraffic(
40,190);await s(.94);const p=document.getElementById("bsc-minimap");p&&(this.minimap=new ie(p)),this.camYaw=.6,this.camPos.set(this.player.x-Math.sin(this.camYaw)*5.4,2.6,
this.player.z-Math.cos(this.camYaw)*5.4),this.camTarget.set(this.player.x,1.7,this.player.z),this.ready=!0,this.loading=!1,this.loadProgress=1,this.lastT=performance.now(
),this.pushHud(!0)}spawnStaticWorld(e){const s=this.scene,i=H(7171),a=new g("coneOrange",s);a.diffuseColor=new c(1,.42,.08),a.emissiveColor=new c(.1,.03,0);const o=new g(
"coneWhite",s);o.diffuseColor=new c(.92,.92,.95);const h=new g("binGreen",s);h.diffuseColor=new c(.1,.32,.24),h.specularColor=new c(.2,.25,.22);const d=()=>{const t=f.CreateCylinder(
"coneA",{diameterTop:.06,diameterBottom:.46,height:.74,tessellation:10},s);t.position.y=.39,t.material=a;const r=f.CreateCylinder("coneB",{diameterTop:.2,diameterBottom:.27,
height:.14,tessellation:10},s);r.position.y=.43,r.material=o;const n=f.CreateBox("coneC",{width:.56,height:.05,depth:.56},s);return n.position.y=.025,n.material=a,R.MergeMeshes(
[t,r,n],!0,!0,void 0,!1,!0)},p=e==="high"?34:16;for(let t=0;t<p;t++){const r=t%3!==0;let n,l=2.2,y=.45,w=.8;if(r)n=d(),n.name="cone"+t;else{const b=f.CreateCylinder("bin"+t,
{diameter:.72,height:1.05,tessellation:12},s);b.material=h,n=b,l=8,y=.5,w=1.05}let m=0,u=0;for(let b=0;b<30;b++){const E=i.int(0,5),G=i.int(0,5);if(E===1&&G===4)continue;
const C=E*D-B,P=G*D-B,T=i.int(0,3),S=i.range(18,102);if(T===0?(m=C+S,u=P+8+1.3):T===1?(m=C+S,u=P+112-1.3):T===2?(m=C+8+1.3,u=P+S):(m=C+112-1.3,u=P+S),Math.hypot(m-this.world.spawn.x,
u-this.world.spawn.z)>14)break}n.position.set(m,.14+w/2,u),n.rotation.y=i.range(0,6.28),n.isPickable=!1;let M=null;this.physics.ready&&(M=this.physics.addBox(s,n,l,r?z.BOX:z.CYLINDER,
.6,.25)),this.props.push({mesh:n,agg:M,home:n.position.clone(),vx:0,vy:0,vz:0,sx:0,sy:0,sz:0,hit:!1,hitT:-10,mass:l,radius:y})}}giveWeapon(e,s){const i=x[e],a=this.arsenal[e];
a.owned=!0,a.clip=i.clipSize,a.reserve=Math.max(a.reserve,Math.min(i.reserveMax,s??i.pickup)),e!=="fists"&&(this.weapon=e),this.reloadT=0,this.hudDirty=!0}selectWeapon(e)
{if(!this.arsenal[e].owned){this.toast(`${x[e].name} not owned`,"info");return}this.weapon!==e&&(this.weapon=e,this.reloadT=0,this.aiming=!1,this.audio.click(),this.hudDirty=!0)
}cycleWeapon(e){const s=F.filter(o=>this.arsenal[o].owned);if(s.length<2)return;const i=s.indexOf(this.weapon),a=s[(i+e+s.length)%s.length];this.selectWeapon(a)}startReload(
){const e=x[this.weapon];if(e.id==="fists")return;const s=this.arsenal[e.id];this.reloadT>0||s.clip>=e.clipSize||s.reserve<=0||(this.reloadT=e.reloadTime,this.audio.reload(
),this.hudDirty=!0)}damagePlayer(e,s,i){if(this.screen!=="playing")return;const a=Math.min(this.armour,e*.6);this.armour-=a;const o=e-a;this.health-=o,this.hurtFlash=1,this.hurtDir=K(
Math.atan2(s-this.px(),i-this.pz())-this.camYaw),this.hitT=Math.max(this.hitT,.1),this.hitKill=!1,this.hudDirty=!0,this.health<=0&&(this.health=0,this.wasted("You were shot down")
)}onCopShoot=e=>{if(this.screen!=="playing"||!this.fx)return;const s=this.px(),i=this.pz(),a=Math.hypot(s-e.x,i-e.z),o=Math.sin(e.yaw),h=Math.cos(e.yaw),d=new v(e.x+o*.55,
e.y+1.38,e.z+h*.55);this.fx.muzzleFlash(d,!1);let p=j(.32+this.wanted*.05-a*.006,.06,.62);this.player.crouched&&!this.carObj&&(p*=.45),this.carObj&&(p*=.5);const t=this.rng.chance(
p);let r=s,n=this.carObj?1.3:this.player.y+1.2,l=i;t||(r+=(this.rng.next()-.5)*3.4,n+=(this.rng.next()-.5)*1.2+.3,l+=(this.rng.next()-.5)*3.4),this.fx.tracer(d,new v(r,n,
l)),t&&(this.fx.sparkBurst(new v(r,n,l),3),this.fx.bloodBurst(new v(r,n,l),(s-e.x)/(a||1),(i-e.z)/(a||1),!1)),this.audio.shotFar(),this.carObj?t&&(this.damageCar(this.carObj,
5+this.wanted,"car"),this.damagePlayer(4+this.wanted,e.x,e.z)):t&&(this.damagePlayer(7+this.rng.next()*6+this.wanted*.8,e.x,e.z),this.audio.bulletHit()),this.peds.panic(s,
i,18)};onPedPunch=(e,s)=>{if(this.screen!=="playing"||this.carObj)return;const i=Math.hypot(e.x-this.player.x,e.z-this.player.z);if(i>2.9)return;this.audio.shot(3),this.damagePlayer(
s,e.x,e.z);const a=i||1;this.player.vx+=(this.player.x-e.x)/a*4,this.player.vz+=(this.player.z-e.z)/a*4};buyAtStore(){const e=F.filter(i=>i!=="fists"&&this.arsenal[i].owned)
;if(e.every(i=>{const a=x[i],o=this.arsenal[i];return o.clip>=a.clipSize&&o.reserve>=a.reserveMax}))if(this.armour<100){if(this.money<250){this.toast("Not enough cash for armour ($250)",
"bad"),this.audio.dry();return}this.money-=250,this.armour=100,this.audio.pickup(),this.toast("Body armour equipped","good")}else this.toast("You are fully stocked","info")
;else{if(this.money<120){this.toast("Not enough cash for ammo ($120)","bad"),this.audio.dry();return}this.money-=120;for(const i of e){const a=x[i],o=this.arsenal[i];o.clip=a.clipSize,
o.reserve=a.reserveMax}this.audio.reload(),this.audio.cash(),this.toast("Ammo refilled","good")}this.hudDirty=!0}buildStore(){const e=this.scene;let s=this.storePos.x,i=this.storePos.z;
for(let u=0;u<40&&this.world.blocked(s,i,.9);u++)i+=4;this.storePos={x:s,z:i};const a=new U("gunStore",e);a.position.set(s,this.world.groundY(s,i),i);const o=f.CreateBox(
"storeBody",{width:2.6,height:2.7,depth:1.9},e);o.position.y=1.35,o.parent=a,o.isPickable=!1;const h=new g("storeBodyMat",e);h.diffuseColor=new c(.06,.08,.14),h.specularColor=new c(
.3,.35,.4),o.material=h;const d=new g("storeRoofMat",e);d.diffuseColor=new c(.12,.1,.16),d.emissiveColor=new c(.02,.02,.03);const p=f.CreateBox("storeRoof",{width:3,height:.16,
depth:2.3},e);p.position.y=2.8,p.parent=a,p.material=d,p.isPickable=!1;const t=new g("storeSignMat",e),r=ee(e,"GUNS","#39d9ff",!1);t.diffuseTexture=r,t.emissiveTexture=r,
t.emissiveColor=new c(1,1,1),t.diffuseColor=new c(0,0,0),t.useAlphaFromDiffuseTexture=!0,t.backFaceCulling=!1;const n=f.CreatePlane("storeSign",{width:2.5,height:.78},e);
n.position.set(0,2.3,-.98),n.rotation.y=Math.PI,n.parent=a,n.material=t,n.isPickable=!1;const l=new g("storeBarMat",e);l.disableLighting=!0,l.emissiveColor=new c(.15,1.4,
2);const y=f.CreateBox("storeBar",{width:2.2,height:.07,depth:.05},e);y.position.set(0,1.85,-.99),y.parent=a,y.material=l,y.isPickable=!1;const w=new g("storeWinMat",e);w.diffuseColor=new c(
.03,.05,.08),w.emissiveColor=new c(.05,.2,.28),w.specularColor=new c(.8,.9,1),w.specularPower=180;const m=f.CreateBox("storeWin",{width:1.9,height:.9,depth:.05},e);m.position.set(
0,1.2,-.97),m.parent=a,m.material=w,m.isPickable=!1}frameCount=0;perfSim=0;perfRender=0;perfEnv=0;perfView=0;perfWorld=0;ambientAcc=0}Object.assign(fe.prototype,pe,me,de,
ue);export{fe as Game};
interface fe{[k:string]:any}
