// @ts-nocheck
// First part of actors.ts. The rest is in actors.ts, which imports from here.
import*as f from"three";
import{Color3 as b,Mesh as mt,MeshBuilder as st,PhysicsShapeType as ft,
StandardMaterial as R,TransformNode as xt}from"./needle";
import{angleLerp as $,clamp as A,HALF as W,N as tt,P as V,ROAD_HALF as ot,wrapAngle as rt}from"./constants";
import{
makeRng as it}from"./rng";
import{LOOKS as ht,createFabricTexture as yt,createFaceTexture as wt,createHairTexture as gt,createPantsTexture as bt,createSkinTexture as Mt}from"./skins";

import{Et}from'./actors';
const pt={key:"cop",build:"jacket",shirt:"#1b2544",shirt2:"#d7e3ff",pants:"#141a2e",skin:"#d9a173",hair:"#16120f",hairStyle:"cap",logo:"VCPD",shorts:!1,
capColor:"#10162a"},dt={key:"cop_b",build:"jacket",shirt:"#233056",shirt2:"#f2f4f8",pants:"#161c30",skin:"#a8703f",hair:"#16120f",hairStyle:"cap",logo:"VCPD",shorts:!1,capColor:"#0f1526"}
,Pt={key:"thug",build:"hoodie",shirt:"#1f2430",shirt2:"#c2243a",pants:"#15151c",skin:"#c4885a",hair:"#16120f",hairStyle:"short",logo:"",shorts:!1},X=1.02,zt=.94,lt=.42,ct=.27;

