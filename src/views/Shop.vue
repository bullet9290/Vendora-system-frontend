<script setup>
import { computed, onMounted, ref } from 'vue'
import ProductTile from '../components/ProductTile.vue'
import MarketplaceShop from '../components/MarketplaceShop.vue'
import State from '../components/State.vue'
import Pager from '../components/Pager.vue'
import { products, categories } from '../api'
import { useCart, useToasts } from '../store'
import { useTenant } from '../store'
import { usePaged, rows, money, imageOf } from '../utils'
import { useRoute } from 'vue-router'
import { currentStorefrontPath } from '../storefront'
import { storefrontConfigForTenant } from '../storefrontConfig'

const route = useRoute()
const cart = useCart()
const tenant = useTenant()
const toasts = useToasts()
const shopPath = (suffix = '') => currentStorefrontPath(route, suffix)
// Resolve the theme from this route's storefront record, with only that tenant's
// browser-local upload as fallback. Never read appearance from the active admin shop.
const storefrontConfig = computed(() => storefrontConfigForTenant(tenant.storefront))
const heroTemplateClass = computed(() => `hero-template-${storefrontConfig.value.heroBackgroundTemplate || 'bloom'}`)
const heroImageStyle = computed(() => storefrontConfig.value.heroBackgroundImage ? { backgroundImage: `url("${storefrontConfig.value.heroBackgroundImage}")` } : {})
const heroOverlayStyle = computed(() => ({ backgroundColor: storefrontConfig.value.heroOverlayColor || '#fffaf8', opacity: Number(storefrontConfig.value.heroOverlayOpacity ?? 24) / 100 }))
const category = ref('')
const cats = ref([])
const list = usePaged(products.list, () => ({ category_id: category.value, is_active: true }), 24)
const categoryCards = computed(() => cats.value.map((item, index) => ({
  ...item,
  product: list.items.value.find((product) => product.category_id === item.id || product.category?.id === item.id),
  tone: `category-tone-${index % 6}`,
})))
const heroProducts = computed(() => list.items.value.filter((product) => imageOf(product)).slice(0, 7))
const promoProduct = computed(() => heroProducts.value[1])
const promoImage = computed(() => promoProduct.value && imageOf(promoProduct.value))
const add = (product) => toasts.run(() => cart.add(product.id), `${product.name} added to your basket`)

onMounted(async () => {
  try { cats.value = rows(await categories.list({ page_size: 100 })) } catch (e) { toasts.push(e.message, 'error') }
})
</script>

