// @ts-nocheck
// Note: this file is the same code as the readable source, compacted to a single-statement-per-line form for transfer.
export type AnyTexture = any;
export interface ViewportGlobal { [k: string]: any; }
import{Context as C,onUpdate as R}from"@needle-tools/engine";import*as a from"three";import{EffectComposer as S}from"three/examples/jsm/postprocessing/EffectComposer.js";
import{RenderPass as L}from"three/examples/jsm/postprocessing/RenderPass.js";import{UnrealBloomPass as D}from"three/examples/jsm/postprocessing/UnrealBloomPass.js";import{
OutputPass as P}from"three/examples/jsm/postprocessing/OutputPass.js";import{ShaderPass as _}from"three/examples/jsm/postprocessing/ShaderPass.js";import{Color3 as p,Color4 as w,
Vector3 as f}from"./needleMath";const A={uniforms:{tDiffuse:{value:null},vignette:{value:.34},saturation:{value:1.14},contrast:{value:1.05},grain:{value:.018},time:{value:0}
},vertexShader:"varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:`
    uniform sampler2D tDiffuse; uniform float vignette; uniform float saturation; uniform float contrast; uniform float grain; uniform float time; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, saturation);
      c.rgb = (c.rgb - 0.5) * contrast + 0.5;
      // gentle filmic S-curve: richer midtones, softer highlights
      vec3 hi = clamp(c.rgb, 0.0, 1.0);
      vec3 sc = hi * hi * (3.0 - 2.0 * hi);
      c.rgb = mix(c.rgb, sc, 0.2);
      // lift the deepest shadows a touch toward cool teal
      float sh = 1.0 - smoothstep(0.0, 0.32, l);
      c.rgb += vec3(-0.005, 0.004, 0.013) * sh;
      // fine animated film grain
      float n = fract(sin(dot(vUv * vec2(1733.0, 977.0) + fract(time) * 37.0, vec2(12.9898, 78.233))) * 43758.5453);
      c.rgb += (n - 0.5) * grain * (1.0 - l * 0.6);
      vec2 q = vUv - 0.5;
      float v = smoothstep(0.95, 0.28, length(q * vec2(1.05, 1.25)));
      c.rgb *= mix(1.0, v, vignette);
      gl_FragColor = vec4(c.rgb, 1.0);
    }`}
,g=a.SRGBColorSpace;function c(n,t){n.setRGB(t.r,t.g,t.b,g)}function V(n){return new a.Color().setRGB(n.r,n.g,n.b,g)}class b{context;renderer;scene;dom;physics=null;loop=null;
unsub=null;booted=!1;disposed=!1;pixelRatio=1;bootQuality;threeCam;composer=null;bloom=null;grade=null;adaptive=!0;qualityLevel=0;qualityMode="high";static PR_LADDER=[1,.85,
.72,.62,.5];minLevel=0;adaptT=0;adaptFrames=0;slowT=0;fastT=0;lastAdapt=0;fps=60;shadowsOn=!0;constructor(t,e){this.dom=t.parentElement||document.body,this.dom.classList.add(
"needle-host"),this.threeCam=new a.PerspectiveCamera(60,16/9,.25,2800),this.dom.style.setProperty("--gvh-pr",String(Math.min(1.5,window.devicePixelRatio||1))),this.pixelRatio=Math.min(
1.5,window.devicePixelRatio||1),this.context=new C({domElement:this.dom,camera:this.threeCam,runInBackground:!0}),this.context.createNewRenderer({canvas:t,antialias:e==="high",
powerPreference:"high-performance",alpha:!1,stencil:!1,depth:!0,preserveDrawingBuffer:!1}),this.removeNeedleMenu(),this.renderer=null,this.bootQuality=e,this.qualityMode=e,
this.qualityLevel=e==="high"?0:1,this.minLevel=e==="high"?0:1,this.unsub=R(i=>{i===this.context&&!this.disposed&&this.booted&&(this.tickAdaptive(),this.grade&&(this.grade.uniforms.time.value=performance.now(
)%1e5*.001),this.loop?.())}),this.boot()}removeNeedleMenu(){for(const t of Array.from(this.dom.querySelectorAll("needle-menu")))t.remove();for(const t of Array.from(document.querySelectorAll(
"body > needle-menu")))t.remove()}async boot(){try{if(!await this.context.create()||this.disposed)return;const e=this.context,i=e.renderer;this.renderer=i;const s=this.scene.activeCamera?.three??this.threeCam;
e.scene.background=null,e.scene.add(this.scene.root),e.scene.add(s),e.mainCamera=s,i.toneMapping=a.ACESFilmicToneMapping,i.toneMappingExposure=this.bootQuality==="high"?1.08:1.12,
i.outputColorSpace=a.SRGBColorSpace,i.shadowMap.enabled=!0,i.shadowMap.type=a.PCFSoftShadowMap,i.setClearColor(1774640,1),e.devicePixelRatio="manual",i.setPixelRatio(this.pixelRatio)
,e.updateSize(!0),this.setupPost(e,s),this.applyQualityLevel(),this.removeNeedleMenu(),this.lastAdapt=performance.now(),this.booted=!0}catch(t){console.error("[GVH] Needle Engine failed to start",
t)}}setupPost(t,e){try{const i=this.bootQuality==="high",s=new S(this.renderer);s.setPixelRatio(this.pixelRatio),s.addPass(new L(t.scene,e));const r=new D(new a.Vector2(1280,
720),i?.36:.3,i?.5:.42,i?.95:1);s.addPass(r),s.addPass(new P);const o=new _(A);s.addPass(o);const l=this.dom;s.setSize(l.clientWidth||1280,l.clientHeight||720),t.composer=s,
this.composer=s,this.bloom=r,this.grade=o}catch(i){console.warn("[GVH] post pipeline unavailable",i),this.composer=null}}attachScene(t){this.scene=t}runRenderLoop(t){this.loop=t}
stopRenderLoop(){this.loop=null}setHardwareScalingLevel(t){this.pixelRatio=Math.min(2,Math.max(.5,1/(t||1))),this.applyQualityLevel()}setPostQuality(t){this.qualityMode=t;
const e=this.minLevel;this.minLevel=t==="high"?0:1,this.qualityLevel<this.minLevel&&(this.qualityLevel=this.minLevel),this.applyQualityLevel()}setAdaptive(t){this.adaptive=t,
!t&&this.booted&&(this.qualityLevel=this.minLevel,this.applyQualityLevel())}get effectivePixelRatio(){return Math.max(.4,this.pixelRatio*b.PR_LADDER[this.qualityLevel])}applyQualityLevel(
){const t=this.qualityLevel,e=this.qualityMode==="high";if(this.renderer){const s=this.effectivePixelRatio;Math.abs(this.renderer.getPixelRatio()-s)>.001&&(this.renderer.setPixelRatio(
s),this.composer?.setPixelRatio(s),this.context.updateSize(!0)),this.renderer.toneMappingExposure=e?1.08:1.12}if(this.bloom){const s=1-t*.12;this.bloom.strength=(e?.36:.3)
*s,this.bloom.radius=e?.5:.42,this.bloom.threshold=e?.95:1,this.bloom.enabled=t<3}this.grade&&(this.grade.uniforms.vignette.value=e?.36:.28,this.grade.uniforms.grain.value=t>=2||!e?0:.018)
;const i=t<4;this.renderer&&i!==this.shadowsOn&&(this.shadowsOn=i,this.renderer.shadowMap.enabled=i,this.scene?.materials.forEach(s=>{s.three&&(s.three.needsUpdate=!0)}))
}tickAdaptive(){const t=performance.now();let e=t-this.lastAdapt;if(this.lastAdapt=t,(!(e>0)||e>400)&&(e=16.7),this.adaptT+=e,this.adaptFrames++,this.adaptT<1200)return;const i=this.adaptT/Math.max(
1,this.adaptFrames);this.fps+=(1e3/i-this.fps)*.35,this.adaptT=0,this.adaptFrames=0,this.adaptive&&(i>26?(this.slowT+=1.2,this.fastT=0):i<13?(this.fastT+=1.2,this.slowT=0)
:(this.slowT=Math.max(0,this.slowT-.6),this.fastT=Math.max(0,this.fastT-.6)),this.slowT>=2.4&&this.qualityLevel<b.PR_LADDER.length-1?(this.qualityLevel++,this.slowT=0,this.fastT=0,
this.applyQualityLevel()):this.fastT>=4.8&&this.qualityLevel>this.minLevel&&(this.qualityLevel--,this.fastT=0,this.slowT=0,this.applyQualityLevel()))}stats(){const t=this.renderer,
e=t?t.info:null,i=performance.memory;return{calls:e?e.render.calls:0,triangles:e?e.render.triangles:0,geometries:e?e.memory.geometries:0,textures:e?e.memory.textures:0,programs:e&&e.programs?e.programs.length:0,
heapMB:i?Math.round(i.usedJSHeapSize/1048576):0,pixelRatio:Math.round(this.effectivePixelRatio*100)/100,quality:this.qualityMode,qualityLevel:this.qualityLevel,fps:Math.round(
this.fps)}}getRenderWidth(){return this.renderer?this.renderer.domElement.width:0}getRenderHeight(){return this.renderer?this.renderer.domElement.height:0}syncAll(t){if(!this.renderer||!this.booted)
return;t.activeCamera?.sync();for(const i of t.materials)i._sync();for(const i of t.lights)i._sync();for(const i of t.nodes)i._sync();for(const i of t.cameras)i.sync();const e=t.fog;
c(e.color,t.fogColor),e.density=t.fogDensity,this.context.scene.fog!==e&&(this.context.scene.fog=e),c(y,t.clearColor),this.renderer.setClearColor(y,1)}dispose(){if(!this.disposed)
{this.disposed=!0,this.loop=null;try{this.unsub?.()}catch{}try{try{this.context.composer=null}catch{}this.composer?.dispose?.(),this.composer=null,this.bloom=null,this.grade=null,
this.context.renderer?.setAnimationLoop(null),this.context.domElement=document.createElement("div"),this.context.dispose()}catch(t){console.warn("[GVH] engine dispose",t)
}}}}const y=new a.Color;class U{constructor(t,e=t.dom){this.engine=t;this.dom=e;t.attachScene(this),this.root=new a.Group,this.root.name="GVHWorld",this.root.scale.x=-1,this.fog=new a.FogExp2(
8421529,.001)}engine;dom;static FOGMODE_NONE=0;static FOGMODE_EXP=1;static FOGMODE_EXP2=3;static FOGMODE_LINEAR=2;root;nodes=new Set;materials=new Set;lights=[];cameras=[];
activeCamera:any=null;fogMode=0;fogDensity=.001;fogColor=new p(.5,.5,.6);ambientColor=new p(0,0,0);clearColor=new w(.1,.08,.16,1);fog;time=0;render(){this.engine.renderer&&(this.time+=1/60,
this.engine.physics?.step(1/60),this.engine.syncAll(this))}getTransformMatrix(){const t=this.activeCamera;return{project:(e,i)=>t?t.project(e,i):e.clone()}}dispose(){for(
const t of this.nodes){const e=t._obj;e&&e.parent&&e.parent.remove(e)}this.nodes.clear(),this.materials.clear(),this.lights=[],this.cameras=[]}}class q{constructor(t,e,i)
{this.name=t;this.scene=i;this.position.copyFrom(e),this.three=new a.PerspectiveCamera(60,16/9,this.minZ,this.maxZ),this.three.name="gvhCamera",i.activeCamera=this,i.cameras.push(
this)}name;scene;position=new f(0,40,-150);fov=.92;minZ=.25;maxZ=2800;three;viewport={toGlobal:(t,e)=>({rw:t,rh:e})};target=new f(0,0,0);setTarget(t){this.target.copyFrom(
t)}sync(){const t=this.scene.engine.dom,e=(t.clientWidth||16)/(t.clientHeight||9),i=this.three;i.position.set(-this.position.x,this.position.y,this.position.z),i.up.set(0,
1,0),i.lookAt(-this.target.x,this.target.y,this.target.z);const s=this.fov*180/Math.PI;let r=!1;Math.abs(i.fov-s)>1e-4&&(i.fov=s,r=!0),Math.abs(i.aspect-e)>1e-4&&(i.aspect=e,
r=!0),(i.near!==this.minZ||i.far!==this.maxZ)&&(i.near=this.minZ,i.far=this.maxZ,r=!0),r&&i.updateProjectionMatrix(),i.updateMatrixWorld(!0)}project(t,e){const i=this.three,
s=new a.Vector3(-t.x,t.y,t.z).project(i),r=this.scene.engine.getRenderWidth(),o=this.scene.engine.getRenderHeight();return new f((s.x*.5+.5)*r,(1-(s.y*.5+.5))*o,s.z*.5+.5)
}}class N{constructor(t,e,i){this.name=t;this.three=new a.HemisphereLight(16777215,3355460,1),this.three.name=t,i.root.add(this.three),i.lights.push(this)}name;intensity=1;
diffuse=new p(1,1,1);groundColor=new p(.2,.2,.25);three;_sync(){c(this.three.color,this.diffuse),c(this.three.groundColor,this.groundColor),this.three.intensity=this.intensity*2.6}
}class j{constructor(t,e,i){this.name=t;this.direction.copyFrom(e),this.three=new a.DirectionalLight(16777215,1),this.three.name=t,i.root.add(this.three),i.root.add(this.targetObj)
,this.three.target=this.targetObj,i.lights.push(this)}name;direction=new f(0,-1,0);position=new f(0,50,0);intensity=1;diffuse=new p(1,1,1);specular=new p(1,1,1);shadowMinZ=1;
shadowMaxZ=500;shadowFrustumSize=250;autoUpdateExtends=!1;autoCalcShadowZBounds=!1;three;targetObj=new a.Object3D;_enableShadow(t){const e=this.three.shadow;e.mapSize.set(
Math.min(4096,t),Math.min(4096,t)),e.camera.left=-130,e.camera.right=130,e.camera.top=130,e.camera.bottom=-130,e.camera.near=1,e.camera.far=560,e.camera.updateProjectionMatrix(
),e.bias=-8e-4,e.normalBias=.04,this.three.castShadow=!0}_sync(){const t=this.position,e=this.direction;this.three.position.set(t.x,t.y,t.z),this.targetObj.position.set(t.x+e.x*120,
t.y+e.y*120,t.z+e.z*120),this.targetObj.updateMatrixWorld(),c(this.three.color,this.diffuse),this.three.intensity=this.intensity*2.2}}class Q{constructor(t,e){this.mapSize=t;
this.light=e;e._enableShadow(t)}mapSize;light;static QUALITY_MEDIUM=1;static QUALITY_HIGH=2;usePercentageCloserFiltering=!1;filteringQuality=0;bias=0;normalBias=0;addShadowCaster(
t,e=!0){t&&(t._castShadow=!0)}setDarkness(t){}}class z{static TONEMAPPING_ACES=1;static VIGNETTEMODE_MULTIPLY=0}class Z{intensity=.5;constructor(t,e,i){}}class Y{fxaaEnabled=!1;
bloomEnabled=!1;imageProcessingEnabled=!1;samples=1;imageProcessing={toneMappingEnabled:!1,toneMappingType:0,exposure:1,contrast:1,vignetteEnabled:!1,vignetteWeight:1,vignetteStretch:0,
vignetteColor:new w(0,0,0,1),vignetteBlendMode:0};constructor(t,e,i,s){}}class J{static Identity(){return{}}}const H=new a.TextureLoader;class X{static TRILINEAR_SAMPLINGMODE=3;
static BILINEAR_SAMPLINGMODE=2;static WRAP_ADDRESSMODE=1;static CLAMP_ADDRESSMODE=0;name="";tex;wrapU=1;wrapV=1;anisotropicFilteringLevel=1;hasAlpha=!1;level=1;constructor(
t,e,i,s,r){this.tex=H.load(t),this.tex.colorSpace=g,this.tex.wrapS=a.RepeatWrapping,this.tex.wrapT=a.RepeatWrapping}_apply(){const t=this.tex,e=this.wrapU===1?a.RepeatWrapping:a.ClampToEdgeWrapping,
i=this.wrapV===1?a.RepeatWrapping:a.ClampToEdgeWrapping;t.wrapS!==e&&(t.wrapS=e),t.wrapT!==i&&(t.wrapT=i);const s=Math.min(8,Math.max(1,this.anisotropicFilteringLevel||1)
);t.anisotropy!==s&&(t.anisotropy=s)}}class K{static TRILINEAR_SAMPLINGMODE=3;static WRAP_ADDRESSMODE=1;static CLAMP_ADDRESSMODE=0;name="";tex;wrapU=1;wrapV=1;anisotropicFilteringLevel=1;
hasAlpha=!1;level=1;canvas;ctx;constructor(t,e,i,s){this.name=t,this.canvas=document.createElement("canvas"),this.canvas.width=e.width,this.canvas.height=e.height,this.ctx=this.canvas.getContext(
"2d"),this.tex=new a.CanvasTexture(this.canvas),this.tex.colorSpace=g,this.tex.wrapS=a.RepeatWrapping,this.tex.wrapT=a.RepeatWrapping,this.tex.minFilter=a.LinearMipmapLinearFilter,
this.tex.magFilter=a.LinearFilter}getContext(){return this.ctx}update(t){this.tex.needsUpdate=!0}_apply(){const t=this.tex,e=this.wrapU===1?a.RepeatWrapping:a.ClampToEdgeWrapping,
i=this.wrapV===1?a.RepeatWrapping:a.ClampToEdgeWrapping;t.wrapS!==e&&(t.wrapS=e),t.wrapT!==i&&(t.wrapT=i)}}class T{images=[];name="";level=1;ready=!1;tex;static CreateFromImages(
t,e,i){const s=new T;s.images=t.slice(0,6);const r=[];let o=6;const l=new a.CubeTexture(r);l.colorSpace=g,l.generateMipmaps=!0,s.tex=l;const u=()=>{o--,o<=0&&(s.ready=!0,
l.needsUpdate=!0)};for(let m=0;m<6;m++){const d=new Image;d.onload=u,d.onerror=u,d.src=s.images[m],r.push(d)}return s}dispose(){try{this.tex.dispose()}catch{}}}class E{name;
scene;diffuseColor=new p(1,1,1);emissiveColor=new p(0,0,0);specularColor=new p(1,1,1);specularPower=64;diffuseTexture=null;emissiveTexture=null;opacityTexture=null;reflectionTexture=null;
alpha=1;alphaMode=0;backFaceCulling=!0;disableLighting=!1;disableDepthWrite=!1;useAlphaFromDiffuseTexture=!1;useEmissiveAsIllumination=!1;fogEnabled=!0;three=null;kind="";
lastMaps="";lastTransparent=!1;constructor(t,e){this.name=t,this.scene=e,e.materials.add(this)}clone(t){const e=new E(t??this.name,this.scene);return e.diffuseColor=this.diffuseColor.clone(
),e.emissiveColor=this.emissiveColor.clone(),e.specularColor=this.specularColor.clone(),e.specularPower=this.specularPower,e.diffuseTexture=this.diffuseTexture,e.emissiveTexture=this.emissiveTexture,
e.opacityTexture=this.opacityTexture,e.reflectionTexture=this.reflectionTexture,e.alpha=this.alpha,e.alphaMode=this.alphaMode,e.backFaceCulling=this.backFaceCulling,e.disableLighting=this.disableLighting,
e.disableDepthWrite=this.disableDepthWrite,e.useAlphaFromDiffuseTexture=this.useAlphaFromDiffuseTexture,e.useEmissiveAsIllumination=this.useEmissiveAsIllumination,e.fogEnabled=this.fogEnabled,
e}build(t){return t==="basic"?new a.MeshBasicMaterial({color:16777215,toneMapped:!0}):new a.MeshStandardMaterial({color:16777215,roughness:.6,metalness:.05})}_sync(){const t=this.disableLighting?"basic":"lit";
if(this.kind!==t||!this.three){this.kind=t;const v=this.three,h=this.build(t);h.name=this.name,this.three=h,this.lastMaps="";for(const M of this.scene.nodes){const x=M;x._materials&&x._materials.indexOf(
this)>=0&&x._bindMaterial?.()}}const e=this.three,i=this.diffuseTexture,s=this.emissiveTexture;i&&i._apply(),s&&s._apply(),this.opacityTexture&&this.opacityTexture._apply()
;const r=this.alpha<.999||this.alphaMode===1||!!this.opacityTexture||this.useAlphaFromDiffuseTexture||!!i?.hasAlpha||!!s?.hasAlpha;let o=null,l=null;if(t==="basic"){if(s)
{o=s.tex;const h=this.emissiveColor;h.r+h.g+h.b<1e-4?e.color.setRGB(1,1,1):c(e.color,h)}else if(i)o=i.tex,c(e.color,this.diffuseColor);else{const h=this.emissiveColor;c(e.color,
h.r+h.g+h.b>1e-4?h:this.diffuseColor)}e.map=o,e.alphaTest=0,e.opacity=this.alpha,e.transparent=r,e.depthWrite=!this.disableDepthWrite&&!r,e.side=this.backFaceCulling===!1?a.DoubleSide:a.FrontSide,
e.blending=this.alphaMode===1?a.AdditiveBlending:a.NormalBlending,e.fog=this.fogEnabled;const v=(o?o.uuid:"-")+"|"+r+"|"+e.blending;v!==this.lastMaps&&(this.lastMaps=v,e.needsUpdate=!0)
,this.lastTransparent=r;return}c(e.color,this.diffuseColor),s&&this.emissiveColor.r+this.emissiveColor.g+this.emissiveColor.b<1e-4?e.emissive.setRGB(1,1,1):c(e.emissive,this.emissiveColor)
,o=i?i.tex:null,l=s?s.tex:null,e.map=o,e.emissiveMap=l,e.roughness=Math.min(.95,Math.max(.16,1.05-this.specularPower/300));let u=null,m=0;this.reflectionTexture&&this.reflectionTexture.tex&&this.reflectionTexture.ready?(
u=this.reflectionTexture.tex,m=Math.max(.15,(this.reflectionTexture.level||1)*(1.15-e.roughness*.6)),e.metalness=Math.min(.85,.2+(1-e.roughness)*.55)):e.metalness=.04,e.envMap=u,
e.envMapIntensity=m,e.opacity=this.alpha,e.transparent=r,e.depthWrite=!this.disableDepthWrite&&!(r&&this.useAlphaFromDiffuseTexture),e.side=this.backFaceCulling===!1?a.DoubleSide:a.FrontSide,
e.blending=this.alphaMode===1?a.AdditiveBlending:a.NormalBlending,e.fog=this.fogEnabled;const d=(o?o.uuid:"-")+"|"+(l?l.uuid:"-")+"|"+(u?u.uuid:"-")+"|"+r+"|"+e.blending;
d!==this.lastMaps&&(this.lastMaps=d,e.needsUpdate=!0),this.lastTransparent=r}}export{T as CubeTexture,Y as DefaultRenderingPipeline,j as DirectionalLight,K as DynamicTexture,
b as Engine,q as FreeCamera,Z as GlowLayer,N as HemisphericLight,z as ImageProcessingConfiguration,J as Matrix,U as Scene,Q as ShadowGenerator,E as StandardMaterial,X as Texture,
c as setGameColor};
