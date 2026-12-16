import * as T from './carousel--vendor--three.module.js';
import {GLTFLoader} from './carousel--vendor--GLTFLoader.js';
import {MeshoptDecoder} from './carousel--vendor--meshopt_decoder.module.js';
export const fleet=[
 {name:'Ferrari 458 Italia', file:'ferrari-458', poster:'ferrari-vermell', length:4.53,yaw:Math.PI, paint:0x9d1830, metal:.58, rough:.25,paintName:/^Body_Color$/},
 {name:'Porsche 911 Carrera 4S',file:'porsche-911',poster:'porsche-911',length:4.5,yaw:0,paint:0x174755,metal:.64,rough:.23,paintName:/^paint$/i},
 {name:'Car Concept',file:'concept-gt',poster:'concept-gt',length:4.72,yaw:0,paint:0xcbac73,metal:.65,rough:.22,paintName:/^Paint [12]/i}
];
let assets=[],pending;
export function prepareCar(){
 if(!pending){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  pending=Promise.all(fleet.map(({file})=>{
   const key='carousel--assets--'+file+'.glb',url=window.proAsset?window.proAsset(key):new URL(key,document.baseURI).href;
   return loader.loadAsync(url).then(({scene})=>scene);
  })).then(models=>assets=models);
 }
 return pending;
}
export function car(index,shadow){
 const spec=fleet[index],group=new T.Group(),model=assets[index].clone(true), pivot=new T.Group();
 const paint=new T.MeshPhysicalMaterial({color:spec.paint,metalness:spec.metal,roughness:spec.rough,clearcoat:1,clearcoatRoughness:.17,envMapIntensity:1.04});
 const glass=new T.MeshPhysicalMaterial({color:0x25343c,metalness:.25,roughness:.18,clearcoat:.80,envMapIntensity:1.04,transparent:true,opacity:.78,depthWrite:false,side:T.DoubleSide});
 model.traverse(o=>{
  if(!o.isMesh)return;
  const replace=m=>{
   if(spec.paintName.test(m?.name||'')||(index===0&&o.name==='body'))return paint;
   if(index===0&&m?.name==='Glass_Gray'&&/glass/i.test(o.name))return glass;
   return m;
  };
  if(Array.isArray(o.material))o.material=o.material.map(replace);else o.material=replace(o.material);
 });
 pivot.rotation.y=spec.yaw;pivot.add(model);pivot.updateMatrixWorld(true);
 const b=new T.Box3().setFromObject(pivot,true),mid=b.getCenter(new T.Vector3()),d=b.getSize(new T.Vector3()),factor=spec.length/Math.max(d.x,d.z);
 const wrapped=new T.Group();wrapped.add(pivot);wrapped.scale.setScalar(factor);wrapped.position.set(-mid.x*factor,-b.min.y*factor,-mid.z*factor);group.add(wrapped);
 const contact=new T.Mesh(new T.PlaneGeometry(3.12,5.50),shadow);contact.name='contact-shadow';contact.rotation.x=-Math.PI/2;contact.position.y=-.018;group.add(contact);
 return group;
}
export function releaseShared(){
 const mats=new Set(),textures=new Set();
 assets.forEach(asset=>asset.traverse(o=>{if(o.isMesh)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m&&mats.add(m))}));
 mats.forEach(m=>{Object.values(m).filter(v=>v?.isTexture).forEach(t=>textures.add(t));m.dispose()});textures.forEach(t=>t.dispose());
 assets=[];pending=null;
}
