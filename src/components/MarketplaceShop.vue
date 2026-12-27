<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import ProductTile from './ProductTile.vue'
import State from './State.vue'
import Pager from './Pager.vue'
import { products, categories, newsletter } from '../api'
import { useCart, useTenant, useToasts } from '../store'
import { usePaged, rows, money, imageOf, priceOf } from '../utils'
import { currentStorefrontPath } from '../storefront'
import { storefrontConfigForTenant } from '../storefrontConfig'

const route = useRoute()
const cart = useCart()
const tenant = useTenant()
const toasts = useToasts()
const shopPath = (suffix = '') => currentStorefrontPath(route, suffix)
const storefrontConfig = computed(() => storefrontConfigForTenant(tenant.storefront))

const category = ref('')
const cats = ref([])
const heroSlide = ref(0)
const newsletterEmail = ref('')
const subscribing = ref(false)
const list = usePaged(products.list, () => ({ category_id: category.value, is_active: true }), 24)

const heroImageStyle = computed(() => storefrontConfig.value.heroBackgroundImage
  ? { backgroundImage: `url("${storefrontConfig.value.heroBackgroundImage}")` }
  : {})
const heroOverlayStyle = computed(() => ({
  backgroundColor: storefrontConfig.value.heroOverlayColor || '#ffffff',
  opacity: Number(storefrontConfig.value.heroOverlayOpacity ?? 24) / 100,
}))

const featuredProducts = computed(() => list.items.value.filter((p) => imageOf(p)).slice(0, 4))
const visibleHeroProducts = computed(() => {
  if (!featuredProducts.value.length) return []
  const start = heroSlide.value % featuredProducts.value.length
  return [
    ...featuredProducts.value.slice(start),
    ...featuredProducts.value.slice(0, start),
  ].slice(0, 3)
})
const trendingProducts = computed(() => list.items.value.slice(0, 6))
const categoryCards = computed(() => cats.value.slice(0, 5).map((item) => ({
  ...item,
  product: list.items.value.find((p) => p.category_id === item.id || p.category?.id === item.id),
})))

const footerSocials = computed(() => [
  ['Instagram', storefrontConfig.value.footerInstagram],
  ['Facebook', storefrontConfig.value.footerFacebook],
  ['TikTok', storefrontConfig.value.footerTikTok],
  ['WhatsApp', storefrontConfig.value.footerWhatsApp],
].flatMap(([name, value]) => {
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) ? [{ name, url: url.href }] : []
  } catch { return [] }
}))

const add = (product) => toasts.run(() => cart.add(product.id), `${product.name} added to your basket`)
const nextSlide = () => { if (featuredProducts.value.length) heroSlide.value = (heroSlide.value + 1) % featuredProducts.value.length }
const prevSlide = () => { if (featuredProducts.value.length) heroSlide.value = (heroSlide.value - 1 + featuredProducts.value.length) % featuredProducts.value.length }
async function subscribeNewsletter() {
  const email = newsletterEmail.value.trim()
  if (!email || subscribing.value) return
  subscribing.value = true
  try {
    await newsletter.subscribe(email)
    toasts.push(`Subscribed ${email} to store updates.`)
    newsletterEmail.value = ''
  } catch (e) {
    toasts.push(e.message, 'error')
  } finally {
    subscribing.value = false
  }
}

onMounted(async () => {
  try { cats.value = rows(await categories.list({ page_size: 100 })) }
  catch (e) { toasts.push(e.message, 'error') }
})
</script>

