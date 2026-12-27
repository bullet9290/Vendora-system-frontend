<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import State from '../components/State.vue'
import { useTenant, useToasts } from '../store'
import { tenants } from '../api'
import { storefrontConfigForTenant, defaultStorefrontConfig, marketplaceThemePreset, saveStorefrontConfig, tenantThemePayload } from '../storefrontConfig'
import { storefrontPath } from '../storefront'

const tenant = useTenant()
const toasts = useToasts()
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const config = reactive({ ...defaultStorefrontConfig })
const heroImageError = ref('')
const logoImageError = ref('')
const pendingLogoFile = ref(null)
const pendingHeroFile = ref(null)
const fontSearch = ref('')
const fontPickerOpen = ref(false)
const fontFamilies = [
  'DM Sans','Inter','Roboto','Open Sans','Lato','Montserrat','Poppins','Nunito','Raleway','Ubuntu',
  'Work Sans','Figtree','Manrope','Outfit','Plus Jakarta Sans','Bricolage Grotesque','Playfair Display','Lora','Merriweather','Cormorant Garamond',
  'Libre Baskerville','DM Serif Display','Fraunces','Bodoni Moda','Oswald','Barlow','Source Sans 3','Source Serif 4','Space Grotesk','Josefin Sans',
  'Quicksand','Karla','Cabin','Mulish','Alegreya','Archivo','Sora','Lexend','Urbanist','Instrument Serif',
]
const filteredFonts = computed(() => fontFamilies.filter((font) => font.toLowerCase().includes(fontSearch.value.toLowerCase())))
const buttonRadius = computed(() => ({ pill: '999px', square: '3px', rounded: '7px' }[config.buttonShape] || '7px'))
const previewStyle = computed(() => ({ '--preview-accent': config.accent, '--preview-bg': config.background, '--preview-secondary': config.secondary, '--preview-text': config.text, '--preview-font': config.font, '--preview-button-radius': buttonRadius.value, '--preview-catalog-bg': config.catalogBackground, '--preview-card-bg': config.productCardBackground, '--preview-card-radius': `${config.productCardRadius}px`, '--preview-columns': config.catalogColumns, '--preview-footer-bg': config.footerBackground }))
const previewHeroClass = computed(() => `preview-hero-${config.heroBackgroundTemplate || 'bloom'}`)
const previewHeroImageStyle = computed(() => config.heroBackgroundImage ? { backgroundImage: `url("${config.heroBackgroundImage}")` } : {})
const previewHeroOverlayStyle = computed(() => ({ backgroundColor: config.heroOverlayColor || '#fffaf8', opacity: Number(config.heroOverlayOpacity ?? 24) / 100 }))
const previewFooterSocials = computed(() => [
  ['Instagram', config.footerInstagram], ['Facebook', config.footerFacebook],
  ['TikTok', config.footerTikTok], ['WhatsApp', config.footerWhatsApp],
].filter(([, url]) => url).map(([name]) => name).join(' · '))

function loadConfig() {
  Object.assign(config, storefrontConfigForTenant(tenant.active))
}
watch(() => tenant.activeId, loadConfig)
watch(() => tenant.active, (record) => { if (record) loadConfig() })
onMounted(async () => {
  if (tenant.activeId) return loadConfig()
  loading.value = true
  try { await tenant.load(); loadConfig() }
  catch (e) { error.value = e.message }
  finally { loading.value = false }
})

