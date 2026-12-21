// @ts-nocheck
// Note: this file is the same code as the readable source, compacted to a single-statement-per-line form for transfer.
export type RGB = [number, number, number];

export interface FacadeStyle { [k: string]: any; }
export interface FacadeTextures { [k: string]: any; }
export interface RoadTextures { [k: string]: any; }
export interface SignTextures {
 [k: string]: any; }
import{CubeTexture as N,Texture as $}from"./needle";import{makeRng as A}from"./rng";function k(t,r){const l=document.createElement("canvas");l.width=t,
l.height=r;const e=l.getContext("2d");return{c:l,g:e}}function b(t,r=1){return`rgba(${Math.round(t[0])},${Math.round(t[1])},${Math.round(t[2])},${r})`}function C(t,r){return[Math.min(
255,t[0]*r),Math.min(255,t[1]*r),Math.min(255,t[2]*r)]}function v(t,r,l){return[t[0]+(r[0]-t[0])*l,t[1]+(r[1]-t[1])*l,t[2]+(r[2]-t[2])*l]}function T(t,r){return`rgba(0,0,0,${r})`}
function B(t,r){return b(C(t,1.35),r)}function M(t,r,l=!1,e=4){const i=new $(r.toDataURL("image/png"),t,!1,!0,$.TRILINEAR_SAMPLINGMODE);return i.wrapU=$.WRAP_ADDRESSMODE,
i.wrapV=$.WRAP_ADDRESSMODE,i.anisotropicFilteringLevel=e,l&&(i.hasAlpha=!0),i}function O(t,r,l,e,i,f){for(let c=0;c<i;c++){const a=e.next()*r,o=e.next()*l,u=.8+e.next()*2,
n=e.chance(.5)?255:0;t.fillStyle=`rgba(${n},${n},${n},${f*e.next()})`,t.fillRect(a,o,u,u)}}const Z=[{key:"glass-blue",wall:[62,70,82],glass:[30,50,74],lit:[[255,214,150],
[255,228,184],[244,218,172]],litRatio:.27,windows:"curtain",mat:"glass",frame:[84,92,104]},{key:"brick-red",wall:[118,64,50],glass:[26,36,48],lit:[[255,202,138],[255,224,
172],[250,210,150]],litRatio:.3,windows:"grid",mat:"brick",frame:[44,40,40]},{key:"stone-tan",wall:[166,146,118],glass:[28,40,52],lit:[[255,210,146],[255,230,190],[252,218,
164]],litRatio:.26,windows:"tall",mat:"stone",frame:[52,50,48]},{key:"concrete-slate",wall:[104,108,114],glass:[20,30,42],lit:[[255,208,150],[238,226,198],[255,220,168]],
litRatio:.3,windows:"band",mat:"concrete",frame:[46,50,56]},{key:"glass-teal",wall:[74,90,92],glass:[24,56,64],lit:[[255,216,156],[240,230,204],[255,224,172]],litRatio:.22,
windows:"curtain",mat:"glass",frame:[96,108,108]},{key:"plaster-cream",wall:[182,168,144],glass:[26,36,48],lit:[[255,206,142],[255,230,186],[250,214,158]],litRatio:.28,windows:"grid",
mat:"plaster",frame:[58,54,50]}];function Y(t,r,l,e,i){if(i==="brick"){t.fillStyle=b(v(e,[168,158,144],.5)),t.fillRect(0,0,r,r);const c=12,a=44;for(let o=0;o*c<r;o++){const u=o%2?a/2:0;
for(let n=-a;n<r;n+=a){const S=.82+l.next()*.3,R=l.next()*.22,s=v(C(e,S),[e[0]+26,e[1]+12,e[2]+6],R);t.fillStyle=b(s),t.fillRect(n+u+1,o*c+1,a-2,c-2),l.chance(.08)&&(t.fillStyle=T(
s,.16),t.fillRect(n+u+1,o*c+1,a-2,c-2))}}return}if(i==="stone"){const c=t.createLinearGradient(0,0,0,r);c.addColorStop(0,b(C(e,1.05))),c.addColorStop(1,b(C(e,.92))),t.fillStyle=c,
t.fillRect(0,0,r,r);const a=26;for(let o=0;o*a<r;o++){const u=o%2*48;for(let n=-96+u;n<r;n+=96){const S=.93+l.next()*.14;t.fillStyle=b(C(e,S),.55),t.fillRect(n+1,o*a+1,94,
a-2)}t.fillStyle=T(e,.24),t.fillRect(0,o*a,r,1.5)}for(let o=0;o<28;o++){const u=l.next()*r,n=l.next()*r,S=30+l.next()*90,R=t.createRadialGradient(u,n,1,u,n,S);R.addColorStop(
0,l.chance(.6)?T(e,.1):B(e,.07)),R.addColorStop(1,"rgba(0,0,0,0)"),t.fillStyle=R,t.fillRect(u-S,n-S,S*2,S*2)}return}if(i==="plaster"){const c=t.createLinearGradient(0,0,0,
r);c.addColorStop(0,b(C(e,1.04))),c.addColorStop(.5,b(C(e,.97))),c.addColorStop(1,b(C(e,.9))),t.fillStyle=c,t.fillRect(0,0,r,r);for(let a=0;a<46;a++){const o=l.next()*r,u=l.next(
)*r,n=30+l.next()*110,S=20+l.next()*70;t.fillStyle=l.chance(.5)?T(e,.045):B(e,.05),t.beginPath(),t.ellipse(o,u,n,S,l.next()*3,0,Math.PI*2),t.fill()}return}const f=t.createLinearGradient(
0,0,0,r);f.addColorStop(0,b(C(e,1.08))),f.addColorStop(1,b(C(e,.88))),t.fillStyle=f,t.fillRect(0,0,r,r);for(let c=0;c<=4;c++){const a=c*(r/4);t.fillStyle=T(e,.32),t.fillRect(
a-1,0,2.5,r),t.fillRect(0,a-1,r,2.5),t.fillStyle=B(e,.1),t.fillRect(a+2,0,1.5,r),t.fillRect(0,a+2,r,1.5)}for(let c=0;c<34;c++){const a=l.next()*r,o=l.next()*r,u=30+l.next(
)*120,n=t.createRadialGradient(a,o,1,a,o,u);n.addColorStop(0,l.chance(.65)?T(e,.12):B(e,.07)),n.addColorStop(1,"rgba(0,0,0,0)"),t.fillStyle=n,t.fillRect(a-u,o-u,u*2,u*2)}
for(let c=0;c<26;c++){const a=l.next()*r,o=2+l.next()*7,u=80+l.next()*320,n=l.next()*r,S=t.createLinearGradient(0,n,0,n+u);S.addColorStop(0,T(e,.13)),S.addColorStop(1,"rgba(0,0,0,0)")
,t.fillStyle=S,t.fillRect(a,n,o,u)}}function U(t,r,l,e,i,f,c,a,o){const u=C(c,.98*o),n=C(c,.6*o),S=s=>{const d=s.createLinearGradient(0,e,0,e+f);d.addColorStop(0,b(u)),d.addColorStop(
.55,b(C(c,.8*o))),d.addColorStop(1,b(n)),s.fillStyle=d,s.fillRect(l,e,i,f)};S(t),S(r);const R=[l+i*.18,e+4,i*.64,Math.max(4,f*.07)];if(t.fillStyle="rgba(255,246,226,0.85)",
t.fillRect(R[0],R[1],R[2],R[3]),r.fillStyle="rgba(255,246,226,0.95)",r.fillRect(R[0],R[1],R[2],R[3]),a.chance(.55)){const s=i*(.2+a.next()*.3),d=l+a.next()*(i-s),p=f*(.18+a.next(
)*.22),m=C(c,.32);t.fillStyle=b(m,.72),t.fillRect(d,e+f-p,s,p),r.fillStyle=T(c,.7),r.fillRect(d,e+f-p,s,p)}if(a.chance(.45)){const s=f*(.22+a.next()*.42),d=C(c,.86);t.fillStyle=b(
d,.88),t.fillRect(l,e,i,s),t.fillStyle=T(c,.2);for(let p=e+5;p<e+s;p+=7)t.fillRect(l,p,i,1.5);r.fillStyle=T(c,.42),r.fillRect(l,e,i,s)}else if(a.chance(.4)){const s=i*(.14+a.next(
)*.1),d=C(c,.78);t.fillStyle=b(d,.9),t.fillRect(l,e,s,f),t.fillRect(l+i-s,e,s,f),r.fillStyle=T(c,.35),r.fillRect(l,e,s,f),r.fillRect(l+i-s,e,s,f)}}function V(t,r,l,e,i,f,
c){const a=v(f,[118,142,180],.52+c.next()*.16),o=v(f,[64,84,112],.3),u=C(f,.82),n=t.createLinearGradient(0,l,0,l+i);n.addColorStop(0,b(a)),n.addColorStop(.55,b(o)),n.addColorStop(
1,b(u)),t.fillStyle=n,t.fillRect(r,l,e,i),t.save(),t.beginPath(),t.rect(r,l,e,i),t.clip(),t.fillStyle="rgba(255,255,255,0.055)",t.beginPath(),t.moveTo(r+e*(.05+c.next()*.2)
,l),t.lineTo(r+e*(.45+c.next()*.2),l),t.lineTo(r+e*.1,l+i),t.lineTo(r-e*.25,l+i),t.closePath(),t.fill(),t.fillStyle="rgba(10,14,22,0.18)",t.fillRect(r+e*(.55+c.next()*.2)
,l,e*.2,i),t.restore()}function q(t,r,l,e,i,f,c,a){const o=c.wall,u=c.frame??[84,92,104],n=50,S=t.createLinearGradient(0,e+f-n,0,e+f);S.addColorStop(0,b(C(o,1.22))),S.addColorStop(
.2,b(o)),S.addColorStop(1,b(C(o,.72))),t.fillStyle=S,t.fillRect(l,e+f-n,i,n),t.fillStyle=B(o,.18),t.fillRect(l,e+f-n,i,2),t.fillStyle=T(o,.5),t.fillRect(l,e+f-7,i,7);const R=l+5,
s=e+6,d=i-10,p=f-n-8;for(let x=0;x<2;x++){const h=R+x*(d/2)+(x?2:0),y=d/2-2;if(V(t,h,s,y,p,c.glass,a),a.chance(c.litRatio)){const D=a.pick(c.lit);U(t,r,h+1,s+1,y-2,p-2,D,
a,.86+a.next()*.2)}}const m=x=>{x(t,l,e,6,f),x(t,l+i/2-2,s,4,p)};t.fillStyle=b(u),m((x,h,y,D,I)=>x.fillRect(h,y,D,I)),t.fillStyle=B(u,.35),t.fillRect(l,e,2,f),t.fillStyle=T(
o,.4),t.fillRect(l+6,e,2,f),t.fillStyle=T(o,.35),t.fillRect(l,e,i,4)}function F(t,r,l,e,i,f,c,a,o,u){const n=c.frame??[46,48,54];t.fillStyle="rgba(0,0,0,0.6)",t.fillRect(
l-4,e-4,i+8,f+8);const S=t.createLinearGradient(l,e,l+i,e+f);S.addColorStop(0,B(n,.2)),S.addColorStop(.5,b(n)),S.addColorStop(1,b(C(n,.8))),t.fillStyle=S,t.fillRect(l,e,i,
f);const R=l+o,s=e+o,d=i-o*2,p=f-o*2;V(t,R,s,d,p,c.glass,a);const m=a.chance(u);if(m){const x=a.pick(c.lit);U(t,r,R,s,d,p,x,a,.82+a.next()*.24)}t.fillStyle=b(n),t.fillRect(
l,e+f*.52,i,Math.max(3,o*.7)),t.fillRect(l+i/2-1.5,e,3,f),t.fillStyle=B(n,.3),t.fillRect(l,e+f*.52,i,1.5),t.fillStyle="rgba(0,0,0,0.28)",t.fillRect(R,s,d,Math.max(3,p*.06)
),t.strokeStyle=B(n,.28),t.lineWidth=1.5,t.strokeRect(R+.5,s+.5,d-1,p-1),m&&(r.fillStyle=T(c.lit[0],.55),r.fillRect(l,e+f*.52-1,i,3),r.fillRect(l+i/2-1.5,e,3,f))}function J(
t,r,l,e,i,f,c,a){const o=c.wall,u=c.windows,n=v(o,[226,216,196],.62),S=C(n,.62),R=t.createLinearGradient(0,e+f-26,0,e+f);R.addColorStop(0,"rgba(0,0,0,0)"),R.addColorStop(
1,"rgba(0,0,0,0.26)"),t.fillStyle=R,t.fillRect(l,e+f-26,i,26);let s,d,p,m;if(u==="band"?(s=l+16,d=e+58,p=i-20,m=116):u==="tall"?(s=l+58,d=e+26,p=140,m=192):(s=l+62,d=e+44,
p=132,m=148),u==="band"){t.fillStyle=b(C(o,1.12)),t.fillRect(l,d+m+7,i,12),t.fillStyle=T(o,.4),t.fillRect(l,d+m+7+12,i,4),F(t,r,s,d,p,m,c,a,7,c.litRatio);return}if(u==="tall")
{if(t.fillStyle=b(n),t.fillRect(l,e+f-18,i,12),t.fillStyle=B(n,.5),t.fillRect(l,e+f-18,i,2),t.fillStyle=T(o,.45),t.fillRect(l,e+f-6,i,6),t.fillStyle=b(v(o,[236,226,206],.4)
),t.fillRect(s-14,d-16,p+28,m+34),t.fillStyle=T(o,.3),t.fillRect(s-14,d-16,p+28,2),F(t,r,s,d,p,m,c,a,8,c.litRatio),t.fillStyle=b(n),t.fillRect(s+p/2-12,d-22,24,10),a.chance(
.24)){const h=d+m+4;t.fillStyle=b(v(o,[210,204,192],.55)),t.fillRect(s-26,h,p+52,9),t.fillStyle=T(o,.45),t.fillRect(s-26,h+9,p+52,5),t.strokeStyle=b(C(o,.3)),t.lineWidth=3,
t.strokeRect(s-24,h-40,p+48,40),t.beginPath(),t.moveTo(s-24,h-20),t.lineTo(s+p+24,h-20),t.stroke();for(let y=s-24;y<=s+p+24;y+=22)t.beginPath(),t.moveTo(y,h-40),t.lineTo(
y,h),t.stroke()}return}t.fillStyle=b(n),t.fillRect(s-12,d-18,p+24,14),t.fillStyle=b(S),t.fillRect(s-12,d-5,p+24,3),t.fillStyle=B(n,.4),t.fillRect(s-12,d-18,p+24,2),F(t,r,
s,d,p,m,c,a,7,c.litRatio),t.fillStyle=B(n,.15),t.fillRect(s-14,d+m+2,p+28,11),t.fillStyle=b(S),t.fillRect(s-14,d+m+13,p+28,3);const x=t.createLinearGradient(0,d+m+14,0,d+m+90)
;x.addColorStop(0,"rgba(0,0,0,0.26)"),x.addColorStop(1,"rgba(0,0,0,0)"),t.fillStyle=x,t.fillRect(s-10,d+m+14,p+20,76)}function z(t,r,l){const i=k(1024,1024),f=k(1024,1024)
,c=A(l);f.g.fillStyle="#000",f.g.fillRect(0,0,1024,1024);const a=r.mat??"concrete";a==="glass"?(i.g.fillStyle=b(r.wall),i.g.fillRect(0,0,1024,1024)):Y(i.g,1024,c,r.wall,a)
;const o=4,u=1024/o,n=1024/o;for(let S=0;S<o;S++)for(let R=0;R<o;R++){const s=R*u,d=S*n;a==="glass"?q(i.g,f.g,s,d,u,n,r,c):J(i.g,f.g,s,d,u,n,r,c)}return O(i.g,1024,1024,c,
1500,.055),{diffuse:M(t,i.c,!1,8),emissive:M(t,f.c,!1,4)}}function g(t,r,l,e){t.fillStyle=b(e),t.fillRect(0,0,r,r);for(let i=0;i<18;i++){const f=l.next()*r,c=l.next()*r,a=30+l.next()
*110,o=24+l.next()*90,u=t.createRadialGradient(f,c,1,f,c,Math.max(a,o)),n=l.chance(.55)?T(e,.16):B(e,.12);u.addColorStop(0,n),u.addColorStop(1,"rgba(0,0,0,0)"),t.fillStyle=u,
t.beginPath(),t.ellipse(f,c,a,o,l.next()*3,0,Math.PI*2),t.fill()}for(let i=0;i<5200;i++){const c=l.next()>.55?190:20;t.fillStyle=`rgba(${c},${c},${c},${.04+l.next()*.09})`,
t.fillRect(l.next()*r,l.next()*r,1+l.next()*1.6,1+l.next()*1.6)}t.strokeStyle="rgba(8,8,10,0.55)";for(let i=0;i<9;i++){let f=l.next()*r,c=l.next()*r;t.lineWidth=.8+l.next(
)*1.2,t.beginPath(),t.moveTo(f,c);const a=6+Math.floor(l.next()*8);for(let o=0;o<a;o++)f+=(l.next()-.5)*34,c+=(l.next()-.5)*34,t.lineTo(f,c);t.stroke()}for(let i=0;i<7;i++)
{const f=l.next()*r,c=l.next()*r,a=6+l.next()*18,o=t.createRadialGradient(f,c,1,f,c,a);o.addColorStop(0,"rgba(4,4,6,0.42)"),o.addColorStop(.6,"rgba(4,4,6,0.2)"),o.addColorStop(
1,"rgba(4,4,6,0)"),t.fillStyle=o,t.fillRect(f-a,c-a,a*2,a*2)}}function _(t,r,l,e){t.fillStyle="rgba(0,0,0,0.35)",t.beginPath(),t.arc(r+2,l+3,e+3,0,Math.PI*2),t.fill(),t.fillStyle="#3b3d42",
t.beginPath(),t.arc(r,l,e,0,Math.PI*2),t.fill(),t.strokeStyle="#17181b",t.lineWidth=3,t.beginPath(),t.arc(r,l,e,0,Math.PI*2),t.stroke(),t.strokeStyle="rgba(120,124,132,0.55)",
t.lineWidth=1.5;for(let i=1;i<3;i++)t.beginPath(),t.arc(r,l,e*i/3,0,Math.PI*2),t.stroke();t.beginPath(),t.moveTo(r-e*.8,l),t.lineTo(r+e*.8,l),t.moveTo(r,l-e*.8),t.lineTo(
r,l+e*.8),t.stroke()}function L(t,r,l,e,i,f,c){const a=Math.max(1,Math.floor(e*i/220));for(let o=0;o<a;o++)t.fillStyle=b(f,.35+c.next()*.4),t.fillRect(r+c.next()*Math.max(
1,e),l+c.next()*Math.max(1,i),1+c.next()*4,1+c.next()*3)}function j(t,r,l,e){for(const i of l)for(const f of[-e*.55,e*.55]){const c=i*r+f,a=t.createLinearGradient(c-e*.5,
0,c+e*.5,0);a.addColorStop(0,"rgba(0,0,0,0)"),a.addColorStop(.5,"rgba(0,0,0,0.25)"),a.addColorStop(1,"rgba(0,0,0,0)"),t.fillStyle=a,t.fillRect(c-e*.5,0,e,r)}}function w(t)
{const l=[56,58,64],e=A(77),i=k(512,512);g(i.g,512,e,l),j(i.g,512,[.15,.38,.62,.85],34),i.g.fillStyle="rgba(18,18,22,0.5)",i.g.fillRect(0,Math.round(512*.62),512,3),i.g.fillRect(
0,Math.round(512*.63),512,1),_(i.g,Math.round(512*.6),Math.round(512*.3),17),i.g.fillStyle="rgba(200,200,194,0.55)",i.g.fillRect(Math.round(512*.035),0,6,512),i.g.fillRect(
Math.round(512*.965)-6,0,6,512),L(i.g,Math.round(512*.035),0,6,512,l,e),L(i.g,Math.round(512*.965)-6,0,6,512,l,e);for(const m of[.27,.73]){const x=Math.round(512*m)-3;i.g.fillStyle="rgba(204,204,198,0.58)",
i.g.fillRect(x,Math.round(512*.04),6,Math.round(512*.27)),i.g.fillRect(x,Math.round(512*.54),6,Math.round(512*.27)),L(i.g,x,Math.round(512*.04),6,Math.round(512*.27),l,e)
,L(i.g,x,Math.round(512*.54),6,Math.round(512*.27),l,e)}i.g.fillStyle="rgba(200,150,44,0.8)",i.g.fillRect(Math.round(512*.487),0,5,512),i.g.fillRect(Math.round(512*.513)-5,
0,5,512),L(i.g,Math.round(512*.487),0,5,512,l,e),L(i.g,Math.round(512*.513)-5,0,5,512,l,e);const f=k(512,512),c=A(78);g(f.g,512,c,l),j(f.g,512,[.15,.38,.62,.85],34);const a=58,
o=24,u=34;for(let m=0;m<8;m++){const x=Math.round(26+m*(o+u));f.g.fillStyle="rgba(206,206,200,0.6)",f.g.fillRect(x,14,o,a),f.g.fillRect(x,512-a-14,o,a),f.g.fillRect(14,x,
a,o),f.g.fillRect(512-a-14,x,a,o)}f.g.fillStyle="rgba(200,200,194,0.5)",f.g.fillRect(0,84,512/2,9),f.g.fillRect(512/2,419,512/2,9),f.g.fillRect(84,512/2,9,512/2),f.g.fillRect(
419,0,9,512/2);for(let m=0;m<1600;m++)f.g.fillStyle=b(l,.25+c.next()*.4),f.g.fillRect(c.next()*512,c.next()*512,1+c.next()*4,1+c.next()*3);_(f.g,Math.round(512*.36),Math.round(
512*.4),16);const n=k(512,512),S=A(79),R=[148,146,141];n.g.fillStyle=b(R),n.g.fillRect(0,0,512,512);const s=512/2;for(let m=0;m<2;m++)for(let x=0;x<2;x++){const h=m*s,y=x*s,
D=.93+S.next()*.12,I=n.g.createLinearGradient(h,y,h+s,y+s);I.addColorStop(0,b(C(R,D*1.03))),I.addColorStop(1,b(C(R,D*.92))),n.g.fillStyle=I,n.g.fillRect(h+2,y+2,s-4,s-4);
for(let P=0;P<110;P++){const G=S.chance(.5)?255:20;n.g.fillStyle=`rgba(${G},${G},${G},${.04+S.next()*.07})`,n.g.fillRect(h+S.next()*s,y+S.next()*s,1+S.next()*2,1+S.next()
*2)}for(let P=0;P<3;P++){const G=h+S.next()*s,W=y+S.next()*s,H=14+S.next()*44,E=n.g.createRadialGradient(G,W,1,G,W,H);E.addColorStop(0,"rgba(40,36,30,0.12)"),E.addColorStop(
1,"rgba(40,36,30,0)"),n.g.fillStyle=E,n.g.fillRect(G-H,W-H,H*2,H*2)}if(S.chance(.5)){n.g.strokeStyle="rgba(30,28,26,0.4)",n.g.lineWidth=1.2;let P=h+S.next()*s,G=y+4;n.g.beginPath(
),n.g.moveTo(P,G);for(let W=0;W<5;W++)P+=(S.next()-.5)*30,G+=s/5,n.g.lineTo(P,G);n.g.stroke()}if(S.chance(.35)){const P=S.chance(.5)?h+2:h+s-2,G=S.chance(.5)?y+2:y+s-2;n.g.fillStyle="rgba(60,56,52,0.5)",
n.g.beginPath(),n.g.arc(P,G,5+S.next()*6,0,Math.PI*2),n.g.fill()}}n.g.fillStyle="rgba(42,40,38,0.62)",n.g.fillRect(0,0,512,3),n.g.fillRect(0,512/2-1,512,3),n.g.fillRect(0,
0,3,512),n.g.fillRect(512/2-1,0,3,512),n.g.fillStyle="rgba(255,255,255,0.10)",n.g.fillRect(0,3,512,1),n.g.fillRect(512/2+2,0,1,512),O(n.g,512,512,S,2400,.07);const d=k(512,
512),p=A(80);g(d.g,512,p,[46,48,54]),d.g.strokeStyle="rgba(220,220,210,0.25)",d.g.lineWidth=3;for(let m=0;m<4;m++)d.g.strokeRect(m*128+40,40,48,48);return{road:M(t,i.c,!1,
8),junction:M(t,f.c,!1,8),sidewalk:M(t,n.c,!1,8),ground:M(t,d.c,!1,4)}}function tt(t,r,l,e){const i=e?96*r.length+60:0,f=e?128:96*r.length+80,c=e?i:148,{c:a,g:o}=k(f,c);o.clearRect(
0,0,f,c),o.textAlign="center",o.textBaseline="middle",o.font=`900 ${e?84:92}px "Arial Black", Impact, "Trebuchet MS", sans-serif`;const u=(n,S,R)=>{o.shadowColor=l,o.shadowBlur=26,
o.fillStyle=l,o.fillText(n,S,R),o.fillText(n,S,R),o.shadowBlur=10,o.fillStyle="#ffffff",o.globalAlpha=.85,o.fillText(n,S,R),o.globalAlpha=1,o.shadowBlur=0};if(e)for(let n=0;
n<r.length;n++)u(r[n],f/2,56+n*96);else u(r,f/2,c/2+4);return o.strokeStyle=l,o.shadowColor=l,o.shadowBlur=14,o.lineWidth=5,o.strokeRect(8,8,f-16,c-16),o.shadowBlur=0,M(t,
a,!0,4)}function et(t,r,l,e,i,f){const a=n=>{const{c:S,g:R}=k(64,64),s=R.createLinearGradient(0,0,0,64);s.addColorStop(0,b(r)),s.addColorStop(.34,b(v(r,l,.45))),s.addColorStop(
.46,b(l)),s.addColorStop(.54,b(C(v(l,e,.5),1.2))),s.addColorStop(.7,b(e)),s.addColorStop(1,b(C(e,.6))),R.fillStyle=s,R.fillRect(0,0,64,64);for(let d=0;d<5;d++){const p=64*(
.12+d*.055),m=R.createRadialGradient(64*(.2+d*.17),p,1,64*(.2+d*.17),p,64*.3);m.addColorStop(0,"rgba(255,255,255,0.10)"),m.addColorStop(1,"rgba(255,255,255,0)"),R.fillStyle=m,
R.fillRect(0,0,64,32)}if(n){const d=R.createRadialGradient(64*f,26.88,1,64*f,26.88,28.8);d.addColorStop(0,b(i,.95)),d.addColorStop(.35,b(i,.4)),d.addColorStop(1,b(i,0)),R.fillStyle=d,
R.fillRect(0,0,64,64)}return S.toDataURL("image/png")},o=n=>{const{c:S,g:R}=k(64,64);return R.fillStyle=b(n),R.fillRect(0,0,64,64),S.toDataURL("image/png")},u=[a(!0),o(r)
,a(!1),a(!1),o(e),a(!1)];try{const n=N.CreateFromImages(u,t,!1);return n.name="bscEnv",n}catch{return N.CreateFromImages([o(l),o(r),o(l),o(l),o(e),o(l)],t,!1)}}function lt(
t){const{c:l,g:e}=k(256,256),i=A(60606);e.clearRect(0,0,256,256);const f=(a,o,u,n,S)=>{e.save(),e.translate(a,o),e.rotate(S),e.scale(1,n/u);const R=e.createRadialGradient(
0,0,u*.25,0,0,u);R.addColorStop(0,"rgba(225,232,240,0.95)"),R.addColorStop(.62,"rgba(215,224,236,0.82)"),R.addColorStop(.88,"rgba(205,216,230,0.35)"),R.addColorStop(1,"rgba(200,212,228,0)")
,e.fillStyle=R,e.beginPath(),e.arc(0,0,u,0,Math.PI*2),e.fill(),e.restore()};f(256/2,256/2,256*.44,256*.34,.2);for(let a=0;a<9;a++){const o=i.next()*Math.PI*2,u=i.next()*256*.24;
f(256/2+Math.cos(o)*u,256/2+Math.sin(o)*u*.75,256*(.1+i.next()*.13),256*(.08+i.next()*.1),i.next()*3)}e.globalCompositeOperation="source-atop";const c=e.createRadialGradient(
256/2,256/2,256*.3,256/2,256/2,256*.5);return c.addColorStop(0,"rgba(0,0,0,0)"),c.addColorStop(1,"rgba(20,26,36,0.45)"),e.fillStyle=c,e.fillRect(0,0,256,256),M(t,l,!0,4)}
function ot(t){const{c:l,g:e}=k(128,128);e.clearRect(0,0,128,128);const i=e.createRadialGradient(128/2,128/2,2,128/2,128/2,128/2);return i.addColorStop(0,"rgba(255,236,196,0.95)")
,i.addColorStop(.22,"rgba(255,214,150,0.62)"),i.addColorStop(.55,"rgba(255,178,104,0.24)"),i.addColorStop(1,"rgba(255,150,80,0)"),e.fillStyle=i,e.fillRect(0,0,128,128),M(
t,l,!0,2)}function nt(t){const{c:l,g:e}=k(64,64);return e.clearRect(0,0,64,64),e.strokeStyle="rgba(220,232,248,0.95)",e.lineWidth=4,e.shadowColor="rgba(200,220,255,0.8)",
e.shadowBlur=6,e.beginPath(),e.ellipse(64/2,64/2,64*.3,64*.2,0,0,Math.PI*2),e.stroke(),e.fillStyle="rgba(230,240,255,0.75)",e.beginPath(),e.arc(64/2,64/2-64*.06,64*.08,0,
Math.PI*2),e.fill(),M(t,l,!0,2)}function at(t){const r=(()=>{const{c,g:a}=k(128,128);a.clearRect(0,0,128,128);const o=u=>{a.beginPath();for(let n=0;n<8;n++){const S=Math.PI/8+n*Math.PI/4,
R=128/2+Math.cos(S)*u,s=128/2+Math.sin(S)*u;n===0?a.moveTo(R,s):a.lineTo(R,s)}a.closePath()};return o(62.72),a.fillStyle="#f2f3f5",a.fill(),o(57.6),a.fillStyle="#c41d24",
a.fill(),a.fillStyle="#f7f7f7",a.font='900 40px "Arial Black", Impact, sans-serif',a.textAlign="center",a.textBaseline="middle",a.fillText("STOP",64,66),M(t,c,!0,4)})(),l=(
()=>{const{c:a,g:o}=k(192,64);return o.fillStyle="#14161a",o.fillRect(0,0,192,64),o.strokeStyle="#f0f0f0",o.lineWidth=4,o.strokeRect(4,4,184,56),o.fillStyle="#f4f4f4",o.beginPath(
),o.moveTo(18,64/2),o.lineTo(48,16),o.lineTo(48,26),o.lineTo(96,26),o.lineTo(96,38),o.lineTo(48,38),o.lineTo(48,48),o.closePath(),o.fill(),o.font='900 26px "Arial Black", Impact, sans-serif',
o.textBaseline="middle",o.fillText("ONE WAY",102,64/2+2),M(t,a,!1,4)})(),i=["SUNSET AVE","NEON ST","PALM BLVD","HARBOR RD","CORAL DR","MARINA WAY"].map((f,c)=>{const{c:u,
g:n}=k(256,64);return n.fillStyle="#0f5a3c",n.fillRect(0,0,256,64),n.strokeStyle="#eef2ee",n.lineWidth=4,n.strokeRect(4,4,248,56),n.fillStyle="#f4f7f4",n.font=`800 ${f.length>10?26:30}px "Arial Black", Impact, sans-serif`,
n.textAlign="center",n.textBaseline="middle",n.fillText(f,256/2,64/2+2),M(t,u,!1,4)});return{stop:r,oneway:l,streets:i}}function rt(t,r){const e=(()=>{const c=document.createElement(
"canvas");c.width=512,c.height=128;const a=c.getContext("2d");a.fillStyle=r?"#1d1a17":"#14171c",a.fillRect(0,0,512,128);const o=4,u=9,n=(512-u*(o+1))/o;for(let S=0;S<o;S++)
{const R=u+S*(n+u),s=u+8,d=128-u*2-12,p=a.createLinearGradient(0,s,0,s+d);r?(p.addColorStop(0,"#ffe3ae"),p.addColorStop(.35,"#f2c27c"),p.addColorStop(.7,"#b87a3c"),p.addColorStop(
1,"#5a3a1e")):(p.addColorStop(0,"#4a5c74"),p.addColorStop(.4,"#26364c"),p.addColorStop(1,"#111a26")),a.fillStyle=p,a.fillRect(R,s,n,d),a.fillStyle=r?"rgba(70,40,18,0.55)":"rgba(5,10,18,0.5)";
for(let x=0;x<3;x++){const h=s+d*(.35+x*.2);a.fillRect(R+4,h,n-8,4);for(let y=0;y<5;y++){if((S*7+x*3+y*5)%3===0)continue;const D=6+(S+y+x)%4*3;a.fillRect(R+6+y*((n-12)/5)
,h-9-(y+x)%2*4,D,9+(y+x)%2*4)}}a.save(),a.beginPath(),a.rect(R,s,n,d),a.clip();const m=a.createLinearGradient(R,s,R+n,s+d);m.addColorStop(0,"rgba(255,255,255,0.22)"),m.addColorStop(
.35,"rgba(255,255,255,0.02)"),m.addColorStop(.7,"rgba(255,255,255,0.10)"),m.addColorStop(1,"rgba(255,255,255,0)"),a.fillStyle=m,a.fillRect(R,s,n,d),a.restore(),S===1&&(a.fillStyle=r?"#221c16":"#161a20",
a.fillRect(R+n*.18,s+d*.12,n*.64,d*.88),a.fillStyle=r?"#ffd89a":"#33465e",a.fillRect(R+n*.24,s+d*.18,n*.52,d*.72))}return M(t,c,!1,4)})();return e.wrapU=0,e.wrapV=0,e}export{
Z as FACADE_STYLES,et as createEnvCube,z as createFacadeTextures,ot as createLampPoolTexture,tt as createNeonTexture,lt as createPuddleTexture,w as createRoadTextures,rt as createShopfrontTexture,
at as createSignTextures,nt as createSplashTexture,M as textureFromCanvas};
