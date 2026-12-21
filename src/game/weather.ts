// @ts-nocheck
import*as s from"three";import{groundY as w}from"./constants";import{createSplashTexture as F}from"./textures";class B{rain=.02;target=0;hold=45;step=0;windX=1.9;
windZ=.5;windT=0;low;drops;dropMat;pos;dx;dy;dz;dspd;count;splashes;splashMat;spPos;spLife;spMax;spCount;spAcc=0;papers;paperList=[];paperMat;m4=new s.Matrix4;q=new s.Quaternion;
v3=new s.Vector3;s3=new s.Vector3;e=new s.Euler;constructor(e,M){this.low=M;const n=M?800:1900;this.count=n,this.pos=new Float32Array(n*6),this.dx=new Float32Array(n),this.dy=new Float32Array(
n),this.dz=new Float32Array(n),this.dspd=new Float32Array(n);const d=new s.BufferGeometry;d.setAttribute("position",new s.BufferAttribute(this.pos,3)),d.boundingSphere=new s.Sphere(new s.Vector3,
200),this.dropMat=new s.LineBasicMaterial({color:12176874,transparent:!0,opacity:.4,depthWrite:!1,blending:s.AdditiveBlending,fog:!1}),this.drops=new s.LineSegments(
d,this.dropMat),this.drops.frustumCulled=!1,this.drops.renderOrder=5,this.drops.visible=!1,e.root.add(this.drops);for(let i=0;i<n;i++)this.dx[i]=(Math.random()-.5)*92,this.dz[i]=(
Math.random()-.5)*92,this.dy[i]=1+Math.random()*22,this.dspd[i]=20+Math.random()*12;this.spCount=M?14:38,this.spPos=new Float32Array(this.spCount*3),this.spLife=new Float32Array(
this.spCount),this.spMax=new Float32Array(this.spCount);for(let i=0;i<this.spCount;i++)this.spPos[i*3+1]=-50,this.spLife[i]=0,this.spMax[i]=1;const m=new s.BufferGeometry;
m.setAttribute("position",new s.BufferAttribute(this.spPos,3)),m.boundingSphere=new s.Sphere(new s.Vector3,200);const f=F(e);this.splashMat=new s.PointsMaterial({map:f.tex,
size:.5,sizeAttenuation:!0,transparent:!0,opacity:.75,depthWrite:!1,blending:s.AdditiveBlending,color:14674431}),this.splashes=new s.Points(m,this.splashMat),this.splashes.frustumCulled=!1,
this.splashes.renderOrder=4,this.splashes.visible=!1,e.root.add(this.splashes);const r=M?5:12,u=new s.PlaneGeometry(.34,.24);this.paperMat=new s.MeshBasicMaterial({color:14209730,
side:s.DoubleSide,transparent:!0,opacity:.9}),this.papers=new s.InstancedMesh(u,this.paperMat,r),this.papers.frustumCulled=!1,this.papers.instanceMatrix.setUsage(s.DynamicDrawUsage)
;for(let i=0;i<r;i++)this.paperList.push({x:(Math.random()-.5)*70,y:.2,z:(Math.random()-.5)*70,vx:0,vz:0,spin:1+Math.random()*2,phase:Math.random()*6,life:Math.random()*8}
),this.m4.makeTranslation(0,-60,0),this.papers.setMatrixAt(i,this.m4);e.root.add(this.papers)}update(e,M,n,d,m=3){if(this.hold-=e,this.hold<=0){const h=[0,.28,.62,.9,1,.7,
.35,.12,0];this.step=(this.step+1)%h.length,this.target=h[this.step],this.hold=26+Math.random()*34}const f=this.target>this.rain?.028:.018;this.rain+=Math.max(-f*e,Math.min(
f*e,this.target-this.rain));const r=this.rain;this.windT+=e;const u=this.windX+Math.sin(this.windT*.31)*.9,i=this.windZ+Math.cos(this.windT*.23)*.7,b=r>.04;if(this.drops.visible=b,
b){const h=Math.floor(this.count*Math.min(1,r*1.25)),t=1+r*.35,l=.42+r*.34;for(let a=0;a<this.count;a++){if(a>=h){this.pos[a*6+1]=-100,this.pos[a*6+4]=-100;continue}let o=this.dy[a]-this.dspd[a]*t*e,
p=this.dx[a]+u*e*1.6,v=this.dz[a]+i*e*1.6;(o<0||Math.abs(p)>46||Math.abs(v)>46)&&(p=(Math.random()-.5)*90,v=(Math.random()-.5)*90,o=18+Math.random()*8),this.dx[a]=p,this.dy[a]=o,
this.dz[a]=v;const A=n+p,g=m-2+o,z=d+v,E=l/24,c=a*6;this.pos[c]=A,this.pos[c+1]=g,this.pos[c+2]=z,this.pos[c+3]=A-u*E,this.pos[c+4]=g+l,this.pos[c+5]=z-i*E}this.drops.geometry.attributes.position.needsUpdate=!0,
this.dropMat.opacity=.22+r*.26}const y=r>.12;if(this.splashes.visible=y,y){this.spAcc+=e*(this.low?18:46)*r;let h=Math.floor(this.spAcc);this.spAcc-=h;for(let t=0;t<this.spCount;
t++){if(h>0&&this.spLife[t]<=0){h--;const l=Math.random()*Math.PI*2,a=1.5+Math.pow(Math.random(),.7)*24,o=n+Math.cos(l)*a,p=d+Math.sin(l)*a;this.spPos[t*3]=o,this.spPos[t*3+1]=w(
o,p)+.06,this.spPos[t*3+2]=p,this.spMax[t]=.32+Math.random()*.22,this.spLife[t]=this.spMax[t]}this.spLife[t]>0&&(this.spLife[t]-=e,this.spLife[t]<=0&&(this.spPos[t*3+1]=-50)
)}this.splashes.geometry.attributes.position.needsUpdate=!0,this.splashMat.opacity=.35+r*.45,this.splashMat.size=.32+r*.26}const x=.35+r*.9+.45*Math.abs(Math.sin(this.windT*.31)
);for(let h=0;h<this.paperList.length;h++){const t=this.paperList[h];if(t.life-=e,t.life<=0||Math.abs(t.x-n)>55||Math.abs(t.z-d)>55){const o=Math.random()*Math.PI*2,p=6+Math.random(
)*34;t.x=n+Math.cos(o)*p,t.z=d+Math.sin(o)*p,t.y=w(t.x,t.z)+.05+Math.random()*.1,t.vx=0,t.vz=0,t.life=7+Math.random()*9,t.phase=Math.random()*6}t.vx+=(u*x-t.vx)*1.4*e,t.vz+=(
i*x-t.vz)*1.4*e,t.x+=t.vx*e,t.z+=t.vz*e,t.phase+=e*t.spin;const l=Math.max(0,Math.sin(t.phase*.9))*(.25+.55*Math.abs(t.vx)*.2),a=w(t.x,t.z)+.04;t.y+=(a+l-t.y)*Math.min(1,
3*e),this.e.set(Math.sin(t.phase*1.3)*.9,t.phase*.7,Math.cos(t.phase)*.7),this.q.setFromEuler(this.e),this.v3.set(t.x,t.y,t.z),this.s3.set(1,1,1),this.m4.compose(this.v3,
this.q,this.s3),this.papers.setMatrixAt(h,this.m4)}return this.papers.instanceMatrix.needsUpdate=!0,r}}export{B as Weather};
