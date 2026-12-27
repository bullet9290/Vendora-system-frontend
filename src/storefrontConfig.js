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

export function tenantThemePayload(config) {
  return {
    storefront_layout: config.layout || 'editorial',
    storefront_logo_url: config.logoUrl?.startsWith('data:') ? null : (config.logoUrl || null),
    theme_primary_color: config.accent,
    theme_secondary_color: config.secondary,
    theme_accent_color: config.accent,
    theme_background_color: config.background,
    theme_text_color: config.text,
    theme_font_family: config.font,
    storefront_currency: config.currency,
    storefront_locale: config.locale,
    storefront_announcement: config.announcement,
    storefront_hero_eyebrow: config.heroEyebrow,
    storefront_hero_title: config.heroTitle,
    storefront_hero_emphasis: config.heroEmphasis,
    storefront_hero_description: config.heroDescription,
    storefront_hero_background_template: config.heroBackgroundTemplate,
    storefront_hero_background_image_url: config.heroBackgroundImage?.startsWith('data:') ? null : (config.heroBackgroundImage || null),
    storefront_hero_overlay_color: config.heroOverlayColor,
    storefront_hero_overlay_opacity: Number(config.heroOverlayOpacity),
    storefront_button_text: config.buttonText,
    storefront_button_shape: config.buttonShape,
    storefront_footer_tagline: config.footerTagline,
    storefront_footer_note: config.footerNote,
    storefront_footer_phone: config.footerPhone || null,
    storefront_footer_location: config.footerLocation || null,
    storefront_footer_instagram_url: config.footerInstagram || null,
    storefront_footer_facebook_url: config.footerFacebook || null,
    storefront_footer_tiktok_url: config.footerTikTok || null,
    storefront_footer_whatsapp_url: config.footerWhatsApp || null,
    storefront_catalog_eyebrow: config.catalogEyebrow,
    storefront_catalog_title: config.catalogTitle,
    storefront_catalog_subtitle: config.catalogSubtitle,
    storefront_catalog_background_color: config.catalogBackground,
    storefront_product_card_background_color: config.productCardBackground,
    storefront_product_card_radius: Number(config.productCardRadius),
    storefront_catalog_columns: Number(config.catalogColumns),
    storefront_footer_background_color: config.footerBackground,
  }
}

export function saveStorefrontConfig(tenantId, config) {
  if (!tenantId) throw new Error('Select a shop before saving its storefront appearance.')
  localStorage.setItem(keyFor(tenantId), JSON.stringify({ ...defaultStorefrontConfig, ...config }))
}
