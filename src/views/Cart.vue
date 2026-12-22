<script setup>
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useCart, useToasts } from '../store'
import { money } from '../utils'
import { currentStorefrontPath } from '../storefront'

const route = useRoute()
const cart = useCart()
const toasts = useToasts()
const shopPath = (suffix = '') => currentStorefrontPath(route, suffix)
const itemCount = computed(() => cart.count)
onMounted(() => cart.load())

const change = (line, quantity) => toasts.run(() => cart.set(line.product_id, quantity))
</script>

<template>
  <div class="basket-page">
    <header class="basket-heading"><div><p class="basket-eyebrow">YOUR SHOPPING BAG</p><h1>Your basket</h1><p>Review your picks before moving on to secure checkout.</p></div><router-link class="basket-continue" :to="shopPath()">Continue shopping <span aria-hidden="true">→</span></router-link></header>

    <div v-if="!cart.lines.length" class="basket-empty"><div class="basket-empty-icon" aria-hidden="true">♡</div><h2>Your basket is waiting</h2><p>Browse the shop and add something you love.</p><router-link class="btn" :to="shopPath()">Explore the shop</router-link></div>

    <div v-else class="basket-layout">
      <section class="basket-items-panel">
        <header class="basket-items-heading"><div><p class="basket-eyebrow">YOUR SELECTION</p><h2>Basket items</h2></div><span>{{ itemCount }} {{ itemCount === 1 ? 'item' : 'items' }}</span></header>
        <article v-for="line in cart.lines" :key="line.product_id" class="basket-item">
          <router-link class="basket-item-image" :to="shopPath(`/products/${line.product_id}`)"><img v-if="line.image" :src="line.image" :alt="line.name" /><span v-else>{{ line.name.slice(0, 1) }}</span></router-link>
          <div class="basket-item-info"><router-link :to="shopPath(`/products/${line.product_id}`)" class="basket-item-name">{{ line.name }}</router-link><small>{{ money(line.price) }} each</small><button class="basket-remove" type="button" @click="change(line, 0)">Remove</button></div>
          <div class="basket-quantity" aria-label="Item quantity"><button type="button" :aria-label="`Remove one ${line.name}`" @click="change(line, line.quantity - 1)">−</button><span>{{ line.quantity }}</span><button type="button" :aria-label="`Add one ${line.name}`" @click="change(line, line.quantity + 1)">+</button></div>
          <strong class="basket-line-total">{{ money(line.price * line.quantity) }}</strong>
        </article>
        <router-link class="basket-back-link" :to="shopPath('/products')">← Keep browsing products</router-link>
      </section>

      <aside class="basket-summary">
        <p class="basket-eyebrow">ORDER SUMMARY</p><h2>Your total</h2>
        <div class="basket-summary-row"><span>Subtotal · {{ itemCount }} {{ itemCount === 1 ? 'item' : 'items' }}</span><strong>{{ money(cart.subtotal) }}</strong></div>
        <div class="basket-summary-row"><span>Delivery</span><span class="basket-at-checkout">Calculated at checkout</span></div>
        <div class="basket-summary-total"><span>Estimated total</span><strong>{{ money(cart.subtotal) }}</strong></div>
        <router-link class="basket-checkout-btn" :to="shopPath('/checkout')">Proceed to checkout <span aria-hidden="true">→</span></router-link>
        <p class="basket-guest-note"><span aria-hidden="true">✓</span> You can shop as a guest. Sign in is only needed to continue to checkout.</p>
        <div class="basket-trust"><span>🔒 Secure checkout</span><span>✓ Shop protected</span></div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.basket-page{max-width:1180px;margin:0 auto;padding:clamp(1rem,3vw,2.5rem)}.basket-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:1rem;margin:0 0 1.5rem}.basket-heading h1{margin:.15rem 0;color:#30272a;font:750 clamp(1.8rem,3vw,2.55rem)/1.05 var(--display);letter-spacing:-.04em}.basket-heading p:last-child{margin:.45rem 0 0;color:#83757a;font-size:.82rem}.basket-eyebrow{margin:0;color:var(--store-rose,#bd4f69);font-size:.62rem;font-weight:800;letter-spacing:.14em}.basket-continue,.basket-back-link{color:var(--store-rose-dark,#95394f);font-size:.75rem;font-weight:700;text-decoration:none}.basket-continue{display:inline-flex;align-items:center;gap:.55rem;padding:.7rem .9rem;border:1px solid #eadadd;border-radius:10px;background:#fff;transition:all .18s}.basket-continue:hover{border-color:var(--store-rose,#bd4f69);transform:translateY(-1px)}.basket-layout{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(19rem,.7fr);align-items:start;gap:1.2rem}.basket-items-panel,.basket-summary{border:1px solid #eadfe1;border-radius:16px;background:#fff;box-shadow:0 12px 32px rgba(74,43,52,.06)}.basket-items-panel{padding:1.1rem 1.25rem}.basket-items-heading{display:flex;align-items:center;justify-content:space-between;padding-bottom:.85rem;border-bottom:1px solid #f0e8e9}.basket-items-heading h2,.basket-summary h2{margin:.25rem 0 0;color:#35272c;font:700 1.15rem var(--display)}.basket-items-heading>span{padding:.4rem .65rem;border-radius:99px;background:#fbf0f2;color:#8c485b;font-size:.67rem;font-weight:700}.basket-item{display:grid;grid-template-columns:5.2rem minmax(7rem,1fr) auto auto;align-items:center;gap:1rem;padding:1rem 0;border-bottom:1px solid #f1e9ea}.basket-item-image{display:grid;width:5.2rem;height:5.2rem;place-items:center;overflow:hidden;border-radius:11px;background:#fbf4f2;color:#a74860;font-size:1.5rem;text-decoration:none}.basket-item-image img{width:100%;height:100%;object-fit:cover}.basket-item-info{display:flex;min-width:0;flex-direction:column;align-items:flex-start;gap:.3rem}.basket-item-name{overflow:hidden;max-width:100%;color:#35272c;font-size:.82rem;font-weight:700;text-overflow:ellipsis;text-decoration:none;white-space:nowrap}.basket-item-info small{color:#92858a;font-size:.68rem}.basket-remove{padding:0;border:0;background:none;color:#a24a61;font:inherit;font-size:.66rem;cursor:pointer}.basket-quantity{display:inline-flex;align-items:center;gap:.2rem;padding:.15rem;border:1px solid #eadfe1;border-radius:9px}.basket-quantity button{width:1.8rem;height:1.8rem;border:0;border-radius:7px;background:#fbf3f4;color:#804254;font-size:1rem;cursor:pointer}.basket-quantity button:hover{background:#f2e1e5}.basket-quantity span{min-width:1.6rem;text-align:center;font-size:.75rem;font-weight:700}.basket-line-total{min-width:4.5rem;color:#33262b;font-size:.82rem;text-align:right;white-space:nowrap}.basket-back-link{display:inline-flex;margin-top:1rem}.basket-summary{position:sticky;top:1rem;padding:1.2rem}.basket-summary h2{margin-bottom:.85rem;font-size:1.35rem}.basket-summary-row,.basket-summary-total{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;padding:.65rem 0;color:#766b70;font-size:.74rem}.basket-summary-row strong{color:#45343a;font-size:.76rem}.basket-at-checkout{max-width:8rem;color:#9a8c91;font-size:.66rem;text-align:right}.basket-summary-total{margin-top:.4rem;padding:1rem 0;border-top:1px solid #eee5e7;color:#302329;font-size:.83rem}.basket-summary-total strong{font:750 1.3rem var(--display)}.basket-checkout-btn{display:flex;align-items:center;justify-content:center;gap:.8rem;width:100%;min-height:3.1rem;margin-top:.5rem;padding:.7rem 1rem;border-radius:10px;background:var(--store-rose,#bd4f69);box-shadow:0 9px 20px color-mix(in srgb,var(--store-rose,#bd4f69) 22%,transparent);color:#fff;font-size:.78rem;font-weight:750;text-decoration:none;transition:transform .18s,filter .18s}.basket-checkout-btn:hover{transform:translateY(-2px);filter:brightness(.92)}.basket-guest-note{display:flex;gap:.45rem;margin:.8rem 0 0;color:#7e7277;font-size:.65rem;line-height:1.5}.basket-guest-note>span{color:#37885d;font-weight:800}.basket-trust{display:flex;justify-content:space-between;gap:.5rem;margin-top:.9rem;padding-top:.75rem;border-top:1px solid #f0e8e9;color:#92858a;font-size:.6rem}.basket-empty{display:grid;justify-items:center;gap:.5rem;min-height:18rem;padding:2.5rem 1rem;border:1px dashed #e4cfd4;border-radius:18px;background:#fff;text-align:center}.basket-empty-icon{display:grid;width:3.5rem;height:3.5rem;place-items:center;border-radius:50%;background:#fbecf0;color:#b34b66;font-size:1.8rem}.basket-empty h2{margin:.5rem 0 0;font:700 1.25rem var(--display)}.basket-empty p{margin:0 0 .8rem;color:#82747a;font-size:.8rem}
@media(max-width:800px){.basket-layout{grid-template-columns:1fr}.basket-summary{position:static}}@media(max-width:560px){.basket-page{padding:1rem .7rem 5rem}.basket-heading{align-items:flex-start;flex-direction:column}.basket-continue{padding:.55rem .7rem}.basket-items-panel{padding:.8rem}.basket-item{grid-template-columns:3.8rem minmax(0,1fr) auto;gap:.65rem}.basket-item-image{width:3.8rem;height:3.8rem}.basket-quantity{grid-column:2;grid-row:2;justify-self:start}.basket-line-total{grid-column:3;grid-row:1}.basket-item-info{grid-column:2;grid-row:1}.basket-back-link{margin-top:.8rem}}
</style>
