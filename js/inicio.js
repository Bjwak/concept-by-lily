import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const supabase = createClient(
  "https://ftzfsxcnfcqdmwhpardt.supabase.co",
  "sb_publishable_eRUu-PSs6VrdbtHMET1AvQ_pkZ_WHUv"
);

let STORE_LINKS = {};
let storeRows = [];
let activeStoreIds = null;
let configuredHomepageStoreIds = new Set();
let homepageSettings = null;

const HOME_PALETTES = {"lily_signature":{"paper":"#fffaf5","ink":"#49343f","muted":"#846f78","accent":"#d78aa5","deep":"#6b4a5a","soft":"#f7dce7","line":"#eadde1","header":"#6b4a5a","footer":"#f7e9ed","cardStart":"#f4c8d8","cardEnd":"#d98aa7","heroStart":"#fffaf5","heroEnd":"#f9eaf0","closing":"#f7e9ed"},"rose_garden":{"paper":"#fff7f8","ink":"#512f40","muted":"#866777","accent":"#d97d9b","deep":"#8d3e60","soft":"#f8dce6","line":"#efd6df","header":"#7b3d59","footer":"#f8e7ed","cardStart":"#f1b7ca","cardEnd":"#c96d8e","heroStart":"#fff7f8","heroEnd":"#f8e0e9","closing":"#f8e7ed"},"sage_cream":{"paper":"#faf8f0","ink":"#35483d","muted":"#7a887c","accent":"#a9bda8","deep":"#526e5c","soft":"#e8eee3","line":"#dfe6d9","header":"#425b4b","footer":"#e8eee3","cardStart":"#c6d5c1","cardEnd":"#718d78","heroStart":"#faf8f0","heroEnd":"#e8eee3","closing":"#e8eee3"},"midnight_lilac":{"paper":"#f7f5f9","ink":"#302b3d","muted":"#777185","accent":"#b9a8d4","deep":"#4e4268","soft":"#e8e0f2","line":"#e0d9ea","header":"#342c45","footer":"#e8e0f2","cardStart":"#c9bce0","cardEnd":"#76658f","heroStart":"#f7f5f9","heroEnd":"#e8e0f2","closing":"#e8e0f2"},"cocoa_blush":{"paper":"#fbf5ef","ink":"#4a332d","muted":"#8c756b","accent":"#c99684","deep":"#745044","soft":"#f0dfd5","line":"#e9d9ce","header":"#65483e","footer":"#f0dfd5","cardStart":"#e4b9a8","cardEnd":"#a87560","heroStart":"#fbf5ef","heroEnd":"#f0dfd5","closing":"#f0dfd5"}};
function renderPublicBrandName(node, value, config = {}) {
  if (!node) return;
  const words = String(value ?? '').trim().split(/\s+/).filter(Boolean);
  node.replaceChildren();
  const separated = config.brand_color_mode === 'separated';
  const colors = Array.isArray(config.brand_word_colors) ? config.brand_word_colors : [];
  const first = /^#[0-9a-f]{6}$/i.test(config.brand_color_one || '') ? config.brand_color_one : '#ffffff';
  const second = /^#[0-9a-f]{6}$/i.test(config.brand_color_two || '') ? config.brand_color_two : '#d78aa5';
  const byIndex = words.findIndex(word => word.toLowerCase() === 'by');
  words.forEach((word, index) => {
    const span = document.createElement('span');
    span.className = 'brand-word';
    span.textContent = word;
    if (byIndex >= 0 && index >= byIndex) span.style.fontStyle = 'italic';
    if (separated) span.style.color = Number(colors[index]) === 2 ? second : first;
    node.append(span, document.createTextNode(index < words.length - 1 ? ' ' : ''));
  });
}

const HOMEPAGE_QUERY_ATTEMPTS = 3;
const HOMEPAGE_QUERY_TIMEOUT_MS = 7000;
const HOMEPAGE_RETRY_DELAYS_MS = [800, 1600];

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function queryHomepageWithRetry(label, queryFactory, validate = value => value) {
  let lastError;
  for (let attempt = 1; attempt <= HOMEPAGE_QUERY_ATTEMPTS; attempt++) {
    let timeoutId;
    try {
      const result = await Promise.race([
        queryFactory(),
        new Promise((_, reject) => {
          timeoutId = setTimeout(
            () => reject(new Error("Tiempo de espera agotado (" + HOMEPAGE_QUERY_TIMEOUT_MS + " ms)")),
            HOMEPAGE_QUERY_TIMEOUT_MS
          );
        })
      ]);
      if (result?.error) throw result.error;
      return validate(result?.data);
    } catch (error) {
      lastError = error;
      console.warn("Intento " + attempt + "/" + HOMEPAGE_QUERY_ATTEMPTS + " al cargar " + label + ":", error?.message || error);
      if (attempt < HOMEPAGE_QUERY_ATTEMPTS) await wait(HOMEPAGE_RETRY_DELAYS_MS[attempt - 1] || 1600);
    } finally {
      clearTimeout(timeoutId);
    }
  }
  throw new Error("No se pudo cargar " + label + " después de " + HOMEPAGE_QUERY_ATTEMPTS + " intentos: " + (lastError?.message || "error desconocido"));
}

