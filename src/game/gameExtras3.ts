// @ts-nocheck
// Note: this file is the same code as the readable source, compacted to a single-statement-per-line form for transfer.
export type GameExtras3Shape = Record<string, any>;
import{Matrix as R,Vector3 as k}from"./needle";import{angleLerp as I,clamp as S,wrapAngle as A}from"./constants";import{WEAPONS as C,WEAPON_ORDER as N}from"./weapons";
import{aiDriveTo as H,placeTrafficCar as E}from"./traffic";const O=new WeakMap,ss={policeCopInput(t,s){const e=this.px(),o=this.pz(),i=this.roadblockHold?this.roadblockHold(
t):null;if(i)return i;let h=e,a=o,r=0;this.carObj?(h+=this.carObj.vx*.32,a+=this.carObj.vz*.32,r=this.carObj.speed):r=Math.hypot(this.player.vx,this.player.vz);const n=Math.hypot(
h-t.x,a-t.z),d=A(Math.atan2(h-t.x,a-t.z)-t.yaw);if(t.aiReversed>0)return t.aiReversed-=s,{throttle:-1,steer:t.aiTurn||1,handbrake:!1};if(Math.abs(t.vf)<1.1&&n>12?t.aiStuck+=s:t.aiStuck=Math.max(
0,t.aiStuck-s*2),t.aiStuck>1.7)return t.aiStuck=0,t.aiReversed=1.25,t.aiTurn=Math.abs(d)>.5?-Math.sign(d):t.steer>0?1:-1,{throttle:-1,steer:t.aiTurn,handbrake:!1};const p=this.policeTacticInput?this.policeTacticInput(
t,s):null;if(p)return p;const y=27+this.wanted*1.8;if(n<9){if(r>4){const w=H(t,h,a,Math.min(y,10+n*2.2),!1,2.6);return{throttle:Math.max(.25,w.throttle),steer:w.steer,handbrake:!1}
}return n<4.2?{throttle:t.vf>.5?-1:0,steer:S(d*1.4,-1,1)*.4,handbrake:!0}:H(t,h,a,Math.min(9,n*1.3),!0,2.4)}const x=Math.min(y,12+n*.45);return H(t,h,a,x,!1,2.4)},rivalInput(
t,s){const e=this.missions.rivalTarget();if(!e)return{throttle:t.vf>.3?-1:0,steer:0,handbrake:!0};if(t.aiReversed>0)return t.aiReversed-=s,{throttle:-1,steer:t.aiTurn||1,
handbrake:!1};const o=A(Math.atan2(e.x-t.x,e.z-t.z)-t.yaw);return Math.abs(t.vf)<.8?t.aiStuck+=s:t.aiStuck=Math.max(0,t.aiStuck-s*2),t.aiStuck>1.2?(t.aiStuck=0,t.aiReversed=1.1,
t.aiTurn=Math.abs(o)>.5?-Math.sign(o):1,{throttle:-1,steer:t.aiTurn,handbrake:!1}):H(t,e.x,e.z,this.missions.rivalSpeed(),!1,2.5)},damageCar(t,s,e){t.wrecked||(t.health-=s,
t.lastHit=this.time,t.health<=0&&(t.health=0,t.wrecked=!0,t.wreckT=0,t.ai=t.ai==="traffic"?"none":t.ai,this.fx?.explosion(new k(t.x,.9,t.z),t.spec.length>5?1.3:1),t.isPlayer?this.toast(
"Your car is wrecked!","bad"):(e==="player"||t.role==="police")&&this.audio.crash(9)))},updateCarFx(t,s){const e=this.fx;if(!e)return;if(t.wrecked){e.carSmoke(t.x,.9,t.z,
1);return}const o=1-t.health/Math.max(1,t.maxHealth);if(o>.55&&e.carSmoke(t.x,.9,t.z,Math.min(1,(o-.55)/.45*.85)),!s)return;const i=t.speed,h=t.isPlayer&&this.input&&this.input.isDown(
"Space"),a=t.flatTyres??0;if(a>0&&i>1.5&&this.rng.chance(Math.min(.65,s*13))){const l=Math.sin(t.yaw),g=Math.cos(t.yaw),z=Math.cos(t.yaw),T=-Math.sin(t.yaw),M=a%2===1?-1:1,
D=t.x-l*t.spec.wheelBase*.5+z*M*(t.spec.width/2-.14),P=t.z-g*t.spec.wheelBase*.5+T*M*(t.spec.width/2-.14);e.sparkSpray(new k(D,.12,P),-l*.7,.4,-g*.7,t.isPlayer?4:2),t.isPlayer&&i>9&&e.dustPuff(
new k(D,.15,P),-l*.4,.35,-g*.4,1)}const r=i>4&&(Math.abs(t.vl)>1.9||h&&i>5||a>0&&i>6.5);let n=O.get(t);if(!r){n!==void 0&&O.delete(t);return}const d=Math.sin(t.yaw),p=Math.cos(
t.yaw),y=Math.cos(t.yaw),x=-Math.sin(t.yaw),w=t.x-d*t.spec.wheelBase*.5,v=t.z-p*t.spec.wheelBase*.5,c=t.spec.width/2-.12,f=w-y*c,b=v-x*c,m=w+y*c,u=v+x*c;if(n!==void 0){const l=O.get(
t);Math.hypot(f-l[0],b-l[1])<8&&e.skidSegment(l[0],l[1],f,b,.3,1),Math.hypot(m-l[2],u-l[3])<8&&e.skidSegment(l[2],l[3],m,u,.3,1)}O.set(t,[f,b,m,u])},collideCars(t,s){const e=this.cars;
for(let o=0;o<e.length;o++){const i=e[o];if(!i.wrecked)for(let h=o+1;h<e.length;h++){const a=e[h];if(a.wrecked)continue;const r=a.x-i.x,n=a.z-i.z;if(Math.abs(r)>6||Math.abs(
n)>6)continue;const d=i.spec.width*.6+.12,p=a.spec.width*.6+.12,y=d+p,x=r*r+n*n;if(x>=y*y||x<1e-6)continue;const w=Math.sqrt(x),v=r/w,c=n/w,f=y-w,b=i.spec.mass,m=a.spec.mass,
u=b+m;let l=m/u,g=b/u;i.isPlayer&&!a.isPlayer?(l=.18,g=.82):a.isPlayer&&!i.isPlayer&&(g=.18,l=.82),i.x-=v*f*l,i.z-=c*f*l,a.x+=v*f*g,a.z+=c*f*g;const z=(a.vx-i.vx)*v+(a.vz-i.vz)
*c;if(z<0){const T=-1.28*z/(1/b+1/m);i.vx-=v*T/b,i.vz-=c*T/b,a.vx+=v*T/m,a.vz+=c*T/m;const M=-z;if(s&&M>2.5)if(i.isPlayer||a.isPlayer){const P=i.isPlayer?i:a,j=i.isPlayer?a:i,
F=j.role==="police";this.damageCar(P,M*(F?1.5:.8),"car"),this.damageCar(j,M*(F?.55:.7),"player"),M>3.5&&this.crashCd<=0&&(this.audio.crash(M),this.crashCd=.3),j.role==="police"&&M>7&&this.pedHitCd<=0&&(
this.pedHitCd=1.5,this.addWanted(1))}else M>6&&(this.damageCar(i,M*.4,"car"),this.damageCar(a,M*.4,"car"))}}}},handlePedHits(t){for(const s of this.cars)if(!(s.wrecked||s.speed<3.6)
)for(const e of this.peds.peds){if(e.state==="down"||e.state==="flee")continue;const o=e.x-s.x,i=e.z-s.z;o*o+i*i>6.2||(this.peds.knockdown(e,s.vx,s.vz),s.isPlayer?(s.vx*=.93,
s.vz*=.93,this.pedHitCd<=0&&(this.pedHitCd=2,this.addWanted(1),this.toast("Hit and run!","bad"),this.audio.crash(8))):s.ai==="police"&&this.carObj&&Math.hypot(s.x-this.carObj.x,
s.z-this.carObj.z)<40)}},handlePlayerHurt(t){for(const s of this.cars){if(s.wrecked||s.speed<3)continue;const e=this.player.x-s.x,o=this.player.z-s.z,i=s.radius+.35;if(e*e+o*o<i*i&&this.hpHurtCd<=0)
{const h=Math.min(45,s.speed*2.2);this.health-=h,this.hpHurtCd=.9,this.hurtFlash=1,this.hurtDir=A(Math.atan2(e,o)-this.camYaw),this.audio.crash(s.speed*.5);const a=Math.hypot(
e,o)||1,r=this.player;r.x=s.x+e/a*(i+.9),r.z=s.z+o/a*(i+.9),r.vx=e/a*6+s.vx*.5,r.vz=o/a*6+s.vz*.5;const n=this.world.collideCircle(r.x,r.z,.36);if(r.x=n.x,r.z=n.z,this.health<=0)
{this.health=0,this.wasted("You were run over");return}}}},handlePropHits(){for(const t of this.cars)if(!(t.wrecked||t.speed<2.5))for(const s of this.props){if(s.hit&&this.time-s.hitT<1.5)
continue;const e=s.mesh.position.x-t.x,o=s.mesh.position.z-t.z,i=t.radius+s.radius;e*e+o*o>i*i||(s.hit=!0,s.hitT=this.time,s.agg?(this.physics.impulse(s.agg,t.vx*s.mass*.9,
s.mass*3.2+t.speed*.2,t.vz*s.mass*.9,0,.25,0),this.physics.angularImpulse(s.agg,(Math.random()-.5)*4,Math.random()*2,(Math.random()-.5)*4)):(s.vx=t.vx*1.15+e*.3,s.vz=t.vz*1.15+o*.3,
s.vy=3.2+t.speed*.08,s.sx=(Math.random()-.5)*8,s.sz=(Math.random()-.5)*8),t.isPlayer&&(t.vx*=.985,t.vz*=.985))}for(const t of this.props)t.agg||t.hit&&(t.vy-=14*(1/60),t.mesh.position.x+=t.vx/60,
t.mesh.position.z+=t.vz/60,t.mesh.position.y+=t.vy/60,t.mesh.rotation.x+=t.sx/60,t.mesh.rotation.z+=t.sz/60,t.mesh.position.y<.3&&(t.mesh.position.y=.3,t.vy=0,t.vx*=.9,t.vz*=.9,
t.sx*=.9,t.sz*=.9))},recycleTraffic(){const t=this.px(),s=this.pz();for(const h of this.cars)h.ai!=="traffic"||h.isPlayer||Math.hypot(h.x-t,h.z-s)>185&&(h.aiTurn=0,h.aiStuck=0,
E(h,this.rng,t,s,85,185));const e=this.settings.quality==="high"?14:9;this.cars.filter(h=>h.ai==="traffic"&&!h.isPlayer).length<e&&this.spawnTraffic(80,170);const i=this.cars.filter(
h=>h.role==="parked"&&!h.wrecked);if(this.cars.length>42&&i.length>4){let h=null,a=60;for(const r of i){const n=Math.hypot(r.x-t,r.z-s);n>a&&r!==this.missions.active?.target&&(
h=r,a=n)}h&&this.removeCar(h)}},updateWanted(t){if(this.wanted===0){this.heat=0;return}const s=this.px(),e=this.pz(),o=this.cars.filter(d=>d.role==="police"&&!d.wrecked);
let i=!1,h=999,a=!1;for(const d of o){const p=Math.hypot(d.x-s,d.z-e);h=Math.min(h,p),p<34&&(i=!0),p<6.4&&d.speed<9&&(a=!0)}this.heli&&this.heli.active&&(i=!0);const r=11+this.wanted*3;
if(i)this.heatTimer=Math.max(0,this.heatTimer-t*2);else if(this.heatTimer+=t,this.heatTimer>r){this.heatTimer=0,this.wanted=S(this.wanted-1,0,5),this.heat=0,this.wanted===0?this.toast(
"You lost the cops!","good"):this.toast("The heat is cooling off\u2026","info"),this.hudDirty=!0;return}this.heat=S(this.heatTimer/r,0,1);const n=this.carObj?this.carObj.speed:Math.hypot(
this.player.vx,this.player.vz);if(a&&n<3.2){if(this.bustT+=t,this.bustT>1.9){this.bustT=0,this.busted();return}}else this.bustT=Math.max(0,this.bustT-t*1.5)},busted(){this.audio.fail(
),this.missions.onPlayerDown();const t=Math.min(this.money,200+60*this.wanted);this.money-=t,this.stats.busted++,this.downReason="busted",this.downTimer=4.2,this.screen="busted",
this.input.exitLock(),this.bustT=0,this.result={ok:!1,title:"BUSTED",detail:`The cops grabbed you. Fine: $${t}.`},this.audio.suspend(),this.saveNow(!0),this.pushHud(!0)},
wasted(t){if(this.screen==="wasted"||this.screen==="busted")return;this.audio.fail(),this.missions.onPlayerDown();const s=Math.min(this.money,250);this.money-=s,this.downReason="wasted",
this.downTimer=4.2,this.screen="wasted",this.input.exitLock(),this.result={ok:!1,title:"WASTED",detail:`${t}. Hospital bill: $${s}.`},this.audio.suspend(),this.saveNow(!0)
,this.pushHud(!0)},respawnAfterDown(){this.carObj&&this.exitCar(),this.carObj=null,this.player.place(this.world.spawn.x,this.world.spawn.z,.6),this.health=100,this.armour=0,
this.reloadT=0,this.aiming=!1,this.fireCd=0,this.hurtFlash=0,this.hurtDir=null,this.wanted=0,this.bustT=0,this.heat=0,this.heatTimer=0,this.result=null,this.clearPoliceTactics&&this.clearPoliceTactics(
);for(const t of[...this.cars])t.role==="police"&&this.removeCar(t);this.camYaw=.6,this.camOrbit=0,this.camPitch=.24,this.camPos.set(this.player.x-Math.sin(this.camYaw)*5.4,
2.7,this.player.z-Math.cos(this.camYaw)*5.4),this.screen="playing",this.audio.resume(),this.input.requestLock(),this.toast("Patched up. Back on the street.","info"),this.pushHud(
!0)},updateAttractCamera(t){this.attractT+=t;const s=this.attractT*.045+.5,e=40,o=40,i=205,h=78+Math.sin(this.attractT*.11)*12,a=new k(e+Math.cos(s)*i,h,o+Math.sin(s)*i);
this.camera.position.copyFrom(a),this.camera.setTarget(new k(40,26+Math.sin(this.attractT*.07)*6,30)),Math.abs(this.camera.fov-.86)>.005&&(this.camera.fov=.86)},updateCamera(
t){const s=this.carObj;let e,o,i,h,a;if(s){const u=s.yaw+this.camOrbit;this.camYaw=I(this.camYaw,u,1-Math.exp(-6.5*t));const l=S(s.speed/s.spec.maxSpeed,0,1);h=8.2+l*1.9,
e=s.x+s.vx*.06,i=s.z+s.vz*.06,o=1.5,a=.9+l*.14,o+=0}else h=4.9,e=this.player.x,o=this.player.y+1.5,i=this.player.z,a=.92,Math.hypot(this.player.vx,this.player.vz)>1&&this.camOrbitT>2.5;
const r=S(this.camPitch,-.25,1.1),n=Math.cos(r),d=Math.sin(r);let p=h;const y=Math.sin(this.camYaw),x=Math.cos(this.camYaw);let w=e-y*p*n,v=i-x*p*n;if(this.world.blocked(
w,v,.5)){let u=.12,l=1;for(let g=0;g<9;g++){const z=(u+l)/2,T=e-y*p*n*z,M=i-x*p*n*z;this.world.blocked(T,M,.5)?l=z:u=z}p*=u,w=e-y*p*n,v=i-x*p*n}let c=o+p*d+.45;c<.7&&(c=.7)
;const f=1-Math.exp(-(s?11:16)*t),b=1-Math.exp(-(s?13:20)*t);this.camPos.x+=(w-this.camPos.x)*f,this.camPos.y+=(c-this.camPos.y)*f,this.camPos.z+=(v-this.camPos.z)*f,this.camTarget.x+=(
e-this.camTarget.x)*b,this.camTarget.y+=(o-this.camTarget.y)*b,this.camTarget.z+=(i-this.camTarget.z)*b,this.camFov+=(a-this.camFov)*Math.min(1,4*t),this.camera.position.copyFrom(
this.camPos);const m=this.camShake||0;if(m>.001){this.camShake=Math.max(0,m-t*2.4);const u=m*m*.42;this.camera.position.x+=(Math.random()-.5)*u,this.camera.position.y+=(Math.random(
)-.5)*u,this.camera.position.z+=(Math.random()-.5)*u}this.camera.setTarget(new k(this.camTarget.x,this.camTarget.y+(s?.35:.15),this.camTarget.z)),Math.abs(this.camera.fov-this.camFov)
>5e-4&&(this.camera.fov=this.camFov),this.wasLocked&&!this.input.locked&&this.screen==="playing"&&document.hasFocus()&&(this.wasLocked=!1),this.input.locked&&(this.wasLocked=!0)
},drawMinimap(){if(!this.minimap)return;const t=this.px(),s=this.pz();this.minimap.draw({px:t,pz:s,yaw:this.carObj?this.carObj.yaw:this.player.yaw,inCar:!!this.carObj,cars:this.cars.map(
e=>({x:e.x,z:e.z,yaw:e.yaw,role:e.role,wrecked:e.wrecked,isPlayer:e.isPlayer})),peds:this.peds.peds.map(e=>({x:e.x,z:e.z})),markers:this.missions.getMarkers(),buildings:this.world.buildings,
time:this.time,range:this.carObj?190:140})},simAudio(t){const s=this.carObj,e=this.screen==="playing";let o=0,i=0,h=0;if(s){const r=S(Math.abs(s.vf)/s.spec.maxSpeed,0,1),
n=Math.abs(s.vf)<7?0:Math.abs(s.vf)<16?1:Math.abs(s.vf)<26?2:3,d=[.1,.3,.55,.8][n];o=S(d+r*.4+(n===0?r*1.4:0),0,1.2),i=this.input.isDown("KeyW")||this.input.isDown("ArrowUp")
?1:0,h=S((Math.abs(s.steer)*Math.abs(s.vf)*.16+Math.abs(s.vl)*1.8+(this.input.isDown("Space")?Math.abs(s.vf)*.2:0))*(Math.abs(s.vf)>2?1:0),0,8)}let a=!1;if(this.wanted>0)
{for(const r of this.cars)if(r.role==="police"&&!r.wrecked&&Math.hypot(r.x-this.player.x,r.z-this.player.z)<95){a=!0;break}}this.audio.update(t,{rpm:o,throttle:i,slipping:h,
siren:a,active:e,sirenPulse:(Math.sin(this.time*7)+1)/2})},drawHud2d(){if(!this.hud2d||!this.hud2dCanvas)return;const t=this.hud2dCanvas.clientWidth||window.innerWidth,s=this.hud2dCanvas.clientHeight||window.innerHeight;
this.hud2d.resize(t,s);const e=[],o=this.engine.getRenderWidth(),i=this.engine.getRenderHeight();if(o>0&&i>0){const d=this.camera.viewport.toGlobal(o,i),p=this.scene.getTransformMatrix(
),y=t/o,x=s/i,w=this.px(),v=this.pz();for(const c of this.peds.peds){if(!c.active||c.state==="down"||c.dead)continue;const f=this.hitTargetPeds.has(c.id);if(!(c.health<c.maxHealth)
&&!f&&c.faction==="civilian"||Math.hypot(c.x-w,c.z-v)>55)continue;const m=k.Project(new k(c.x,c.y+2.06,c.z),R.Identity(),p,d);m.z<0||m.z>1||e.push({x:m.x*y,y:m.y*x,frac:c.health/c.maxHealth,
hostile:c.faction!=="civilian",target:f,label:f?"TARGET":c.faction==="cop"?"VCPD":void 0})}}const h=C[this.weapon],a=5+h.spread*240+this.recoil*240,r=this.aiming?a*.45:this.carObj?a*1.3:a,
n=h.id!=="fists";this.hud2d.draw({crosshair:this.carObj?h.driveBy:!0,aiming:this.aiming,inCar:!!this.carObj,armed:n,spread:r,hitT:this.hitT,hitKill:this.hitKill,reload:this.reloadT>0&&h.reloadTime>0?1-this.reloadT/h.reloadTime:0,
bars:e,hurt:Math.max(0,this.hurtFlash),hurtDir:this.hurtDir})},pushHud(t){const s=this.time,e=this.carObj,o=(this.clock%24+24)%24,i=Math.floor(o),h=Math.floor((o-i)*60),a=`${String(i).padStart(2,"0")}:${String(h).padStart(2,"0")}`,
r={screen:this.screen,loading:this.loading,loadProgress:this.loadProgress,money:this.money,wanted:this.wanted,heat:this.heat,health:Math.max(0,Math.round(this.health)),inCar:!!e,
carName:e?e.spec.name:"",speedKmh:e?Math.round(e.speed*3.6):0,carHealth:e?Math.max(0,Math.round(e.health/e.maxHealth*100)):0,prompt:this.prompt,mission:this.missions?this.missions.view(
):null,clock:a,phase:this.env?this.env.state.phase:"Sunset",district:this.world&&this.player?this.world.districtName(this.px(),this.pz()):"",toasts:this.toasts.filter(n=>n.until>s)
.map(n=>({id:n.id,text:n.text,kind:n.kind,at:n.until-4.2})),stats:{...this.stats},settings:{...this.settings},hasSave:this.hasSave,savedMoney:this.savedMoney,saveNote:this.saveNote,
result:this.result,showHelp:!1,armour:Math.max(0,Math.round(this.armour)),weapon:this.weapon,weaponName:C[this.weapon].name,clip:this.arsenal[this.weapon].clip,reserve:this.arsenal[this.weapon].reserve,
reloading:this.reloadT>0,aiming:this.aiming,weapons:N.map(n=>({id:n,name:C[n].name,slot:C[n].slot,clip:this.arsenal[n].clip,reserve:this.arsenal[n].reserve,owned:this.arsenal[n].owned,
active:n===this.weapon}))};this.hudDirty=!1,this.cb.onHud(r)}};export{ss as GameExtras3};