<template>
  <MarketplaceShop v-if="storefrontConfig.layout === 'marketplace'" />
  <div v-else class="shop-home">
    <section class="shop-hero" :class="heroTemplateClass">
      <div v-if="storefrontConfig.heroBackgroundImage" class="shop-hero-background-image" :style="heroImageStyle" aria-hidden="true"></div>
      <div v-if="storefrontConfig.heroBackgroundImage" class="shop-hero-image-overlay" :style="heroOverlayStyle" aria-hidden="true"></div>
      <div class="shop-hero-copy">
        <p class="shop-eyebrow"><span></span> {{ storefrontConfig.heroEyebrow }}</p>
        <h1>{{ storefrontConfig.heroTitle }}<br /><em>{{ storefrontConfig.heroEmphasis }}</em></h1>
        <p class="shop-hero-description">{{ storefrontConfig.heroDescription }}</p>
        <div class="shop-hero-actions">
          <a class="shop-cta" href="#catalog">{{ storefrontConfig.buttonText }} <span aria-hidden="true">→</span></a>
          <a class="shop-text-link" href="#categories">Explore collections</a>
        </div>
        <div class="shop-hero-note"><span class="note-check" aria-hidden="true">✓</span> An easy, lovely way to shop the essentials</div>
      </div>
      <div class="shop-hero-art" role="group" aria-label="Featured products from the shop">
        <span class="hero-art-circle hero-art-circle-one" aria-hidden="true"></span>
        <span class="hero-art-circle hero-art-circle-two" aria-hidden="true"></span>
        <span class="hero-art-flower flower-one" aria-hidden="true">✿</span>
        <span class="hero-art-flower flower-two" aria-hidden="true">✿</span>
        <span class="hero-art-spark spark-one" aria-hidden="true">✦</span>
        <div
          v-for="(product, index) in heroProducts"
          :key="product.id"
          class="hero-product-card"
          :class="`hero-product-card-${index + 1}`"
        >
          <router-link :to="shopPath(`/products/${product.id}`)" :aria-label="`Shop ${product.name}`">
            <img :src="imageOf(product)" alt="" decoding="async" fetchpriority="high" />
            <span class="hero-product-card-copy">
              <strong>{{ product.name }}</strong>
            </span>
          </router-link>
        </div>
      </div>
    </section>

    <section id="categories" class="shop-categories">
      <div class="shop-section-heading centered-heading">
      <p class="shop-eyebrow">FIND YOUR FAVOURITES</p>
      <h2>Shop by collection</h2>
      <span class="heading-flourish" aria-hidden="true"></span>
      <router-link class="shop-view-all" :to="shopPath('/categories')">View all collections <span aria-hidden="true">→</span></router-link>
      </div>
      <div v-if="categoryCards.length" class="category-rail">
      <router-link
          v-for="item in categoryCards"
          :key="item.id"
          class="category-card"
        :class="item.tone"
        :to="shopPath(`/categories/${item.id}`)"
        >
          <span class="category-image">
            <img v-if="imageOf(item) || imageOf(item.product)" :src="imageOf(item) || imageOf(item.product)" :alt="item.name" loading="lazy" />
            <span v-else class="category-placeholder" aria-hidden="true">{{ item.name?.slice(0, 1) }}</span>
          </span>
          <span class="category-name">{{ item.name }}</span>
          <span class="category-underline" aria-hidden="true"></span>
        </router-link>
      </div>
      <div v-else class="category-fallback">
        <span>Discover the full collection below</span>
        <a href="#catalog">Browse products <span aria-hidden="true">→</span></a>
      </div>
    </section>

    <section class="shop-promo">
      <div class="promo-copy">
        <p class="shop-eyebrow">A LITTLE INSPIRATION</p>
        <h2>Make room for<br /><em>the good stuff.</em></h2>
        <p>Browse the collection and find a few new favourites for your everyday.</p>
        <a class="promo-link" href="#catalog">Discover the shop <span aria-hidden="true">→</span></a>
      </div>
      <div class="promo-art" :class="{ 'has-promo-image': promoImage }">
        <img v-if="promoImage" :src="promoImage" :alt="promoProduct.name" loading="lazy" />
        <template v-else>
          <span class="promo-orb promo-orb-one" aria-hidden="true"></span>
          <span class="promo-orb promo-orb-two" aria-hidden="true"></span>
          <div class="promo-packaging" aria-hidden="true"><span>{{ promoProduct?.name?.slice(0, 2) || '♡' }}</span></div>
          <span class="promo-sparkle" aria-hidden="true">✿</span>
        </template>
        <div v-if="promoProduct" class="promo-caption">
          <span>IN THE SPOTLIGHT</span>
          <strong>{{ promoProduct.name }}</strong>
        </div>
      </div>
    </section>

    <section id="catalog" class="shop-catalog">
      <div class="catalog-heading">
        <div>
          <p class="shop-eyebrow">{{ storefrontConfig.catalogEyebrow }}</p>
          <h2>{{ category ? categoryCards.find((item) => item.id === category)?.name : storefrontConfig.catalogTitle }}</h2>
          <p class="catalog-subtitle">{{ storefrontConfig.catalogSubtitle }}</p>
        </div>
        <router-link class="shop-view-all catalog-view-all" :to="shopPath('/products')">View all products <span aria-hidden="true">→</span></router-link>
        <label class="catalog-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
          <input v-model="list.search.value" type="search" placeholder="Search products" aria-label="Search the shop" />
        </label>
      </div>
      <div class="catalog-filters">
        <button :class="{ active: !category }" @click="category = ''">Everything</button>
        <button v-for="item in cats" :key="item.id" :class="{ active: category === item.id }" @click="category = item.id">{{ item.name }}</button>
      </div>
      <State :loading="list.loading.value" :error="list.error.value" :empty="!list.items.value.length" empty-text="Nothing matches that search. Try another name or collection." @retry="list.load">
        <div class="shop-product-grid">
          <ProductTile v-for="product in list.items.value" :key="product.id" :product="product" action="Add to basket" detail-link @pick="add" />
        </div>
      </State>
      <Pager :list="list" />
    </section>

    <router-link v-if="cart.count" :to="shopPath('/cart')" class="mobile-bar shop-mobile-basket">View basket ({{ cart.count }}) <strong>{{ money(cart.subtotal) }}</strong></router-link>
  </div>
</template>