<template>
  <div class="mp-home">
    <!-- Category Sub-Nav Bar -->
    <nav class="mp-catbar" aria-label="Quick categories">
      <div class="mp-catbar-inner">
        <button type="button" class="mp-catbar-item" :class="{ active: !category }" @click="category = ''">
          All Products
        </button>
        <button
          v-for="item in cats"
          :key="item.id"
          type="button"
          class="mp-catbar-item"
          :class="{ active: category === item.id }"
          @click="category = item.id"
        >
          {{ item.name }}
        </button>
        <a href="#catalog" class="mp-catbar-item">Deals</a>
        <div class="mp-catbar-right">
          <span class="mp-locale-pill">{{ storefrontConfig.currency }} · {{ storefrontConfig.locale }}</span>
        </div>
      </div>
    </nav>

    <!-- Split Hero Banner Card -->
    <section class="mp-hero">
      <div v-if="storefrontConfig.heroBackgroundImage" class="mp-hero-bg" :style="heroImageStyle" aria-hidden="true"></div>
      <div v-if="storefrontConfig.heroBackgroundImage" class="mp-hero-overlay" :style="heroOverlayStyle" aria-hidden="true"></div>
      <div class="mp-hero-copy">
        <p class="mp-eyebrow">{{ storefrontConfig.heroEyebrow }}</p>
        <h1>{{ storefrontConfig.heroTitle }}<br /><span>{{ storefrontConfig.heroEmphasis }}</span></h1>
        <p class="mp-hero-desc">{{ storefrontConfig.heroDescription }}</p>
        <div class="mp-hero-actions">
          <a class="mp-btn-primary" href="#catalog">{{ storefrontConfig.buttonText }} <span aria-hidden="true">→</span></a>
          <a class="mp-btn-secondary" href="#categories">Browse Collection</a>
        </div>
        <div class="mp-hero-badges">
          <span>✓ Authentic Products</span>
          <span>✓ Fast Dispatch</span>
          <span>✓ Secure Checkout</span>
        </div>
      </div>

      <div class="mp-hero-showcase">
        <div class="mp-hero-accent-shape" aria-hidden="true"></div>
        <span class="mp-new-badge">New<br />Arrivals</span>
        <div v-if="visibleHeroProducts.length" class="mp-hero-cards">
          <router-link
            v-for="(product, idx) in visibleHeroProducts"
            :key="product.id"
            :to="shopPath(`/products/${product.id}`)"
            class="mp-hero-card"
            :class="`mp-hero-card-${idx + 1}`"
          >
            <img :src="imageOf(product)" :alt="product.name" />
            <div class="mp-hero-card-meta">
              <strong>{{ product.name }}</strong>
              <span>{{ money(priceOf(product)) }}</span>
            </div>
          </router-link>
        </div>
        <div v-else class="mp-hero-placeholder">
          <span>✦</span>
          <p>Featured products appear here</p>
        </div>
        <div v-if="featuredProducts.length > 1" class="mp-hero-controls">
          <div class="mp-hero-dots">
            <button
              v-for="(_, idx) in featuredProducts"
              :key="idx"
              type="button"
              :class="{ active: heroSlide === idx }"
              :aria-label="`Slide ${idx + 1}`"
              @click="heroSlide = idx"
            ></button>
          </div>
          <div class="mp-hero-arrows">
            <button type="button" aria-label="Previous featured product" @click="prevSlide">‹</button>
            <button type="button" aria-label="Next featured product" @click="nextSlide">›</button>
          </div>
        </div>
      </div>
    </section>

    <!-- 5-Card Quick Category Strip -->
    <section v-if="categoryCards.length" id="categories" class="mp-cat-strip">
      <router-link
        v-for="item in categoryCards"
        :key="item.id"
        :to="shopPath(`/categories/${item.id}`)"
        class="mp-cat-card"
      >
        <span class="mp-cat-thumb">
          <img v-if="imageOf(item) || imageOf(item.product)" :src="imageOf(item) || imageOf(item.product)" :alt="item.name" loading="lazy" />
          <span v-else>{{ item.name?.slice(0, 1) }}</span>
        </span>
        <span class="mp-cat-info">
          <strong>{{ item.name }}</strong>
          <small>{{ item.description || 'Explore range' }}</small>
        </span>
        <span class="mp-cat-arrow" aria-hidden="true">→</span>
      </router-link>
    </section>

    <!-- Trending Products Row -->
    <section v-if="trendingProducts.length" class="mp-trending">
      <div class="mp-section-head">
        <h2>Trending Products</h2>
        <router-link :to="shopPath('/products')">View all</router-link>
      </div>
      <div class="mp-trending-grid">
        <article v-for="p in trendingProducts" :key="p.id" class="mp-trend-card">
          <router-link :to="shopPath(`/products/${p.id}`)" class="mp-trend-img">
            <img v-if="imageOf(p)" :src="imageOf(p)" :alt="p.name" loading="lazy" />
            <span v-else>{{ p.name?.slice(0, 2) }}</span>
          </router-link>
          <div class="mp-trend-body">
            <div class="mp-trend-title-row">
              <router-link :to="shopPath(`/products/${p.id}`)" class="mp-trend-name">{{ p.name }}</router-link>
              <router-link :to="shopPath(`/products/${p.id}`)" class="mp-trend-more" aria-label="View product">···</router-link>
            </div>
            <div class="mp-trend-foot">
              <strong>{{ money(priceOf(p)) }}</strong>
              <button type="button" class="mp-heart-add" @click="add(p)" aria-label="Add to basket">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7-4.4-9.2-8.4C1.2 9.1 2.7 5.5 6.2 5.5c2 0 3.3 1.1 3.8 2 .5-.9 1.8-2 3.8-2 3.5 0 5 3.6 3.4 6.6-2.2 4-9.2 8.4-9.2 8.4Z" /></svg>
                <span>+</span>
              </button>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- 4-Column Trust Pillars Bar -->
    <section class="mp-pillars" aria-label="Store guarantees">
      <div class="mp-pillar">
        <span class="mp-pillar-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M3 6h11v9H3zM14 9h4l3 3v3h-7V9z" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17.5" cy="17.5" r="1.8" /></svg>
        </span>
        <div><strong>Fast Shipping</strong><small>Reliable local &amp; regional dispatch</small></div>
      </div>
      <div class="mp-pillar">
        <span class="mp-pillar-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" /><path d="m9 12 2 2 4-4" /></svg>
        </span>
        <div><strong>Secure Payments</strong><small>100% safe &amp; encrypted checkout</small></div>
      </div>
      <div class="mp-pillar">
        <span class="mp-pillar-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7" /><path d="M4 4v4.7h4.7" /></svg>
        </span>
        <div><strong>Easy Returns</strong><small>Hassle-free support &amp; tracking</small></div>
      </div>
      <div class="mp-pillar">
        <span class="mp-pillar-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M4 13a8 8 0 0 1 16 0" /><rect x="3" y="13" width="3.5" height="6" rx="1.5" /><rect x="17.5" y="13" width="3.5" height="6" rx="1.5" /></svg>
        </span>
        <div><strong>Premium Support</strong><small>Dedicated customer assistance</small></div>
      </div>
    </section>

    <!-- Ideas / Collections Dark Overlay Cards -->
    <section v-if="categoryCards.length" class="mp-ideas">
      <div class="mp-section-head">
        <h2>Ideas for Your Next Upgrade</h2>
        <router-link :to="shopPath('/categories')">See more ideas</router-link>
      </div>
      <div class="mp-ideas-grid">
        <router-link
          v-for="item in categoryCards"
          :key="`idea-${item.id}`"
          :to="shopPath(`/categories/${item.id}`)"
          class="mp-idea-card"
        >
          <img v-if="imageOf(item) || imageOf(item.product)" :src="imageOf(item) || imageOf(item.product)" :alt="item.name" loading="lazy" />
          <div class="mp-idea-scrim">
            <div>
              <strong>{{ item.name }}</strong>
              <span>Explore collection</span>
            </div>
            <span class="mp-idea-circle" aria-hidden="true">›</span>
          </div>
        </router-link>
      </div>
    </section>

    <!-- Split Exclusive Deals + Newsletter Row -->
    <section class="mp-promo-row">
      <div class="mp-promo-banner">
        <div class="mp-promo-badge" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M20 12v8H4v-8M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z" /></svg>
        </div>
        <div>
          <h3>Exclusive Deals for You!</h3>
          <p>Save more on top-rated products handpicked just for you.</p>
          <a href="#catalog" class="mp-promo-btn">Shop Deals →</a>
        </div>
      </div>
      <form class="mp-newsletter-card" @submit.prevent="subscribeNewsletter">
        <div class="mp-newsletter-copy">
          <h3>Get the Latest Updates &amp; Deals</h3>
          <p>Join our updates list and never miss a new arrival.</p>
          <div class="mp-newsletter-form">
            <input v-model="newsletterEmail" type="email" required placeholder="Enter your email" aria-label="Email address" />
            <button type="submit" class="mp-btn-primary" :disabled="subscribing">{{ subscribing ? 'Subscribing…' : 'Subscribe' }}</button>
          </div>
        </div>
        <div class="mp-newsletter-art" aria-hidden="true">
          <span class="mp-env-card"></span>
          <span class="mp-env-flap"></span>
        </div>
      </form>
    </section>

    <!-- Full Catalog -->
    <section id="catalog" class="mp-catalog">
      <div class="mp-catalog-head">
        <div>
          <p class="mp-eyebrow">{{ storefrontConfig.catalogEyebrow }}</p>
          <h2>{{ category ? categoryCards.find((i) => i.id === category)?.name || storefrontConfig.catalogTitle : storefrontConfig.catalogTitle }}</h2>
          <p class="mp-catalog-sub">{{ storefrontConfig.catalogSubtitle }}</p>
        </div>
        <label class="mp-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
          <input v-model="list.search.value" type="search" placeholder="Search products..." aria-label="Search products" />
        </label>
      </div>
      <State :loading="list.loading.value" :error="list.error.value" :empty="!list.items.value.length" empty-text="Nothing matches that search. Try another name or collection." @retry="list.load">
        <div class="shop-product-grid">
          <ProductTile v-for="product in list.items.value" :key="product.id" :product="product" action="Add to basket" detail-link @pick="add" />
        </div>
      </State>
      <Pager :list="list" />
    </section>

    <!-- Bottom Trust & Social Strip -->
    <section class="mp-bottom-strip">
      <div class="mp-bottom-trust">
        <div><strong>✓ 100% Authentic</strong><small>Genuine products only</small></div>
        <div><strong>♥ Trusted Store</strong><small>Loved by customers</small></div>
        <div><strong>★ Top Rated</strong><small>Quality you can trust</small></div>
        <div><strong>◎ Fair Pricing</strong><small>Best value, always</small></div>
      </div>
      <div v-if="footerSocials.length" class="mp-bottom-socials">
        <span>Follow us</span>
        <div class="mp-social-pills">
          <a v-for="s in footerSocials" :key="s.name" :href="s.url" target="_blank" rel="noopener noreferrer">{{ s.name }}</a>
        </div>
      </div>
    </section>

    <router-link v-if="cart.count" :to="shopPath('/cart')" class="mobile-bar shop-mobile-basket">
      View basket ({{ cart.count }}) <strong>{{ money(cart.subtotal) }}</strong>
    </router-link>
  </div>