async function save() {
  const tenantId = tenant.activeId
  if (!tenantId) return
  const savedConfig = { ...config }
  saving.value = true
  error.value = ''
  try {
    let updated = await tenants.updateStorefront(tenantId, tenantThemePayload(savedConfig))
    if (pendingLogoFile.value) {
      const logoRes = await tenants.uploadLogo(tenantId, pendingLogoFile.value)
      if (logoRes && typeof logoRes === 'object') updated = { ...(updated || {}), ...logoRes }
      pendingLogoFile.value = null
    }
    if (pendingHeroFile.value) {
      const heroRes = await tenants.uploadHeroImage(tenantId, pendingHeroFile.value)
      if (heroRes && typeof heroRes === 'object') updated = { ...(updated || {}), ...heroRes }
      pendingHeroFile.value = null
    }
    const index = tenant.items.findIndex((item) => item.id === tenantId)
    if (index >= 0 && updated) tenant.items[index] = { ...tenant.items[index], ...updated }
    saveStorefrontConfig(tenantId, savedConfig)
    if (tenant.activeId === tenantId) Object.assign(config, storefrontConfigForTenant(tenant.items[index] || { id: tenantId, ...savedConfig }))
    toasts.push(`Storefront appearance saved for ${tenant.items.find((item) => item.id === tenantId)?.name || 'this shop'}.`)
  } catch (e) {
    error.value = e.message
    toasts.push(e.message, 'error')
  }
  finally { saving.value = false }
}

function reset() { Object.assign(config, defaultStorefrontConfig) }
function applyMarketplacePreset() {
  Object.assign(config, { layout: 'marketplace', ...marketplaceThemePreset })
}

function handleHeroImage(event) {
  heroImageError.value = ''
  const file = event.target.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    heroImageError.value = 'Choose an image file.'
    event.target.value = ''
    return
  }
  if (file.size > 1.5 * 1024 * 1024) {
    heroImageError.value = 'Choose an image smaller than 1.5 MB.'
    event.target.value = ''
    return
  }
  pendingHeroFile.value = file
  const reader = new FileReader()
  reader.onload = () => { config.heroBackgroundImage = String(reader.result || '') }
  reader.onerror = () => { heroImageError.value = 'The image could not be read.' }
  reader.readAsDataURL(file)
}

function handleLogoImage(event) {
  logoImageError.value = ''
  const file = event.target.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    logoImageError.value = 'Choose an image file.'
    event.target.value = ''
    return
  }
  if (file.size > 512 * 1024) {
    logoImageError.value = 'Choose a logo image smaller than 512 KB.'
    event.target.value = ''
    return
  }
  pendingLogoFile.value = file
  const reader = new FileReader()
  reader.onload = () => { config.logoUrl = String(reader.result || '') }
  reader.onerror = () => { logoImageError.value = 'The logo image could not be read.' }
  reader.readAsDataURL(file)
}
</script>

