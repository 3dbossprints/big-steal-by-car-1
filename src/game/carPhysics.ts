// @ts-nocheck
import{clamp as x}from"./constants";function L(t,o,s){const n=t.spec,g=Math.sin(t.yaw),C=Math.cos(t.yaw),v=Math.cos(t.yaw),p=-Math.sin(t.yaw);let e=t.vx*g+t.vz*C,
b=t.vx*v+t.vz*p;const a=x(o.throttle,-1,1);t.braking=!t.wrecked&&(a<-.01&&e>.8||o.handbrake&&Math.abs(e)>.8);let l=0;a>.01?e<-.8?(e=Math.min(0,e+n.brake*s*a),l=.03):(e+=a*n.accel*Math.max(
.1,1-e/n.maxSpeed)*s,l=-.022):a<-.01&&(e>.8?(e=Math.max(0,e+n.brake*s*a),l=.035):(e+=a*n.accel*.62*Math.max(.15,1+e/(n.maxSpeed*.3))*s,l=.012)),e-=e*(.16+.24*Math.abs(e)/n.maxSpeed)
*s,Math.abs(a)<.05&&(e-=Math.sign(e)*Math.min(Math.abs(e),1.5*s)),o.handbrake&&(e-=Math.sign(e)*Math.min(Math.abs(e),n.brake*.62*s));const h=Math.min(4,t.flatTyres??0);h>0&&(
e-=Math.sign(e)*Math.min(Math.abs(e),1.5*h*s));const w=n.maxSpeed*(1-.16*h);e=x(e,-w*.34,w);const i=1/(1+Math.abs(e)*.03);let f=x(o.steer,-1,1)*n.steerMax*i*(1-.12*h);if(
h>0&&Math.abs(e)>1){const B=(t.tyres[0]?1:0)-(t.tyres[1]?1:0);f+=B*.026*Math.min(1,Math.abs(e)/8)*Math.sign(e)}const m=4.4;t.steer+=x(f-t.steer,-m*s,m*s);const z=(o.handbrake?15.5:10.8)
*(t.wrecked?.4:1)*(1-.14*h);let M=e*Math.tan(t.steer)/n.wheelBase;const y=z/Math.max(Math.abs(e),3.6);M=x(M,-y,y),t.yawRate+=(M-t.yawRate)*(1-Math.exp(-9*s)),Math.abs(e)<.3&&(
t.yawRate*=Math.exp(-12*s)),t.yaw+=t.yawRate*s;const u=g*e+v*b,R=C*e+p*b,S=Math.sin(t.yaw),T=Math.cos(t.yaw),W=Math.cos(t.yaw),c=-Math.sin(t.yaw),r=u*S+R*T;let k=u*W+R*c;
const d=Math.pow(.74,h),I=(t.wrecked?1.4:o.handbrake?1.45:n.grip*(1-.3*x(Math.abs(r)/n.maxSpeed,0,1)))*d;k*=Math.exp(-I*s),t.vx=S*r+W*k,t.vz=T*r+c*k,t.x+=t.vx*s,t.z+=t.vz*s,
t.vf=r,t.vl=k;const P=x(-t.steer*t.vf*.0085,-.085,.085);return t.roll+=(P-t.roll)*Math.min(1,7*s),t.pitch+=(l-t.pitch)*Math.min(1,5*s),{slip:Math.abs(k)}}function F(t,o){
const s=t.spec,n=Math.sin(t.yaw),g=Math.cos(t.yaw),C=s.width*.5,v=s.length*.25;let p=0,e=0,b=0;for(let a=0;a<2;a++){const l=a===0?1:-1,h=t.x+n*v*l,w=t.z+g*v*l,i=o.collideCircle(
h,w,C);if(!i.hit)continue;t.x+=i.x-h,t.z+=i.z-w;const f=Math.hypot(i.nx,i.nz);if(f>1e-5){const m=i.nx/f,z=i.nz/f,M=t.vx*m+t.vz*z;if(M<0){const y=-M;t.vx-=m*M*1.03,t.vz-=z*M*1.03,
t.vx*=.9,t.vz*=.9,t.yawRate*=.6,y>p&&(p=y,e=m,b=z)}}}return{impact:p,nx:e,nz:b}}function j(t,o,s){const n=Math.exp(-2.4*o);t.braking=!1,t.vx*=n,t.vz*=n,t.x+=t.vx*o,t.z+=t.vz*o,
t.vf*=n,t.steer*=Math.exp(-3*o),t.roll*=Math.exp(-2*o),t.speed>.4&&F(t,s),t.speed<.2&&(t.vx=0,t.vz=0)}export{F as resolveCarWorld,L as stepCar,j as stepPhysicsCar};