</template>

<style scoped>
.mp-home { max-width: 1260px; margin: 0 auto; padding: 0 clamp(.75rem, 2.5vw, 1.5rem) 2.5rem; display: grid; gap: 1.35rem; }
.mp-catbar { border-bottom: 1px solid #e5e7eb; padding: .45rem 0; overflow-x: auto; }
.mp-catbar-inner { display: flex; align-items: center; gap: .35rem; white-space: nowrap; }
.mp-catbar-item { padding: .45rem .8rem; border: 0; border-bottom: 2px solid transparent; background: transparent; color: #374151; font: 600 .78rem var(--storefront-font, inherit); cursor: pointer; text-decoration: none; transition: color .15s, border-color .15s; }
.mp-catbar-item:hover { color: var(--storefront-accent, #c81e2b); }
.mp-catbar-item.active { color: var(--storefront-accent, #c81e2b); border-bottom-color: var(--storefront-accent, #c81e2b); }
.mp-catbar-right { margin-left: auto; padding-left: 1rem; }
.mp-locale-pill { font-size: .72rem; color: #6b7280; font-weight: 600; }

.mp-hero { position: relative; overflow: hidden; display: grid; grid-template-columns: minmax(0, .95fr) minmax(0, 1.1fr); gap: 1.5rem; align-items: center; padding: clamp(1.5rem, 3.5vw, 2.6rem); border-radius: 18px; background: var(--storefront-secondary, #ffffff); border: 1px solid #e5e7eb; box-shadow: 0 10px 30px rgba(15, 23, 42, .05); }
.mp-hero-bg, .mp-hero-overlay { position: absolute; inset: 0; pointer-events: none; }
.mp-hero-bg { background-size: cover; background-position: center; }
.mp-hero-copy, .mp-hero-showcase { position: relative; z-index: 1; }
.mp-eyebrow { margin: 0 0 .4rem; color: var(--storefront-accent, #c81e2b); font-size: .76rem; font-weight: 700; }
.mp-hero-copy h1 { margin: 0; font-size: clamp(2.1rem, 4.2vw, 3.35rem); line-height: 1.04; font-weight: 800; letter-spacing: -.03em; color: var(--storefront-text, #111827); }
.mp-hero-copy h1 span { color: var(--storefront-accent, #c81e2b); }
.mp-hero-desc { margin: .85rem 0 1.25rem; max-width: 26rem; color: #4b5563; font-size: .9rem; line-height: 1.55; }
.mp-hero-actions { display: flex; flex-wrap: wrap; gap: .65rem; }
.mp-btn-primary { display: inline-flex; align-items: center; gap: .45rem; padding: .72rem 1.35rem; border-radius: var(--storefront-button-radius, 8px); background: var(--storefront-accent, #c81e2b); color: #fff; font-weight: 700; font-size: .82rem; text-decoration: none; border: 0; cursor: pointer; }
.mp-btn-secondary { display: inline-flex; align-items: center; padding: .72rem 1.25rem; border-radius: var(--storefront-button-radius, 8px); background: #fff; border: 1px solid #d1d5db; color: var(--storefront-text, #111827); font-weight: 700; font-size: .82rem; text-decoration: none; }
.mp-hero-badges { display: flex; flex-wrap: wrap; gap: 1rem; margin-top: 1.3rem; font-size: .72rem; color: #4b5563; font-weight: 600; }

.mp-hero-showcase { position: relative; min-height: 18.5rem; display: grid; place-items: center; padding: 1rem 0; }
.mp-hero-accent-shape { position: absolute; right: -1.5rem; top: -1.5rem; bottom: -1.5rem; width: 64%; border-radius: 36px 0 0 36px; background: var(--storefront-accent, #c81e2b); }
.mp-new-badge { position: absolute; top: .5rem; right: .5rem; z-index: 3; width: 4.2rem; height: 4.2rem; border-radius: 50%; background: #fff; color: #111827; display: grid; place-items: center; text-align: center; font-size: .68rem; font-weight: 800; line-height: 1.15; box-shadow: 0 10px 24px rgba(0,0,0,.15); }
.mp-hero-cards { position: relative; z-index: 2; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .7rem; width: 100%; align-items: end; }
.mp-hero-card { background: #fff; border-radius: 14px; padding: .55rem; text-decoration: none; color: inherit; box-shadow: 0 14px 30px rgba(15, 23, 42, .16); display: grid; gap: .4rem; transition: transform .2s; }
.mp-hero-card-2 { transform: translateY(-10px); }
.mp-hero-card:hover { transform: translateY(-6px); }
.mp-hero-card img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 10px; background: #f8fafc; }
.mp-hero-card-meta { display: grid; gap: .1rem; }
.mp-hero-card-meta strong { font-size: .72rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mp-hero-card-meta span { font-size: .7rem; font-weight: 700; color: var(--storefront-accent, #c81e2b); }
.mp-hero-placeholder { position: relative; z-index: 2; background: #fff; padding: 2rem; border-radius: 16px; text-align: center; color: #64748b; }
.mp-hero-controls { position: absolute; bottom: .2rem; right: .5rem; z-index: 3; display: flex; align-items: center; gap: .6rem; }
.mp-hero-dots { display: flex; gap: .3rem; }
.mp-hero-dots button { width: .45rem; height: .45rem; padding: 0; border-radius: 999px; border: 0; background: rgba(255,255,255,.55); cursor: pointer; }
.mp-hero-dots button.active { width: 1.1rem; background: #fff; }
.mp-hero-arrows { display: flex; gap: .3rem; }
.mp-hero-arrows button { width: 1.6rem; height: 1.6rem; border-radius: 50%; border: 0; background: #fff; color: #111827; font-weight: 800; cursor: pointer; box-shadow: 0 4px 10px rgba(0,0,0,.15); }

.mp-cat-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(11.5rem, 1fr)); gap: .75rem; }
.mp-cat-card { display: flex; align-items: center; gap: .65rem; padding: .7rem .85rem; border-radius: 14px; background: #fff; border: 1px solid #e5e7eb; text-decoration: none; color: inherit; box-shadow: 0 4px 14px rgba(15,23,42,.03); transition: border-color .15s, transform .15s; }
.mp-cat-card:hover { border-color: var(--storefront-accent, #c81e2b); transform: translateY(-2px); }
.mp-cat-thumb { width: 2.9rem; height: 2.9rem; border-radius: 10px; background: #f3f4f6; display: grid; place-items: center; overflow: hidden; flex-shrink: 0; font-weight: 800; color: var(--storefront-accent, #c81e2b); }
.mp-cat-thumb img { width: 100%; height: 100%; object-fit: cover; }
.mp-cat-info { min-width: 0; flex: 1; display: grid; }
.mp-cat-info strong { font-size: .8rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mp-cat-info small { font-size: .68rem; color: #6b7280; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mp-cat-arrow { width: 1.55rem; height: 1.55rem; border-radius: 50%; background: var(--storefront-accent, #c81e2b); color: #fff; display: grid; place-items: center; font-size: .75rem; flex-shrink: 0; }

.mp-section-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: .85rem; }
.mp-section-head h2 { margin: 0; font-size: 1.2rem; font-weight: 800; color: var(--storefront-text, #111827); }
.mp-section-head a { color: var(--storefront-accent, #c81e2b); font-size: .76rem; font-weight: 700; text-decoration: none; }

.mp-trending-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: .8rem; }
@media (max-width: 1024px) { .mp-trending-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 600px) { .mp-trending-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.mp-trend-card { background: var(--storefront-card-bg, #fff); border: 1px solid #e5e7eb; border-radius: var(--storefront-card-radius, 12px); overflow: hidden; display: flex; flex-direction: column; }
.mp-trend-img { aspect-ratio: 1; background: #f9fafb; display: grid; place-items: center; overflow: hidden; text-decoration: none; color: #94a3b8; font-weight: 800; padding: .4rem; }
.mp-trend-img img { width: 100%; height: 100%; object-fit: cover; border-radius: 8px; }
.mp-trend-body { padding: .65rem .75rem; display: grid; gap: .4rem; }
.mp-trend-title-row { display: flex; align-items: center; justify-content: space-between; gap: .3rem; }
.mp-trend-name { font-size: .76rem; font-weight: 700; color: var(--storefront-text, #111827); text-decoration: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mp-trend-more { color: #9ca3af; text-decoration: none; font-weight: 800; font-size: .75rem; }
.mp-trend-foot { display: flex; align-items: center; justify-content: space-between; }
.mp-trend-foot strong { font-size: .82rem; font-weight: 800; color: var(--storefront-text, #111827); }
.mp-heart-add { display: inline-flex; align-items: center; gap: .15rem; border: 0; background: transparent; color: var(--storefront-accent, #c81e2b); font-size: .72rem; font-weight: 800; cursor: pointer; padding: .15rem .3rem; border-radius: 6px; }
.mp-heart-add:hover { background: #fef2f2; }
.mp-heart-add svg { width: .9rem; height: .9rem; fill: currentColor; }

.mp-pillars { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: .85rem; padding: 1rem 1.25rem; border-radius: 14px; background: #fff; border: 1px solid #e5e7eb; }
.mp-pillar { display: flex; align-items: center; gap: .75rem; }
.mp-pillar-icon { width: 2.3rem; height: 2.3rem; color: var(--storefront-accent, #c81e2b); display: grid; place-items: center; flex-shrink: 0; }
.mp-pillar-icon svg { width: 1.5rem; height: 1.5rem; stroke: currentColor; fill: none; stroke-width: 1.7; }
.mp-pillar strong { display: block; font-size: .8rem; font-weight: 700; }
.mp-pillar small { font-size: .68rem; color: #6b7280; }

.mp-ideas-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: .8rem; }
@media (max-width: 960px) { .mp-ideas-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.mp-idea-card { position: relative; aspect-ratio: 4/4.3; border-radius: 14px; overflow: hidden; background: #1e293b; text-decoration: none; color: #fff; }
.mp-idea-card img { width: 100%; height: 100%; object-fit: cover; transition: transform .35s; }
.mp-idea-card:hover img { transform: scale(1.05); }
.mp-idea-scrim { position: absolute; inset: 0; background: linear-gradient(to top, rgba(15, 23, 42, .85), rgba(15, 23, 42, .08)); display: flex; align-items: flex-end; justify-content: space-between; gap: .4rem; padding: .85rem; }
.mp-idea-scrim strong { display: block; font-size: .84rem; font-weight: 700; }
.mp-idea-scrim span { font-size: .68rem; color: #e5e7eb; }
.mp-idea-circle { width: 1.5rem; height: 1.5rem; border-radius: 50%; background: #fff; color: #111827; display: grid; place-items: center; font-weight: 800; flex-shrink: 0; }

.mp-promo-row { display: grid; grid-template-columns: .95fr 1.35fr; gap: 1rem; }
.mp-promo-banner { display: flex; align-items: center; gap: 1rem; padding: 1.4rem; border-radius: 16px; background: var(--storefront-accent, #c81e2b); color: #fff; }
.mp-promo-badge { width: 3.4rem; height: 3.4rem; border-radius: 50%; background: #fff; color: var(--storefront-accent, #c81e2b); display: grid; place-items: center; flex-shrink: 0; }
.mp-promo-badge svg { width: 1.55rem; height: 1.55rem; stroke: currentColor; fill: none; stroke-width: 1.9; }
.mp-promo-banner h3, .mp-newsletter-copy h3 { margin: 0 0 .25rem; font-size: 1.12rem; font-weight: 800; }
.mp-promo-banner p { margin: 0 0 .85rem; font-size: .78rem; opacity: .92; }
.mp-promo-btn { display: inline-block; padding: .52rem 1.05rem; border-radius: 8px; background: #fff; color: var(--storefront-accent, #c81e2b); font-size: .76rem; font-weight: 800; text-decoration: none; }
.mp-newsletter-card { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.4rem; border-radius: 16px; background: #fff; border: 1px solid #e5e7eb; overflow: hidden; }
.mp-newsletter-copy { flex: 1; min-width: 0; }
.mp-newsletter-copy p { margin: 0 0 .85rem; font-size: .78rem; color: #6b7280; }
.mp-newsletter-form { display: flex; gap: .45rem; }
.mp-newsletter-form input { flex: 1; min-width: 0; padding: .6rem .85rem; border: 1px solid #d1d5db; border-radius: 8px; font: inherit; font-size: .8rem; }
.mp-newsletter-art { position: relative; width: 5.5rem; height: 4.2rem; flex-shrink: 0; background: var(--storefront-accent, #c81e2b); border-radius: 10px; display: grid; place-items: center; }
.mp-env-card { width: 3.4rem; height: 2.3rem; background: #fff; border-radius: 4px; transform: translateY(-8px) rotate(-6deg); box-shadow: 0 4px 10px rgba(0,0,0,.15); }
.mp-env-flap { position: absolute; inset: auto 0 0; height: 55%; background: color-mix(in srgb, var(--storefront-accent, #c81e2b) 82%, #000); border-radius: 0 0 10px 10px; }

.mp-catalog { padding: 1.4rem; border-radius: 18px; background: var(--storefront-catalog-bg, #f3f4f6); }
.mp-catalog-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 1rem; margin-bottom: 1.2rem; }
.mp-catalog-head h2 { margin: 0; font-size: 1.4rem; font-weight: 800; }
.mp-catalog-sub { margin: .25rem 0 0; font-size: .82rem; color: #6b7280; }
.mp-search { display: flex; align-items: center; gap: .45rem; padding: .5rem .85rem; border-radius: 999px; background: #fff; border: 1px solid #d1d5db; min-width: min(100%, 18rem); }
.mp-search svg { width: 1rem; height: 1rem; stroke: #6b7280; fill: none; stroke-width: 2; }
.mp-search input { border: 0; outline: none; width: 100%; font: inherit; font-size: .8rem; background: transparent; }

.mp-bottom-strip { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem 1.25rem; border-radius: 14px; background: #fff; border: 1px solid #e5e7eb; }
.mp-bottom-trust { display: flex; flex-wrap: wrap; gap: 1.5rem; }
.mp-bottom-trust strong { display: block; font-size: .74rem; color: #111827; }
.mp-bottom-trust small { font-size: .66rem; color: #6b7280; }
.mp-bottom-socials { display: flex; align-items: center; gap: .75rem; font-size: .74rem; font-weight: 700; color: #111827; }
.mp-social-pills { display: flex; gap: .4rem; }
.mp-social-pills a { padding: .3rem .65rem; border-radius: 999px; background: #f3f4f6; color: #111827; text-decoration: none; font-size: .7rem; font-weight: 600; }
.mp-social-pills a:hover { background: var(--storefront-accent, #c81e2b); color: #fff; }

@media (max-width: 860px) {
  .mp-hero { grid-template-columns: 1fr; }
  .mp-promo-row { grid-template-columns: 1fr; }
  .mp-newsletter-art { display: none; }
}
</style>