async function loadHomepageSettings() {
  const settings = await queryHomepageWithRetry(
    "la configuración de portada",
    () => supabase.from("homepage_settings").select("settings").eq("id", 1).maybeSingle(),
    data => {
      if (!data?.settings || typeof data.settings !== "object" || Array.isArray(data.settings)) {
        throw new Error("La consulta no devolvió una configuración válida para homepage_settings.");
      }
      return data.settings;
    }
  );
  homepageSettings = settings;

  if (homepageSettings.homepage_enabled === false) {
    const directStores = await queryHomepageWithRetry(
      "las tiendas activas",
      () => supabase.from("stores").select("slug").eq("is_active", true).eq("catalog_enabled", true).order("homepage_order"),
      data => data || []
    );
    const target = directStores.length === 1 ? "?tienda=" + encodeURIComponent(directStores[0].slug) : "";
    window.location.replace("catalogo/index.html" + target);
    return false;
  }
  return true;
}


const PUBLIC_TEMPLATE_COPY = {
  restaurant: { nav:["Menú","Especialidades","Contacto","Pedidos"], heroEyebrow:"SABOR HECHO PARA COMPARTIR", heroTitle:"Cada encuentro merece algo especial", heroDescription:"Descubre nuestra selección, explora sabores y encuentra tu próximo favorito.", heroCta:"Explorar menú", heroNote:"INGREDIENTES · SABOR · EXPERIENCIAS", collectionsEyebrow:"NUESTRA CARTA", collectionsTitle:"Explora por categoría", collectionsAside:"Una selección para cada antojo.", newEyebrow:"RECIÉN SALIDO", newTitle:"Favoritos de la casa", newAside:"Descubre lo más reciente.", closing:"Los buenos momentos siempre se sirven alrededor de una mesa." },
  hardware: { nav:["Departamentos","Destacados","Contacto","Pedidos"], heroEyebrow:"SOLUCIONES PARA CADA PROYECTO", heroTitle:"Todo lo que necesitas para construir", heroDescription:"Herramientas, materiales y soluciones para tus proyectos, desde el primer paso hasta el último detalle.", heroCta:"Ver departamentos", heroNote:"CALIDAD · RESISTENCIA · CONFIANZA", collectionsEyebrow:"ENCUENTRA LO QUE BUSCAS", collectionsTitle:"Departamentos", collectionsAside:"Todo organizado para que encuentres rápido.", newEyebrow:"EN INVENTARIO", newTitle:"Productos destacados", newAside:"Opciones para tu próximo proyecto.", closing:"Los proyectos grandes comienzan con las herramientas correctas." },
  fashion: { nav:["Colecciones","Tendencias","Contacto","Pedidos"], heroEyebrow:"ESTILO QUE HABLA POR TI", heroTitle:"Encuentra piezas que expresen tu esencia", heroDescription:"Explora colecciones seleccionadas para acompañar tu estilo todos los días.", heroCta:"Descubrir colecciones", heroNote:"ESTILO PROPIO · TODOS LOS DÍAS", collectionsEyebrow:"NUESTRAS COLECCIONES", collectionsTitle:"Encuentra tu próximo favorito", collectionsAside:"Una selección con personalidad.", newEyebrow:"LO NUEVO", newTitle:"Últimas incorporaciones", newAside:"Piezas que merecen un lugar especial.", closing:"Tu estilo, tus reglas, tu manera de expresarte." },
  home: { nav:["Ambientes","Inspiración","Contacto","Pedidos"], heroEyebrow:"IDEAS PARA SENTIRTE EN CASA", heroTitle:"Haz de cada espacio un lugar especial", heroDescription:"Encuentra detalles, piezas y soluciones para crear espacios que se sientan tuyos.", heroCta:"Explorar ambientes", heroNote:"DISEÑO · CALIDEZ · FUNCIONALIDAD", collectionsEyebrow:"INSPIRACIÓN PARA CADA ESPACIO", collectionsTitle:"Explora nuestras categorías", collectionsAside:"Ideas que transforman lo cotidiano.", newEyebrow:"NUEVOS DETALLES", newTitle:"Piezas para descubrir", newAside:"Novedades para renovar tus espacios.", closing:"Los pequeños detalles hacen que un espacio se sienta como hogar." }
};