<template>
  <div class="appearance-page">
    <header class="page-head"><div><p class="eyebrow">CUSTOMER EXPERIENCE</p><h1>Storefront appearance</h1><p class="muted">Customize the home page and colors for {{ tenant.active?.name || 'your shop' }}.</p></div><a v-if="tenant.active?.slug" class="btn ghost" :href="storefrontPath(tenant.active.slug)" target="_blank" rel="noopener noreferrer">Preview live shop ↗</a></header>
    <State :loading="loading" :error="error" :empty="!tenant.activeId" empty-text="No shop is selected." @retry="tenant.load(true)">
      <div class="appearance-layout">
        <form class="panel appearance-form" @submit.prevent="save">
          <div><p class="eyebrow">STOREFRONT LAYOUT</p><h2>Choose a storefront style</h2></div>
          <label class="appearance-field">
            <span>Layout template</span>
            <select v-model="config.layout">
              <option value="editorial">Editorial Boutique (Classic)</option>
              <option value="marketplace">Modern Marketplace (TechVerse)</option>
            </select>
            <small>Switch between the classic editorial boutique or the split-hero marketplace layout.</small>
          </label>
          <button v-if="config.layout === 'marketplace'" type="button" class="btn ghost hero-clear-image" @click="applyMarketplacePreset">Apply TechVerse color palette</button>
          <div><p class="eyebrow">BRAND COLORS</p><h2>Set your look</h2></div>
          <label class="appearance-field"><span>Accent color</span><small>Used for prominent buttons and highlights.</small><span class="color-control"><input v-model="config.accent" type="color" aria-label="Accent color" /><code>{{ config.accent }}</code></span></label>
          <label class="appearance-field"><span>Store background</span><small>Background behind your storefront home page.</small><span class="color-control"><input v-model="config.background" type="color" aria-label="Store background" /><code>{{ config.background }}</code></span></label>
          <label class="appearance-field"><span>Secondary color</span><span class="color-control"><input v-model="config.secondary" type="color" aria-label="Secondary color" /><code>{{ config.secondary }}</code></span></label>
          <label class="appearance-field"><span>Text color</span><span class="color-control"><input v-model="config.text" type="color" aria-label="Text color" /><code>{{ config.text }}</code></span></label>
          <div class="appearance-field font-picker-field"><span>Font family</span><small>Choose a typeface. Each option previews its own style.</small><div class="font-picker"><input v-model="fontSearch" :style="{ fontFamily: config.font }" aria-label="Search font families" placeholder="Search 40 fonts..." @focus="fontPickerOpen = true" @keydown.esc="fontPickerOpen = false" @keydown.enter.prevent="filteredFonts[0] && (config.font = filteredFonts[0], fontPickerOpen = false)" /><button type="button" class="font-picker-toggle" :aria-expanded="fontPickerOpen" aria-label="Show font options" @click="fontPickerOpen = !fontPickerOpen">{{ fontPickerOpen ? 'Close' : 'Browse' }}⌄</button><div v-if="fontPickerOpen" class="font-picker-list"><button v-for="font in filteredFonts" :key="font" type="button" class="font-option" :class="{ selected: config.font === font }" :style="{ fontFamily: font }" @click="config.font = font; fontSearch = font; fontPickerOpen = false">{{ font }} <span>Aa Bb 0123</span></button><p v-if="!filteredFonts.length" class="font-empty">No matching fonts.</p></div></div><small class="font-current-preview" :style="{ fontFamily: config.font }">The quick brown fox jumps over the lazy dog · 0123456789</small></div>
          <label class="appearance-field"><span>Store logo URL</span><input v-model="config.logoUrl" type="text" inputmode="url" placeholder="https://example.com/logo.png" /><small>A public URL syncs across devices.</small></label>
          <label class="appearance-field"><span>Upload a shop logo</span><input type="file" accept="image/*" @change="handleLogoImage" /><small>Uploaded logos are saved for this shop in this browser. Maximum 512 KB.</small></label>
          <p v-if="logoImageError" class="hero-image-error" role="alert">{{ logoImageError }}</p>
          <button v-if="config.logoUrl" type="button" class="btn ghost hero-clear-image" @click="config.logoUrl = ''; pendingLogoFile = null">Remove shop logo</button>
          <label class="appearance-field"><span>Store currency</span><input v-model="config.currency" maxlength="3" minlength="3" placeholder="GHS" /></label>
          <label class="appearance-field"><span>Store locale</span><input v-model="config.locale" maxlength="16" minlength="2" placeholder="en-GH" /></label>
          <div><p class="eyebrow">HOME PAGE COPY</p><h2>Welcome customers</h2></div>
          <label class="appearance-field"><span>Announcement bar</span><input v-model="config.announcement" maxlength="120" placeholder="A thoughtful collection for everyday living." /></label>
          <label class="appearance-field"><span>Small heading</span><input v-model="config.heroEyebrow" maxlength="48" /></label>
          <label class="appearance-field"><span>Main heading</span><input v-model="config.heroTitle" maxlength="60" /></label>
          <label class="appearance-field"><span>Emphasized heading</span><input v-model="config.heroEmphasis" maxlength="60" /></label>
          <label class="appearance-field"><span>Description</span><textarea v-model="config.heroDescription" rows="3" maxlength="220"></textarea><small>{{ config.heroDescription.length }}/220</small></label>
          <div><p class="eyebrow">HERO BACKGROUND</p><h2>Set the hero backdrop</h2></div>
          <label class="appearance-field"><span>Background template</span><select v-model="config.heroBackgroundTemplate"><option value="bloom">Soft bloom</option><option value="sunrise">Warm sunrise</option><option value="botanical">Botanical green</option><option value="coastal">Coastal blue</option><option value="lavender">Lavender haze</option></select><small>Choose a color treatment, then optionally layer an image over it.</small></label>
          <label class="appearance-field"><span>Background image URL</span><input v-model="config.heroBackgroundImage" type="url" placeholder="https://example.com/hero.jpg" /><small>Use a public image URL, or select an image file below.</small></label>
          <label class="appearance-field"><span>Upload background image</span><input type="file" accept="image/*" @change="handleHeroImage" /><small>Uploaded images are saved in this browser. Maximum 1.5 MB.</small></label>
          <p v-if="heroImageError" class="hero-image-error" role="alert">{{ heroImageError }}</p>
          <button v-if="config.heroBackgroundImage" type="button" class="btn ghost hero-clear-image" @click="config.heroBackgroundImage = ''; pendingHeroFile = null">Remove background image</button>
          <label class="appearance-field"><span>Image overlay color</span><small>Adjusts the tint layered above your background image.</small><span class="color-control"><input v-model="config.heroOverlayColor" type="color" aria-label="Hero image overlay color" /><code>{{ config.heroOverlayColor }}</code></span></label>
          <label class="appearance-field"><span>Overlay transparency: {{ config.heroOverlayOpacity }}%</span><input v-model.number="config.heroOverlayOpacity" type="range" min="0" max="90" step="1" /></label>
          <div><p class="eyebrow">CALL TO ACTION</p><h2>Button style</h2></div>
          <label class="appearance-field"><span>Button text</span><input v-model="config.buttonText" maxlength="32" placeholder="Shop now" /></label>
          <label class="appearance-field"><span>Button shape</span><select v-model="config.buttonShape"><option value="rounded">Rounded</option><option value="pill">Pill</option><option value="square">Square</option></select></label>
          <div><p class="eyebrow">FOOTER</p><h2>Finish your storefront</h2></div>
          <label class="appearance-field"><span>Footer tagline</span><input v-model="config.footerTagline" maxlength="90" placeholder="Good finds for the everyday." /></label>
          <label class="appearance-field"><span>Footer note</span><input v-model="config.footerNote" maxlength="90" placeholder="All rights reserved." /></label>
          <label class="appearance-field"><span>Contact phone</span><input v-model="config.footerPhone" type="tel" maxlength="32" placeholder="+233 20 000 0000" /></label>
          <label class="appearance-field"><span>Shop location</span><input v-model="config.footerLocation" maxlength="160" placeholder="Accra, Ghana" /><small>Shown as a link to the location on a map.</small></label>
          <label class="appearance-field"><span>Instagram URL</span><input v-model="config.footerInstagram" type="url" maxlength="300" placeholder="https://instagram.com/yourshop" /></label>
          <label class="appearance-field"><span>Facebook URL</span><input v-model="config.footerFacebook" type="url" maxlength="300" placeholder="https://facebook.com/yourshop" /></label>
          <label class="appearance-field"><span>TikTok URL</span><input v-model="config.footerTikTok" type="url" maxlength="300" placeholder="https://tiktok.com/@yourshop" /></label>
          <label class="appearance-field"><span>WhatsApp link</span><input v-model="config.footerWhatsApp" type="url" maxlength="300" placeholder="https://wa.me/233200000000" /></label>
          <div><p class="eyebrow">PRODUCT SECTION</p><h2>Style the product grid</h2></div>
          <label class="appearance-field"><span>Small heading</span><input v-model="config.catalogEyebrow" maxlength="48" /></label>
          <label class="appearance-field"><span>Section title</span><input v-model="config.catalogTitle" maxlength="60" /></label>
          <label class="appearance-field"><span>Section subtitle</span><input v-model="config.catalogSubtitle" maxlength="120" /></label>
          <label class="appearance-field"><span>Section background</span><span class="color-control"><input v-model="config.catalogBackground" type="color" aria-label="Product section background" /><code>{{ config.catalogBackground }}</code></span></label>
          <label class="appearance-field"><span>Product card background</span><span class="color-control"><input v-model="config.productCardBackground" type="color" aria-label="Product card background" /><code>{{ config.productCardBackground }}</code></span></label>
          <label class="appearance-field"><span>Cards per row (desktop)</span><select v-model.number="config.catalogColumns"><option :value="2">2 cards</option><option :value="3">3 cards</option><option :value="4">4 cards</option><option :value="5">5 cards</option></select></label>
          <label class="appearance-field"><span>Card corner radius: {{ config.productCardRadius }}px</span><input v-model.number="config.productCardRadius" type="range" min="0" max="28" /></label>
          <label class="appearance-field"><span>Footer background</span><span class="color-control"><input v-model="config.footerBackground" type="color" aria-label="Footer background" /><code>{{ config.footerBackground }}</code></span></label>
          <p class="appearance-storage-note">Theme, hero settings, footer contact details, and social links save to this shop and sync across devices. Uploaded logo and hero image files are saved in this browser; use public image URLs to sync images across devices.</p>
          <div class="row"><button class="btn" :disabled="saving || !tenant.activeId">{{ saving ? 'Saving…' : 'Save appearance' }}</button><button type="button" class="btn ghost" @click="reset">Reset preview</button></div>
        </form>

        <section class="appearance-preview-wrap"><div class="appearance-preview-label"><span>LIVE PREVIEW</span><span>{{ tenant.active?.name || 'Your shop' }}</span></div>
          <div class="appearance-preview" :class="{ 'preview-marketplace': config.layout === 'marketplace' }" :style="previewStyle">
            <div class="preview-announcement">{{ config.announcement }}</div>
            <div class="preview-store-head"><span class="preview-logo">{{ tenant.active?.name?.slice(0, 1) || 'S' }}</span><strong>{{ tenant.active?.name || 'Your shop' }}</strong><span>Shop　Collections　Basket</span></div>
            <div class="preview-store-hero" :class="previewHeroClass"><div v-if="config.heroBackgroundImage" class="preview-hero-image" :style="previewHeroImageStyle"></div><div v-if="config.heroBackgroundImage" class="preview-hero-overlay" :style="previewHeroOverlayStyle"></div><div class="preview-hero-copy"><small>{{ config.heroEyebrow }}</small><h2>{{ config.heroTitle }} <em>{{ config.heroEmphasis }}</em></h2><p>{{ config.heroDescription }}</p><button type="button">{{ config.buttonText }}</button></div><div class="preview-art"><span></span><i></i></div></div>
            <div class="preview-catalog"><small>{{ config.catalogEyebrow }}</small><strong>{{ config.catalogTitle }}</strong><span>{{ config.catalogSubtitle }}</span><div class="preview-products"><i></i><i></i><i></i></div></div>
            <div class="preview-footer"><strong>{{ tenant.active?.name || 'Your shop' }}</strong><span>{{ config.footerTagline }}</span><small v-if="config.footerPhone">{{ config.footerPhone }}</small><small v-if="config.footerLocation">{{ config.footerLocation }}</small><small v-if="previewFooterSocials">{{ previewFooterSocials }}</small><small>{{ new Date().getFullYear() }} {{ tenant.active?.name || 'Your shop' }}. {{ config.footerNote }}</small></div>
          </div>
          <p class="appearance-preview-hint">Changes update the preview as you edit.</p>
        </section>
      </div>
    </State>
  </div>
