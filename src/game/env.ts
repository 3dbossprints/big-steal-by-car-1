// @ts-nocheck
// Note: this file is the same code as the readable source, compacted to a single-statement-per-line form for transfer.
export interface EnvState { [k: string]: any;
 }
import{Color3 as g,Color4 as N,DirectionalLight as U,DynamicTexture as L,HemisphericLight as Z,Mesh as P,MeshBuilder as B,Scene as j,StandardMaterial as T,Vector3 as S}
from"./needle";import{clamp as F,lerp as c}from"./constants";import{createEnvCube as E}from"./textures";const k={top:[4,6,22],mid:[10,14,40],hor:[26,22,62],gnd:[8,8,20],sun:[120,
150,255],sunI:.24,hemi:.3,night:1,fog:.00125,amb:[16,18,40]},K={top:[38,104,200],mid:[96,160,225],hor:[220,205,190],gnd:[60,62,74],sun:[255,240,214],sunI:1.8,hemi:1.02,night:0,
fog:58e-5,amb:[70,78,96]},f=[{h:0,...k},{h:5,...k},{h:6.4,top:[40,52,118],mid:[160,92,128],hor:[255,142,90],gnd:[50,36,44],sun:[255,160,104],sunI:1,hemi:.56,night:.42,fog:.0011,
amb:[56,48,72]},{h:8.2,...K,top:[50,118,206],mid:[110,170,230],hor:[225,212,196]},{h:16.2,...K},{h:17.5,top:[58,76,158],mid:[218,106,114],hor:[255,150,76],gnd:[54,38,48],
sun:[255,162,84],sunI:1.4,hemi:.64,night:.12,fog:.00105,amb:[62,50,74]},{h:18.5,top:[36,38,108],mid:[196,72,118],hor:[255,116,74],gnd:[44,30,52],sun:[255,116,72],sunI:1.1,
hemi:.54,night:.34,fog:.0012,amb:[56,44,78]},{h:19.5,top:[14,14,58],mid:[74,30,84],hor:[162,58,92],gnd:[22,16,40],sun:[190,96,150],sunI:.55,hemi:.44,night:.8,fog:.00125,amb:[34,
30,62]},{h:20.6,...k},{h:24,...k}];function m(r,t,e){return[c(r[0],t[0],e),c(r[1],t[1],e),c(r[2],t[2],e)]}function A(r,t){const e=.3*r[0]+.59*r[1]+.11*r[2];return[c(r[0],
e,t),c(r[1],e,t),c(r[2],e,t)]}function O(r,t,e){const s=.3*r[0]+.59*r[2]+.11*r[2],n=c(s,255,t);return[c(n,r[0],e),c(n,r[1],e),c(n,r[2],e)]}function w(r,t=1){return new g(
r[0]/255*t,r[1]/255*t,r[2]/255*t)}let H=0;function J(r){H=F(r,0,1)}class I{sun;hemi;state;skyMat;skyTex;sunMesh;sunMat;sunGlow;sunGlowMat;envCubes=[];envTimer=0;skyTimer=99;
lastEnvKey="";focus=new S(0,0,0);scene;shadow;constructor(t,e){this.scene=t,this.shadow=e,t.fogMode=j.FOGMODE_EXP2,t.fogDensity=.0011,this.hemi=new Z("hemi",new S(.2,1,.1)
,t),this.hemi.intensity=.6,this.sun=new U("sun",new S(-.4,-.6,.3),t),this.sun.intensity=1.2,this.sun.position=new S(80,140,-60),this.sun.shadowMinZ=1,this.sun.shadowMaxZ=520,
this.sun.shadowFrustumSize=250,this.sun.autoUpdateExtends=!1,this.sun.autoCalcShadowZBounds=!1,this.skyTex=new L("skyTex",{width:512,height:1024},t,!1),this.skyTex.wrapU=0,
this.skyTex.wrapV=0,this.skyMat=new T("skyMat",t),this.skyMat.emissiveTexture=this.skyTex,this.skyMat.disableLighting=!0,this.skyMat.fogEnabled=!1,this.skyMat.backFaceCulling=!1,
this.skyMat.specularColor=new g(0,0,0),this.skyMat.diffuseColor=new g(0,0,0);const s=B.CreateSphere("skyDome",{diameter:10,segments:12,sideOrientation:P.BACKSIDE},t);s.scaling.setAll(
1500),s.infiniteDistance=!0,s.material=this.skyMat,s.isPickable=!1,s.applyFog=!1,s.renderingGroupId=0,this.sunMat=new T("sunMat",t),this.sunMat.disableLighting=!0,this.sunMat.fogEnabled=!1,
this.sunMat.diffuseColor=new g(0,0,0),this.sunMat.specularColor=new g(0,0,0),this.sunMesh=B.CreateSphere("sunDisc",{diameter:70,segments:10},t),this.sunMesh.material=this.sunMat,
this.sunMesh.isPickable=!1,this.sunMesh.applyFog=!1,this.sunGlowMat=new T("sunGlowMat",t),this.sunGlowMat.disableLighting=!0,this.sunGlowMat.fogEnabled=!1,this.sunGlowMat.backFaceCulling=!1,
this.sunGlowMat.diffuseColor=new g(0,0,0),this.sunGlowMat.specularColor=new g(0,0,0),this.sunGlowMat.emissiveColor=new g(1.4,1,.62),this.sunGlowMat.alphaMode=1;const n=new L(
"sunGlowTex",{width:128,height:128},t,!1);{const o=n.getContext(),i=o.createRadialGradient(64,64,2,64,64,64);i.addColorStop(0,"rgba(255,250,240,1)"),i.addColorStop(.12,"rgba(255,236,200,0.85)")
,i.addColorStop(.32,"rgba(255,206,150,0.32)"),i.addColorStop(.62,"rgba(255,170,110,0.08)"),i.addColorStop(1,"rgba(255,150,90,0)"),o.clearRect(0,0,128,128),o.fillStyle=i,o.fillRect(
0,0,128,128),n.update(!1)}n.wrapU=0,n.wrapV=0,this.sunGlowMat.emissiveTexture=n,this.sunGlow=B.CreatePlane("sunGlow",{size:1},t),this.sunGlow.material=this.sunGlowMat,this.sunGlow.billboardMode=P.BILLBOARDMODE_ALL,
this.sunGlow.isPickable=!1,this.sunGlow.applyFog=!1,this.sunGlow.scaling.setAll(420),this.state=I.compute(18.1),this.apply(18.1,!0)}static compute(t){let e=(t%24+24)%24,s=f[0],
n=f[f.length-1];for(let d=0;d<f.length-1;d++)if(e>=f[d].h&&e<=f[d+1].h){s=f[d],n=f[d+1];break}const o=n.h===s.h?0:(e-s.h)/(n.h-s.h),i=(e-6)/13,l=Math.sin(i*Math.PI)*1.15;
let a,u,h;i>0&&i<1?(a=Math.cos(i*Math.PI)*Math.cos(l),u=Math.sin(l),h=.35*Math.cos(l)):(a=-.45,u=.72,h=.52);const b=Math.hypot(a,u,h)||1,M=new S(a/b,u/b,h/b),G=e>=5&&e<7.2?"Dawn":e>=7.2&&e<17?"Day":e>=17&&e<19.2?"Sunset":e>=19.2&&e<20.6?"Dusk":"Night";
return{hour:e,phase:G,night:c(s.night,n.night,o),sunDir:M,top:m(s.top,n.top,o),mid:m(s.mid,n.mid,o),hor:m(s.hor,n.hor,o),gnd:m(s.gnd,n.gnd,o),sun:m(s.sun,n.sun,o),sunI:c(
s.sunI,n.sunI,o),hemi:c(s.hemi,n.hemi,o),fog:c(s.fog,n.fog,o),amb:m(s.amb,n.amb,o)}}update(t,e,s,n){if(this.focus.set(s,0,n),this.apply(t,!1),this.skyTimer+=e,this.skyTimer>.35&&(
this.skyTimer=0,this.drawSky()),this.envTimer+=e,this.envTimer>1.4){this.envTimer=0;const o=this.state,i=o.top.map(l=>Math.round(l/12)).join(",")+"|"+o.hor.map(l=>Math.round(
l/12)).join(",")+"|"+o.sunI.toFixed(1);i!==this.lastEnvKey&&(this.lastEnvKey=i,this.refreshEnvCube())}}onCubes=null;refreshNow(){this.lastEnvKey="",this.refreshEnvCube()}
refreshEnvCube(){try{const t=this.state,e=E(this.scene,t.top,t.hor,t.gnd,t.sun,.72),s=E(this.scene,t.top,t.hor,t.gnd,t.sun,.72),n=E(this.scene,t.top,t.hor,t.gnd,t.sun,.72)
;e.level=.34,s.level=.95,n.level=.42;const o=this.envCubes;this.envCubes=[e,s,n],this.onCubes?.(e,s,n),o.length&&setTimeout(()=>{for(const i of o)try{i.dispose()}catch{}}
,400)}catch(t){console.warn("[BSC] env cube failed",t)}}drawSky(){const t=this.state,e=this.skyTex.getContext(),s=512,n=1024,o=e.createLinearGradient(0,0,0,n),i=a=>`rgb(${Math.round(a[0])},${Math.round(a[1])},${Math.round(a[2])})`;
if(o.addColorStop(0,i(t.top)),o.addColorStop(.33,i(t.top)),o.addColorStop(.435,i(t.mid)),o.addColorStop(.495,i(t.hor)),o.addColorStop(.505,i(t.hor)),o.addColorStop(.54,i(
t.gnd)),o.addColorStop(1,i(t.gnd)),e.fillStyle=o,e.fillRect(0,0,s,n),t.night>.2){let a=1234567;const u=()=>(a=a*1664525+1013904223>>>0,a/4294967296);for(let h=0;h<190;h++)
{const b=u()*s,M=u()*u()*n*.43,G=.35+u()*.65,d=.6+u()*1.3;e.fillStyle=`rgba(235,240,255,${(G*(t.night-.2)*1.05).toFixed(3)})`,e.beginPath(),e.arc(b,M,d,0,Math.PI*2),e.fill(
)}}{let a=424242;const u=()=>(a=a*1664525+1013904223>>>0,a/4294967296),h=.45+(1-t.night)*.55,b=[Math.min(255,t.sun[0]*.75+t.hor[0]*.35*h),Math.min(255,t.sun[1]*.72+t.hor[1]*.35*h)
,Math.min(255,t.sun[2]*.68+t.hor[2]*.35*h)],M=[t.mid[0]*.62,t.mid[1]*.62,t.mid[2]*.66],G=n*.34;for(let d=0;d<2;d++){const V=d===0?26:20;for(let D=0;D<V;D++){const C=u()*s,
y=n*.12+u()*G,R=30+u()*95,$=6+u()*16,p=d===0?b:M,z=(d===0?.2:.16)*(.55+(1-t.night)*.6)*(1-y/(n*.52)*.5);for(const v of[-s,0,s]){const x=e.createRadialGradient(C+v,y-(d===0?$*.35:0)
,1,C+v,y,R);x.addColorStop(0,`rgba(${p[0]|0},${p[1]|0},${p[2]|0},${z.toFixed(3)})`),x.addColorStop(.6,`rgba(${p[0]|0},${p[1]|0},${p[2]|0},${(z*.45).toFixed(3)})`),x.addColorStop(
1,`rgba(${p[0]|0},${p[1]|0},${p[2]|0},0)`),e.save(),e.translate(C+v,y),e.scale(1,$/R),e.translate(-(C+v),-y),e.fillStyle=x,e.beginPath(),e.arc(C+v,y,R,0,Math.PI*2),e.fill(
),e.restore()}}}}const l=e.createLinearGradient(0,n*.43,0,n*.52);l.addColorStop(0,i([t.hor[0],t.hor[1],t.hor[2]]).replace("rgb","rgba").replace(")",",0)")),l.addColorStop(
.75,`rgba(${t.hor[0]|0},${t.hor[1]|0},${t.hor[2]|0},0.35)`),l.addColorStop(1,`rgba(${t.hor[0]|0},${t.hor[1]|0},${t.hor[2]|0},0)`),e.fillStyle=l,e.fillRect(0,n*.43,s,n*.09)
,this.skyTex.update(!1)}apply(t,e){const s=I.compute(t),n=H;if(n>.001){const a=[104,112,126],u=[150,156,166],h=Math.min(1,n*1.15);s.top=m(s.top,a,.62*h),s.mid=m(s.mid,u,.56*h)
,s.hor=m(s.hor,u,.5*h),s.gnd=m(s.gnd,[58,62,72],.45*h),s.sun=m(s.sun,[188,194,204],.62*h),s.sunI*=1-.52*h,s.hemi*=1-.16*h,s.fog=s.fog*(1+1.5*h)+45e-5*h}this.state=s;const o=s.sunDir,
i=o.clone();i.y<.32&&(i.y=.32,i.normalize()),this.sun.direction.set(-i.x,-i.y,-i.z),this.sun.position.set(this.focus.x+i.x*190,i.y*190,this.focus.z+i.z*190),this.sun.intensity=s.sunI,
this.sun.diffuse=w(A(s.sun,.5)),this.sun.specular=w(A(s.sun,.4)),this.hemi.intensity=s.hemi,this.hemi.diffuse=w(O(s.mid,.72,.22),.95),this.hemi.groundColor=w(O(s.gnd,.6,.2)
,1.1),this.scene.fogDensity=s.fog,this.scene.fogColor=w(s.hor,.82),this.scene.ambientColor=w(s.amb,.35),this.scene.clearColor=new N(s.hor[0]/255,s.hor[1]/255,s.hor[2]/255,
1);const l=o.y>.015;if(this.sunMesh.setEnabled(l),this.sunGlow.setEnabled(o.y>-.12),l){this.sunMesh.position.set(this.focus.x+o.x*1100,o.y*1100,this.focus.z+o.z*1100);const a=3.2;
this.sunMat.emissiveColor.set(s.sun[0]/255*a,s.sun[1]/255*a,s.sun[2]/255*a)}if(o.y>-.12){this.sunGlow.position.set(this.focus.x+o.x*1040,o.y*1040,this.focus.z+o.z*1040);const a=1.5+s.sunI*.35;
this.sunGlowMat.emissiveColor.set(s.sun[0]/255*a,s.sun[1]/255*a,s.sun[2]/255*a);const u=360+s.sunI*120;this.sunGlow.scaling.setAll(u)}e&&(this.drawSky(),this.skyTimer=0,this.refreshEnvCube(
),this.envTimer=0)}}function Q(r,t){}export{I as Environment,Q as qualityPipeline,J as setEnvRain};