function renderStaticPublicTemplate(template) {
  if (template === "original" || !PUBLIC_TEMPLATE_COPY[template]) return;
  const copy = PUBLIC_TEMPLATE_COPY[template];
  const main = document.querySelector("main");
  if (!main) return;
  const heroCopy = '<div class="intro-copy-block"><p class="eyebrow" id="hero-eyebrow"><span aria-hidden="true"></span>' + copy.heroEyebrow + '</p><h1 id="intro-title">' + copy.heroTitle + '</h1><p class="intro-copy" id="hero-description">' + copy.heroDescription + '</p><a class="primary-link" id="hero-cta" href="#colecciones">' + copy.heroCta + ' <span aria-hidden="true">↗</span></a><div class="intro-note" id="hero-note"><span class="note-line" aria-hidden="true"></span>' + copy.heroNote + '</div></div>';
  const visualClass = ({ restaurant: "restaurant-visual", fashion: "fashion-editorial-visual", home: "home-hero-visual" })[template] || "template-visual";
  const visual = '<div class="intro-visual template-visual ' + visualClass + '"><div class="visual-frame visual-main"><span class="template-visual-mark">✦</span></div><div class="visual-stamp"><span>✦</span><strong>' + copy.heroNote + '</strong></div><span class="visual-caption">' + copy.heroNote + '</span></div>';
  const collections = '<section class="collections ' + template + '-collections" id="colecciones" aria-labelledby="collections-title" data-home-section="collections"><div class="section-heading"><div><p class="eyebrow" id="collections-eyebrow">' + copy.collectionsEyebrow + '</p><h2 id="collections-title">' + copy.collectionsTitle + '</h2></div><p class="section-aside" id="collectionsAside">' + copy.collectionsAside + '</p></div><div class="collection-grid"></div></section>';
  const arrivals = '<section class="new-arrivals ' + template + '-arrivals" id="novedades" aria-labelledby="new-title" data-home-section="new_arrivals"><div class="section-heading"><div><p class="eyebrow" id="new-eyebrow">' + copy.newEyebrow + '</p><h2 id="new-title">' + copy.newTitle + '</h2></div><p class="section-aside" id="new-aside">' + copy.newAside + '</p></div><p id="newProductsMessage" class="new-products-message" role="status">Estamos buscando las últimas novedades…</p><div id="newProducts" class="new-products-grid" aria-live="polite"></div></section>';
  const closing = '<section class="closing ' + template + '-closing" id="contacto" data-home-section="closing"><span class="closing-symbol" aria-hidden="true">✦</span><p id="closing-text">' + copy.closing + '</p><span class="closing-brand" id="closing-brand"></span></section>';
  const layouts = {
    restaurant: '<section class="intro restaurant-hero" aria-labelledby="intro-title" data-home-section="hero">' + heroCopy + visual + '</section><div class="restaurant-feature-strip"><span>HECHO PARA COMPARTIR</span><span>UNA EXPERIENCIA EN CADA VISITA</span><span>DESCUBRE ALGO NUEVO</span></div>' + collections + arrivals + closing,
    hardware: '<section class="hardware-masthead" data-home-section="hero"><div class="hardware-masthead-copy"><p class="eyebrow" id="hero-eyebrow">' + copy.heroEyebrow + '</p><h1 id="intro-title">' + copy.heroTitle + '</h1><p id="hero-description">' + copy.heroDescription + '</p><a class="primary-link" id="hero-cta" href="#colecciones">' + copy.heroCta + ' ↗</a><span id="hero-note">' + copy.heroNote + '</span></div><div class="hardware-masthead-visual" aria-hidden="true"><span class="hardware-cross">＋</span><span class="hardware-square"></span><span class="hardware-caption">LISTO PARA TU PRÓXIMO PROYECTO</span></div></section>' + collections + arrivals + closing,
    fashion: '<section class="intro fashion-editorial-hero" aria-labelledby="intro-title" data-home-section="hero">' + visual + heroCopy + '</section><div class="fashion-side-note">COLECCIONES SELECCIONADAS · ESTILO PERSONAL</div>' + collections + arrivals + closing,
    home: '<div class="home-welcome-band"><span>BIENVENIDO A TU ESPACIO</span><span>INSPIRACIÓN PARA CADA DÍA</span></div><section class="intro home-hero" aria-labelledby="intro-title" data-home-section="hero">' + heroCopy + visual + '</section>' + collections + arrivals + closing
  };
  main.innerHTML = layouts[template];
  const nav = document.querySelector(".site-header .main-nav");
  if (nav) nav.innerHTML = '<a href="#colecciones">' + copy.nav[0] + '</a><a href="actividades/index.html">Actividades</a><a href="#novedades">' + copy.nav[1] + '</a><a href="#contacto">' + copy.nav[2] + '</a><a href="catalogo/index.html#orderTracking">' + copy.nav[3] + '</a>';
}

