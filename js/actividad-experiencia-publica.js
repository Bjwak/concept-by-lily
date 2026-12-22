import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";


const supabase=createClient("https://ftzfsxcnfcqdmwhpardt.supabase.co","sb_publishable_eRUu-PSs6VrdbtHMET1AvQ_pkZ_WHUv");
const $=id=>document.getElementById(id);

const CONCEPT_BUSINESS={businessId:"00000000-0000-4000-8000-000000000001",businessName:"Concept by Lily"};
function publicBusinessUrl(path,query={}) {
 const clean=String(path||"./").replace(/^\.\//,"");
 const target=clean==="."||clean===""?"../":("../"+clean.replace(/^\/+/,""));
 const url=new URL(target,location.href);
 for(const [key,value] of Object.entries(query||{})) {
  if(value!==null&&value!==undefined&&String(value)!=="") url.searchParams.set(key,String(value));
 }
 return url.pathname+url.search+url.hash;
}

const params=new URLSearchParams(location.search);
let business=null, activity=null, tree=null, recipientToken=params.get("arbol")||"", visitorKey="";
const ownTokenKey=()=> "omnira:activity-own-tree:"+business.businessId+":"+activitySlug;
const ownEditTokenKey=()=> "omnira:activity-own-edit:"+business.businessId+":"+activitySlug;
const defaultTreeCustomization={tree_color:"#2F6B4F",ornament_color:"#D94F4F",lights_color:"#F6D36B",background_color:"#F7F0E5",decoration:"classic",topper:"star",light_mode:"multicolor",light_shape:"round"};
const validHex=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(String(value||""))?value:fallback;
function readTreeCustomization(){const c=tree?.customization||{};return {...defaultTreeCustomization,...c,tree_color:validHex(c.tree_color,defaultTreeCustomization.tree_color),ornament_color:validHex(c.ornament_color,defaultTreeCustomization.ornament_color),lights_color:validHex(c.lights_color,defaultTreeCustomization.lights_color),background_color:validHex(c.background_color,defaultTreeCustomization.background_color)};}
function customizationFromForm(){return {tree_color:$("treeColor").value,ornament_color:$("ornamentColor").value,lights_color:$("lightsColor").value,background_color:$("treeBackground").value,decoration:$("treeDecoration").value,topper:$("treeTopper").value,light_mode:$("lightMode").value,light_shape:$("lightShape").value};}
function disposeTreeObject(object){
 if(object.geometry)object.geometry.dispose();
 const materials=Array.isArray(object.material)?object.material:[object.material];
 for(const material of materials){if(material){for(const key of ["map","normalMap","roughnessMap","metalnessMap","emissiveMap"])if(material[key])material[key].dispose?.();material.dispose?.();}}
}
let tree3d=null;
function treePalette(mode,single){
 const palettes={
  multicolor:["#FF4F64","#FFD447","#48C9F0","#C77DFF","#70D6A6","#FF9F43"],
  warm:["#FFF0A8","#FFC65C","#FF9B55","#FFE3B0","#F6D36B"],
  cool:["#8DEBFF","#7BA7FF","#C5A5FF","#A6F4E2","#E3F5FF"],
  rainbow:["#FF4057","#FF9B38","#FFE04A","#5AD47B","#43B9F2","#9B72F5"],
  single:[single,single,single,single,single]
 };
 return palettes[mode]||palettes.multicolor;
}
function createTreeStar(){
 const shape=new THREE.Shape();
 for(let i=0;i<10;i++){const angle=-Math.PI/2+i*Math.PI/5,r=i%2===0?.34:.15,x=Math.cos(angle)*r,y=Math.sin(angle)*r;if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y);}
 shape.closePath();
 return new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.09,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.035,bevelThickness:.035}),new THREE.MeshPhysicalMaterial({color:"#F7C948",metalness:.72,roughness:.2,clearcoat:1}));
}
function addTreeOrnament(group,x,y,z,color,size=.105){
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(size,20,16),new THREE.MeshPhysicalMaterial({color,metalness:.42,roughness:.19,clearcoat:1,clearcoatRoughness:.12}));
 mesh.position.set(x,y,z);group.add(mesh);
 const cap=new THREE.Mesh(new THREE.CylinderGeometry(size*.22,size*.22,size*.24,8),new THREE.MeshStandardMaterial({color:"#D8B66A",metalness:.75,roughness:.25}));
 cap.position.set(x,y+size*.96,z);group.add(cap);
}
function buildTree3D(custom){
 const c=custom,treeColor=validHex(c.tree_color,defaultTreeCustomization.tree_color),ornamentColor=validHex(c.ornament_color,defaultTreeCustomization.ornament_color),lightColor=validHex(c.lights_color,defaultTreeCustomization.lights_color),background=validHex(c.background_color,defaultTreeCustomization.background_color);
 const group=new THREE.Group();group.name="christmas-tree";
 const pine=new THREE.MeshPhysicalMaterial({color:treeColor,roughness:.29,metalness:.08,clearcoat:.8,clearcoatRoughness:.22});
 const darkPine=new THREE.MeshStandardMaterial({color:new THREE.Color(treeColor).multiplyScalar(.58),roughness:.48});
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.17,.2,.62,32),new THREE.MeshStandardMaterial({color:"#795039",roughness:.8}));
 trunk.position.y=.34;group.add(trunk);
 const tiers=c.decoration==="minimal"?4:c.decoration==="festive"?6:5;
 for(let i=0;i<tiers;i++){
  const radius=1.48-i*.19,height=1.13-i*.055,y=.9+i*.48;
  const geometry=new THREE.ConeGeometry(radius,height,72,5,false);
  const tier=new THREE.Mesh(geometry,pine);tier.position.y=y;group.add(tier);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(radius*.97,.025,8,72),darkPine);
  rim.rotation.x=Math.PI/2;rim.position.y=y-height*.43;group.add(rim);
 }
 const topper=c.topper||"star";
 if(topper==="star"){const star=createTreeStar();star.position.y=3.56;group.add(star);}
 else if(topper==="bow"){
  const bow=new THREE.Group(),gold=new THREE.MeshPhysicalMaterial({color:"#D9A7B6",metalness:.25,roughness:.25,clearcoat:.8});
  for(const side of [-1,1]){const loop=new THREE.Mesh(new THREE.TorusGeometry(.19,.065,12,28),gold);loop.scale.set(1.2,.78,.65);loop.position.x=side*.17;loop.rotation.y=side*.35;bow.add(loop);}
  const knot=new THREE.Mesh(new THREE.SphereGeometry(.12,20,16),gold);bow.add(knot);bow.position.y=3.58;group.add(bow);
 }else{
  const snow=new THREE.Mesh(new THREE.OctahedronGeometry(.27,1),new THREE.MeshPhysicalMaterial({color:"#DDF5FF",metalness:.2,roughness:.16,clearcoat:1,emissive:"#6CBCE8",emissiveIntensity:.16}));snow.position.y=3.62;group.add(snow);
 }
 const palette=treePalette(c.light_mode,lightColor);
 const bulbMaterial=(color)=>new THREE.MeshPhysicalMaterial({color,emissive:color,emissiveIntensity:.65,metalness:.12,roughness:.18,clearcoat:1});
 const ornamentColors=c.decoration==="minimal"?[ornamentColor]:[ornamentColor,"#F4D47A","#F6F0E4","#B75C67"];
 const ornamentCount=c.decoration==="festive"?24:c.decoration==="minimal"?9:16;
 for(let i=0;i<ornamentCount;i++){
  const y=.92+(i%6)*.43,localRadius=1.42-(y-.9)*.34,angle=i*2.39996;
  const radius=localRadius*.9,x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
  addTreeOrnament(group,x,y,z,ornamentColors[i%ornamentColors.length],c.decoration==="minimal"?.085:.105);
 }
 const wirePoints=[];
 for(let i=0;i<=180;i++){const t=i/180,y=.95+t*2.25,angle=t*Math.PI*8,radius=(1.42-(y-.9)*.34)*.93;wirePoints.push(new THREE.Vector3(Math.cos(angle)*radius,y,Math.sin(angle)*radius));}
 const wire=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wirePoints),220,.018,7,false),new THREE.MeshStandardMaterial({color:"#D5AE58",metalness:.65,roughness:.35}));
 group.add(wire);
 const bulbs=[];
 const bulbCount=c.decoration==="festive"?42:32;
 for(let i=0;i<bulbCount;i++){
  const t=i/bulbCount,y=.98+t*2.18,angle=t*Math.PI*8,radius=(1.42-(y-.9)*.34)*.96,x=Math.cos(angle)*radius,z=Math.sin(angle)*radius,color=palette[i%palette.length];
  const shape=c.light_shape||"round",geometry=shape==="star"?new THREE.OctahedronGeometry(.085,0):shape==="diamond"?new THREE.OctahedronGeometry(.075,0):new THREE.SphereGeometry(.065,14,12);
  const bulb=new THREE.Mesh(geometry,bulbMaterial(color));bulb.position.set(x,y,z);group.add(bulb);bulbs.push(bulb);
 }
 group.userData.bulbs=bulbs;
 return group;
}
function initTree3D(root,custom){
 if(!tree3d){
  root.replaceChildren();
  const canvas=document.createElement("canvas");canvas.className="tree-3d-canvas";canvas.setAttribute("aria-label","Árbol navideño 3D giratorio. Arrastra para girarlo.");
  root.append(canvas);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(34,1,.1,100);camera.position.set(0,2.45,8.2);
  scene.add(new THREE.HemisphereLight("#FFFFFF","#71816D",2.1));
  const key=new THREE.DirectionalLight("#FFF4D9",3.4);key.position.set(-4,7,5);scene.add(key);
  const rim=new THREE.DirectionalLight("#BBD9FF",2.1);rim.position.set(4,4,-5);scene.add(rim);
  const floor=new THREE.Mesh(new THREE.CylinderGeometry(2.55,2.62,.2,96),new THREE.MeshPhysicalMaterial({color:"#F4F1E9",roughness:.42,metalness:.04,clearcoat:.5}));
  floor.position.y=-.13;scene.add(floor);
  const controls={dragging:false,pointerId:null,lastX:0,lastY:0,rotation:0,tilt:0,zoom:8.2};
  const treeGroup=new THREE.Group();scene.add(treeGroup);
  const ambientRing=new THREE.Mesh(new THREE.TorusGeometry(2.12,.018,8,100),new THREE.MeshStandardMaterial({color:"#D8CBAA",metalness:.4,roughness:.45}));ambientRing.rotation.x=Math.PI/2;ambientRing.position.y=-.015;scene.add(ambientRing);
  const resize=()=>{const rect=root.getBoundingClientRect(),width=Math.max(240,rect.width),height=Math.max(290,Math.min(420,rect.height||370));renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();};
  const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;if(observer)observer.observe(root);else window.addEventListener("resize",resize);
  resize();
  canvas.addEventListener("pointerdown",e=>{controls.dragging=true;controls.pointerId=e.pointerId;controls.lastX=e.clientX;controls.lastY=e.clientY;canvas.setPointerCapture(e.pointerId);canvas.classList.add("is-dragging");});
  canvas.addEventListener("pointermove",e=>{if(!controls.dragging||e.pointerId!==controls.pointerId)return;controls.rotation+=(e.clientX-controls.lastX)*.012;controls.tilt=Math.max(-.24,Math.min(.24,controls.tilt+(e.clientY-controls.lastY)*.003));controls.lastX=e.clientX;controls.lastY=e.clientY;});
  const stopDrag=e=>{if(controls.pointerId!==null&&e.pointerId!==controls.pointerId)return;controls.dragging=false;controls.pointerId=null;canvas.classList.remove("is-dragging");};canvas.addEventListener("pointerup",stopDrag);canvas.addEventListener("pointercancel",stopDrag);canvas.addEventListener("lostpointercapture",()=>{controls.dragging=false;controls.pointerId=null;canvas.classList.remove("is-dragging");});
  canvas.addEventListener("wheel",e=>{e.preventDefault();controls.zoom=Math.max(6.1,Math.min(10.5,controls.zoom+e.deltaY*.006));camera.position.z=controls.zoom;},{passive:false});
  let last=0,raf=0;
  const animate=now=>{raf=requestAnimationFrame(animate);if(now-last<28)return;last=now;if(!controls.dragging)controls.rotation+=.0028;treeGroup.rotation.y=controls.rotation;treeGroup.rotation.x=controls.tilt;const bulbs=treeGroup.userData.bulbs||[];bulbs.forEach((b,i)=>{if(b.material)b.material.emissiveIntensity=.42+(.55*(.5+.5*Math.sin(now*.003+i*1.8)));});renderer.render(scene,camera);};
  raf=requestAnimationFrame(animate);
  tree3d={root,renderer,scene,camera,treeGroup,controls,observer,raf,canvas};
 }
 const {renderer,scene,treeGroup}=tree3d;
 while(treeGroup.children.length){const child=treeGroup.children[0];treeGroup.remove(child);child.traverse?.(disposeTreeObject);}
 const newTree=buildTree3D(custom);treeGroup.add(newTree);treeGroup.userData.bulbs=newTree.userData.bulbs;
 const bg=validHex(custom.background_color,defaultTreeCustomization.background_color);root.style.background=bg;root.style.setProperty("--tree-stage-color",bg);
 renderer.render(scene,tree3d.camera);
}
function renderTreeArtwork(custom=readTreeCustomization()){
 const root=$("treeArtwork");if(!root)return;
 try{initTree3D(root,custom);}catch(error){console.error("No se pudo inicializar el árbol 3D:",error);root.innerHTML='<div class="tree-3d-fallback" role="img" aria-label="Arbolito navideño">🎄</div>';}
}
async function claimLegacyTreeEditKey(){
 try{
  const existing=localStorage.getItem(ownEditTokenKey());if(existing)return;
  const {data,error}=await supabase.rpc("claim_business_activity_tree_edit",{p_business_id:business.businessId,p_activity_slug:activitySlug,p_participant_token:recipientToken,p_visitor_key:visitorKey});
  if(error||!data)return;
  localStorage.setItem(ownEditTokenKey(),data);
  $("editTreeToggle").hidden=false;
 }catch(e){console.warn("Tree edit recovery unavailable:",e?.message||e);}
}
function fillTreeCustomizationForm(){
 const c=readTreeCustomization();
 $("editTreeName").value=tree?.participant?.name||"";
 $("treeColor").value=c.tree_color;$("ornamentColor").value=c.ornament_color;$("lightsColor").value=c.lights_color;$("treeBackground").value=c.background_color;
 $("treeDecoration").value=c.decoration;$("treeTopper").value=c.topper;$("lightMode").value=c.light_mode||"multicolor";$("lightShape").value=c.light_shape||"round";
 renderTreeArtwork(c);
}

