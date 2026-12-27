import { imageOf } from './utils'

export const defaultStorefrontConfig = {
  layout: 'editorial',
  accent: '#b74e68',
  background: '#fffaf8',
  announcement: 'A thoughtful collection for everyday living.',
  heroEyebrow: 'GOOD THINGS, FOUND HERE',
  heroTitle: 'Everyday favourites,',
  heroEmphasis: 'beautifully found.',
  heroDescription: 'Thoughtful picks for the little moments, the daily rituals, and everything in between.',
  heroBackgroundTemplate: 'bloom',
  heroBackgroundImage: '',
  heroOverlayColor: '#fffaf8',
  heroOverlayOpacity: 24,
  buttonText: 'Shop now',
  buttonShape: 'rounded',
  footerTagline: 'Good finds for the everyday.',
  footerNote: 'All rights reserved.',
  footerPhone: '',
  footerLocation: '',
  footerInstagram: '',
  footerFacebook: '',
  footerTikTok: '',
  footerWhatsApp: '',
  secondary: '#fff0ec',
  text: '#35272c',
  font: 'DM Sans',
  logoUrl: '',
  currency: 'GHS',
  locale: 'en-GH',
  catalogEyebrow: 'CURATED FOR YOUR EVERYDAY',
  catalogTitle: 'Shop the collection',
  catalogSubtitle: 'A few good things to make your day.',
  catalogBackground: '#c9dced',
  productCardBackground: '#ffffff',
  productCardRadius: 13,
  catalogColumns: 4,
  footerBackground: '#4b2d3a',
}

export const marketplaceThemePreset = {
  accent: '#c81e2b',
  background: '#f7f7f9',
  secondary: '#ffffff',
  text: '#111827',
  font: 'Plus Jakarta Sans',
  buttonText: 'Shop Now',
  buttonShape: 'rounded',
  catalogBackground: '#f3f4f6',
  productCardBackground: '#ffffff',
  productCardRadius: 12,
  catalogColumns: 4,
  footerBackground: '#ffffff',
}

const keyFor = (tenantId) => `storefront_config:${tenantId}`

export function getStorefrontConfig(tenantId) {
  if (!tenantId) return { ...defaultStorefrontConfig }
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(tenantId)) || '{}')
    return { ...defaultStorefrontConfig, ...saved }
  } catch {
    return { ...defaultStorefrontConfig }
  }
}

export function storefrontConfigForTenant(tenant) {
  const local = getStorefrontConfig(tenant?.id)
  if (!tenant) return local
  return {
    ...local,
    layout: tenant.storefront_layout || local.layout || 'editorial',
    accent: tenant.theme_accent_color || tenant.theme_primary_color || local.accent,
    background: tenant.theme_background_color || local.background,
    secondary: tenant.theme_secondary_color || local.secondary,
    text: tenant.theme_text_color || local.text,
    font: tenant.theme_font_family || local.font,
    logoUrl: Object.hasOwn(tenant, 'storefront_logo_url')
      ? (imageOf({ image_url: tenant.storefront_logo_url }) || (local.logoUrl?.startsWith('data:') ? local.logoUrl : ''))
      : local.logoUrl,
    currency: tenant.storefront_currency || local.currency,
    locale: tenant.storefront_locale || local.locale,
    announcement: tenant.storefront_announcement ?? local.announcement,
    heroEyebrow: tenant.storefront_hero_eyebrow ?? local.heroEyebrow,
    heroTitle: tenant.storefront_hero_title ?? local.heroTitle,
    heroEmphasis: tenant.storefront_hero_emphasis ?? local.heroEmphasis,
    heroDescription: tenant.storefront_hero_description ?? local.heroDescription,
    heroBackgroundTemplate: tenant.storefront_hero_background_template ?? local.heroBackgroundTemplate,
    // Uploaded data URLs stay browser-local; a backend URL takes precedence.
    heroBackgroundImage: Object.hasOwn(tenant, 'storefront_hero_background_image_url')
      ? (imageOf({ image_url: tenant.storefront_hero_background_image_url }) || (local.heroBackgroundImage?.startsWith('data:') ? local.heroBackgroundImage : ''))
      : local.heroBackgroundImage,
    heroOverlayColor: tenant.storefront_hero_overlay_color ?? local.heroOverlayColor,
    heroOverlayOpacity: tenant.storefront_hero_overlay_opacity ?? local.heroOverlayOpacity,
    buttonText: tenant.storefront_button_text ?? local.buttonText,
    buttonShape: tenant.storefront_button_shape ?? local.buttonShape,
    footerTagline: tenant.storefront_footer_tagline ?? local.footerTagline,
    footerNote: tenant.storefront_footer_note ?? local.footerNote,
    footerPhone: tenant.storefront_footer_phone ?? local.footerPhone,
    footerLocation: tenant.storefront_footer_location ?? local.footerLocation,
    footerInstagram: tenant.storefront_footer_instagram_url ?? local.footerInstagram,
    footerFacebook: tenant.storefront_footer_facebook_url ?? local.footerFacebook,
    footerTikTok: tenant.storefront_footer_tiktok_url ?? local.footerTikTok,
    footerWhatsApp: tenant.storefront_footer_whatsapp_url ?? local.footerWhatsApp,
    catalogEyebrow: tenant.storefront_catalog_eyebrow ?? local.catalogEyebrow,
    catalogTitle: tenant.storefront_catalog_title ?? local.catalogTitle,
    catalogSubtitle: tenant.storefront_catalog_subtitle ?? local.catalogSubtitle,
    catalogBackground: tenant.storefront_catalog_background_color || local.catalogBackground,
    productCardBackground: tenant.storefront_product_card_background_color || local.productCardBackground,
    productCardRadius: tenant.storefront_product_card_radius ?? local.productCardRadius,
    catalogColumns: tenant.storefront_catalog_columns ?? local.catalogColumns,
    footerBackground: tenant.storefront_footer_background_color || local.footerBackground,
  }
}

