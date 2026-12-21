// @ts-nocheck
// Note: this file is the same code as the readable source, compacted to a single-statement-per-line form for transfer.
export type GameExtrasShape = Record<string, any>;
import{Color3 as z,MeshBuilder as S,StandardMaterial as D,TransformNode as G,Vector3 as g}from"./needle";import{HALF as F,LANE as H,NODES as W,P as L,START_HOUR as Y,
clamp as O,nodePos as E}from"./constants";import{WEAPONS as A,WEAPON_ORDER as R,freshArsenal as $}from"./weapons";import{makeRng as K}from"./rng";import{placeTrafficCar as _}
from"./traffic";import{freshSave as U,loadSave as I}from"./save";import{DEFAULT_SETTINGS as q,DEFAULT_STATS as V}from"./types";const J=["sedan","sedan","sedan","taxi","van",
"sports","sedan","taxi","sports","van","gt","taxi"],ss={spawnPickups(){const t=this.scene,i=K(5150),s=["health","ammo","armour","health","ammo","armour","health","ammo","armour",
"health"],e=new D("pkHealth",t);e.diffuseColor=new z(.15,.75,.35),e.emissiveColor=new z(.08,.75,.32);const a=new D("pkCross",t);a.diffuseColor=new z(1,1,1),a.emissiveColor=new z(
.85,.95,.9);const o=new D("pkArmour",t);o.diffuseColor=new z(.16,.35,.8),o.emissiveColor=new z(.1,.35,1);const d=new D("pkAmmo",t);d.diffuseColor=new z(.35,.36,.22),d.emissiveColor=new z(
.12,.11,.04);const l=new D("pkBand",t);l.diffuseColor=new z(1,.8,.2),l.emissiveColor=new z(.9,.65,.1);for(const n of s){let r=0,m=0;for(let C=0;C<60;C++){const w=i.int(0,
5),N=i.int(0,5),k=w*L-F,P=N*L-F,h=i.int(0,3),c=i.range(24,96);if(h===0?(r=k+c,m=P+10):h===1?(r=k+c,m=P+110):h===2?(r=k+10,m=P+c):(r=k+110,m=P+c),!this.world.blocked(r,m,.8)
&&!(Math.hypot(r-this.storePos.x,m-this.storePos.z)<6)&&!this.pickups.some(x=>Math.hypot(x.x-r,x.z-m)<18))break}const f=new G("pickup_"+n,t);f.position.set(r,this.world.groundY(
r,m)+.55,m);const u=(C,w)=>{C.parent=f,C.material=w,C.isPickable=!1};n==="health"?(u(S.CreateBox("pkBox",{width:.46,height:.3,depth:.3},t),e),u(S.CreateBox("pkC1",{width:.3,
height:.09,depth:.32},t),a),u(S.CreateBox("pkC2",{width:.1,height:.26,depth:.32},t),a),f.getChildMeshes()[2].position.y=0):n==="armour"?(u(S.CreateBox("pkVest",{width:.5,
height:.5,depth:.2},t),o),u(S.CreateBox("pkStrap",{width:.54,height:.09,depth:.23},t),l)):(u(S.CreateBox("pkCrate",{width:.56,height:.34,depth:.36},t),d),u(S.CreateBox("pkBand",
{width:.58,height:.08,depth:.38},t),l)),this.pickups.push({kind:n,x:r,z:m,mesh:f,taken:!1,respawn:0,phase:i.range(0,6)})}},updatePickups(t){const i=this.px(),s=this.pz(),
e=!this.carObj;for(const a of this.pickups){if(a.phase+=t,a.taken){this.time>=a.respawn&&(a.taken=!1,a.mesh.setEnabled(!0));continue}if(a.mesh.position.y=this.world.groundY(
a.x,a.z)+.6+Math.sin(a.phase*2.2)*.08,a.mesh.rotation.y=a.phase*1.3,!!e&&!(Math.hypot(i-a.x,s-a.z)>1.8)){if(a.kind==="health"){if(this.health>=100)continue;this.health=Math.min(
100,this.health+40),this.toast("+40 health","good")}else if(a.kind==="armour"){if(this.armour>=100)continue;this.armour=Math.min(100,this.armour+50),this.toast("+50 armour",
"good")}else{let o=!1;for(const d of R){const l=A[d],n=this.arsenal[d];l.id==="fists"||!n.owned||n.reserve>=l.reserveMax&&n.clip>=l.clipSize||(n.clip=l.clipSize,n.reserve=Math.min(
l.reserveMax,n.reserve+l.pickup),o=!0)}if(!o)continue;this.toast("Ammo restocked","good")}a.taken=!0,a.respawn=this.time+45,a.mesh.setEnabled(!1),this.audio.pickup(),this.hudDirty=!0}
}},spawnCash(t,i,s){if(s<=0)return;const e=this.scene,a=new D("cashMat",e);a.diffuseColor=new z(.25,.65,.32),a.emissiveColor=new z(.08,.42,.16),a.specularColor=new z(.4,.6,
.45);const o=S.CreateBox("cashDrop",{width:.36,height:.12,depth:.22},e);o.material=a,o.position.set(t,this.world.groundY(t,i)+.3,i),o.isPickable=!1,this.cashDrops.push({x:t,
z:i,amount:Math.round(s),mesh:o,life:40})},updateCash(t){const i=!this.carObj;for(const s of[...this.cashDrops]){s.life-=t,s.mesh.rotation.y+=t*2.2,s.mesh.position.y=this.world.groundY(
s.x,s.z)+.3+Math.sin(s.life*3)*.05;const e=s.life<=0,a=i&&Math.hypot(this.player.x-s.x,this.player.z-s.z)<2;if(e||a){a&&(this.addMoney(s.amount),this.audio.cash(),this.toast(
`+$${s.amount}`,"cash"));const o=this.cashDrops.indexOf(s);o>=0&&this.cashDrops.splice(o,1),s.mesh.dispose()}}},onPedKilled(t,i,s){this.stats.kills++,this.hudDirty=!0,this.audio.splat(
),this.bloodDecalAt(t.x+i*.6,t.z+s*.6,t.faction==="civilian"?1.5:1.8),this.spawnCash(t.x,t.z,t.faction==="civilian"?t.cash:t.cash+20),t.faction==="civilian"?(this.toast("Civilian down \u2014 shots fired!",
"bad"),this.addWanted(1)):t.faction==="cop"&&this.addWanted(1)},bloodDecalAt(t,i,s){this.fx&&this.fx.bloodDecal(t,i,s,this.world.groundY(t,i))},tryShoot(){const t=A[this.weapon];
if(t.id==="fists")return;const i=this.arsenal[t.id];if(this.reloadT>0||this.fireCd>0)return;if(i.clip<=0){this.audio.dry(),this.fireCd=.25,i.reserve>0?this.startReload():this.toast(
"Out of ammo","bad");return}const s=!!this.carObj;if(s&&!t.driveBy){this.dryClickT<=0&&(this.dryClickT=1.5,this.toast("Switch to the pistol or SMG for drive-by shots","info")
);return}this.fireCd=1/t.fireRate,i.clip--;const e=this.px(),a=this.pz(),o=s?1.25:this.player.y+1.45,d=(this.aiming?t.aimSpread:t.spread)+(s?.03:0),l=this.camYaw+(this.rng.next(
)-.5)*2*d,n=O((s?.06:this.camPitch)+(this.rng.next()-.5)*2*d,-.6,.9);let r=Math.sin(l)*Math.cos(n),m=-Math.sin(n),f=Math.cos(l)*Math.cos(n),u=new g(e,o,a),C=new g(e+r*.85,
o-.2,a+f*.85);if(s&&this.carObj){const h=this.carObj;let c=null,x=30;for(const y of this.peds.peds){if(!y.active||y.dead)continue;const p=y.x-h.x,M=y.z-h.z,b=Math.hypot(p,
M);b>30||(p*Math.sin(this.camYaw)+M*Math.cos(this.camYaw))/(b||1)<.15&&!y.hostile||(y.hostile&&(x=Math.min(x+.01,x)),b<x&&(c=y,x=b))}if(c){const y=c.x+(this.rng.next()-.5)
*.6,p=c.y+1.1,M=c.z+(this.rng.next()-.5)*.6;u=new g(h.x,1.35,h.z);const b=new g(y-u.x,p-u.y,M-u.z),v=b.length()||1;r=b.x/v,m=b.y/v,f=b.z/v;const B=Math.cos(h.yaw),T=-Math.sin(
h.yaw),j=(y-h.x)*B+(M-h.z)*T>=0?1:-1;C=new g(h.x+B*j*.95+r*.4,1.3,h.z+T*j*.95+f*.4)}else u=new g(h.x,1.35,h.z),C=new g(h.x+r*1.2,1.25,h.z+f*1.2)}let w=new g(e+r*t.range,o+m*t.range,
a+f*t.range);const N=.55;let k=!1;for(let h=1.1;h<=t.range&&!k;h+=N){const c=u.x+r*h,x=u.y+m*h,y=u.z+f*h;if(x<.06){w=new g(c,.06,y),this.fx&&this.fx.sparkBurst(w,3),k=!0;
break}for(const p of this.peds.peds){if(!p.active||p.dead)continue;const M=p.x-c,b=p.z-y;if(M*M+b*b>.26||x<p.y-.05||x>p.y+1.92)continue;w=new g(c,x,y),k=!0;const v=(t.id==="pistol",
1),B=t.damage*v*(x>p.y+1.55?1.8:1),T=this.peds.damage(p,B,r,f,t.id==="rifle"?1.3:1,this.time);this.fx&&this.settings.blood&&this.fx.bloodBurst(w,r,f,T),this.settings.blood&&this.audio.splat(
),this.hitT=.22,this.hitKill=T,T?this.onPedKilled(p,r,f):(this.audio.bulletHit(),p.faction!=="civilian"&&this.addWanted(0)),this.peds.panic(e,a,26);break}if(k)break;for(const p of this.cars)
{if(p.wrecked||p===this.carObj)continue;const M=p.x-c,b=p.z-y,v=p.radius+.35;if(!(M*M+b*b>v*v||x>1.55)){w=new g(c,x,y),k=!0,this.fx&&(this.fx.sparkBurst(w,5),(p.health-t.carDamage<=0||this.rng.chance(
.22))&&this.fx.glassBurst(w,r,f)),this.audio.bulletHit();break}}if(k)break;if(this.world.blocked(c,y,.1)){w=new g(c,x,y),this.fx&&this.fx.sparkBurst(w,5),this.audio.bulletHit(
),k=!0;break}}k||(w=new g(u.x+r*Math.min(t.range,80),u.y+m*Math.min(t.range,80),u.z+f*Math.min(t.range,80)));const P=t.id==="pistol"?0:t.id==="smg"?1:2;if(this.audio.shot(
P),this.fx){this.fx.tracer(C,w),this.fx.muzzleFlash(C,t.id==="rifle");const h=Math.cos(l),c=-Math.sin(l);this.fx.shell(new g(C.x-r*.3,o-.1,C.z-f*.3),h,c,r,f)}if(this.recoil=Math.min(
1,this.recoil+t.recoil*(this.aiming?.6:1.4)),s||(this.camPitch=O(this.camPitch-t.recoil*.85,-.3,1.1)),this.nearCar&&!s&&(this.nearCar=null),!s&&this.wanted===0&&this.time-this.lastGunWanted>10)
{let h=!1;for(const c of this.peds.peds)if(c.active&&c.faction==="civilian"&&Math.hypot(c.x-e,c.z-a)<30){h=!0;break}h&&(this.lastGunWanted=this.time,this.addWanted(1),this.toast(
"Public gunfire! Witnesses called the cops.","bad"))}this.hudDirty=!0},tryPunch(){if(this.fireCd>0)return;this.fireCd=1/A.fists.fireRate,this.player.punch(),this.audio.shot(
3);const t=Math.sin(this.player.yaw),i=Math.cos(this.player.yaw);let s=null,e=2.4;for(const o of this.peds.peds){if(!o.active||o.dead||o.state==="down")continue;const d=o.x-this.player.x,
l=o.z-this.player.z,n=Math.hypot(d,l);n>e||(d*t+l*i)/(n||1)<.3||(s=o,e=n)}if(!s)return;const a=this.peds.damage(s,A.fists.damage,t,i,.7,this.time);this.hitT=.22,this.hitKill=a,
this.settings.blood&&(this.fx&&this.fx.bloodBurst(new g(s.x,s.y+1.35,s.z),t,i,a),this.audio.splat()),s.faction==="civilian"&&(s.provoked=Math.max(s.provoked,a?0:6)),a&&this.onPedKilled(
s,t,i)},updateFootCops(t){this.footCopCd-=t;for(const e of[...this.footCops])e.active||this.footCops.splice(this.footCops.indexOf(e),1);const i=this.wanted>=2?Math.min(4,
this.wanted-1):0;if(i===0){for(const e of[...this.footCops])this.peds.removePed(e),this.footCops.splice(this.footCops.indexOf(e),1);this.footCopCd=0;return}if(this.footCops.filter(
e=>e.active&&!e.dead).length<i&&this.footCopCd<=0){this.footCopCd=2.5;const e=this.px(),a=this.pz();for(let o=0;o<50;o++){const d=this.rng.int(0,W-1),l=this.rng.int(0,W-1)
,n=E(d)+(this.rng.chance(.5)?H:-H),r=E(l)+(this.rng.chance(.5)?H:-H),m=Math.hypot(n-e,r-a);if(m<20||m>170||this.world.blocked(n,r,.5))continue;const f=this.peds.spawnHostile(
"cop",n,r,this.wanted>=3);this.footCops.push(f);break}}if(this.wanted>=3)for(const e of this.footCops)e.active&&!e.armed&&(e.armed=!0)},spawnHitTarget(t,i){const s=this.peds.spawnHostile(
"thug",t,i,!1,!1);return this.hitTargetPeds.add(s.id),s.id},pedInfo(t){const i=this.peds.peds.find(s=>s.id===t);return!i||!i.active?{x:0,z:0,dead:!0}:{x:i.x,z:i.z,dead:i.dead}
},spawnTraffic(t,i){const s=this.rng.pick(J),e=this.carFactory.create(s,void 0,"traffic");e.occupied=!0,e.ai="traffic",e.aiSpeed=this.rng.range(10.5,14.5);const a=this.player.x,
o=this.player.z;return _(e,this.rng,a,o,t,i),this.cars.push(e),e},spawnPolice(){if(this.cars.filter(s=>s.role==="police").length>9)return null;const t=this.player.x,i=this.player.z;
for(let s=0;s<30;s++){const e=this.rng.int(0,W-1),a=this.rng.int(0,W-1),o=E(e),d=E(a),l=Math.hypot(o-t,d-i);if(l<70||l>150||this.cars.some(r=>!r.wrecked&&Math.hypot(r.x-o,
r.z-d)<9))continue;const n=this.carFactory.create("police","#141a2e","police");return n.occupied=!0,n.ai="police",n.health=n.maxHealth=140+this.wanted*12,n.place(o,d,Math.atan2(
t-o,i-d)),n.aiSpeed=30+this.wanted*1.5,this.cars.push(n),n}return null},spawnMissionCar(t,i,s,e,a,o){const d=this.carFactory.create(t,o,a);return d.occupied=a==="rival"||a==="police",
d.place(i,s,e),this.cars.push(d),d},removeCar(t){const i=this.cars.indexOf(t);i>=0&&this.cars.splice(i,1),this.carObj===t&&(this.carObj=null,this.player.setInCar(!1)),this.nearCar===t&&(
this.nearCar=null),t.dispose()},px(){return this.carObj?this.carObj.x:this.player?this.player.x:0},pz(){return this.carObj?this.carObj.z:this.player?this.player.z:0},playerCar(
){return this.carObj},addMoney(t){this.money=Math.max(0,this.money+Math.round(t)),this.hudDirty=!0},addWanted(t){if(t<=0)return;const i=Math.min(5,this.wanted+t);i!==this.wanted&&(
this.wanted=i,this.heatTimer=0,this.stats.bestWanted=Math.max(this.stats.bestWanted,this.wanted),this.audio.star(),this.toast(`WANTED LEVEL ${"\u2605".repeat(this.wanted)}`,
"bad"),this.hudDirty=!0)},setWanted(t,i=!1){this.wanted=O(t,0,5),this.heatTimer=0,this.wanted>0&&(this.stats.bestWanted=Math.max(this.stats.bestWanted,this.wanted)),!i&&this.wanted===0&&this.toast(
"You are off the radar","good"),this.hudDirty=!0},toast(t,i="info"){this.toasts.push({id:this.toastId++,text:t,kind:i,until:this.time+4.2}),this.toasts.length>6&&this.toasts.shift(
),this.hudDirty=!0},pickupSfx(){this.audio.pickup()},cashSfx(){this.audio.cash()},failSfx(){this.audio.fail()},finish(t,i,s,e){t?(this.money+=i,this.stats.missions++,s==="Sunset Sprint"&&this.stats.races++,
this.audio.cash(),this.toast(`+$${i.toLocaleString()}`,"cash"),this.result={ok:!0,title:`${s} complete`,detail:`${e} \xB7 Payout $${i.toLocaleString()}`}):(this.audio.fail(
),this.result={ok:!1,title:`${s} failed`,detail:e}),this.resultUntil=this.time+7,this.saveNow(),this.pushHud(!0)},startGame(t){if(!this.ready)return;this.audio.init(),this.audio.resume(
),this.applySettings();let i;if(t==="continue"&&I()?i=I():(i=U(),this.saveNow(!0)),this.money=i.money,this.stats={...V,...i.stats},this.settings={...q,...i.settings},this.clock=i.clock,
this.applySettings(),this.wanted=0,this.heat=0,this.heatTimer=0,this.health=100,this.toasts=[],this.result=null,this.missions.active=null,this.arsenal=$(),i.ammo)for(const s of R)
{const e=i.ammo[s];if(!e||s==="fists")continue;const a=A[s],o=this.arsenal[s];o.owned=e.owned!==!1&&(e.owned===!0||e.clip>0||e.reserve>0),o.clip=O(Math.round(e.clip??0),0,
a.clipSize),o.reserve=O(Math.round(e.reserve??0),0,a.reserveMax)}this.weapon="pistol",this.reloadT=0,this.fireCd=0,this.aiming=!1,this.recoil=0,this.hitT=0,this.hurtFlash=0,
this.hurtDir=null,this.armour=O(i.armour??0,0,100),this.hitTargetPeds.clear();for(const s of[...this.footCops])this.peds.removePed(s);this.footCops=[];for(const s of this.cashDrops)
s.mesh.dispose();this.cashDrops=[];for(const s of[...this.cars])(s.role==="police"||s.role==="mission"||s.role==="rival"||s.role==="player")&&this.removeCar(s);this.carObj=null,
this.player.place(this.world.spawn.x,this.world.spawn.z,.6),this.camYaw=.6,this.camOrbit=0,this.camPitch=.24,this.bustT=0,this.copSpawnCd=0,this.toast("Welcome to Sunset City. Press M for jobs.",
"info"),this.toast(t==="continue"?"Save loaded.":"New game started with $500.","good"),this.screen="playing",this.input.requestLock(),this.saveNow(!1),this.pushHud(!0)},pause(
){this.screen==="playing"&&(this.screen="paused",this.input.exitLock(),this.audio.suspend(),this.saveNow(!1),this.pushHud(!0))},resume(){this.screen!=="title"&&(this.screen="playing",
this.input.requestLock(),this.audio.resume(),this.pushHud(!0))},setScreen(t){this.screen=t,t!=="playing"&&(this.input.exitLock(),this.audio.suspend()),this.pushHud(!0)},quitToTitle(
){this.missions.active&&this.missions.fail("Job abandoned"),this.carObj&&this.exitCar();for(const t of[...this.cars])(t.role==="police"||t.role==="mission"||t.role==="rival")
&&this.removeCar(t);for(const t of[...this.footCops])this.peds.removePed(t);this.footCops=[],this.hitTargetPeds.clear();for(const t of this.cashDrops)t.mesh.dispose();this.cashDrops=[],
this.aiming=!1,this.reloadT=0,this.hurtFlash=0,this.wanted=0,this.result=null,this.screen="title",this.input.exitLock(),this.audio.suspend(),this.clock=Y,this.pushHud(!0)
}};export{ss as GameExtras};