function u(H,t=0,e=0,n=0,a=0,s=0,r=0,c=1,o=1,i=1){const h=new f.Matrix4,M=new f.Quaternion().setFromEuler(new f.Euler(a,s,r,"YXZ"));return h.compose(new f.Vector3(t,e,n)
,M,new f.Vector3(c,o,i)),H.applyMatrix4(h),H}
function L(H){const t=[],e=[],n=[];for(const s of H){const r=s.index?s.toNonIndexed():s,c=r.attributes.position,o=r.attributes.normal,
i=r.attributes.uv;for(let h=0;h<c.count;h++)t.push(c.getX(h),c.getY(h),c.getZ(h)),o?e.push(o.getX(h),o.getY(h),o.getZ(h)):e.push(0,1,0),i?n.push(i.getX(h),i.getY(h)):n.push(
0,0);r!==s&&r.dispose(),s.dispose()}const a=new f.BufferGeometry;return a.setAttribute("position",new f.Float32BufferAttribute(t,3)),a.setAttribute("normal",new f.Float32BufferAttribute(
e,3)),a.setAttribute("uv",new f.Float32BufferAttribute(n,2)),a.computeBoundingSphere(),a.computeBoundingBox(),a}
function et(H,t,e,n=8,a=0){const s=[];return s.push(u(new f.CylinderGeometry(
H,t,e,n,1,!1,-Math.PI,Math.PI*2),0,-e/2,0)),a>0&&s.push(u(d(a,n),0,-e,0)),L(s)}
function d(H,t=8){return new f.SphereGeometry(H,t,Math.max(5,Math.round(t*.65)))}
function nt(
H,t,e,n=.1){const a=new R(t,H);return a.diffuseTexture=e,a.diffuseColor=new b(1,1,1),a.specularColor=new b(n,n,n*1.1),a.specularPower=24,a}
class Gt{constructor(t,e){this.scene=t;
this.shadow=e;this.gunMat=new R("handGunMat",t),this.gunMat.diffuseColor=new b(.07,.075,.09),this.gunMat.specularColor=new b(.5,.5,.55),this.gunMat.specularPower=80,this.stripeMat=new R(
"stripeMat",t),this.stripeMat.diffuseColor=new b(.9,.95,1),this.stripeMat.emissiveColor=new b(.25,.45,.55),this.eyeMat=new R("eyeMat",t),this.eyeMat.diffuseColor=new b(.045,
.035,.035),this.eyeMat.specularColor=new b(.85,.85,.85),this.eyeMat.specularPower=140,this.bandMat=new R("reflBandMat",t),this.bandMat.diffuseColor=new b(.85,.88,.92),this.bandMat.emissiveColor=new b(
.12,.13,.14),this.beltMat=new R("beltMat",t),this.beltMat.diffuseColor=new b(.05,.045,.04),this.beltMat.specularColor=new b(.3,.28,.25),this.beltMat.specularPower=50,this.soleMat=new R(
"soleMat",t),this.soleMat.diffuseColor=new b(.035,.035,.04),this.soleMat.specularColor=new b(.08,.08,.09),this.soleMat.specularPower=20}scene;shadow;looks=new Map;gunMat;
stripeMat;eyeMat;bandMat;faceMats=new Map;faceGeo=null;beltMat;soleMat;seed=100;variantSeq=0;traits(t,e){let n=2166136261;for(let s=0;s<t.key.length;s++)n=Math.imul(n^t.key.charCodeAt(
s),16777619);const a=it((n^e*2654435761)>>>0);return{seed:Math.floor(a.next()*9e3)+e*13,height:.94+a.next()*.12,width:.93+a.next()*.14,headW:.93+a.next()*.13,headH:.95+a.next(
)*.1,jaw:.9+a.next()*.18}}faceMat(t,e,n){const a=t.key+":"+e;let s=this.faceMats.get(a);return s||(s=new R("face_"+a,this.scene),s.diffuseTexture=wt(this.scene,t,n,e),s.diffuseColor=new b(
1,1,1),s.emissiveColor=new b(.02,.018,.016),s.specularColor=new b(.16,.14,.13),s.specularPower=28,this.faceMats.set(a,s)),s}matsFor(t){let e=this.looks.get(t.key);if(e)return e;
const n=this.seed++,a=new R("shoe_"+t.key,this.scene);a.diffuseColor=new b(.055,.055,.065),a.specularColor=new b(.18,.18,.2),a.specularPower=40;const s=new R("cap_"+t.key,
this.scene);return s.diffuseColor=b.FromHexString(t.capColor??t.hair),s.specularColor=new b(.15,.15,.18),s.specularPower=30,e={shirt:nt(this.scene,"shirt_"+t.key,yt(this.scene,
t,n)),pants:nt(this.scene,"pants_"+t.key,bt(this.scene,t,n)),skin:nt(this.scene,"skin_"+t.key,Mt(this.scene,t.skin,n),.22),hair:nt(this.scene,"hair_"+t.key,gt(this.scene,
t.hair,n),.18),shoe:a,cap:s},this.looks.set(t.key,e),e}create(t,e,n=!1){const a=this.scene,s=this.shadow,r=this.matsFor(t),c=e??this.variantSeq++%6,o=this.traits(t,c),i=st.CreateBox(
"humanRoot",{width:.52,height:1.76,depth:.36},a);i.isVisible=!1,i.isPickable=!1;const h=(C,N,S,T,F=!0)=>{const G=new mt(C,a,N);return G.parent=T,G.material=S,G.isPickable=!1,
G.receiveShadows=!1,s&&F&&s.addShadowCaster(G,!1),G},M=(C,N,S,T,F=0)=>{const G=new xt(C,a);return G.parent=N,G.position.set(S,T,F),G},E=[[0,0],[.15,0],[.172,.03],[.158,.12],
[.172,.22],[.198,.34],[.208,.42],[.186,.47],[.115,.51],[.07,.54],[0,.55]],y=[],I=new f.LatheGeometry(E.map(([C,N])=>new f.Vector2(C,N)),12,-Math.PI,Math.PI*2);y.push(u(I,
0,0,0,0,0,0,1,1,.64)),y.push(u(d(.092,8),.198,.425,0,0,0,0,1,.95,.9)),y.push(u(d(.092,8),-.198,.425,0,0,0,0,1,.95,.9)),(t.build==="jacket"||t.build==="suit")&&(y.push(u(new f.CylinderGeometry(
.092,.118,.085,10,1,!0,-Math.PI,Math.PI*2),0,.5,-.008,0,0,0,1,1,.76)),y.push(u(new f.CylinderGeometry(.212,.206,.035,12,1,!0,-Math.PI,Math.PI*2),0,.435,0,0,0,0,1,1,.645))
),t.build==="hoodie"&&(y.push(u(d(.11,8),0,.485,-.105,0,0,0,1.28,.9,.72)),y.push(u(new f.BoxGeometry(.25,.14,.05),0,.15,.108,-.08,0,0)));const z=h("torso",L(y),r.shirt,i)
;if(z.position.set(0,X,0),t.build==="hivis"){const C=h("reflBand",u(new f.CylinderGeometry(.2,.206,.075,12,1,!0,-Math.PI,Math.PI*2),0,.28,0,0,0,0,1,1,.665),this.bandMat,z,
!1)}const v=L([u(new f.CylinderGeometry(.16,.172,.2,12,1,!1,-Math.PI,Math.PI*2),0,0,0,0,0,0,1,1,.66),u(d(.105,8),.092,-.075,0,0,0,0,1,.95,.74),u(d(.105,8),-.092,-.075,0,0,
0,0,1,.95,.74)]),w=h("hips",v,r.pants,i,!1);w.position.set(0,.99,0),h("belt",L([u(new f.CylinderGeometry(.166,.17,.048,12,1,!0,-Math.PI,Math.PI*2),0,.098,0,0,0,0,1,1,.68)
,u(new f.BoxGeometry(.054,.04,.016),0,.098,.098)]),this.beltMat,w,!1);const p=[u(new f.CylinderGeometry(.05,.062,.11,8,1,!0,-Math.PI,Math.PI*2),0,.03,-.006),u(d(.105,12),
0,.125,.002,0,0,0,.88,1.08,.96),u(d(.075,10),0,.07,.018,0,0,0,.92,.8,.95),u(d(.03,6),0,.108,.098,0,0,0,.62,1.25,.75),u(d(.035,6),.092,.115,-.005,0,0,0,.35,.85,.65),u(d(.035,
6),-.092,.115,-.005,0,0,0,.35,.85,.65)],m=h("head",L(p),r.skin,z);m.position.set(0,.52,0),m.scaling.set(o.headW,o.headH,1),this.faceGeo||(this.faceGeo=new f.SphereGeometry(
.098,12,10,Math.PI/2-.86,1.72,1.1,1.25));const g=h("face",this.faceGeo,this.faceMat(t,c,o.seed),m,!1);g.position.set(0,.118,.01);const x=[],k=(C,N,S,T,F)=>u(new f.SphereGeometry(
.113,10,6,0,Math.PI*2,0,Math.PI*.56),0,N,0,C,0,0,S,T,F);let O=r.hair,l=!1;t.hairStyle==="bald"?(O=r.skin,x.push(k(-.3,.128,.885,1.085,.965))):t.hairStyle==="cap"?(O=r.cap,
l=!0,x.push(k(-.06,.132,.96,1.06,1)),x.push(u(new f.CylinderGeometry(.108,.108,.016,10,1,!1,-Math.PI/2,Math.PI),0,.088,.062,.12,0,0,1.08,1,1.12)),x.push(u(d(.017,6),0,.255,
.004))):t.hairStyle==="long"?(x.push(k(-.3,.128,.94,1.1,.99)),x.push(u(d(.1,8),0,.035,-.068,0,0,0,1.02,1.75,.52)),x.push(u(d(.05,6),.086,.05,-.008,0,0,0,.5,2.2,.9)),x.push(
u(d(.05,6),-.086,.05,-.008,0,0,0,.5,2.2,.9))):t.hairStyle==="bun"?(x.push(k(-.3,.128,.94,1.1,.99)),x.push(u(d(.056,8),0,.222,-.072))):t.hairStyle==="mohawk"?(x.push(u(d(.075,
8),0,.19,-.012,0,0,0,.42,1.15,1.32)),x.push(u(new f.BoxGeometry(.1,.013,.03),0,.165,.088,.2,0,0))):(x.push(k(-.3,.128,.93,1.1,.99)),x.push(u(d(.09,8),0,.192,.058,.28,0,0,
1.02,.36,.62)),x.push(u(new f.BoxGeometry(.016,.062,.04),.083,.105,.012)),x.push(u(new f.BoxGeometry(.016,.062,.04),-.083,.105,.012)));const P=h("hair",L(x),O,m,!1);l&&h(
"badge",u(new f.BoxGeometry(.06,.04,.014),0,.158,.101),this.stripeMat,P,!1);const B=t.build==="tank"?r.skin:r.shirt,_=t.build!=="tank"&&t.build!=="tee",Z=(C,N)=>{const S=M(
N+"P",z,C*.238,.42),T=L([u(d(.086,8),0,0,0,0,0,0,1,.96,.92),et(.074,.06,ct,8,.061)]);h("upperArm",T,B,S,!1);const F=M(N+"E",S,0,-ct),G=[et(.059,.046,.25,8,0)];_&&G.push(u(
new f.CylinderGeometry(.053,.056,.055,8,1,!1,-Math.PI,Math.PI*2),0,-.215,0)),h("foreArm",L(G),_?r.shirt:r.skin,F,!1);const at=L([u(d(.048,8),0,-.292,.006,0,0,0,.82,1.16,.95)
,u(d(.019,6),C*-.026,-.296,.03,0,0,C*.6,.9,1.7,.9),u(new f.BoxGeometry(.066,.036,.03),0,-.334,.01,.1,0,0)]);return h("hand",at,r.skin,F,!1),{pivot:S,elbow:F}},D=Z(1,"armP")
,q=Z(-1,"armN"),Q=h("handGun",L([u(new f.BoxGeometry(.034,.05,.22),0,-.3,.12),u(new f.BoxGeometry(.032,.075,.046),0,-.335,.035,.3,0,0)]),this.gunMat,D.elbow,!1);Q.setEnabled(
!1);const j=(C,N)=>{const S=M(N+"P",i,C*.105,zt),T=t.shorts?r.skin:r.pants;h("thigh",et(.094,.068,lt,9,.068),T,S),t.shorts&&h("shortLeg",u(new f.CylinderGeometry(.101,.096,
.21,9,1,!1,-Math.PI,Math.PI*2),0,-.105,0),r.pants,S);const F=M(N+"K",S,0,-lt);h("shin",et(.066,.049,.38,9,0),T,F);const G=M(N+"F",F,0,-.38,0),at=u(new f.CapsuleGeometry(.05,
.13,3,8),0,-.093,.058,Math.PI/2,0,0,1.04,1,.9),ut=u(d(.05,8),0,-.072,-.01,0,0,0,.95,.95,1.05);h("shoe",L([at,ut]),r.shoe,G,!1);const J=st.CreateBox("sole",{width:.108,height:.026,
depth:.278},a);return J.parent=G,J.position.set(0,-.142,.05),J.material=this.soleMat,J.isPickable=!1,{pivot:S,knee:F,foot:G}},Y=j(1,"legP"),K=j(-1,"legN");return n||i.scaling.set(
o.width,o.height,o.width),{root:i,torso:z,head:m,hair:P,armP:D.pivot,armN:q.pivot,elbowP:D.elbow,elbowN:q.elbow,legP:Y.pivot,legN:K.pivot,kneeP:Y.knee,kneeN:K.knee,footP:Y.foot,
footN:K.foot,face:g,gun:Q,look:t}}setGun(t,e){t.gun.setEnabled(e)}pose(t,e,n,a=!1,s=0,r=0){const c=Math.sin(e),o=Math.cos(e),i=A(n,0,1),h=a?1.02:.6,M=a?.95:.5;t.legP.rotation.x=c*h*i,
t.legN.rotation.x=-c*h*i,t.legP.rotation.z=.035-o*.02*i,t.legN.rotation.z=-.035-o*.02*i,t.legP.rotation.y=0,t.legN.rotation.y=0;const E=a?.32:.07,y=a?1.32:.66;t.kneeP.rotation.x=(
E+Math.max(0,o)*y)*i,t.kneeN.rotation.x=(E+Math.max(0,-o)*y)*i;const I=-(t.legP.rotation.x+t.kneeP.rotation.x*.9),z=-(t.legN.rotation.x+t.kneeN.rotation.x*.9);t.footP.rotation.x=A(
I*.82+Math.max(0,c)*(a?.34:.2)*i,-.55,.6),t.footN.rotation.x=A(z*.82+Math.max(0,-c)*(a?.34:.2)*i,-.55,.6),t.footP.rotation.z=0,t.footN.rotation.z=0;const v=a?-.24:-.04;t.armP.rotation.x=-c*M*i+v*i,
t.armN.rotation.x=c*M*i+v*i,t.armP.rotation.y=0,t.armN.rotation.y=0,t.armP.rotation.z=-.08-(a?.06:.01)-o*.015*i,t.armN.rotation.z=.08+(a?.06:.01)+o*.015*i;const w=a?.9:.14,
p=a?.62:.3;t.elbowP.rotation.x=-(.05+w*i+Math.max(0,c)*p*i),t.elbowN.rotation.x=-(.05+w*i+Math.max(0,-c)*p*i);const m=Math.abs(o)*(a?.048:.022)*i+(1-i)*Math.sin(e*.5)*.005;
t.torso.position.y=X+m-(a?.03:.012)*i,t.torso.rotation.x=(a?.19:.04)*i,t.torso.rotation.y=-c*(a?.18:.085)*i,t.torso.rotation.z=c*(a?.04:.028)*i;const g=A(s,-.9,.9);t.head.rotation.x=-t.torso.rotation.x*.75+A(
r,-.35,.35),t.head.rotation.y=-t.torso.rotation.y*.6+g,t.head.rotation.z=-t.torso.rotation.z*.6}applyFlinch(t,e){if(e<=0)return;const n=A(e,0,1);t.torso.rotation.x-=.32*n,
t.torso.rotation.y+=.2*n,t.torso.position.y-=.035*n,t.head.rotation.x-=.3*n,t.head.rotation.y+=.18*n,t.armP.rotation.x-=.55*n,t.armP.rotation.z-=.25*n,t.elbowP.rotation.x-=.6*n,
t.armN.rotation.x-=.35*n,t.armN.rotation.z+=.2*n,t.legP.rotation.x-=.18*n,t.kneeP.rotation.x+=.3*n,t.legN.rotation.x+=.12*n,t.kneeN.rotation.x+=.22*n}poseAim(t,e,n=!0){e?(
t.torso.position.y=X-.02,t.torso.rotation.x=.05,t.torso.rotation.y=-.22,t.torso.rotation.z=0,t.armP.rotation.x=-Math.PI/2-.05,t.armP.rotation.y=0,t.armP.rotation.z=-.27,t.elbowP.rotation.x=-.08,
t.armN.rotation.x=-Math.PI/2+.12,t.armN.rotation.y=0,t.armN.rotation.z=.46,t.elbowN.rotation.x=-.6,t.legP.rotation.x=.16,t.legN.rotation.x=-.14,t.legP.rotation.z=-.05,t.legN.rotation.z=.05,
t.legP.rotation.y=0,t.legN.rotation.y=0,t.kneeP.rotation.x=.16,t.kneeN.rotation.x=.22,t.head.rotation.x=-.04,t.head.rotation.y=.2,t.head.rotation.z=0,t.gun.setEnabled(n))
:t.gun.setEnabled(!1)}poseFight(t,e){const n=Math.sin(e*14)*.5+.5;t.torso.position.y=X-.03,t.torso.rotation.x=.12,t.torso.rotation.y=-.2-n*.22,t.torso.rotation.z=0,t.armP.rotation.x=-1.05-n*.55,
t.armP.rotation.y=0,t.armP.rotation.z=-.14,t.elbowP.rotation.x=-1.35+n*.8,t.armN.rotation.x=-1.15,t.armN.rotation.y=0,t.armN.rotation.z=.18,t.elbowN.rotation.x=-1.55,t.legP.rotation.x=.22+n*.05,
t.legN.rotation.x=-.2,t.legP.rotation.z=-.06,t.legN.rotation.z=.06,t.kneeP.rotation.x=.22,t.kneeN.rotation.x=.25,t.head.rotation.x=-.1,t.head.rotation.y=.16,t.head.rotation.z=0,
t.gun.setEnabled(!1)}posePunch(t,e){const n=Math.sin(Math.PI*A(e,0,1));t.torso.position.y=X-.015,t.torso.rotation.x=.07,t.torso.rotation.y=-.12-n*.34,t.torso.rotation.z=-n*.07,
t.armP.rotation.x=-1.2-n*.85,t.armP.rotation.y=0,t.armP.rotation.z=-.3-n*.14,t.elbowP.rotation.x=-.3-(1-n)*1,t.armN.rotation.x=-.95,t.armN.rotation.y=0,t.armN.rotation.z=.2,
t.elbowN.rotation.x=-1.5,t.legP.rotation.x=.18,t.legN.rotation.x=-.16,t.legP.rotation.z=-.05,t.legN.rotation.z=.05,t.kneeP.rotation.x=.16+n*.1,t.kneeN.rotation.x=.22,t.head.rotation.x=-.05,
t.head.rotation.y=.16+n*.2,t.head.rotation.z=0,t.gun.setEnabled(!1)}}
function vt(H){return H.pick(ht)}
class Tt{human;x=10.4;z=10.4;y=.14;vy=0;yaw=Math.PI*.75;vx=0;vz=0;
onGround=!0;phase=0;moveAmt=0;inCar=!1;lastHurt=-10;crouched=!1;punchT=-1;constructor(t,e){this.human=e.create(ht[0],0,!0);const n=st.CreateBox("jacketStripe",{width:.409,
height:.055,depth:.277},t);n.parent=this.human.torso,n.position.set(0,.3,0);const a=new R("jacketStripe",t);a.diffuseColor=new b(.9,.95,1),a.emissiveColor=new b(.25,.45,.55)
,n.material=a,n.isPickable=!1}punch(){this.punchT=0}place(t,e,n){this.x=t,this.z=e,this.y=.14,this.vy=0,this.yaw=n,this.vx=0,this.vz=0,this.onGround=!0,this.inCar=!1,this.crouched=!1,
this.punchT=-1,this.human.root.setEnabled(!0),this.human.root.scaling.set(1,1,1),this.sync()}setInCar(t){this.inCar=t,this.human.root.setEnabled(!t),t&&(this.vx=0,this.vz=0,
this.crouched=!1,this.human.root.scaling.set(1,1,1))}sync(){this.human.root.position.set(this.x,this.y,this.z),this.human.root.rotation.y=this.yaw,this.human.root.rotation.x=0}
update(t,e,n,a,s,r){const c=Math.sin(n),o=Math.cos(n),i=Math.cos(n),h=-Math.sin(n);let M=c*e.mz+i*e.mx,E=o*e.mz+h*e.mx;const y=Math.hypot(M,E);y>.01&&(M/=y,E/=y),this.crouched=!!e.crouch&&this.onGround;
const I=this.crouched?.55:1,z=y>.01?(e.sprint&&!this.crouched?7.4:4.4)*I:0,v=1-Math.exp(-(y>.01?13:16)*t);this.vx+=(M*z-this.vx)*v,this.vz+=(E*z-this.vz)*v;let w=this.x+this.vx*t,
p=this.z+this.vz*t;const m=a.collideCircle(w,p,.36);m.hit&&(w=m.x,p=m.z);for(let l=0;l<s.length;l++){const P=s[l],B=w-P.x,_=p-P.z;if(Math.abs(B)>4.5||Math.abs(_)>4.5)continue;
const Z=Math.sin(P.yaw),D=Math.cos(P.yaw),q=Math.cos(P.yaw),Q=-Math.sin(P.yaw),j=B*q+_*Q,Y=B*Z+_*D,K=P.spec.width/2+.3,C=P.spec.length/2+.3;if(Math.abs(j)<K&&Math.abs(Y)<C)
{const N=K-Math.abs(j),S=C-Math.abs(Y);if(N<S){const T=Math.sign(j)||1;w+=q*N*T,p+=Q*N*T}else{const T=Math.sign(Y)||1;w+=Z*S*T,p+=D*S*T}}}this.x=w,this.z=p;const g=Math.hypot(
this.vx,this.vz);if((e.aim&&!this.crouched?!0:!!e.aim)&&!this.inCar)this.yaw=$(this.yaw,n,1-Math.exp(-18*t));else if(g>.2){const l=Math.atan2(this.vx,this.vz);this.yaw=$(
this.yaw,l,1-Math.exp(-15*t))}const k=a.groundY(this.x,this.z);e.jump&&this.onGround&&(this.vy=7.4,this.onGround=!1),this.y+=this.vy*t,this.vy-=25*t,this.y<=k?(this.y=k,this.vy=0,
this.onGround=!0):this.onGround&&this.y<k+.2?(this.y=k,this.vy=0):this.onGround=!1,this.phase+=t*(2.2+g*1.35);const O=A(g/7.2+(g>.4?.22:0),0,1);if(this.moveAmt+=(O-this.moveAmt)
*Math.min(1,10*t),this.human.root.scaling.y=1,this.punchT>=0&&(this.punchT+=t/.28,this.punchT>=1&&(this.punchT=-1)),this.punchT>=0)r.posePunch(this.human,this.punchT);else if(
e.aim&&e.armed)r.poseAim(this.human,!0,!0);else{r.poseAim(this.human,!1,!1),r.pose(this.human,this.phase,this.moveAmt,g>5.5);const l=this.human;if(!this.onGround)l.legP.rotation.x=-.38,
l.legN.rotation.x=.22,l.kneeP.rotation.x=.6,l.kneeN.rotation.x=.78,l.armP.rotation.x=-.5,l.armN.rotation.x=.35,l.armP.rotation.z=-.32,l.armN.rotation.z=.32,l.elbowP.rotation.x=-.7,
l.elbowN.rotation.x=-.5,l.torso.rotation.x=.08,l.torso.rotation.y=0,l.head.rotation.x=-.06;else if(this.crouched){const P=Math.sin(this.phase),B=this.moveAmt;l.legP.rotation.x=-.5+P*.32*B,
l.legN.rotation.x=-.5-P*.32*B,l.kneeP.rotation.x=1.12+Math.max(0,Math.cos(this.phase))*.3*B,l.kneeN.rotation.x=1.12+Math.max(0,-Math.cos(this.phase))*.3*B,l.torso.position.y=X-.25,
l.torso.rotation.x=.3,l.torso.rotation.y=-P*.08*B,l.torso.rotation.z=0,l.armP.rotation.x=-.55-P*.3*B,l.armN.rotation.x=-.55+P*.3*B,l.armP.rotation.z=-.1,l.armN.rotation.z=.1,
l.elbowP.rotation.x=-.95,l.elbowN.rotation.x=-.95,l.head.rotation.x=-.24,l.head.rotation.y=.06*P*B,l.head.rotation.z=0}this.human.gun.setEnabled(!1)}this.sync()}}
function U(
H,t,e){const n=H*V-W,a=t*V-W,s=n+ot+2,r=n+V-ot-2,c=a+ot+2,o=a+V-ot-2;switch(e&3){case 0:return[s,c];case 1:return[r,c];case 2:return[r,o];default:return[s,o]}}

export{vt,
pt,dt,Pt,U,Gt,Tt};