const apiBase = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
const toBackendMediaUrl = (url) => {
  if (!url || typeof url !== 'string' || url.startsWith('data:')) return null
  const trimmed = url.trim()
  if (!trimmed) return null
  if (apiBase && trimmed.startsWith(`${apiBase}/media/`)) return trimmed.slice(apiBase.length)
  return trimmed
}
const hexOr = (val, fallback) => (/^#[0-9A-Fa-f]{6}$/.test(String(val || '')) ? String(val) : fallback)
const strOrNull = (val, max) => {
  if (val == null) return null
  const s = String(val).trim()
  return s ? s.slice(0, max) : null
}

export function tenantThemePayload(config) {
  const layout = ['editorial', 'marketplace'].includes(config.layout) ? config.layout : 'editorial'
  const template = ['bloom', 'sunrise', 'botanical', 'coastal', 'lavender'].includes(config.heroBackgroundTemplate) ? config.heroBackgroundTemplate : 'bloom'
  const buttonShape = ['rounded', 'pill', 'square'].includes(config.buttonShape) ? config.buttonShape : 'rounded'
  const cols = [2, 3, 4, 5].includes(Number(config.catalogColumns)) ? Number(config.catalogColumns) : 4
  const currency = String(config.currency || '').trim().toUpperCase()
  const locale = String(config.locale || '').trim()
  const font = String(config.font || '').trim()

  return {
    storefront_layout: layout,
    storefront_logo_url: toBackendMediaUrl(config.logoUrl),
    theme_primary_color: hexOr(config.accent, defaultStorefrontConfig.accent),
    theme_secondary_color: hexOr(config.secondary, defaultStorefrontConfig.secondary),
    theme_accent_color: hexOr(config.accent, defaultStorefrontConfig.accent),
    theme_background_color: hexOr(config.background, defaultStorefrontConfig.background),
    theme_text_color: hexOr(config.text, defaultStorefrontConfig.text),
    theme_font_family: (font || defaultStorefrontConfig.font).slice(0, 40),
    storefront_currency: /^[A-Z]{3}$/.test(currency) ? currency : defaultStorefrontConfig.currency,
    storefront_locale: (locale.length >= 2 ? locale : defaultStorefrontConfig.locale).slice(0, 16),
    storefront_announcement: strOrNull(config.announcement, 120),
    storefront_hero_eyebrow: strOrNull(config.heroEyebrow, 48),
    storefront_hero_title: strOrNull(config.heroTitle, 60),
    storefront_hero_emphasis: strOrNull(config.heroEmphasis, 60),
    storefront_hero_description: strOrNull(config.heroDescription, 220),
    storefront_hero_background_template: template,
    storefront_hero_background_image_url: toBackendMediaUrl(config.heroBackgroundImage),
    storefront_hero_overlay_color: hexOr(config.heroOverlayColor, defaultStorefrontConfig.heroOverlayColor),
    storefront_hero_overlay_opacity: Math.min(90, Math.max(0, Math.round(Number(config.heroOverlayOpacity ?? 24)))),
    storefront_button_text: strOrNull(config.buttonText, 32),
    storefront_button_shape: buttonShape,
    storefront_footer_tagline: strOrNull(config.footerTagline, 90),
    storefront_footer_note: strOrNull(config.footerNote, 90),
    storefront_footer_phone: strOrNull(config.footerPhone, 32),
    storefront_footer_location: strOrNull(config.footerLocation, 160),
    storefront_footer_instagram_url: strOrNull(config.footerInstagram, 300),
    storefront_footer_facebook_url: strOrNull(config.footerFacebook, 300),
    storefront_footer_tiktok_url: strOrNull(config.footerTikTok, 300),
    storefront_footer_whatsapp_url: strOrNull(config.footerWhatsApp, 300),
    storefront_catalog_eyebrow: strOrNull(config.catalogEyebrow, 48),
    storefront_catalog_title: strOrNull(config.catalogTitle, 60),
    storefront_catalog_subtitle: strOrNull(config.catalogSubtitle, 120),
    storefront_catalog_background_color: hexOr(config.catalogBackground, defaultStorefrontConfig.catalogBackground),
    storefront_product_card_background_color: hexOr(config.productCardBackground, defaultStorefrontConfig.productCardBackground),
    storefront_product_card_radius: Math.min(28, Math.max(0, Math.round(Number(config.productCardRadius ?? 13)))),
    storefront_catalog_columns: cols,
    storefront_footer_background_color: hexOr(config.footerBackground, defaultStorefrontConfig.footerBackground),
  }
}

export function saveStorefrontConfig(tenantId, config) {
  if (!tenantId) throw new Error('Select a shop before saving its storefront appearance.')
  localStorage.setItem(keyFor(tenantId), JSON.stringify({ ...defaultStorefrontConfig, ...config }))
}
