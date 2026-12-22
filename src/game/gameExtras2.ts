// @ts-nocheck
// Note: this file is the same code as the readable source, compacted to a single-statement-per-line form for transfer.
export type GameExtras2Shape = Record<string, any>;
import{BOUND as w,DAY_LENGTH as A,clamp as C}from"./constants";import{NO_INPUT as y}from"./car";import{WEAPONS as v,WEAPON_ORDER as S}from"./weapons";import{JOBS as k}
from"./missions";import{driveTraffic as D}from"./traffic";import{writeSave as j}from"./save";import{DEFAULT_STATS as F}from"./types";import{stepCar as P,resolveCarWorld as M,
stepPhysicsCar as O}from"./carPhysics";const Bs={startMission(s){if(this.ready){this.audio.init(),this.audio.resume(),this.screen!=="playing"&&(this.screen="playing");for(
const t of[...this.cars])t.role==="rival"&&this.removeCar(t);this.missions.start(s),this.result=null,this.input.requestLock(),this.toast(`Job started: ${k.find(t=>t.kind===s)?.title}`,
"info"),this.pushHud(!0)}},applySettings(){this.audio.soundOn=this.settings.audio,this.audio.musicOn=this.settings.music},updateSettings(s){this.settings={...this.settings,
...s},this.applySettings(),this.fx&&(this.fx.bloodEnabled=this.settings.blood),s.quality&&this.engine?.setPostQuality&&this.engine.setPostQuality(s.quality),this.saveNow(
!1),this.pushHud(!0)},saveNow(s=!0){const t={};for(const e of S){if(e==="fists")continue;const h=this.arsenal[e];t[e]={clip:h.clip,reserve:h.reserve,owned:h.owned}}const r={
v:1,money:this.money,stats:this.stats,settings:this.settings,clock:this.clock,armour:this.armour,ammo:t};if(j(r)){this.hasSave=!0,this.savedMoney=this.money;const e=new Date,
h=a=>String(a).padStart(2,"0");this.saveNote=`Saved at ${h(e.getHours())}:${h(e.getMinutes())}:${h(e.getSeconds())}`}s||(this.hudDirty=!0)},wipeSave(){this.money=500,this.stats={
...F},this.saveNow(!1)},debugState(){return{ready:this.ready,screen:this.screen,frame:this.frameCount,time:this.time,inCar:!!this.carObj,cars:this.cars.length,peds:this.peds?.peds.length??0,
physics:this.physics.ready,player:{x:this.player?.x,z:this.player?.z},money:this.money,wanted:this.wanted,heat:Math.round(this.heat*100)/100,mission:this.missions?.active?.kind??null,
buildings:this.world?.buildings.length??0,simMs:Math.round(this.perfSim*10)/10,envMs:Math.round(this.perfEnv*10)/10,worldMs:Math.round(this.perfWorld*10)/10,viewMs:Math.round(
this.perfView*10)/10,renderMs:Math.round(this.perfRender*10)/10,wantedCops:this.cars.filter(s=>s.role==="police").length,footCops:this.footCops.filter(s=>s.active&&!s.dead)
.length,weapon:this.weapon,clip:this.arsenal[this.weapon].clip,reserve:this.arsenal[this.weapon].reserve,owned:S.filter(s=>this.arsenal[s].owned),reloading:this.reloadT>0,
armour:Math.round(this.armour),health:Math.round(this.health),kills:this.stats.kills,decals:this.fx?.counts.decals??0,bloodParticles:this.fx?.counts.blood??0,tracers:this.fx?.counts.tracers??0,
shells:this.fx?.counts.shells??0,muzzleFlashes:this.fx?.counts.muzzle??0,pedsDown:this.peds?.peds.filter(s=>s.state==="down").length??0,cashDrops:this.cashDrops.length,store:this.storePos,
spikes:this.spikes?.length??0,roadblocks:this.roadblocks?.length??0,heli:!!(this.heli&&this.heli.active),tyreFlats:this.tyreFlats??0,pursuitCops:this.pursuitCops??0,rain:Math.round(
(this.world?.weather?.rain??0)*100)/100,gfx:this.engine?.stats?this.engine.stats():null,highFps:Math.round(1e3/Math.max(1,this.perfSim+this.perfRender+this.perfEnv+this.perfView+this.perfWorld)
)}},debugStep(s,t=.05){let r=Math.max(0,Math.min(40,s));for(;r>0;){const e=Math.min(t,r);r-=e,this.screen==="playing"?(this.time+=e,this.sim(e)):(this.screen==="busted"||this.screen==="wasted")
&&(this.time+=e,this.simAmbient(e),this.downTimer-=e,this.downTimer<=0&&this.respawnAfterDown()),this.fx?.update(e)}this.input.endFrame(),this.pushHud(!0),this.screen==="playing"&&this.drawHud2d()},dispose(){window.removeEventListener("beforeunload",this.beforeUnload),this.input.dispose(),this.engine.stopRenderLoop(),this.scene.dispose(),this.engine.dispose()},findNearCar(
){let s=null,t=4.4;for(const r of this.cars){if(r.wrecked||r===this.carObj||r.role==="rival")continue;const e=Math.hypot(r.x-this.player.x,r.z-this.player.z),h=2.6+r.spec.length*.36;
e<h&&e<t+r.spec.length*.3&&(s=r,t=Math.min(t,e))}return s},enterCar(s){if(s===this.carObj||s.wrecked||s.role==="rival")return;const t=s.role==="traffic"||s.occupied;if(s.role==="police")
this.addWanted(2),this.toast("You stole a police cruiser!","bad");else if(s.role==="traffic"){this.addWanted(1),s.occupied=!1;for(const r of this.peds.peds)Math.hypot(r.x-s.x,
r.z-s.z)<14&&this.peds.scare(r,s.x,s.z)}else s.role==="parked"&&this.missions.active?.target!==s&&this.rng.chance(.35)&&(this.addWanted(1),this.toast("Someone called the cops on you!",
"bad"));s.role,this.carObj&&this.releasePlayerCar(this.carObj),s.isPlayer=!0,s.ai="none",s.role!=="mission"&&(s.role="player"),s.occupied=!0,this.carObj=s,this.player.setInCar(
!0),this.stats.stolen++,this.camYaw=s.yaw,this.camOrbit=0,this.camPitch=.2,t&&this.audio.click(),this.camPos.set(s.x-Math.sin(s.yaw)*8,4.2,s.z-Math.cos(s.yaw)*8),this.hudDirty=!0}
,releasePlayerCar(s){s.isPlayer=!1,s.occupied=!1,s.role==="player"&&(s.role="parked"),s.ai==="traffic"&&(s.ai="none")},exitCar(){const s=this.carObj;if(!s)return;const t=Math.cos(
s.yaw),r=-Math.sin(s.yaw),e=Math.sin(s.yaw),h=Math.cos(s.yaw),a=s.spec.width/2+.7,l=[[s.x-t*a+e*.3,s.z-r*a+h*.3],[s.x+t*a-e*.3,s.z+r*a-h*.3],[s.x-e*(s.spec.length/2+.9),s.z-h*(
s.spec.length/2+.9)]];let p=l[0][0],c=l[0][1];for(const[d,f]of l)if(!this.world.blocked(d,f,.5)&&Math.abs(d)<w&&Math.abs(f)<w){p=d,c=f;break}this.releasePlayerCar(s),s.role==="mission"&&(
s.role="mission"),s.vx*=.25,s.vz*=.25,this.carObj=null,this.player.place(p,c,s.yaw),this.player.y=this.world.groundY(p,c),this.camYaw=s.yaw,this.camOrbit=0,this.camPitch=.24,
this.camPos.set(p-Math.sin(this.camYaw)*5.4,this.player.y+2.7,c-Math.cos(this.camYaw)*5.4),this.hudDirty=!0},frame(){const s=performance.now();let t=(s-this.lastT)/1e3;this.lastT=s,
t>0||(t=.016),t=Math.min(t,.1);const r=performance.now();if(this.realTime+=t,this.frameCount++,!this.ready){this.pushHud(!1),this.scene.render();return}this.screen==="playing"?(
this.time+=t,this.sim(t)):this.screen==="title"?(this.time+=t,this.simAmbient(t),this.updateAttractCamera(t)):(this.screen==="busted"||this.screen==="wasted")&&(this.time+=t,
this.simAmbient(t),this.downTimer-=t,this.downTimer<=0&&this.respawnAfterDown()),this.screen!=="paused"&&this.screen!=="jobs"&&this.screen!=="controls"&&this.fx?.update(t)
;const e=performance.now();if(this.screen!=="paused"&&this.screen!=="jobs"&&this.screen!=="controls"){this.clock=(this.clock+t*24/A)%24;const p=this.screen==="playing"?this.px(
):40,c=this.screen==="playing"?this.pz():40,d=performance.now();this.env.update(this.clock,t,p,c);const f=performance.now();this.world.update(t,this.env.state.night);const i=performance.now(
);this.perfWorld+=(i-f-this.perfWorld)*.05,this.carObj&&(this.camOrbitT+=t),this.screen==="playing"&&(this.updateCamera(t),this.drawMinimap()),this.screen==="playing"&&this.simAudio(
t),this.perfEnv+=(f-d-this.perfEnv)*.05,this.perfView+=(performance.now()-i-this.perfView)*.05}this.hudTimer+=t;const h=this.result&&this.time<this.resultUntil;if(this.result&&this.time>=this.resultUntil&&(
this.result=null,this.hudDirty=!0),(this.hudTimer>.1||this.hudDirty)&&(this.pushHud(!1),this.hudTimer=0),this.screen==="paused"||this.screen==="jobs"||this.screen==="controls")
{this.input.endFrame();return}this.hud2d&&(this.screen==="playing"?this.drawHud2d():this.hud2d.draw({crosshair:!1,aiming:!1,inCar:!1,armed:!1,spread:0,hitT:0,hitKill:!1,reload:0,
bars:[],hurt:0,hurtDir:null}));const a=performance.now();this.scene.render();const l=performance.now();this.perfSim+=(e-r-this.perfSim)*.08,this.perfRender+=(l-a-this.perfRender)
*.08,this.input.endFrame()},simAmbient(s){const t={cars:this.cars,world:this.world,rng:this.rng.next,px:this.player.x,pz:this.player.z,dt:s,time:this.time};for(const e of this.cars)
{if(e.isPlayer)continue;if(e.wrecked){O(e,s,this.world);continue}let h=y;e.ai==="traffic"?h=D(e,t):e.ai==="police"&&(h=y),P(e,h,s),M(e,this.world)}this.collideCars(s,!1);
const r=this.env?this.env.state.night:0;for(const e of this.cars)e.sync(s,r);this.ambientAcc+=s,this.ambientAcc>.033&&(this.peds.update(this.ambientAcc,this.player.x,this.player.z,
null,null,this.time),this.ambientAcc=0)},sim(s){const t=this.input;if(this.hpHurtCd-=s,this.pedHitCd-=s,this.crashCd-=s,this.hornCd-=s,this.copSpawnCd-=s,this.fireCd=Math.max(
-.001,this.fireCd-s),this.dryClickT-=s,this.recoil*=Math.exp(-9*s),this.hitT>0&&(this.hitT-=s),this.hurtFlash>0&&(this.hurtFlash=Math.max(0,this.hurtFlash-s*1.8)),this.reloadT>0&&(
this.reloadT-=s,this.reloadT<=0)){this.reloadT=0;const i=v[this.weapon],o=this.arsenal[i.id];if(i.id!=="fists"&&o.owned){const n=i.clipSize-o.clip,u=Math.min(n,o.reserve)
;o.clip+=u,o.reserve-=u,this.hudDirty=!0}}const r=t.mouseDX,e=t.mouseDY;this.carObj?r||e?(this.camOrbit+=r*.0032,this.camOrbit=C(this.camOrbit,-2.6,2.6),this.camOrbitT=0,
this.camPitch=C(this.camPitch+e*.0022,.02,.8)):this.camOrbitT>1.4&&(this.camOrbit*=Math.exp(-2.6*s)):(r&&(this.camYaw+=r*.0028*(this.aiming?.6:1)),e&&(this.camPitch=C(this.camPitch+e*.0022*(
this.aiming?.6:1),-.22,1.05)));const h=Math.hypot(this.player.x-this.storePos.x,this.player.z-this.storePos.z),a=!this.carObj&&h<3.8;if(t.wasPressed("KeyF"))if(this.carObj)
this.exitCar();else{const i=this.findNearCar();i&&this.enterCar(i)}if(t.wasPressed("KeyE"))if(this.carObj)this.exitCar();else if(a)this.buyAtStore();else{const i=this.findNearCar(
);i&&this.enterCar(i)}if(t.wasPressed("KeyM")){this.cb.onOpenJobs();return}this.carObj&&t.wasPressed("KeyH")&&this.hornCd<=0&&(this.audio.horn(),this.hornCd=.5),t.wasPressed(
"Digit1")&&this.selectWeapon("fists"),t.wasPressed("Digit2")&&this.selectWeapon("pistol"),t.wasPressed("Digit3")&&this.selectWeapon("smg"),t.wasPressed("Digit4")&&this.selectWeapon(
"rifle"),t.wasPressed("KeyQ")&&this.cycleWeapon(1),t.wheel!==0&&this.cycleWeapon(t.wheel>0?1:-1),t.wasPressed("KeyR")&&this.startReload(),this.aiming=t.mouseDown(2)&&!this.carObj;
let l=y;if(this.carObj){const i=this.carObj,o=(t.isDown("KeyW")||t.isDown("ArrowUp")?1:0)-(t.isDown("KeyS")||t.isDown("ArrowDown")?1:0),n=(t.isDown("KeyD")||t.isDown("ArrowRight")
?1:0)-(t.isDown("KeyA")||t.isDown("ArrowLeft")?1:0),u=t.isDown("Space");if(l={throttle:o,steer:n,handbrake:u},i.speed>8)for(const m of this.peds.peds){if(m.state!=="walk"&&m.state!=="idle")
continue;const g=m.x-i.x,x=m.z-i.z;if(g*g+x*x<90){const z=Math.sin(i.yaw),T=Math.cos(i.yaw);g*z+x*T>2&&this.peds.scare(m,i.x,i.z)}}}else{const i=(t.isDown("KeyD")||t.isDown(
"ArrowRight")?1:0)-(t.isDown("KeyA")||t.isDown("ArrowLeft")?1:0),o=(t.isDown("KeyW")||t.isDown("ArrowUp")?1:0)-(t.isDown("KeyS")||t.isDown("ArrowDown")?1:0),n=t.isDown("ShiftLeft")
||t.isDown("ShiftRight"),u=t.wasPressed("Space"),b=this.weapon!=="fists",m=this.aiming||!b&&t.mouseDown(0);this.player.update(s,{mx:i,mz:o,sprint:n,jump:u,crouch:t.isDown(
"KeyC"),aim:m,armed:b},this.camYaw,this.world,this.cars,this.humans)}{const i=v[this.weapon];(i.auto?t.mouseDown(0):t.mouseWasPressed(0))&&(i.id==="fists"?this.carObj||this.tryPunch(
):this.tryShoot())}this.updatePoliceSpawn(s),this.updateFootCops(s),this.updatePoliceTactics&&this.updatePoliceTactics(s),!this.carObj&&this.player&&this.humans&&this.fx&&Math.hypot(
this.player.vx,this.player.vz)>4.5&&this.fx.footDust&&this.fx.footDust(this.player.x,this.player.y+.05,this.player.z);const p={cars:this.cars,world:this.world,rng:this.rng.next,px:this.px(),
pz:this.pz(),dt:s,time:this.time};for(const i of this.cars){if(i.isPlayer)P(i,l,s);else if(i.wrecked){O(i,s,this.world),i.wreckT+=s,this.updateCarFx(i,s);continue}else{let n=y;i.ai==="traffic"?n=D(
i,p):i.ai==="police"?n=this.policeCopInput(i,s):i.ai==="rival"&&(n=this.rivalInput(i,s)),P(i,n,s)}const o=M(i,this.world);this.updateCarFx(i,s),o.impact>4&&(this.damageCar(
i,(o.impact-4)*1.5,"wall"),i.isPlayer&&o.impact>5&&this.crashCd<=0&&(this.audio.crash(o.impact),this.crashCd=.25))}this.collideCars(s,!0),this.handlePropHits(),this.handlePedHits(
s),this.carObj||this.handlePlayerHurt(s);const c=this.env.state.night;this.carFactory.setNight(c);for(const i of this.cars)i.sync(s,c);for(const i of[...this.cars])if(i.wrecked&&i.wreckT>9)
{if(i.isPlayer){this.wasted("Your car was wrecked");break}this.removeCar(i)}let d=null;this.carObj&&this.carObj.speed>8&&(d={x:this.carObj.x,z:this.carObj.z,vx:this.carObj.vx,
vz:this.carObj.vz,speed:this.carObj.speed});const f={px:this.px(),pz:this.pz(),wanted:this.wanted,onCopShoot:this.onCopShoot,onPedPunch:this.onPedPunch};if(this.peds.update(
s,this.player.x,this.player.z,d,f,this.time),this.updatePickups(s),this.updateCash(s),this.updateWanted(s),this.missions.update(s),this.recycleT+=s,this.recycleT>1.5&&(this.recycleT=0,
this.recycleTraffic()),this.carObj){const i=this.carObj;this.stats.distance+=i.speed*s,this.carFactory.setHeadlights(i,!0,this.env.state.night-.35),i.health<=0&&!i.wrecked&&(
i.wrecked=!0,i.wreckT=0,this.wasted("Your car was wrecked")),(Math.abs(i.x)>w+6||Math.abs(i.z)>w+6)&&i.place(this.world.spawn.x,40,0)}else this.health<=0&&this.wasted("You were beaten up")
;for(const i of this.cars)i.role==="police"&&!i.wrecked&&this.carFactory.setSiren(i,this.time,!0);if(this.nearCar=this.carObj?null:this.findNearCar(),this.carObj){const i=v[this.weapon].driveBy?"":" \xB7 Use pistol or SMG to shoot";
this.prompt=`[E] Exit car   \xB7   [H] Horn   \xB7   [M] Jobs${i}`}else a?this.prompt="[E] Gun store \u2014 ammo refill $120 \xB7 armour $250":this.nearCar?this.prompt=`[F] ${this.nearCar.occupied?"Steal":"Enter"} ${this.nearCar.spec.name}`:this.prompt="";
this.saveTimer+=s,this.saveTimer>8&&(this.saveTimer=0,this.saveNow(!0))},updatePoliceSpawn(s){if(this.wanted===0){for(const a of[...this.cars])a.role==="police"&&this.removeCar(
a);return}const t=this.cars.filter(a=>a.role==="police"&&!a.wrecked).length,r=[0,1,2,3,4,5][this.wanted];t<r&&this.copSpawnCd<=0&&(this.spawnPolice(),this.copSpawnCd=2.2)
;const e=this.px(),h=this.pz();for(const a of this.cars)a.role!=="police"||a.wrecked||Math.hypot(a.x-e,a.z-h)>230&&(this.cars.splice(this.cars.indexOf(a),1),a.dispose())}
};export{Bs as GameExtras2};
