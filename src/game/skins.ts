// @ts-nocheck
// Note: this file is the same code as the readable source, compacted to a single-statement-per-line form for transfer.
export type ClothBuild = string;
export type HairStyle = string;
export interface HumanLook { [k: string]: any; }
import{Texture as W}from"./needle";import{makeRng as $}from"./rng";const Q=[{key:"pink_jacket",build:"jacket",shirt:"#ff3d8b",
shirt2:"#1b1d2e",pants:"#1b1d2e",skin:"#e8b58c",hair:"#1a1410",hairStyle:"short",logo:"",shorts:!1},{key:"neon_tee",build:"tee",shirt:"#12c6d8",shirt2:"#ffffff",pants:"#20243a",
skin:"#d9a173",hair:"#16120f",hairStyle:"cap",logo:"SUNSET",shorts:!1,capColor:"#ff3d8b"},{key:"hoodie_grey",build:"hoodie",shirt:"#6b7280",shirt2:"#3a3f4a",pants:"#2d3142",
skin:"#f2c9a0",hair:"#3a2416",hairStyle:"short",logo:"",shorts:!1},{key:"suit_navy",build:"suit",shirt:"#232a44",shirt2:"#f1f2f4",pants:"#1a1f33",skin:"#c4885a",hair:"#16120f",
hairStyle:"short",logo:"",shorts:!1},{key:"hivis",build:"hivis",shirt:"#ff8a1f",shirt2:"#f5f5dc",pants:"#3a3a42",skin:"#a8703f",hair:"#16120f",hairStyle:"cap",logo:"",shorts:!1,
capColor:"#f5f5dc"},{key:"tank_yellow",build:"tank",shirt:"#ffd166",shirt2:"#ffffff",pants:"#d9d4c8",skin:"#f7dcc0",hair:"#d8c07a",hairStyle:"long",logo:"",shorts:!0},{key:"tee_purple",
build:"tee",shirt:"#7b3ff2",shirt2:"#ffd166",pants:"#1c1d24",skin:"#7a4a2a",hair:"#16120f",hairStyle:"short",logo:"VICE",shorts:!1},{key:"jacket_red",build:"jacket",shirt:"#d92b3a",
shirt2:"#141418",pants:"#2a2c38",skin:"#f2c9a0",hair:"#7a4a1d",hairStyle:"mohawk",logo:"",shorts:!1},{key:"hoodie_mint",build:"hoodie",shirt:"#37d39a",shirt2:"#1d6b52",pants:"#4a4f6a",
skin:"#8a5632",hair:"#16120f",hairStyle:"short",logo:"",shorts:!1},{key:"tee_white",build:"tee",shirt:"#f1ede2",shirt2:"#ff4f7a",pants:"#3b3348",skin:"#e3b48a",hair:"#a13a5c",
hairStyle:"bun",logo:"GVH",shorts:!0},{key:"suit_cream",build:"suit",shirt:"#d7cdb8",shirt2:"#7a2b3a",pants:"#b9ad94",skin:"#f2c9a0",hair:"#2a2a2e",hairStyle:"long",logo:"",
shorts:!1},{key:"tee_blue",build:"tee",shirt:"#3d6bff",shirt2:"#ffffff",pants:"#1c1d24",skin:"#6a3d22",hair:"#16120f",hairStyle:"bald",logo:"CITY",shorts:!1},{key:"hivis_green",
build:"hivis",shirt:"#b6ff3d",shirt2:"#22252e",pants:"#2d3142",skin:"#d9a173",hair:"#3a2416",hairStyle:"short",logo:"",shorts:!1},{key:"jiu_jacket",build:"jacket",shirt:"#1e2a4a",
shirt2:"#e8e4dc",pants:"#161a28",skin:"#c4885a",hair:"#16120f",hairStyle:"cap",logo:"",shorts:!1,capColor:"#1e2a4a"}];function v(h,n){const g=document.createElement("canvas")
;return g.width=h,g.height=n,{c:g,g:g.getContext("2d")}}function M(h,n,g=!1){const i=new W(n.toDataURL("image/png"),h,!1,!0,W.TRILINEAR_SAMPLINGMODE);return i.wrapU=W.WRAP_ADDRESSMODE,
i.wrapV=W.WRAP_ADDRESSMODE,i.anisotropicFilteringLevel=4,g&&(i.hasAlpha=!0),i}function L(h){const n=h.replace("#",""),g=parseInt(n.length===3?n.split("").map(i=>i+i).join(
""):n,16);return[g>>16&255,g>>8&255,g&255]}function o(h,n=1){return`rgba(${Math.round(h[0])},${Math.round(h[1])},${Math.round(h[2])},${n})`}function a(h,n){return[Math.min(
255,h[0]*n),Math.min(255,h[1]*n),Math.min(255,h[2]*n)]}function Z(h,n,g){const{c:S,g:e}=v(128,128),t=$(g),r=L(n.shirt),l=L(n.shirt2),d=e.createLinearGradient(0,0,0,128);d.addColorStop(
0,o(a(r,1.12))),d.addColorStop(.55,o(r)),d.addColorStop(1,o(a(r,.8))),e.fillStyle=d,e.fillRect(0,0,128,128),e.globalAlpha=.16;for(let b=-128;b<128;b+=3)e.strokeStyle=b%6===0?"rgba(255,255,255,0.5)":"rgba(0,0,0,0.5)",
e.beginPath(),e.moveTo(b,0),e.lineTo(b+128,128),e.stroke(),e.beginPath(),e.moveTo(b+128,0),e.lineTo(b,128),e.stroke();e.globalAlpha=1;for(let b=0;b<700;b++){const c=t.chance(
.5)?255:0;e.fillStyle=`rgba(${c},${c},${c},${.05+t.next()*.05})`,e.fillRect(t.next()*128,t.next()*128,1.5,1.5)}const f=a(r,.55),u=a(r,1.35);if(n.build==="tee"||n.build==="tank")
e.fillStyle=o(a(r,.7)),e.fillRect(0,0,128,9),e.fillStyle=o(a(r,1.22)),e.fillRect(0,9,128,3),e.strokeStyle=o(u,.85),e.lineWidth=1.4,e.setLineDash([4,3]),e.beginPath(),e.moveTo(
0,120),e.lineTo(128,120),e.stroke(),e.setLineDash([]),e.fillStyle=o(f,.7),e.fillRect(4,0,2,128),e.fillRect(122,0,2,128),n.build==="tank"&&(e.fillStyle="rgba(0,0,0,0.35)",
e.fillRect(0,0,16,36),e.fillRect(112,0,16,36),e.fillStyle=o(l,.9),e.fillRect(0,34,128,5));else if(n.build==="hoodie")e.fillStyle=o(a(r,.78)),e.fillRect(22,82,84,34),e.strokeStyle=o(
f,.9),e.lineWidth=2,e.strokeRect(22,82,84,34),e.strokeStyle=o(l,.95),e.lineWidth=2.5,e.beginPath(),e.moveTo(128/2-10,8),e.lineTo(128/2-12,46),e.moveTo(128/2+10,8),e.lineTo(
128/2+12,44),e.stroke(),e.fillStyle=o(a(r,.62)),e.fillRect(0,118,128,10),e.fillStyle=o(a(r,.7)),e.fillRect(0,0,128,14);else if(n.build==="jacket"){e.fillStyle=o(l),e.fillRect(
128*.36,0,128*.28,128),e.fillStyle="rgba(0,0,0,0.12)";for(let b=0;b<128;b+=4)e.fillRect(128*.36,b,128*.28,1.5);e.fillStyle=o(a(r,.68)),e.beginPath(),e.moveTo(128*.36,0),e.lineTo(
128*.36,128),e.lineTo(128*.24,128),e.lineTo(128*.3,30),e.lineTo(128*.26,6),e.closePath(),e.fill(),e.beginPath(),e.moveTo(128*.64,0),e.lineTo(128*.64,128),e.lineTo(128*.76,
128),e.lineTo(128*.7,30),e.lineTo(128*.74,6),e.closePath(),e.fill(),e.strokeStyle="rgba(235,235,240,0.9)",e.lineWidth=1.5,e.setLineDash([2,2]),e.beginPath(),e.moveTo(128*.36,
0),e.lineTo(128*.36,128),e.moveTo(128*.64,0),e.lineTo(128*.64,128),e.stroke(),e.setLineDash([]),e.strokeStyle=o(u,.6),e.lineWidth=1.5,e.beginPath(),e.moveTo(0,18),e.lineTo(
128*.26,22),e.moveTo(128,18),e.lineTo(128*.74,22),e.stroke(),e.fillStyle=o(a(r,.6)),e.fillRect(0,116,128,12)}else if(n.build==="suit"){e.fillStyle=o(l),e.beginPath(),e.moveTo(
128*.34,0),e.lineTo(128*.5,52),e.lineTo(128*.66,0),e.closePath(),e.fill(),e.fillStyle=o(a(r,.6)),e.beginPath(),e.moveTo(128*.34,0),e.lineTo(128*.44,48),e.lineTo(128*.34,62)
,e.lineTo(128*.26,10),e.closePath(),e.fill(),e.beginPath(),e.moveTo(128*.66,0),e.lineTo(128*.56,48),e.lineTo(128*.66,62),e.lineTo(128*.74,10),e.closePath(),e.fill(),e.fillStyle="#c2243a",
e.beginPath(),e.moveTo(128*.47,6),e.lineTo(128*.53,6),e.lineTo(128*.56,26),e.lineTo(128*.5,46),e.lineTo(128*.44,26),e.closePath(),e.fill(),e.fillStyle="rgba(255,255,255,0.25)",
e.fillRect(128*.47,6,2,34),e.fillStyle="#1a1a1f";for(const b of[70,92,112])e.beginPath(),e.arc(128*.5,b,2.6,0,6.3),e.fill();e.globalAlpha=.14,e.fillStyle="#fff";for(let b=0;
b<128;b+=6)e.fillRect(b,0,1,128);e.globalAlpha=1}else n.build==="hivis"&&(e.fillStyle=o(l,.95),e.fillRect(0,44,128,9),e.fillRect(0,74,128,9),e.fillStyle="rgba(180,190,205,0.95)",
e.fillRect(0,46,128,2.5),e.fillRect(0,76,128,2.5),e.strokeStyle=o(f),e.lineWidth=2,e.beginPath(),e.moveTo(128*.5,0),e.lineTo(128*.5,128),e.stroke(),e.strokeStyle=o(f,.8),
e.strokeRect(128*.6,88,26,20),e.fillStyle=o(a(r,.65)),e.fillRect(0,0,128,10));if(n.logo){e.textAlign="center",e.textBaseline="middle";const b=n.build==="suit"?128*.2:128*.4;
e.fillStyle=o(l,.95),e.font=`900 ${n.logo.length>4?18:24}px "Arial Black", Impact, sans-serif`,e.fillText(n.logo,128*.5,b),e.strokeStyle=o(f,.8),e.lineWidth=1.2,e.strokeText(
n.logo,128*.5,b),e.fillStyle=o(l,.9),e.fillRect(128*.5-18,b+14,36,3)}const y=e.createLinearGradient(0,0,128,0);return y.addColorStop(0,"rgba(0,0,0,0.28)"),y.addColorStop(
.16,"rgba(0,0,0,0)"),y.addColorStop(.5,"rgba(255,255,255,0.07)"),y.addColorStop(.84,"rgba(0,0,0,0)"),y.addColorStop(1,"rgba(0,0,0,0.3)"),e.fillStyle=y,e.fillRect(0,0,128,
128),M(h,S)}function X(h,n,g){const{c:S,g:e}=v(96,96),t=$(g+11),r=L(n.pants);e.fillStyle=o(r),e.fillRect(0,0,96,96);const l=e.createLinearGradient(0,0,96,0);if(l.addColorStop(
0,"rgba(0,0,0,0.3)"),l.addColorStop(.25,"rgba(255,255,255,0.08)"),l.addColorStop(.5,"rgba(0,0,0,0.05)"),l.addColorStop(.78,"rgba(255,255,255,0.08)"),l.addColorStop(1,"rgba(0,0,0,0.32)")
,e.fillStyle=l,e.fillRect(0,0,96,96),n.shorts)e.strokeStyle=o(a(r,1.35),.8),e.lineWidth=1.5,e.setLineDash([3,3]),e.beginPath(),e.moveTo(0,84),e.lineTo(96,84),e.stroke(),e.setLineDash(
[]),e.fillStyle=o(a(r,.7)),e.fillRect(0,89,96,7);else if(n.build==="suit")e.fillStyle=o(a(r,1.3),.5),e.fillRect(96*.48,0,2,96),e.fillStyle="rgba(0,0,0,0.2)",e.fillRect(96*.52,
0,2,96);else{e.globalAlpha=.14;for(let f=-96;f<192;f+=4)e.strokeStyle="rgba(255,255,255,0.7)",e.beginPath(),e.moveTo(f,0),e.lineTo(f+96*.5,96),e.stroke();e.globalAlpha=1;
for(let f=0;f<380;f++)e.fillStyle=`rgba(255,255,255,${t.next()*.05})`,e.fillRect(t.next()*96,t.next()*96,1.4,1.4);e.strokeStyle="rgba(240,200,120,0.75)",e.lineWidth=1.2,e.setLineDash(
[3,2]),e.strokeRect(96*.3,16,96*.4,22),e.setLineDash([]),e.fillStyle=o(a(r,.55),.8),e.fillRect(8,0,2,96),e.fillRect(86,0,2,96);const d=e.createRadialGradient(96*.5,96*.68,
2,96*.5,96*.68,96*.3);d.addColorStop(0,"rgba(255,255,255,0.2)"),d.addColorStop(1,"rgba(255,255,255,0)"),e.fillStyle=d,e.fillRect(0,0,96,96)}return M(h,S)}function ee(h,n,
g){const{c:S,g:e}=v(64,64),t=$(g+23),r=L(n);e.fillStyle=o(r),e.fillRect(0,0,64,64);const l=e.createLinearGradient(0,0,0,64);l.addColorStop(0,o(a(r,1.08),.6)),l.addColorStop(
1,o(a(r,.82),.6)),e.fillStyle=l,e.fillRect(0,0,64,64);const d=e.createRadialGradient(64*.25,64*.55,1,64*.25,64*.55,64*.22);d.addColorStop(0,"rgba(210,90,80,0.22)"),d.addColorStop(
1,"rgba(210,90,80,0)"),e.fillStyle=d,e.fillRect(0,0,64,64),e.globalAlpha=.5,e.fillStyle=d,e.fillRect(64*.5,0,64*.5,64),e.globalAlpha=1;for(let u=0;u<220;u++){const y=t.chance(
.6);e.fillStyle=y?"rgba(60,30,15,0.10)":"rgba(255,235,215,0.10)",e.fillRect(t.next()*64,t.next()*64,1.2,1.2)}const f=e.createLinearGradient(0,0,64,0);return f.addColorStop(
0,"rgba(40,20,10,0.22)"),f.addColorStop(.3,"rgba(255,230,210,0.06)"),f.addColorStop(.75,"rgba(255,230,210,0.03)"),f.addColorStop(1,"rgba(40,20,10,0.26)"),e.fillStyle=f,e.fillRect(
0,0,64,64),M(h,S)}function te(h,n,g){const{c:S,g:e}=v(48,48),t=$(g+37),r=L(n);e.fillStyle=o(r),e.fillRect(0,0,48,48);for(let d=0;d<160;d++){const f=t.next()*48;e.strokeStyle=t.chance(
.5)?o(a(r,1.6),.3):o(a(r,.45),.35),e.lineWidth=1,e.beginPath(),e.moveTo(f,0),e.lineTo(f+(t.next()-.5)*6,48),e.stroke()}const l=e.createLinearGradient(0,0,0,48);return l.addColorStop(
0,"rgba(255,255,255,0.28)"),l.addColorStop(.4,"rgba(255,255,255,0)"),e.fillStyle=l,e.fillRect(0,0,48,48),M(h,S)}function le(h){const{c:g,g:i}=v(256,256),S=$(4242);i.fillStyle="#ffffff",
i.fillRect(0,0,256,256);const e=i.createLinearGradient(0,256*.45,0,256);e.addColorStop(0,"rgba(120,110,95,0)"),e.addColorStop(.7,"rgba(120,110,95,0.22)"),e.addColorStop(1,
"rgba(90,82,70,0.42)"),i.fillStyle=e,i.fillRect(0,0,256,256);for(let r=0;r<260;r++){const l=256*(.62+S.next()*.38);i.fillStyle=`rgba(98,88,72,${.04+S.next()*.12})`,i.beginPath(
),i.ellipse(S.next()*256,l,1+S.next()*4,1+S.next()*2,0,0,6.3),i.fill()}for(let r=0;r<5e3;r++){const l=S.chance(.5)?255:170;i.fillStyle=`rgba(${l},${l},${l},0.10)`,i.fillRect(
S.next()*256,S.next()*256,2,2)}for(let r=0;r<34;r++){const l=S.next()*256,d=S.next()*256,f=8+S.next()*46,u=S.range(-.5,.5)+(S.chance(.5)?0:Math.PI/2);i.strokeStyle=`rgba(255,255,255,${.35+S.next()*.35})`,
i.lineWidth=.8+S.next()*.8,i.beginPath(),i.moveTo(l,d),i.lineTo(l+Math.cos(u)*f,d+Math.sin(u)*f),i.stroke(),i.strokeStyle="rgba(40,40,45,0.22)",i.beginPath(),i.moveTo(l+1,
d+1),i.lineTo(l+Math.cos(u)*f+1,d+Math.sin(u)*f+1),i.stroke()}for(let r=0;r<26;r++)i.fillStyle="rgba(35,32,30,0.38)",i.beginPath(),i.arc(S.next()*256,256*(.3+S.next()*.7)
,.8+S.next()*1.8,0,6.3),i.fill();const t=M(h,g);return t.wrapU=W.WRAP_ADDRESSMODE,t.wrapV=W.WRAP_ADDRESSMODE,t}function oe(h,n){const{c:i,g:S}=v(128,128),e=$(n);S.clearRect(
0,0,128,128);const t=128/2,r=128/2,l=()=>`rgba(${110+Math.floor(e.next()*50)},${4+Math.floor(e.next()*8)},${8+Math.floor(e.next()*8)},${.72+e.next()*.2})`;for(let f=0;f<9;
f++){const u=e.next()*6.3,y=e.next()*16;S.fillStyle=l(),S.beginPath(),S.ellipse(t+Math.cos(u)*y,r+Math.sin(u)*y,12+e.next()*16,10+e.next()*14,e.next()*3,0,6.3),S.fill()}for(
let f=0;f<26;f++){const u=e.next()*6.3,y=22+e.next()*34,b=1.5+e.next()*4.5;S.fillStyle=l(),S.beginPath(),S.ellipse(t+Math.cos(u)*y,r+Math.sin(u)*y,b*(1+e.next()*1.4),b,u,
0,6.3),S.fill()}const d=S.createRadialGradient(t,r,2,t,r,30);return d.addColorStop(0,"rgba(55,0,4,0.55)"),d.addColorStop(1,"rgba(55,0,4,0)"),S.fillStyle=d,S.fillRect(0,0,
128,128),M(h,i,!0)}const U=["#5a3a1e","#3c2716","#3f6fa3","#4b7a52","#7a5a2a","#5d6a74"];function ie(h,n,g,i){i=i|0;const{c:e,g:t}=v(128,128),r=$(g*7919+i*131+17),l=L(n.skin),d=L(
n.hair);t.fillStyle=o(l),t.fillRect(0,0,128,128);let f=t.createRadialGradient(128*.5,128*.24,2,128*.5,128*.3,128*.58);f.addColorStop(0,o(a(l,1.16),.85)),f.addColorStop(.6,
o(a(l,1.05),.22)),f.addColorStop(1,o(l,0)),t.fillStyle=f,t.fillRect(0,0,128,128);for(const s of[128*.2,128*.8]){const T=t.createRadialGradient(s,74.24,1,s,74.24,26.88);T.addColorStop(
0,"rgba(205,92,78,0.2)"),T.addColorStop(1,"rgba(205,92,78,0)"),t.fillStyle=T,t.fillRect(0,0,128,128)}const u=t.createLinearGradient(0,0,128,0);u.addColorStop(0,o(a(l,.6),
.55)),u.addColorStop(.15,o(a(l,.9),0)),u.addColorStop(.85,o(a(l,.9),0)),u.addColorStop(1,o(a(l,.6),.55)),t.fillStyle=u,t.fillRect(0,0,128,128);const y=t.createLinearGradient(
0,128*.72,0,128);if(y.addColorStop(0,o(a(l,.6),0)),y.addColorStop(1,o(a(l,.52),.5)),t.fillStyle=y,t.fillRect(0,0,128,128),i%4===1||i%4===3){t.save(),t.beginPath(),t.ellipse(
128*.5,128*.82,128*.34,128*.26,0,0,6.3),t.clip(),t.fillStyle=o(a(d,.8),.16),t.fillRect(0,0,128,128);for(let s=0;s<240;s++)t.fillStyle=`rgba(24,18,14,${.1+r.next()*.16})`,
t.fillRect(r.next()*128,128*.55+r.next()*128*.45,1.2,1.2);t.restore()}if(i%6===5){t.strokeStyle=o(a(l,.55),.4),t.lineWidth=1.1;for(const s of[8,13])t.beginPath(),t.moveTo(
128*.34,s),t.quadraticCurveTo(128*.5,s-2,128*.66,s),t.stroke()}const c=34,m=14.5,p=6.4,V=o(a(l,.5),.34),F=U[(i*3+g+Math.floor(r.next()*2))%U.length],N=(r.next()-.5)*2.2,_=(
s,T)=>{const q=t.createRadialGradient(s,c+1,2,s,c+1,23);q.addColorStop(0,V),q.addColorStop(1,o(a(l,.7),0)),t.fillStyle=q,t.fillRect(s-25,c-21,50,46),t.save(),t.beginPath(
),t.moveTo(s-m,c+T*.5),t.quadraticCurveTo(s,c-p*1.55,s+m,c-T*.5),t.quadraticCurveTo(s+m*.5,c+p*1.5,s,c+p*1.12),t.quadraticCurveTo(s-m*.5,c+p*1.42,s-m,c+T*.5),t.closePath(
),t.fillStyle="#ece6dc",t.fill(),t.clip();const R=t.createLinearGradient(0,c-p*1.6,0,c+p*1.5);R.addColorStop(0,"rgba(50,34,26,0.5)"),R.addColorStop(.55,"rgba(0,0,0,0)"),t.fillStyle=R,
t.fillRect(s-m,c-p*2,m*2,p*4);const P=5.5+i%3*.3,x=s+N;t.fillStyle=F,t.beginPath(),t.arc(x,c,P,0,6.3),t.fill(),t.strokeStyle="rgba(18,10,8,0.8)",t.lineWidth=1,t.beginPath(
),t.arc(x,c,P,0,6.3),t.stroke(),t.fillStyle="rgba(255,255,255,0.22)",t.beginPath(),t.arc(x-1.2,c+1.7,P*.55,0,6.3),t.fill(),t.fillStyle="#0a0707",t.beginPath(),t.arc(x,c,P*.44,
0,6.3),t.fill(),t.fillStyle="rgba(255,255,255,0.92)",t.beginPath(),t.arc(x-1.6,c-1.7,1.25,0,6.3),t.fill(),t.restore(),t.strokeStyle="rgba(28,17,13,0.92)",t.lineWidth=2.3,
t.lineCap="round",t.beginPath(),t.moveTo(s-m,c+T*.5),t.quadraticCurveTo(s,c-p*1.6,s+m,c-T*.5),t.stroke(),t.strokeStyle=o(a(l,.5),.55),t.lineWidth=1.3,t.beginPath(),t.moveTo(
s-m*.9,c-p*.95),t.quadraticCurveTo(s,c-p*2.4,s+m*.9,c-p*1),t.stroke(),t.strokeStyle=o(a(l,.55),.55),t.lineWidth=1.1,t.beginPath(),t.moveTo(s-m*.82,c+p*.85),t.quadraticCurveTo(
s,c+p*1.55,s+m*.82,c+p*.55),t.stroke()};_(38,.6),_(90,-.6);const Y=o(a(d,1),.95),w=2.4+i%3*1.1,E=i%5-2,I=(s,T)=>{const q=Math.sign(T-s)||1,R=22-E*1.9,P=23.5+E*.9,x=(s+T)/2,
H=Math.min(R,P)-w-1.2;t.strokeStyle=Y,t.lineCap="round",t.lineWidth=4.3,t.beginPath(),t.moveTo(s,R),t.quadraticCurveTo(x,H,T,P),t.stroke(),t.lineWidth=2,t.beginPath(),t.moveTo(
s,R-1.6),t.quadraticCurveTo(x,H-1.6,T,P-1),t.stroke(),t.strokeStyle=o(a(d,1.45),.5),t.lineWidth=.9;for(let A=0;A<5;A++){const G=A/4,O=s+(T-s)*G,B=R+(P-R)*G-w*Math.sin(Math.PI*G)
-1.4;t.beginPath(),t.moveTo(O,B),t.lineTo(O+q*2,B-1.5),t.stroke()}};I(56,22),I(72,106),t.fillStyle=o(a(l,.52),.36),t.beginPath(),t.ellipse(55.5,49,3,15,.14,0,6.3),t.fill(
),t.beginPath(),t.ellipse(72.5,49,3,15,-.14,0,6.3),t.fill(),t.fillStyle=o(a(l,1.22),.3),t.beginPath(),t.ellipse(64,46,2.4,14,0,0,6.3),t.fill(),t.fillStyle=o(a(l,.42),.5),
t.beginPath(),t.ellipse(64,64.5,12,4.2,0,0,6.3),t.fill(),t.fillStyle="rgba(26,12,9,0.84)",t.beginPath(),t.ellipse(56.4,62.5,3.5,2.1,.28,0,6.3),t.fill(),t.beginPath(),t.ellipse(
71.6,62.5,3.5,2.1,-.28,0,6.3),t.fill(),t.strokeStyle=o(a(l,.6),.32),t.lineWidth=1.4,t.beginPath(),t.moveTo(50,62),t.quadraticCurveTo(46,74,48,86),t.moveTo(78,62),t.quadraticCurveTo(
82,74,80,86),t.stroke(),i%6===2&&(t.fillStyle=o(a(d,.95),.9),t.beginPath(),t.moveTo(46,80),t.quadraticCurveTo(52,74,64,77.5),t.quadraticCurveTo(76,74,82,80),t.quadraticCurveTo(
74,79,64,81.5),t.quadraticCurveTo(54,79,46,80),t.closePath(),t.fill()),i%6===5&&(t.fillStyle=o(a(d,.9),.75),t.beginPath(),t.ellipse(64,110,10,12,0,0,6.3),t.fill(),t.beginPath(
),t.ellipse(55,92,4,9,.3,0,6.3),t.fill(),t.beginPath(),t.ellipse(73,92,4,9,-.3,0,6.3),t.fill());const D=[(l[0]*.72+70)/1.6+40,l[1]*.42+44,l[2]*.42+44],j=[Math.min(190,D[0])
,Math.min(120,D[1]),Math.min(118,D[2])],k=15+i%2*2,C=(i%3-1)*1.1;if(t.fillStyle=o(a(j,.82),.95),t.beginPath(),t.moveTo(64-k,90+C*.2),t.quadraticCurveTo(64-k*.45,85.5,64,87.2)
,t.quadraticCurveTo(64+k*.45,85.5,64+k,90+C*.2),t.quadraticCurveTo(64,92.6,64-k,90+C*.2),t.closePath(),t.fill(),t.fillStyle=o(a(j,1.06),.95),t.beginPath(),t.moveTo(64-k*.86,
90.4+C*.2),t.quadraticCurveTo(64,93.6,64+k*.86,90.4+C*.2),t.quadraticCurveTo(64+k*.5,97.2+C*.25,64,97.6+C*.25),t.quadraticCurveTo(64-k*.5,97.2+C*.25,64-k*.86,90.4+C*.2),t.closePath(
),t.fill(),t.strokeStyle="rgba(42,18,16,0.85)",t.lineWidth=1.6,t.lineCap="round",t.beginPath(),t.moveTo(64-k*.95,90+C*.2),t.quadraticCurveTo(64,92.4+C*.4,64+k*.95,90+C*.2)
,t.stroke(),t.fillStyle="rgba(255,240,230,0.28)",t.beginPath(),t.ellipse(64,94+C*.25,k*.32,1.5,0,0,6.3),t.fill(),t.fillStyle=o(a(l,.5),.25),t.beginPath(),t.ellipse(64,104,
10,3.2,0,0,6.3),t.fill(),i%6===4){t.strokeStyle="rgba(18,18,22,0.95)",t.lineWidth=2.3;for(const s of[38,90])t.beginPath(),t.roundRect(s-19,c-12,38,24,8),t.stroke();t.beginPath(
),t.moveTo(57,c-2),t.quadraticCurveTo(64,c-6,71,c-2),t.moveTo(19,c-4),t.lineTo(4,c-8),t.moveTo(109,c-4),t.lineTo(124,c-8),t.stroke(),t.fillStyle="rgba(150,190,220,0.08)";
for(const s of[38,90])t.beginPath(),t.roundRect(s-18,c-11,36,22,7),t.fill()}return M(h,e)}function re(h,n){const{c:i,g:S}=v(32,32),[e,t,r]=L(n),l=S.createRadialGradient(32/2,
32/2,1,32/2,32/2,32/2);return l.addColorStop(0,`rgba(${e},${t},${r},0.95)`),l.addColorStop(.5,`rgba(${e},${t},${r},0.45)`),l.addColorStop(1,`rgba(${e},${t},${r},0)`),S.fillStyle=l,
S.fillRect(0,0,32,32),M(h,i,!0)}export{Q as LOOKS,oe as createBloodSplatTexture,le as createCarDetailTexture,Z as createFabricTexture,ie as createFaceTexture,te as createHairTexture,
X as createPantsTexture,re as createPuffTexture,ee as createSkinTexture};
