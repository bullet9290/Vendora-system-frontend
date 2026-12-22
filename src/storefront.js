export const storefrontPath = (slug, suffix = '') =>
  slug ? `/s/${encodeURIComponent(slug)}${suffix}` : '/'

export const currentStorefrontPath = (route, suffix = '') =>
  storefrontPath(route.params.storeSlug, suffix)