function applyHomepageSettings() {
  if (!homepageSettings) throw new Error("Se canceló la aplicación de la portada: homepage_settings no está disponible.");
  let config = { ...homepageSettings };
  const requestedPageTemplate = String(config.page_template || "original").toLowerCase();
  const pageTemplate = ["original", "restaurant", "hardware", "fashion", "home"].includes(requestedPageTemplate) ? requestedPageTemplate : "original";
  const presetTemplate = pageTemplate !== "original";
  if (presetTemplate) {
    const fixedPalette = { restaurant: "cocoa_blush", hardware: "sage_cream", fashion: "lily_signature", home: "sage_cream" }[pageTemplate];
    config = { ...config, palette_id: fixedPalette, section_background_mode: "palette", section_background_hero: "", section_background_content: "", visible_store_ids: storeRows.filter(store => store.is_active && store.catalog_enabled !== false).map(store => store.id), sections: { hero: true, collections: true, new_arrivals: true, closing: true, footer: true }, section_order: ["hero", "collections", "new_arrivals", "closing"], texts: {}, cards: {}, template: "grid", layout: {}, hero_image_path: "", section_background_video_path: "", background_image_path: "", background_video_path: "", background_media_type: "image", footer_color_mode: "palette", footer_brand_color: "", footer_text_color: "", footer_link_color: "", footer_copyright_color: "", brand_color_mode: "uniform", brand_color_one: "#ffffff", brand_color_two: "#ffffff", brand_word_colors: [], brand_symbol_color: "#ffffff" };
    renderStaticPublicTemplate(pageTemplate);
  }
  document.body.dataset.pageTemplate = pageTemplate;
  document.documentElement.dataset.pageTemplate = pageTemplate;
  const palette = HOME_PALETTES[config.palette_id] || HOME_PALETTES.lily_signature;
  document.documentElement.dataset.homePalette = config.palette_id || 'lily_signature';
  Object.entries(palette).forEach(([key,value]) => document.documentElement.style.setProperty('--home-palette-'+key,value));
  const footerContrastSafe = (color, background, fallback, minimum = 4.5) => { const luminance = value => { if (!/^#[0-9a-f]{6}$/i.test(value || '')) return 0; const channels = value.slice(1).match(/.{2}/g).map(part => parseInt(part, 16) / 255).map(channel => channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4)); return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]; }; const foreground = luminance(color), backdrop = luminance(background); return /^#[0-9a-f]{6}$/i.test(color || '') && (Math.max(foreground, backdrop) + 0.05) / (Math.min(foreground, backdrop) + 0.05) >= minimum ? color : fallback; };
  const footerMode = config.footer_color_mode === 'custom' ? 'custom' : 'palette';
  const validColor = value => /^#[0-9a-f]{6}$/i.test(value || '');
  const footerColors = footerMode === 'custom' ? {
    brand: footerContrastSafe(validColor(config.footer_brand_color) ? config.footer_brand_color : palette.deep, palette.footer, palette.deep),
    text: footerContrastSafe(validColor(config.footer_text_color) ? config.footer_text_color : palette.ink, palette.footer, palette.ink),
    link: footerContrastSafe(validColor(config.footer_link_color) ? config.footer_link_color : palette.deep, palette.footer, palette.deep),
    copyright: footerContrastSafe(validColor(config.footer_copyright_color) ? config.footer_copyright_color : palette.deep, palette.footer, palette.deep)
  } : { brand: palette.deep, text: palette.ink, link: palette.deep, copyright: palette.deep };
  document.documentElement.style.setProperty('--home-footer-brand-color', footerColors.brand);
  document.documentElement.style.setProperty('--home-footer-text-color', footerColors.text);
  document.documentElement.style.setProperty('--home-footer-link-color', footerColors.link);
  document.documentElement.style.setProperty('--home-footer-copyright-color', footerColors.copyright);
  const backgroundMode = ["palette","uniform","custom"].includes(config.section_background_mode) ? config.section_background_mode : "palette";
  const heroBackground = /^#[0-9a-f]{6}$/i.test(config.section_background_hero || "") ? config.section_background_hero : palette.heroStart;
  const contentBackground = /^#[0-9a-f]{6}$/i.test(config.section_background_content || "") ? config.section_background_content : palette.paper;
  document.documentElement.dataset.homeBackgroundMode = backgroundMode;
  document.documentElement.style.setProperty("--home-section-hero-bg", backgroundMode === "custom" ? heroBackground : (backgroundMode === "uniform" ? palette.paper : "linear-gradient(135deg,"+palette.heroStart+","+palette.heroEnd+")"));
  document.documentElement.style.setProperty("--home-section-content-bg", backgroundMode === "custom" ? contentBackground : palette.paper);
  const texts = presetTemplate ? {
    header_tagline: ({ restaurant: "SABOR · CALIDAD · EXPERIENCIA", hardware: "HERRAMIENTAS · MATERIALES · SOLUCIONES", fashion: "ESTILO · TENDENCIA · PERSONALIDAD", home: "DISEÑO · CALIDEZ · INSPIRACIÓN" })[pageTemplate],
    hero_eyebrow: PUBLIC_TEMPLATE_COPY[pageTemplate].heroEyebrow, hero_title: PUBLIC_TEMPLATE_COPY[pageTemplate].heroTitle, hero_description: PUBLIC_TEMPLATE_COPY[pageTemplate].heroDescription, hero_cta: PUBLIC_TEMPLATE_COPY[pageTemplate].heroCta, hero_note: PUBLIC_TEMPLATE_COPY[pageTemplate].heroNote,
    collections_eyebrow: PUBLIC_TEMPLATE_COPY[pageTemplate].collectionsEyebrow, collections_title: PUBLIC_TEMPLATE_COPY[pageTemplate].collectionsTitle, collections_aside: PUBLIC_TEMPLATE_COPY[pageTemplate].collectionsAside,
    new_eyebrow: PUBLIC_TEMPLATE_COPY[pageTemplate].newEyebrow, new_title: PUBLIC_TEMPLATE_COPY[pageTemplate].newTitle, new_aside: PUBLIC_TEMPLATE_COPY[pageTemplate].newAside,
    closing_text: PUBLIC_TEMPLATE_COPY[pageTemplate].closing, closing_brand: config.brand_name || ""
  } : (config.texts || {});
  const sections = config.sections || {};
  const visibleIds = new Set(Array.isArray(config.visible_store_ids) ? config.visible_store_ids : []);
  configuredHomepageStoreIds = visibleIds;

  document.querySelectorAll("[data-home-section]").forEach(section => {
    const key = section.dataset.homeSection;
    section.hidden = sections[key] === false;
  });
  const main = document.querySelector("main");
  if (main) {
    const mainSections = [...main.querySelectorAll("[data-home-section]")].filter(section =>
      ["hero", "collections", "new_arrivals", "closing"].includes(section.dataset.homeSection)
    );
    const sectionMap = new Map(mainSections.map(section => [section.dataset.homeSection, section]));
    const order = presetTemplate ? ["hero", "collections", "new_arrivals", "closing"] : (Array.isArray(config.section_order) ? config.section_order : ["hero", "collections", "new_arrivals", "closing"]);
    order.forEach(key => { if (sectionMap.has(key)) main.appendChild(sectionMap.get(key)); });
    mainSections.forEach(section => { if (!order.includes(section.dataset.homeSection)) main.appendChild(section); });
  }

  const setText = (selector, value) => {
    const node = document.querySelector(selector);
    if (node) node.textContent = value ?? "";
  };
  setText("#header-tagline", texts.header_tagline);
  const siteHeader = document.querySelector(".site-header");
  const brand = document.querySelector(".site-header .brand");
  const brandLogo = document.getElementById("brand-logo-image");
  const brandMark = document.querySelector(".site-header .brand-mark");
  const brandName = document.querySelector(".site-header .brand-name");
  renderPublicBrandName(brandName, config.brand_name || "Concept by Lily", config);
  if (brandName) brandName.dataset.brandColorMode = config.brand_color_mode === "separated" ? "separated" : "uniform";
  const markColor = /^#[0-9a-f]{6}$/i.test(config.brand_symbol_color || "") ? config.brand_symbol_color : palette.accent;
  if (brandMark) { brandMark.textContent = config.brand_symbol ?? "✦"; brandMark.style.color = markColor; }
  const logoPath = config.logo_image_path || "";
  const logoUrl = logoPath ? imageUrl(logoPath) : "";
  const logoPosition = ["left", "center", "right"].includes(config.logo_position) ? config.logo_position : "center";
  const logoSize = ["small", "medium", "large"].includes(config.logo_size) ? config.logo_size : "medium";
  if (siteHeader) { siteHeader.dataset.logoPosition = logoPosition; siteHeader.dataset.logoSize = logoSize; siteHeader.dataset.logoShowTagline = config.logo_show_tagline === false ? "false" : "true"; }
  if (brandLogo) {
    if (logoUrl) { brandLogo.src = logoUrl; brandLogo.hidden = false; }
    else { brandLogo.removeAttribute("src"); brandLogo.hidden = true; }
  }
  const imageOnly = Boolean(logoUrl && config.logo_mode === "image_only");
  if (brandMark) brandMark.hidden = imageOnly || !String(config.brand_symbol ?? "✦").trim();
  if (brandName) brandName.hidden = imageOnly;
  if (brand) brand.classList.toggle("has-custom-logo", Boolean(logoUrl));
  const tagline = document.getElementById("header-tagline");
  if (tagline) tagline.hidden = config.logo_show_tagline === false;
  const eyebrow = document.querySelector("#hero-eyebrow");
  if (eyebrow) {
    const decorative = eyebrow.querySelector(":scope > span");
    eyebrow.textContent = texts.hero_eyebrow || "";
    if (decorative) eyebrow.prepend(decorative);
  }
  setText("#intro-title", texts.hero_title);
  setText("#hero-description", texts.hero_description);
  const cta = document.querySelector("#hero-cta");
  if (cta) {
    const arrow = cta.querySelector("span");
    cta.textContent = (texts.hero_cta || "") + " ";
    if (arrow) cta.append(arrow);
  }
  const note = document.querySelector("#hero-note");
  if (note) {
    const line = note.querySelector(".note-line");
    note.textContent = texts.hero_note || "";
    if (line) note.prepend(line);
  }
  setText("#collections-eyebrow", texts.collections_eyebrow);
  setText("#collections-title", texts.collections_title);
  setText("#collectionsAside", texts.collections_aside);
  setText("#new-eyebrow", texts.new_eyebrow);
  setText("#new-title", texts.new_title);
  setText("#new-aside", texts.new_aside);
  setText("#closing-text", texts.closing_text);
  setText("#closing-brand", texts.closing_brand);
  setText("#footer-description", texts.footer_description);
  const socialConfig = config.social_links || {};
  document.querySelectorAll('.social-links [data-social]').forEach(anchor => {
    const key = anchor.dataset.social;
    const item = socialConfig[key];
    if (!item) { anchor.hidden = false; return; }
    const href = String(item.url || '').trim();
    let safeUrl = false;
    try { const parsed = new URL(href); safeUrl = ['https:','http:'].includes(parsed.protocol); } catch {}
    anchor.hidden = item.enabled === false || !safeUrl;
    anchor.style.display = anchor.hidden ? 'none' : '';
    if (safeUrl) anchor.href = href;
    else anchor.removeAttribute('href');
  });

  const heroImage = document.querySelector(".intro-visual .visual-main img");
  if (heroImage) {
    const visual = heroImage.closest(".visual-main");
    if (visual) visual.classList.remove("image-load-failed");
    heroImage.onerror = () => { heroImage.hidden = true; visual?.classList.add("image-load-failed"); };
    heroImage.onload = () => { heroImage.hidden = false; visual?.classList.remove("image-load-failed"); };
    const path = presetTemplate ? "" : (config.hero_image_path || "");
    const source = path ? imageUrl(path) : "";
    if (source) { heroImage.hidden = false; heroImage.src = source; }
    else { heroImage.removeAttribute("src"); heroImage.hidden = true; }
  }

  const cards = config.cards || {};
  const grid = document.querySelector(".collection-grid");
  const visibleStoreRows = storeRows.filter(store => store.is_active && store.catalog_enabled !== false && visibleIds.has(store.id));
  if (grid) {
    grid.innerHTML = visibleStoreRows.map((store, index) =>
      '<a class="collection-card collection-card-dynamic" data-store-id="' + escapeHtml(store.id) + '" href="acceso/index.html?tienda=' + encodeURIComponent(store.slug) + '">' +
      '<span class="card-number" data-card-number="' + String(index + 1).padStart(2, "0") + '"><i></i></span>' +
      '<span class="card-content"><span class="card-title"></span><span class="card-action"><span aria-hidden="true">↗</span></span></span></a>'
    ).join("");
  }
  document.querySelectorAll(".collection-card[data-store-id]").forEach(card => {
    const storeId = card.dataset.storeId;
    const store = storeRows.find(item => item.id === storeId);
    const slug = store?.slug || STORE_LINKS[storeId];
    const cardConfig = cards[slug] || {};
    card.hidden = !(store && store.is_active && store.catalog_enabled !== false && visibleIds.has(store.id));
    const title = card.querySelector(".card-title");
    const action = card.querySelector(".card-action");
    const number = card.querySelector(".card-number");
    if (title) title.textContent = cardConfig.title || store?.name || "";
    if (action) {
      const arrow = action.querySelector("span");
      action.textContent = (cardConfig.action || "Explorar colección") + " ";
      if (arrow) action.append(arrow);
    }
    if (number) number.textContent = (number.dataset.cardNumber ? number.dataset.cardNumber + " " : "") + (cardConfig.eyebrow || store?.name || "");
    let cardImage = card.querySelector(".collection-card-image");
    const imagePath = cardConfig.image_path || "";
    if (imagePath) {
      const url = imageUrl(imagePath);
      if (url) {
        if (!cardImage) {
          cardImage = document.createElement("img");
          cardImage.className = "collection-card-image";
          cardImage.alt = "";
          cardImage.setAttribute("aria-hidden", "true");
          cardImage.draggable = false;
          card.prepend(cardImage);
        }
        cardImage.src = url;
        const x = Math.max(0, Math.min(100, Number(cardConfig.image_position_x ?? 50)));
        const defaultY = slug === "mujer" ? 40 : slug === "cosmeticos" ? 42 : 48;
        const y = Math.max(0, Math.min(100, Number(cardConfig.image_position_y ?? defaultY)));
        const zoom = Math.max(100, Math.min(200, Number(cardConfig.image_zoom ?? 100)));
        cardImage.style.objectPosition = "50% 50%";
        const translateX = (50 - x) * (zoom / 100 - 1);
        const translateY = (50 - y) * (zoom / 100 - 1);
        cardImage.style.transform = "translate(" + translateX.toFixed(2) + "%, " + translateY.toFixed(2) + "%) scale(" + (zoom / 100) + ")";
        card.style.removeProperty("background-image");
      }
    } else {
      cardImage?.remove();
      card.style.removeProperty("background-image");
    }
  });

  if (grid) {
    const visibleCards = [...grid.querySelectorAll(".collection-card")].filter(card => !card.hidden);
    const count = visibleCards.length;
    const requestedTemplate = config.template;
    const template = requestedTemplate === "four" && count === 4 ? "four" : requestedTemplate === "five" && count === 5 ? "five" : count <= 1 ? "one" : count === 2 ? "two" : count === 3 ? "three" : "grid";
    grid.dataset.template = template;
    if (template === "grid") {
      grid.style.gridTemplateColumns = "repeat(2,minmax(0,1fr))";
      visibleCards.forEach(card => { card.dataset.layoutPosition = "auto"; card.style.gridArea = "auto"; });
      const savedGridOrder = Object.entries(config.layout?.grid || {}).sort(([a],[b]) => a.localeCompare(b, "en", { numeric: true })).map(([,slug]) => slug);
      const gridRank = new Map(savedGridOrder.map((slug,index) => [slug,index]));
      visibleCards.sort((a,b) => {
        const slugA = storeRows.find(store => store.id === a.dataset.storeId)?.slug;
        const slugB = storeRows.find(store => store.id === b.dataset.storeId)?.slug;
        const rankA = gridRank.has(slugA) ? gridRank.get(slugA) : 100000 + (Number(storeRows.find(store => store.id === a.dataset.storeId)?.homepage_order)||0);
        const rankB = gridRank.has(slugB) ? gridRank.get(slugB) : 100000 + (Number(storeRows.find(store => store.id === b.dataset.storeId)?.homepage_order)||0);
        return rankA - rankB;
      }).forEach(card => grid.appendChild(card));
    } else {
      grid.style.gridTemplateColumns = "";
      const layoutDefaults = {
        one: { primary: visibleStoreRows[0]?.slug },
        two: { left: visibleStoreRows[0]?.slug, right: visibleStoreRows[1]?.slug },
        three: { left: visibleStoreRows[0]?.slug, right_top: visibleStoreRows[1]?.slug, right_bottom: visibleStoreRows[2]?.slug },
        four: { top_left: visibleStoreRows[0]?.slug, top_right: visibleStoreRows[1]?.slug, bottom_left: visibleStoreRows[2]?.slug, bottom_right: visibleStoreRows[3]?.slug },
        five: { left_tall: visibleStoreRows[0]?.slug, right_top: visibleStoreRows[1]?.slug, right_bottom: visibleStoreRows[2]?.slug, bottom_left: visibleStoreRows[3]?.slug, bottom_right: visibleStoreRows[4]?.slug }
      };
      const order = template === "one" ? ["primary"] : template === "two" ? ["left", "right"] : template === "three" ? ["left", "right_top", "right_bottom"] : template === "four" ? ["top_left", "top_right", "bottom_left", "bottom_right"] : ["left_tall", "right_top", "right_bottom", "bottom_left", "bottom_right"];
      const layout = { ...layoutDefaults[template], ...(config.layout?.[template] || {}) };

      // Compatibilidad con las claves antiguas guardadas por el editor de mosaicos.
      // En la plantilla de cinco tiendas, top_left/top_right corresponden a
      // left_tall/right_top; si no se normalizan, CSS Grid los coloca en celdas
      // automáticas y la tarjeta grande deja de ocupar las dos filas.
      const slotAliases = template === "five" ? {
        top_left: "left_tall",
        top_right: "right_top",
        center_right: "right_bottom",
        middle_right: "right_bottom",
        right_middle: "right_bottom",
        left: "left_tall",
        right: "right_top"
      } : {};
      const normalizedLayout = {};
      Object.entries(layout).forEach(([slot, slug]) => {
        const normalizedSlot = slotAliases[slot] || slot;
        if (order.includes(normalizedSlot) && slug) normalizedLayout[normalizedSlot] = slug;
      });
      const slotBySlug = new Map(Object.entries(normalizedLayout).map(([slot, slug]) => [slug, slot]));
      const slugById = new Map(storeRows.map(store => [store.id, store.slug]));
      const usedSlots = new Set();
      visibleCards.forEach((card, index) => {
        const slug = slugById.get(card.dataset.storeId);
        let slot = slotBySlug.get(slug);
        if (!order.includes(slot) || usedSlots.has(slot)) {
          slot = order.find(candidate => !usedSlots.has(candidate)) || order[index] || order[0];
        }
        usedSlots.add(slot);
        card.dataset.layoutPosition = slot;
        card.style.gridArea = slot;
      });
      visibleCards.sort((a,b) => order.indexOf(a.dataset.layoutPosition) - order.indexOf(b.dataset.layoutPosition)).forEach(card => grid.appendChild(card));
    }
  }

  const backgroundPath = config.background_image_path || "";
  const backgroundVideoPath = config.background_video_path || "";
  const useBackgroundVideo = config.background_media_type === "video" && Boolean(backgroundVideoPath);
  let layer = document.getElementById("homepageBackgroundLayer");
  if (backgroundPath || useBackgroundVideo) {
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "homepageBackgroundLayer";
      layer.className = "homepage-background-layer";
      layer.setAttribute("aria-hidden", "true");
      document.body.prepend(layer);
    }
    const fallbackUrl = backgroundPath ? imageUrl(backgroundPath) : "";
    layer.classList.toggle("has-video", useBackgroundVideo);
    layer.style.backgroundImage = fallbackUrl
      ? 'linear-gradient(rgba(255,250,252,.62),rgba(255,250,252,.62)),url("' + fallbackUrl.replace(/"/g, "%22") + '")'
      : (useBackgroundVideo ? "linear-gradient(rgba(255,250,252,.34),rgba(255,250,252,.34))" : "");
    let backgroundVideo = layer.querySelector("video");
    if (useBackgroundVideo) {
      if (!backgroundVideo) {
        backgroundVideo = document.createElement("video");
        backgroundVideo.className = "homepage-background-video";
        backgroundVideo.muted = true;
        backgroundVideo.defaultMuted = true;
        backgroundVideo.loop = true;
        backgroundVideo.autoplay = true;
        backgroundVideo.playsInline = true;
        backgroundVideo.preload = "auto";
        backgroundVideo.setAttribute("muted", "");
        backgroundVideo.setAttribute("autoplay", "");
        backgroundVideo.setAttribute("playsinline", "");
        backgroundVideo.setAttribute("aria-hidden", "true");
        layer.appendChild(backgroundVideo);
      }
      const videoUrl = imageUrl(backgroundVideoPath);
      if (videoUrl && backgroundVideo.src !== videoUrl) {
        backgroundVideo.src = videoUrl;
        backgroundVideo.load();
      }
      if (fallbackUrl) backgroundVideo.poster = fallbackUrl;
      backgroundVideo.onerror = () => {
        console.warn("No se pudo reproducir el video de fondo de la portada.");
        backgroundVideo.classList.add("is-unavailable");
      };
      backgroundVideo.oncanplay = () => backgroundVideo.classList.remove("is-unavailable");
      const playAttempt = backgroundVideo.play();
      if (playAttempt?.catch) playAttempt.catch(error => console.warn("La reproducción automática del fondo fue bloqueada:", error));
    } else {
      backgroundVideo?.remove();
    }
    document.body.classList.add("homepage-has-background");
  } else {
    layer?.remove();
    document.body.classList.remove("homepage-has-background");
  }
}

async function loadStoreVisibility() {
  const data = await queryHomepageWithRetry(
    "la visibilidad de las tiendas",
    () => supabase.from("stores")
      .select("id,name,slug,is_active,catalog_enabled,show_in_homepage,homepage_order,homepage_card_title,homepage_card_eyebrow,homepage_card_action,homepage_image_path")
      .order("homepage_order").order("name"),
    data => data || []
  );
  storeRows = data || [];
  STORE_LINKS = Object.fromEntries(storeRows.map(store => [store.id, store.slug]));
  activeStoreIds = new Set(storeRows.filter(store => store.is_active && store.catalog_enabled !== false).map(store => store.id));
  return activeStoreIds;
}

const money = (amount, currency = "NIO") => {
  try {
    return new Intl.NumberFormat("es-NI", { style: "currency", currency }).format(Number(amount || 0));
  } catch {
    return `C$ ${Number(amount || 0).toFixed(2)}`;
  }
};

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

const imageUrl = path => { const value = String(path || "").trim(); const prefix = "https://ftzfsxcnfcqdmwhpardt.supabase.co/storage/v1/object/public/product-images/"; if (value.startsWith(prefix)) return value; if (!value || /^https?:/i.test(value)) return ""; return supabase.storage.from("product-images").getPublicUrl(value).data?.publicUrl || ""; };

async function loadNewArrivals() {
  const container = document.getElementById("newProducts");
  const message = document.getElementById("newProductsMessage");
  if (!container || !message) return;

  try {
    // La carga de tiendas se inicia en el bootstrap; si se demora, no bloqueamos las novedades.
    const visibleHomepageIds = new Set(storeRows.filter(store => store.is_active && store.catalog_enabled !== false && configuredHomepageStoreIds.has(store.id)).map(store => store.id));
    if (!visibleHomepageIds.size) {
      message.textContent = "Muy pronto encontrarás aquí nuestros productos disponibles.";
      return;
    }
    const { data: products, error } = await supabase
      .from("products")
      .select("id, store_id, category_id, name, price, currency, created_at, is_archived")
      .in("store_id", [...visibleHomepageIds])
      .eq("is_active", true)
      .eq("is_archived", false)
      .order("created_at", { ascending: false })
      .limit(24);

    if (error) throw error;
    const visibleProducts = (products || []).filter(product => activeStoreIds === null || activeStoreIds.has(product.store_id));
    const productIds = visibleProducts.map(product => product.id);
    if (!productIds.length) {
      message.textContent = "Muy pronto encontrarás aquí nuestros productos disponibles.";
      return;
    }

    const [categoriesResult, imagesResult, variantsResult] = await Promise.allSettled([
      supabase.from("categories").select("id, name").eq("is_active", true),
      supabase.from("product_images").select("product_id, image_path, is_primary, sort_order, is_active").in("product_id", productIds).eq("is_active", true).order("sort_order"),
      supabase.from("product_variants").select("product_id, stock, is_active").in("product_id", productIds).eq("is_active", true)
    ]);
    const unwrap = (result, label) => {
      if (result.status === "rejected") { console.warn("No se pudieron cargar " + label + " para novedades:", result.reason); return []; }
      if (result.value.error) { console.warn("No se pudieron cargar " + label + " para novedades:", result.value.error.message); return []; }
      return result.value.data || [];
    };
    const categories = unwrap(categoriesResult, "categorías");
    const images = unwrap(imagesResult, "imágenes");
    const variants = unwrap(variantsResult, "variantes");
    const categoryMap = new Map(categories.map(category => [category.id, category.name]));
    const cards = visibleProducts.map(product => {
      const image = images.find(item => item.product_id === product.id && item.is_primary)
        || images.find(item => item.product_id === product.id);
      const available = variants.some(variant => variant.product_id === product.id && Number(variant.stock) > 0);
      const storeSlug = STORE_LINKS[product.store_id];
      if (!storeSlug) return "";
      const href = `acceso/index.html?tienda=${encodeURIComponent(storeSlug)}&producto=${encodeURIComponent(product.id)}`;
      const picture = image?.image_path
        ? `<img src="${escapeHtml(imageUrl(image.image_path))}" alt="${escapeHtml(product.name)}" loading="lazy">`
        : `<div class="new-product-placeholder">Concept by Lily</div>`;

      return `<article class="new-product-card">
        <a class="new-product-link" href="${href}">
          <div class="new-product-image">${picture}<span class="new-product-tag">${available ? "NUEVO" : "AGOTADO"}</span></div>
          <div class="new-product-info">
            <p class="new-product-category">${escapeHtml(categoryMap.get(product.category_id) || "Colección")}</p>
            <h3 class="new-product-name">${escapeHtml(product.name)}</h3>
            <p class="new-product-price">${money(product.price, product.currency)}</p>
          </div>
        </a>
      </article>`;
    }).filter(Boolean);

    if (!cards.length) {
      message.textContent = "Muy pronto encontrarás aquí nuestros productos disponibles.";
      return;
    }

    container.innerHTML = cards.slice(0, 4).join("");
    message.textContent = "Una selección de las últimas incorporaciones a nuestras colecciones.";
  } catch (error) {
    console.error("No se pudieron cargar las novedades:", error);
    message.textContent = "Estamos preparando nuevas sorpresas para ti.";
  }
}

async function initializePublicHomepage() {
  try {
    const [settingsLoaded, storesLoaded] = await Promise.all([
      loadHomepageSettings(),
      loadStoreVisibility()
    ]);
    if (settingsLoaded === false || storesLoaded === false) return;
    applyHomepageSettings();
    document.body.classList.remove("homepage-config-loading");
    await loadNewArrivals();
  } catch (error) {
    console.error("No se pudo iniciar la portada después de agotar los reintentos:", error);
    const main = document.querySelector("main");
    if (main) {
      const notice = document.createElement("section");
      notice.setAttribute("role", "alert");
      notice.style.cssText = "min-height:45vh;display:grid;place-content:center;text-align:center;padding:32px 20px;color:#49343f";
      notice.innerHTML = '<h1 style="font-size:clamp(1.5rem,4vw,2.2rem)">No pudimos cargar la tienda</h1><p style="max-width:34rem;line-height:1.6">No fue posible recuperar la configuración de la página. No mostraremos una plantilla alternativa ni datos predeterminados. Actualiza la página para volver a intentarlo.</p>';
      main.replaceChildren(notice);
    }
    document.body.classList.remove("homepage-config-loading");
  }
}

initializePublicHomepage();