const activitySlug=params.get("actividad")||"";
const labels={seasonal:"Campaña especial",challenge:"Reto",rewards:"Recompensas"};
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function getVisitorKey(){
 const key="omnira:activity-visitor:"+business.businessId+":"+activitySlug;
 try{let value=localStorage.getItem(key);if(!value){value=crypto.randomUUID().replaceAll("-","")+crypto.randomUUID().replaceAll("-","");localStorage.setItem(key,value);}return value;}
 catch{return crypto.randomUUID().replaceAll("-","")+crypto.randomUUID().replaceAll("-","");}
}
function status(message,error=false){const exp=$("activityExperienceView");const el=exp&&!exp.hidden?$("experienceStatus"):$("activitiesStatus");if(!el)return;el.hidden=false;el.textContent=message;el.classList.toggle("is-error",error);}
function activityUrl(token=""){return publicBusinessUrl("actividades/index.html",{actividad:activity.slug,arbol:token},business);}
function storageImage(path){
 if(!path)return "";
 if(/^https?:\/\//i.test(path))return path;
 return supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}
async function track(type,productId=null){
 try{await supabase.rpc("track_business_activity_event",{p_business_id:business.businessId,p_activity_slug:activitySlug,p_event_type:type,p_visitor_key:visitorKey,p_participant_token:recipientToken||null,p_product_id:productId});}catch(e){console.warn("Activity tracking:",e?.message||e);}
}
function renderProducts(){
 const config=activity.config||{},products=activity.products||[];
 const section=$("activityProducts");if(!section)return;
 if(!products.length){section.hidden=true;return;}
 $("activityProductsTitle").textContent=config.product_headline||"Descubre las novedades de la tienda";
 $("activityProductsSubtitle").textContent=config.product_subtitle||"Productos seleccionados para ti.";
 const grid=$("activityProductsGrid");
 const catalogLink=section.querySelector(".catalog-return");
 if(catalogLink)grid.before(catalogLink);
 grid.replaceChildren();
 for(const product of products){
  const card=document.createElement("article");card.className="activity-product";
  const image=storageImage(product.image_path);
  const link=publicBusinessUrl("catalogo/index.html",{tienda:product.store_slug||"",producto:product.id},business);
  card.innerHTML=(image?'<img loading="lazy" alt="'+esc(product.name)+'" src="'+esc(image)+'">':'<div class="activity-product-placeholder" aria-hidden="true">✦</div>')+
   '<div class="activity-product-copy"><strong>'+esc(product.name)+'</strong><p>'+esc(product.description||"")+'</p><span>'+new Intl.NumberFormat("es-NI",{style:"currency",currency:product.currency==="NIO"?"NIO":(product.currency||"NIO")}).format(Number(product.price)||0)+'</span><a href="'+esc(link)+'">Ver producto ↗</a></div>';
  card.querySelector("a").addEventListener("click",()=>track("product_click",product.id));
  grid.append(card);
  track("product_impression",product.id);
 }
 section.hidden=false;
}
function renderTree(){
 const p=tree?.participant;if(!p){status("No encontramos este arbolito.",true);return;}
 const customization=readTreeCustomization();
 renderTreeArtwork(customization);
 $("experienceIntro").hidden=true;$("createTreePanel").hidden=true;$("treePanel").hidden=false;
 $("treeOwnerName").textContent=p.name;
 $("treeTitle").textContent=activity.config?.tree_title||"Mi arbolito";
 const treeDescription=$("treeDescription");if(treeDescription)treeDescription.textContent=activity.config?.tree_description||"Comparte tu arbolito y recibe regalos.";
 const gifts=tree.gifts||[];$("giftCount").textContent=Number(tree.gift_count??gifts.length)+" regalo"+(Number(tree.gift_count??gifts.length)===1?"":"s");
 const list=$("giftList");list.replaceChildren();
 if(!gifts.length){const empty=document.createElement("p");empty.className="activity-empty";empty.textContent="Todavía no hay regalos. Comparte tu arbolito para recibir el primero.";list.append(empty);}
 else for(const gift of gifts){
  const item=document.createElement("article");item.className="gift-card";
  const name=document.createElement("strong");name.textContent=gift.sender_name;
  const kind=document.createElement("span");kind.className="gift-kind";kind.textContent=gift.gift_type==="product"?"🎁 Regalo del catálogo":"✨ Regalo virtual";
  item.append(name,kind);
  if(gift.gift_type==="product"&&gift.product_name){
   const product=document.createElement("div");product.className="gift-product";
   if(gift.product_image_path){const image=document.createElement("img");image.src=storageImage(gift.product_image_path);image.alt=gift.product_name;image.loading="lazy";product.append(image);}
   const detail=document.createElement("div");detail.className="gift-product-detail";
   const title=document.createElement("strong");title.textContent=gift.product_name;detail.append(title);
   if(gift.product_price!==null&&gift.product_price!==undefined){const price=document.createElement("span");price.textContent=new Intl.NumberFormat("es-NI",{style:"currency",currency:gift.product_currency||"NIO"}).format(Number(gift.product_price)||0);detail.append(price);}
   product.append(detail);item.append(product);
  }
  const msg=document.createElement("p");msg.textContent=gift.message;const date=document.createElement("small");date.textContent=new Date(gift.created_at).toLocaleDateString("es-NI",{dateStyle:"medium"});item.append(msg,date);list.append(item);
 }
 $("giftPrompt").textContent=activity.config?.gift_prompt||"Déjale un regalo y un mensaje.";
 const giftProductSelect=$("giftProduct");if(giftProductSelect){
  giftProductSelect.replaceChildren(new Option("Selecciona un producto","")); 
  for(const product of (activity.products||[])){const option=new Option(product.name,product.id);giftProductSelect.add(option);}
  const hasProducts=(activity.products||[]).length>0;$("giftProductChoice").hidden=!hasProducts;
  if(!hasProducts){$("giftType").value="virtual";$("giftType").disabled=true;}else $("giftType").disabled=false;
  giftProductSelect.required=$("giftType").value==="product";
  giftProductSelect.disabled=$("giftType").value!=="product";
 }
 const ownToken=(()=>{try{return localStorage.getItem(ownTokenKey())||"";}catch{return "";}})();const isOwnTree=ownToken===recipientToken;
 $("treeIdentifierPanel").hidden=!isOwnTree;
 if(isOwnTree)$("treeIdentifier").textContent=recipientToken;
 $("giftForm").hidden=isOwnTree;$("inviteOwnTree").hidden=isOwnTree;const hasEditKey=(()=>{try{return !!localStorage.getItem(ownEditTokenKey());}catch{return false;}})();$("editTreeToggle").hidden=!(isOwnTree&&hasEditKey);if(isOwnTree&&!hasEditKey)claimLegacyTreeEditKey();
 $("treeCustomizationForm").hidden=true;
 $("activityShare").hidden=false;const wa=$("activityWhatsApp");if(wa){const shareText="Te comparto mi arbolito de "+business.businessName+". ¡Déjame un regalo! "+activityUrl(recipientToken);wa.href="https://wa.me/?text="+encodeURIComponent(shareText);wa.onclick=()=>track("share");}
}
async function loadTree(token){
 recipientToken=token;
 const {data,error}=await supabase.rpc("get_business_activity_tree",{p_business_id:business.businessId,p_activity_slug:activitySlug,p_participant_token:token});
 if(error)throw error;if(!data)throw new Error("Este arbolito no existe o ya no está disponible.");
 tree=data;renderTree();
}
async function createTree(name,parentToken=null){
 const {data,error}=await supabase.rpc("create_business_activity_participant_v2",{p_business_id:business.businessId,p_activity_slug:activitySlug,p_display_name:name,p_parent_token:parentToken,p_visitor_key:visitorKey});
 if(error)throw error;
 const row=Array.isArray(data)?data[0]:data;if(!row?.participant_token)throw new Error("No se pudo crear tu arbolito.");
 recipientToken=row.participant_token;try{localStorage.setItem(ownTokenKey(),recipientToken);if(row.edit_token)localStorage.setItem(ownEditTokenKey(),row.edit_token);}catch{}history.replaceState({}, "", activityUrl(recipientToken));
 await loadTree(recipientToken);
 if(activity.config?.show_products_after_create!==false)renderProducts();
 $("createTreePanel").hidden=true;$("treePanel").hidden=false;
 status("Tu arbolito está listo. Comparte tu enlace para recibir regalos.");
}
async function saveTreeCustomization(event){
 event.preventDefault();
 const button=$("saveTreeCustomization");button.disabled=true;
 try{
  const editToken=(()=>{try{return localStorage.getItem(ownEditTokenKey())||"";}catch{return "";}})();
  if(!editToken)throw new Error("No encontramos la clave privada de edición en este dispositivo. Este arbolito debe editarse desde el dispositivo donde fue creado.");
  const {error}=await supabase.rpc("update_business_activity_tree",{
   p_business_id:business.businessId,p_activity_slug:activitySlug,p_participant_token:recipientToken,
   p_edit_token:editToken,p_display_name:$("editTreeName").value.trim(),
   p_customization:customizationFromForm(),p_visitor_key:visitorKey
  });
  if(error)throw error;
  await loadTree(recipientToken);
  $("treeCustomizationForm").hidden=true;$("editTreeToggle").hidden=false;
  status("Tu arbolito se actualizó correctamente.");
 }catch(e){status(e.message||"No se pudo guardar la personalización.",true);}
 finally{button.disabled=false;}
}
async function submitGift(event){
 event.preventDefault();const button=$("sendGift");button.disabled=true;
 try{
  const form=new FormData(event.currentTarget);
  const giftType=String(form.get("gift_type")||"virtual");
  const productId=giftType==="product"?String(form.get("product_id")||""):null;
  if(giftType==="product"&&!productId)throw new Error("Selecciona el producto que quieres regalar.");
  const {error}=await supabase.rpc("submit_business_activity_gift_v2",{p_business_id:business.businessId,p_activity_slug:activitySlug,p_recipient_token:recipientToken,p_sender_name:String(form.get("sender_name")||"").trim(),p_message:String(form.get("message")||"").trim(),p_sender_token:(()=>{try{return localStorage.getItem(ownTokenKey())||null;}catch{return null;}})(),p_visitor_key:visitorKey,p_gift_type:giftType,p_product_id:productId});
  if(error)throw error;
  await loadTree(recipientToken);$("giftForm").reset();status(activity.config?.gift_success_message||"Tu regalo fue enviado.");
  if(activity.config?.show_products_after_gift!==false)renderProducts();
  $("inviteOwnTree").hidden=false;
 }catch(e){status(e.message||"No se pudo enviar el regalo.",true);}finally{button.disabled=false;}
}
async function shareTree(){
 const url=activityUrl(recipientToken),text="Te comparto mi arbolito de "+business.businessName+". ¡Déjame un regalo!";
 await track("share");
 try{
  if(navigator.share)await navigator.share({title:activity.title,text,url});
  else{await navigator.clipboard.writeText(url);status("Enlace copiado. Ya puedes compartirlo.");}
 }catch(e){if(e.name!=="AbortError"){try{await navigator.clipboard.writeText(url);status("Enlace copiado.");}catch{status(url);}}}
}
function renderActivity(){
 $("activitiesListView").hidden=true;$("activityExperienceView").hidden=false;
 document.title=activity.title+" | "+business.businessName;
 $("experienceEyebrow").textContent=labels[activity.activity_type]||"Actividad especial";
 $("experienceTitle").textContent=activity.headline||activity.title;
 $("experienceSubtitle").textContent=activity.subtitle||"Participa y comparte";
 $("experienceBusiness").textContent=business.businessName;
 const cover=$("experienceCover");if(activity.cover_image_url){cover.src=activity.cover_image_url;cover.hidden=false;}else cover.hidden=true;
 const interactive=activity.config?.experience_mode==="gift_tree";
 $("treeTitle").textContent=interactive?(activity.config?.tree_title||"Mi arbolito"):(activity.headline||activity.title);
 $("createTreeDescription").textContent=interactive?(activity.config?.tree_description||"Crea tu arbolito y compártelo con tus contactos."):(activity.subtitle||"Conoce esta actividad especial.");
 const treeMark=document.querySelector(".tree-mark");if(treeMark)treeMark.hidden=!interactive;
 $("createTreePanel").hidden=!interactive;$("treePanel").hidden=true;
 if(!interactive){$("experienceIntro").hidden=false;return;}
 const savedTreeToken=(()=>{try{return localStorage.getItem(ownTokenKey())||"";}catch{return "";}})();
 if(!recipientToken&&savedTreeToken)$("treeLookupId").value=savedTreeToken;
 $("createTreeForm").addEventListener("submit",async e=>{e.preventDefault();const b=$("createTreeSubmit");b.disabled=true;try{await createTree($("treeName").value.trim(),recipientToken||null);}catch(err){status(err.message||"No se pudo crear tu arbolito.",true);}finally{b.disabled=false;}});
 $("retrieveTreeForm").addEventListener("submit",async e=>{
  e.preventDefault();const b=$("retrieveTreeSubmit"),token=$("treeLookupId").value.trim();if(!token)return;
  b.disabled=true;
  try{await loadTree(token);history.replaceState({}, "", activityUrl(token));if(activity.config?.show_products_after_create!==false)renderProducts();status("Encontramos tu arbolito. Aquí puedes revisar tus regalos y personalizarlo desde tu dispositivo autorizado.");}
  catch(err){status(err.message||"No encontramos un arbolito con ese identificador.",true);}
  finally{b.disabled=false;}
 });
 $("copyTreeIdentifier").addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText(recipientToken);status("Identificador copiado. Guárdalo para volver a tu arbolito.");}
  catch{status("No se pudo copiar automáticamente. Selecciona el identificador y cópialo manualmente.",true);}
 });
 $("giftForm").addEventListener("submit",submitGift);
 $("giftType").addEventListener("change",()=>{const productMode=$("giftType").value==="product";$("giftProduct").disabled=!productMode;$("giftProduct").required=productMode;if(!productMode)$("giftProduct").value="";});
 $("editTreeToggle").addEventListener("click",()=>{fillTreeCustomizationForm();$("treeCustomizationForm").hidden=false;$("editTreeToggle").hidden=true;});
 $("cancelTreeCustomization").addEventListener("click",()=>{$("treeCustomizationForm").hidden=true;$("editTreeToggle").hidden=false;renderTreeArtwork();});
 $("treeCustomizationForm").addEventListener("input",()=>renderTreeArtwork(customizationFromForm()));
 $("treeCustomizationForm").addEventListener("change",()=>renderTreeArtwork(customizationFromForm()));
 $("treeCustomizationForm").addEventListener("submit",saveTreeCustomization);
 $("activityShare").addEventListener("click",shareTree);
 $("inviteOwnTree").addEventListener("click",()=>{ $("treePanel").hidden=true;$("experienceIntro").hidden=true;$("createTreePanel").hidden=false;$("treeName").value=$("senderName").value.trim();$("createTreeDescription").textContent=activity.config?.invitation_prompt||"Crea tu propio arbolito y compártelo con tus contactos.";status("Crea tu arbolito. Quedará vinculado a la persona que te invitó.");$("treeName").focus(); });
 if(recipientToken){loadTree(recipientToken).catch(e=>status(e.message,true));}
 else{$("treePanel").hidden=true;$("experienceIntro").hidden=false;}
}function renderList(rows){
 const root=$("publicActivitiesList");root.replaceChildren();
 if(!rows.length){status("Este negocio todavía no tiene actividades publicadas.");return;}
 status(rows.length+" actividad"+(rows.length===1?"":"es")+" disponible"+(rows.length===1?"":"s"));
 for(const row of rows){const card=document.createElement("article");card.className="activity-card";const cover=document.createElement("div");cover.className="activity-card-cover";if(row.cover_image_url){const img=document.createElement("img");img.src=row.cover_image_url;img.alt="";cover.append(img);}const content=document.createElement("div");content.className="activity-card-content";content.innerHTML='<p class="activity-card-type">'+esc(labels[row.activity_type]||"Actividad")+'</p><h2>'+esc(row.public_headline||row.title)+'</h2><p class="activity-card-subtitle">'+esc(row.public_subtitle||"Participa y descubre sorpresas")+'</p><p class="activity-card-description">Una experiencia especial organizada por '+esc(business.businessName)+'.</p><a class="activity-open-link" href="'+esc(publicBusinessUrl("actividades/index.html",{actividad:row.slug},business))+'">Conocer actividad ↗</a>';card.append(cover,content);root.append(card);}
}
async function init(){
 try{
  business=CONCEPT_BUSINESS;visitorKey=getVisitorKey();
  const back=$("activityBackHome");if(back)back.href=publicBusinessUrl("./",{},business);
  const brand=$("activityBrand");if(brand){brand.textContent=business.businessName;brand.href=publicBusinessUrl("./",{},business);}
  if(activitySlug){
   const {data,error}=await supabase.rpc("get_public_activity_detail",{p_business_id:business.businessId,p_activity_slug:activitySlug});
   if(error)throw error;if(!data)throw new Error("Esta actividad no está disponible o ya finalizó.");
   activity=data;
   if(activity.config?.experience_mode!=="gift_tree"){throw new Error("Esta actividad todavía no tiene una experiencia pública habilitada.");}
   renderActivity();track("page_view");
  }else{
   const {data,error}=await supabase.rpc("get_public_business_activities",{p_business_id:business.businessId});
   if(error)throw error;renderList(Array.isArray(data)?data:[]);
  }
 }catch(e){status(e.message||"No se pudo cargar la actividad.",true);}
}
init();
