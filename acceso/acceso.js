import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const supabase=createClient("https://ftzfsxcnfcqdmwhpardt.supabase.co","sb_publishable_eRUu-PSs6VrdbtHMET1AvQ_pkZ_WHUv");
(() => {
 const params=new URLSearchParams(window.location.search),slug=params.get("tienda"),productId=params.get("producto");
 if(!slug){window.location.replace("../");return;}
 const CUSTOMER_KEY="conceptByLilyReturningCustomer";
 const catalogUrl=new URL("../catalogo/index.html",window.location.href);
 catalogUrl.searchParams.set("tienda",slug);
 if(productId)catalogUrl.searchParams.set("producto",productId);
 const publicCatalogUrl=new URL("catalogo/index.html?tienda="+encodeURIComponent(slug)+(productId?"&producto="+encodeURIComponent(productId):""),"https://bjwak.github.io/concept-by-lily/");
 const safeOpenWhatsApp=async()=>{
  const {data:store,error}=await supabase.from("stores").select("id,name,slug,is_active,catalog_enabled").eq("slug",slug).eq("is_active",true).eq("catalog_enabled",true).maybeSingle();
  if(error||!store){window.location.replace("../");return;}
  const {data:settings}=await supabase.from("store_settings").select("settings").eq("store_id",store.id).maybeSingle();
  const number=String(settings?.settings?.whatsapp_number||"50587984118").replace(/\D/g,"");
  document.getElementById("store-name").textContent=store.name;
  document.getElementById("returning-button").href=catalogUrl.href;
  document.getElementById("current-year").textContent=new Date().getFullYear();
  if(localStorage.getItem(CUSTOMER_KEY)==="true"){window.location.replace(catalogUrl.href);return;}
  document.getElementById("first-time-button").addEventListener("click",()=>{
   const message=["¡Hola! Estoy visitando Concept by Lily y quiero conocer sus productos.","","Me interesa la colección: "+store.name+".","Enlace del catálogo: "+publicCatalogUrl.href].join("\n");
   window.open("https://wa.me/"+number+"?text="+encodeURIComponent(message),"_blank","noopener,noreferrer");
   document.getElementById("whatsapp-note").textContent="WhatsApp se abrió en otra pestaña. Pulsa Enviar y luego regresa aquí para entrar al catálogo.";
  });
  document.getElementById("returning-button").addEventListener("click",event=>{event.preventDefault();localStorage.setItem(CUSTOMER_KEY,"true");window.location.href=catalogUrl.href;});
 };
 safeOpenWhatsApp().catch(error=>{console.error(error);document.getElementById("store-name").textContent="No se pudo cargar esta tienda.";});
})();