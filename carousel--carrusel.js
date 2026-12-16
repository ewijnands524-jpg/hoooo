import * as T from './carousel--vendor--three.module.js';
import {car,releaseShared,prepareCar,fleet} from './carousel--models.js';
const root=document.querySelector('#cotxes-3d');
if(root) setup(root);
function setup(root){
 const view=root.querySelector('.auto-view'),surface=root.querySelector('.auto-webgl'),img=root.querySelector('.auto-fallback'),controls=root.querySelector('.auto-controls'),status=root.querySelector('[data-auto-status]');
 const dots=[...root.querySelectorAll('[data-auto-dot]')],pause=root.querySelector('[data-auto-pause]'),replay=root.querySelector('[data-auto-replay]');
 const refs=fleet.map(({name,poster})=>[name,'carousel--assets--'+poster+'.webp','Render 3D del '+name]);
 const label=root.querySelector('[data-auto-name]');
 const motion=matchMedia('(prefers-reduced-motion: reduce)'), ac=new AbortController();
 const base=5.85, clamp=(x,a,b)=>Math.max(a,Math.min(x,b)), mod=(x,n)=>((x%n)+n)%n, lerp=(a,b,t)=>a+(b-a)*t, out=p=>1-Math.pow(1-clamp(p,0,1),5);
 const N=fleet.length*4;
 let loading=false;
 let renderer,scene,camera,pm,env,shadow,styles=[],cars=[],spots=[],ray,raf=0,clock=0,elapsed=0,x=0,tx=0,choice=-1,area=false,playing=true,dirty=true,dead=false,started=false,noGL=false,sizes={w:1,h:1},pointer=null,lastWheel=0;
 let hoverX=0,hoverY=0,smoothX=0,smoothY=0;
 function setChoice(n){
  n=mod(n,refs.length);if(n===choice)return;choice=n;
  dots.forEach((b,j)=>b.setAttribute('aria-pressed',j===n));
  img.src=typeof window.proAsset==='function'?window.proAsset(refs[n][1]):refs[n][1];img.alt=refs[n][2];
  status.textContent=label.textContent=refs[n][0];
 }
 setChoice(0);
 function listen(o,k,f,opt={}){o.addEventListener(k,f,{...opt,signal:ac.signal})}
 function paintState(){pause.setAttribute('aria-pressed',String(!playing));pause.setAttribute('aria-label',playing?'Pausa l’animació':'Reprèn l’animació');pause.disabled=noGL||motion.matches;replay.disabled=noGL||motion.matches;}
 function select(n){const origin=Math.round(tx/base),m=fleet.length;const goal=mod(n-mod(origin,m)+1,m)-1;tx=(origin+goal)*base;selectTarget();}
 function selectTarget(){setChoice(Math.round(tx/base));dirty=true;if(motion.matches||!playing||noGL)x=tx;wake()}
 function step(d){tx=(Math.round(tx/base)+d)*base;selectTarget()}
 function replayIt(){playing=true;elapsed=0;clock=0;tx=x=0;hoverX=hoverY=smoothX=smoothY=0;pointer=null;root.classList.remove('is-dragging');setChoice(0);paintState();dirty=true;wake()}
 controls.hidden=false;
 listen(root.querySelector('[data-auto-prev]'),'click',()=>step(-1));
 listen(root.querySelector('[data-auto-next]'),'click',()=>step(1));
 dots.forEach((b,i)=>listen(b,'click',()=>select(i)));
 listen(pause,'click',()=>{playing=!playing;clock=0;paintState();dirty=true;wake()});
 listen(replay,'click',replayIt);
 listen(root,'keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}});
 listen(view,'wheel',e=>{
  if(e.ctrlKey||e.metaKey||!started)return;
  // Do not turn vertical scrolling into navigation, even while the viewer is focused.
  const dx=e.deltaX,dy=e.deltaY;
  if(Math.abs(dx)<=Math.abs(dy)*1.25 || Math.abs(dx)<(e.deltaMode===0?6:1))return;
  if(e.cancelable)e.preventDefault();
  const t=performance.now();if(t-lastWheel>280){lastWheel=t;step(Math.sign(dx))}
 },{passive:false});
 listen(view,'pointerdown',e=>{
  if(!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,delta:0,stamp:performance.now(),active:false};
 });
 listen(view,'pointermove',e=>{
  const r=view.getBoundingClientRect();hoverX=e.clientX-r.left-r.width/2;hoverY=e.clientY-r.top-r.height/2;
  if(!pointer||e.pointerId!==pointer.id){if(!motion.matches&&playing){dirty=true;wake()}return;}
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  if(!pointer.active){
   if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){pointer=null;return;}
   if(Math.abs(dx)<8||Math.abs(dx)<=Math.abs(dy)*1.25)return;
   pointer.active=true;view.setPointerCapture(e.pointerId);root.classList.add('is-dragging');
  }
  const d=e.clientX-pointer.last; if(Math.abs(d)>.5){pointer.delta=clamp(d,-50,50);pointer.stamp=performance.now()}
  pointer.last=e.clientX;tx-=d*.020;
  if(motion.matches||!playing)x=tx;dirty=true;wake();
 });
 function finish(e,cancel=false){
  if(!pointer||e.pointerId!==pointer.id)return;
  const p=pointer;pointer=null;root.classList.remove('is-dragging');
  if(view.hasPointerCapture(e.pointerId))view.releasePointerCapture(e.pointerId);
  if(p.active){if(!cancel&&!motion.matches&&performance.now()-p.stamp<100)tx-=p.delta*.16;tx=Math.round(tx/base)*base;selectTarget()}
  else if(!cancel&&renderer){
   const b=view.getBoundingClientRect(),nd=new T.Vector2((e.clientX-b.left)/b.width*2-1,-((e.clientY-b.top)/b.height)*2+1);
   ray.setFromCamera(nd,camera);const hit=ray.intersectObjects(cars.filter(c=>c.visible).flatMap(o=>o.children.filter(v=>v.name!=='contact-shadow')),true)[0];
   if(hit){let h=hit.object;while(h.parent&&h.userData.slot===undefined)h=h.parent;if(h.userData.rel!==undefined&&Math.abs(h.userData.rel)>base*.7)step(Math.sign(h.userData.rel));}
  }
 }
 listen(view,'pointerup',e=>finish(e));listen(view,'pointercancel',e=>finish(e,true));listen(view,'lostpointercapture',e=>{if(e.target===view)finish(e,true)});
 listen(view,'pointerleave',()=>{hoverX=hoverY=0;if(!pointer){dirty=true;wake()}});
 function mapCanvas(w,h,draw,srgb=true){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const texture=new T.CanvasTexture(c); if(srgb)texture.colorSpace=T.SRGBColorSpace;return texture;
 }
 async function init(){
  if(renderer||noGL||dead||loading)return;
  loading=true;
  try{
   await prepareCar();if(dead)return;
   renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
   renderer.setClearColor(0,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.outputColorSpace=T.SRGBColorSpace;surface.append(renderer.domElement);
   scene=new T.Scene();camera=new T.PerspectiveCamera(20,1,.1,120);ray=new T.Raycaster();
   const studio=mapCanvas(512,256,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#253746');g.addColorStop(.29,'#7f9298');g.addColorStop(.61,'#59616a');g.addColorStop(1,'#4e4b46');c.fillStyle=g;c.fillRect(0,0,w,h);
    for(const [x,y,a,b,color] of [[15,29,133,43,'#fff7dd'],[169,38,86,26,'#d0e7f2'],[289,68,124,23,'#f8f2de'],[81,104,121,7,'#adcad7'],[356,131,116,7,'#ded3c7']]){c.fillStyle=color;c.fillRect(x,y,a,b)}
   });
   studio.mapping=T.EquirectangularReflectionMapping;const gen=new T.PMREMGenerator(renderer);pm=gen.fromEquirectangular(studio);
   scene.environment=pm.texture;env=studio;gen.dispose();
   const hemi=new T.HemisphereLight('#fff4e8','#8a99a4',1.45);scene.add(hemi);
   for(const p of [[-2.9,5.6,3.8],[3.3,4.2,-4.5]]){const l=new T.SpotLight('#fff8e9',0,19,Math.PI/4,.72,.75);l.position.set(...p);l.target.position.set(0,.5,0);scene.add(l,l.target);spots.push(l)}
   shadow=mapCanvas(128,128,c=>{const gr=c.createRadialGradient(64,64,5,64,64,62);gr.addColorStop(0,'#1b24349c');gr.addColorStop(.50,'#1b24343b');gr.addColorStop(1,'#1b243400');c.fillStyle=gr;c.fillRect(0,0,128,128)},false);
   const sh=new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false,opacity:.76}), smalls=refs.map((_,i)=>car(i,sh));
   smalls.forEach(o=>o.children.at(-1).name='contact-shadow');styles=smalls;
   for(let i=0;i<N;i++){const o=smalls[i%fleet.length].clone(true);o.userData.slot=i;cars.push(o);scene.add(o)}
   root.classList.add('is-3d');started=true;size();paintState();dirty=true;wake();
   listen(renderer.domElement,'webglcontextlost',e=>{e.preventDefault();noGL=true;started=false;root.classList.remove('is-3d');stop();paintState()});
  }catch(e){console.warn("Aparador 3D: mode alternatiu",e);renderer?.dispose();renderer?.domElement.remove();renderer=null;noGL=true;started=false;root.classList.remove('is-3d');paintState()}finally{loading=false}
 }
 function size(){const b=view.getBoundingClientRect();sizes={w:Math.max(1,b.width),h:Math.max(1,b.height)};if(renderer&&camera){renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.setSize(sizes.w,sizes.h,false);camera.aspect=sizes.w/sizes.h;camera.updateProjectionMatrix();}dirty=true;wake()}
 function wake(){if(!raf&&area&&!document.hidden&&!dead)raf=requestAnimationFrame(frame)}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;clock=0}
 function frame(now){
  raf=0;if(!area||document.hidden||dead)return;
  init();if(!renderer||!started)return;
  let dt=clock?Math.min(.05,(now-clock)/1000):0;clock=now;
  const reduce=motion.matches;
  if(reduce){elapsed=4.5;x=tx;smoothX=smoothY=0}
  else if(playing){
   elapsed=Math.min(4.5,elapsed+dt);
   const d=1-Math.exp(-10*dt);
   x+=(tx-x)*d;smoothX+=(hoverX-smoothX)*d;smoothY+=(hoverY-smoothY)*d;
   if(Math.abs(tx-x)<.00075)x=tx;
  }
  const q=out((elapsed-2)/2.5),spacing=lerp(10,1,q),ratio=clamp(1440/sizes.w,1,2.4);
  const small=camera.aspect<.8;
  camera.position.set(0,small?2.59:3.34,lerp(25,29,out((elapsed-1)/2.5))*(small?1.18:1));camera.lookAt(0,.58,0);
  spots.forEach(s=>{s.intensity=lerp(30*out(elapsed/2.5),50,q)*.5;s.angle=Math.PI/4*(2-q)});
  const front=reduce?0:q;
  for(let i=0;i<N;i++){
   const o=cars[i], rel=mod(i*base-x+N*base/2,N*base)-N*base/2, bx=rel*spacing, influence=clamp(1-Math.abs(rel)/base,0,1);
   o.userData.rel=rel;o.visible=Math.abs(bx)<11.2;
   if(!o.visible)continue;
   o.position.set(bx,Math.sin(bx*.24*ratio*q)*.53,-(Math.abs(rel)*1.02+.18)*q);
   o.rotation.set((-.054+smoothY/1240*.18*influence)*front,(-.69+clamp(rel*.065,-.44,.44))*q+smoothX/1280*.20*influence-(1-q)*.28*influence,Math.sin(bx*.19)*.064*q);
   const scale=(small?.99:1.01)*(1+.36*influence);o.scale.setScalar(scale);
  }
  renderer.render(scene,camera);dirty=false;
  if(!reduce&&playing&&(elapsed<4.5||x!==tx||Math.abs(hoverX-smoothX)>.075||Math.abs(hoverY-smoothY)>.075||pointer?.active))wake();
 }
 const observations=new IntersectionObserver(([e])=>{area=e.isIntersecting;area?wake():stop()},{threshold:.03});observations.observe(view);
 const resize=new ResizeObserver(size);resize.observe(view);
 listen(document,'visibilitychange',()=>document.hidden?stop():wake());
 listen(motion,'change',()=>{if(motion.matches){elapsed=4.5;x=tx}paintState();dirty=true;wake()});
 function cleanup(){if(dead)return;dead=true;stop();ac.abort();observations.disconnect();resize.disconnect();
  const set=new Set(),mats=new Set();styles.forEach(o=>o.traverse(v=>{if(v.geometry)set.add(v.geometry);if(v.material)mats.add(v.material)}));
  set.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());releaseShared();shadow?.dispose();env?.dispose();pm?.dispose();renderer?.dispose()
 }
 listen(window,'pagehide',e=>{if(!e.persisted)cleanup();else stop()});listen(window,'pageshow',()=>wake());
}