</template>

<style scoped>
.appearance-page { display:grid; gap:1rem; }.appearance-page .page-head { align-items:center; }.appearance-page .page-head h1 { margin:.15rem 0; }.appearance-page .page-head p:last-child { margin:.25rem 0 0; }.appearance-layout { display:grid; grid-template-columns:minmax(18rem,.85fr) minmax(25rem,1.15fr); align-items:start; gap:1rem; }.appearance-form { display:grid; gap:1rem; padding:1.15rem; }.appearance-form h2 { margin:0; font-size:1rem; }.appearance-form .eyebrow { margin:0 0 .2rem; color:#a44860; font-size:.57rem; font-weight:800; letter-spacing:.13em; }.appearance-field { display:grid; gap:.35rem; color:#4d3d42; font-size:.72rem; font-weight:700; }.appearance-field small { color:#88787d; font-size:.62rem; font-weight:400; }.appearance-field input:not([type=color]), .appearance-field textarea,.appearance-field select { min-height:2.4rem; padding:.55rem .65rem; border:1px solid #e3d4d5; border-radius:8px; background:#fff; font-size:.7rem; }.appearance-field input[type=range] { min-height:auto; padding:0; accent-color:#a44860; }.color-control { display:flex; align-items:center; gap:.5rem; }.color-control input { width:2.8rem; height:2.2rem; padding:.15rem; border:1px solid #e3d4d5; border-radius:7px; background:#fff; }.color-control code { color:#77666c; font-size:.67rem; }.appearance-storage-note { margin:0; padding:.7rem; border-radius:8px; background:#fff3e6; color:#795e3d; font-size:.65rem; line-height:1.55; }.appearance-preview-wrap { position:sticky; top:1rem; overflow:hidden; border:1px solid #eadcdd; border-radius:14px; background:#fff; box-shadow:0 15px 38px #70434d10; }.appearance-preview-label { display:flex; justify-content:space-between; padding:.8rem 1rem; color:#89797e; font-size:.58rem; font-weight:800; letter-spacing:.12em; }.appearance-preview { min-height:27rem; overflow:hidden; background:var(--preview-bg); color:var(--preview-text); font-family:var(--preview-font); }.preview-announcement { padding:.48rem .8rem; background:#36272d; color:#fff; font-size:.52rem; text-align:center; }.preview-store-head { display:flex; align-items:center; gap:.5rem; padding:.75rem; border-bottom:1px solid #eadcdd; background:var(--preview-secondary); font-size:.58rem; }.preview-logo { display:grid; place-items:center; width:1.6rem; height:1.6rem; border:1px solid var(--preview-accent); border-radius:50%; color:var(--preview-accent); }.preview-store-head>span:last-child { margin-left:auto; color:#76676c; font-size:.48rem; }.preview-store-hero { display:grid; grid-template-columns:1.1fr .9fr; align-items:center; gap:.5rem; padding:2.1rem 1rem; }.preview-store-hero small { color:var(--preview-accent); font-size:.48rem; font-weight:800; letter-spacing:.1em; }.preview-store-hero h2 { margin:.4rem 0; font-size:clamp(1.15rem,2.3vw,2rem); line-height:1.05; letter-spacing:-.04em; }.preview-store-hero h2 em { color:var(--preview-accent); font-style:normal; }.preview-store-hero p { max-width:18rem; color:#796b70; font-size:.56rem; line-height:1.6; }.preview-store-hero button { margin-top:.5rem; padding:.55rem .7rem; border:0; border-radius:var(--preview-button-radius); background:var(--preview-accent); color:#fff; font-size:.55rem; }.preview-art { position:relative; display:grid; place-items:center; aspect-ratio:1; border-radius:48% 52% 43% 57%; background:linear-gradient(140deg,#f6ded9,#f0d3d0 52%,#e9c6c4); }.preview-art span { width:29%; height:57%; border-radius:35% 35% 20% 20%; background:linear-gradient(90deg,#d9a89a,#f3c9b9 48%,#d89f90); box-shadow:inset 5px 0 7px #ffffff66; }.preview-art i { position:absolute; top:15%; right:18%; width:27%; aspect-ratio:1; border-radius:50%; background:#fff9e7a8; }.preview-catalog { display:grid; gap:.2rem; padding:.75rem 1rem; background:var(--preview-catalog-bg); }.preview-catalog>small { color:var(--preview-accent); font-size:.42rem; font-weight:800; }.preview-catalog>strong { font-size:.8rem; }.preview-catalog>span { color:#796b70; font-size:.48rem; }.preview-products { display:grid; grid-template-columns:repeat(3,1fr); gap:.4rem; padding-top:.3rem; }.preview-products i { height:2.5rem; border:1px solid #eee8e7; border-radius:var(--preview-card-radius); background:var(--preview-card-bg); }.preview-footer { display:grid; gap:.3rem; padding:.85rem 1rem; background:var(--preview-footer-bg); color:white; font-size:.55rem; }.preview-footer small { color:#ffffffaa; font-size:.48rem; }.appearance-preview-hint { margin:0; padding:.6rem 1rem; color:#89797e; font-size:.58rem; }
.hero-image-error { margin:0; color:#a3332c; font-size:.68rem; }.hero-clear-image { justify-self:start; }
.font-picker-field { position:relative }.font-picker { position:relative;display:flex }.font-picker>input { flex:1;min-width:0 }.font-picker-toggle { border:1px solid #e2d1d2;border-left:0;border-radius:0 8px 8px 0;background:#fff;color:#604c55;padding:0 .8rem;cursor:pointer }.font-picker-list { position:absolute;z-index:5;top:calc(100% + .25rem);left:0;right:0;max-height:18rem;overflow:auto;padding:.3rem;border:1px solid #e4dce9;border-radius:10px;background:#fff;box-shadow:0 16px 36px #24152a1c }.font-option { display:flex;width:100%;justify-content:space-between;align-items:center;gap:.8rem;padding:.55rem .65rem;border:0;border-radius:7px;background:white;color:#382b3c;text-align:left;font-size:1rem;cursor:pointer }.font-option:hover,.font-option.selected { background:#f5edff;color:#6413d9 }.font-option span { color:#8f8597;font:500 .65rem 'DM Sans',sans-serif }.font-empty { margin:0;padding:.8rem;color:#817587;font-size:.75rem }.font-current-preview { padding:.7rem;border:1px solid #eee6f3;border-radius:8px;background:#fcf9ff;color:#3b2d43;font-size:1.12rem }
.preview-store-hero { position:relative; isolation:isolate; }
.preview-store-hero.preview-hero-bloom { background:linear-gradient(110deg,#fff4f1,#ffe6e4 55%,#ffd8dc); }
.preview-marketplace .preview-store-head { background:#fff; border-bottom-color:#e5e7eb; }
.preview-marketplace .preview-store-hero { margin:.6rem; border-radius:10px; background:var(--preview-secondary); border:1px solid #e5e7eb; padding:1.2rem .9rem; }
.preview-marketplace .preview-art { border-radius:12px; background:var(--preview-accent); }
.preview-marketplace .preview-art span { width:55%; height:55%; border-radius:8px; background:#fff; box-shadow:0 4px 12px rgba(0,0,0,.15); }
.preview-marketplace .preview-art i { top:8%; right:8%; width:22%; background:#fff; }
.preview-store-hero.preview-hero-sunrise { background:linear-gradient(115deg,#fff3df,#ffd6bd 55%,#f4b8ad); }
.preview-store-hero.preview-hero-botanical { background:linear-gradient(115deg,#f1f6e9,#d8e8ce 55%,#b7d4bb); }
.preview-store-hero.preview-hero-coastal { background:linear-gradient(115deg,#eff9fb,#cce9ef 55%,#a8d2e2); }
.preview-store-hero.preview-hero-lavender { background:linear-gradient(115deg,#f8f2ff,#e4d8f4 55%,#d0c2e9); }
.preview-hero-image,.preview-hero-overlay { position:absolute; inset:0; z-index:0; pointer-events:none; }
.preview-hero-image { background-position:center; background-size:cover; }
.preview-hero-overlay { z-index:0; }
.preview-hero-copy,.preview-art { position:relative; z-index:1; }
@media(max-width:900px) { .appearance-layout { grid-template-columns:1fr; }.appearance-preview-wrap { position:static; }.appearance-preview-hero { min-height:20rem; } }
</style>
