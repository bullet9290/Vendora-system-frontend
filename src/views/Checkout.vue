<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Fields from '../components/Fields.vue'
import { cart as cartApi, discounts, payments } from '../api'
import { tokens } from '../api/client'
import { useAuth, useCart, useTenant, useToasts } from '../store'
import { money, label, clean, round, deliveryFields, saleTotal, receiptOf, PAY_METHODS } from '../utils'
import { currentStorefrontPath } from '../storefront'

const route = useRoute()
const router = useRouter()
const auth = useAuth()
const cart = useCart()
const tenant = useTenant()
const toasts = useToasts()
const shopPath = (suffix = '') => currentStorefrontPath(route, suffix)
const signedIntoStore = computed(() => auth.signedIn && (!tenant.storefront || tokens.tenantId === tenant.storefront.id))
const delivery = reactive(Object.fromEntries(deliveryFields.map((field) => [field.key, field.key === 'recipient_name' ? auth.name : ''])))
const form = reactive({ payment_method: 'mobile_money', provider: 'paystack', discount_code: '', notes: '' })
const saving = ref(0)
const discountMessage = ref('')
const discountBusy = ref(false)
const busy = ref(false)
const paying = ref(false)
const paymentError = ref('')
const placed = ref(null)
const onlinePayment = computed(() => form.payment_method !== 'cash')
const total = computed(() => round(Math.max(0, cart.subtotal - saving.value)))

onMounted(() => cart.load())

async function applyDiscount() {
  if (!form.discount_code.trim()) return
  discountBusy.value = true
  discountMessage.value = ''
  try {
    const result = await discounts.validate({ code: form.discount_code.trim(), channel: 'ecommerce', subtotal: round(cart.subtotal), items: cart.lines.map((line) => ({ product_id: line.product_id, line_total: round(line.price * line.quantity) })) })
    const valid = result?.valid ?? result?.is_valid ?? true
    saving.value = valid ? Math.min(Number(result?.discount_amount ?? result?.amount ?? 0), cart.subtotal) : 0
    discountMessage.value = !valid ? result?.message || 'This code cannot be used.' : saving.value ? `You save ${money(saving.value)}.` : 'Code accepted.'
  } catch (error) { discountMessage.value = error.message }
  finally { discountBusy.value = false }
}

async function startPayment(sale) {
  if (!sale?.id) throw new Error('The order was saved, but the backend did not return an order ID.')
  if (!auth.user?.email) throw new Error('Add an email address to your account before starting online payment.')
  paying.value = true
  try {
    const response = await payments.initiate({ sale_id: sale.id, provider: form.provider, customer_email: auth.user.email, idempotency_key: `${sale.id}:${form.provider}` })
    const payment = response?.data || response
    const checkoutUrl = payment?.authorization_url || payment?.checkout_url || payment?.payment_url || payment?.url
    let destination
    try { destination = new URL(checkoutUrl) } catch { throw new Error('The payment provider did not return a valid checkout link.') }
    if (destination.protocol !== 'https:') throw new Error('The payment provider returned an insecure checkout link.')
    window.location.assign(destination.href)
  } finally { paying.value = false }
}

async function placeOrder() {
  if (!signedIntoStore.value) {
    await router.push({ path: '/login', query: { next: route.fullPath, checkout: '1' } })
    return
  }
  if (!cart.lines.length) { await router.push(shopPath('/cart')); return }
  busy.value = true
  paymentError.value = ''
  try {
    const sale = await cartApi.checkout(auth.user.id, clean({ payment_method: form.payment_method, amount_paid: 0, discount_code: form.discount_code.trim(), notes: form.notes, delivery: clean(delivery) }))
    placed.value = sale || {}
    await cart.load()
    if (onlinePayment.value) {
      try { await startPayment(placed.value) }
      catch (error) { paymentError.value = error.message; toasts.push(error.message, 'error') }
    } else toasts.push('Order placed successfully.')
  } catch (error) { toasts.push(error.message, 'error') }
  finally { busy.value = false }
}
</script>

<template>
  <div class="checkout-page">
    <header class="checkout-header"><div><p class="checkout-eyebrow">ALMOST YOURS</p><h1>Complete your order</h1><p>Delivery and payment, all in one secure place.</p></div><router-link class="checkout-back" :to="shopPath('/cart')">← Back to basket</router-link></header>

    <div class="checkout-progress" aria-label="Checkout steps"><div class="checkout-step complete"><span>✓</span><strong>Basket</strong></div><i></i><div class="checkout-step current"><span>2</span><strong>Delivery & payment</strong></div><i></i><div class="checkout-step"><span>3</span><strong>Confirmation</strong></div></div>

    <section v-if="placed" class="checkout-success"><div class="checkout-success-mark">✓</div><p class="checkout-eyebrow">ORDER RECEIVED</p><h2>{{ paymentError ? 'Your order is saved; payment is pending.' : 'Thank you for your order.' }}</h2><p v-if="paymentError" class="checkout-payment-error">{{ paymentError }}</p><p v-if="receiptOf(placed)">Receipt number <strong>{{ receiptOf(placed) }}</strong></p><p v-if="saleTotal(placed) != null" class="checkout-success-total">Order total <strong>{{ money(saleTotal(placed)) }}</strong></p><button v-if="paymentError && placed.id" class="btn" type="button" :disabled="paying" @click="startPayment(placed)">{{ paying ? 'Opening payment…' : 'Retry secure payment' }}</button><router-link class="btn" :to="shopPath('/track')">Track your order</router-link></section>

    <div v-else-if="!cart.lines.length" class="checkout-empty"><h2>Your basket is empty</h2><p>Add a few items before checking out.</p><router-link class="btn" :to="shopPath('/products')">Browse products</router-link></div>

    <form v-else class="checkout-layout" @submit.prevent="placeOrder">
      <div class="checkout-form-column">
        <section class="checkout-card"><div class="checkout-card-heading"><span class="checkout-number">01</span><div><h2>Delivery address</h2><p>Where should we send your order?</p></div></div><Fields :fields="deliveryFields" :model="delivery" /></section>

        <section class="checkout-card"><div class="checkout-card-heading"><span class="checkout-number">02</span><div><h2>Payment method</h2><p>Choose how you’d like to pay.</p></div></div><div class="checkout-payment-options"><label v-for="method in PAY_METHODS" :key="method" class="checkout-payment-option" :class="{ selected: form.payment_method === method }"><input v-model="form.payment_method" type="radio" :value="method" /><span class="checkout-radio"></span><span><strong>{{ label(method) }}</strong><small>{{ method === 'cash' ? 'Pay when your order arrives' : method === 'mobile_money' ? 'Pay securely with mobile money' : method === 'card' ? 'Credit or debit card' : 'Pay from your bank account' }}</small></span><span class="checkout-payment-mark">{{ method === 'cash' ? 'CASH' : method === 'mobile_money' ? 'MoMo' : method === 'card' ? 'CARD' : 'BANK' }}</span></label></div>
          <label v-if="onlinePayment" class="checkout-provider">Payment provider<select v-model="form.provider"><option value="paystack">Paystack</option><option value="stripe">Stripe</option></select></label>
          <p class="checkout-payment-hint">{{ onlinePayment ? 'You’ll continue to your provider’s secure payment page after placing the order.' : 'Your cash order will be recorded as pending payment on delivery.' }}</p>
        </section>

        <section class="checkout-card checkout-notes-card"><label for="checkout-notes">Order note <span>Optional</span></label><textarea id="checkout-notes" v-model="form.notes" rows="3" maxlength="500" placeholder="Anything the shop should know about your delivery?"></textarea></section>
      </div>

      <aside class="checkout-summary-card"><div class="checkout-summary-title"><div><p class="checkout-eyebrow">ORDER SUMMARY</p><h2>Your items <span>{{ cart.count }}</span></h2></div><router-link :to="shopPath('/cart')">Edit</router-link></div>
        <div class="checkout-order-lines"><div v-for="line in cart.lines" :key="line.product_id" class="checkout-order-line"><span class="checkout-order-image"><img v-if="line.image" :src="line.image" :alt="line.name" /><span v-else>{{ line.name.slice(0, 1) }}</span><i>{{ line.quantity }}</i></span><span class="checkout-order-name">{{ line.name }}</span><strong>{{ money(line.price * line.quantity) }}</strong></div></div>
        <form class="checkout-discount" @submit.prevent="applyDiscount"><input v-model="form.discount_code" placeholder="Promo code" aria-label="Promo code" /><button type="submit" :disabled="discountBusy">{{ discountBusy ? 'Checking…' : 'Apply' }}</button></form><p v-if="discountMessage" class="checkout-discount-message">{{ discountMessage }}</p>
        <div class="checkout-totals"><div><span>Subtotal</span><strong>{{ money(cart.subtotal) }}</strong></div><div v-if="saving"><span>Discount</span><strong class="discount-value">−{{ money(saving) }}</strong></div><div><span>Delivery</span><span class="delivery-calculated">Calculated after address</span></div><div class="checkout-grand-total"><span>Total</span><strong>{{ money(total) }}</strong></div></div>
        <p v-if="!signedIntoStore" class="checkout-login-note">Sign in to place your order. Your basket is kept safe while you do.</p>
        <button class="checkout-place-order" type="submit" :disabled="busy || paying">{{ busy ? 'Placing your order…' : signedIntoStore ? `Place order · ${money(total)}` : 'Sign in to continue' }} <span aria-hidden="true">→</span></button>
        <p class="checkout-secure-note"><span>🔒</span> Your checkout is encrypted and secure.</p>
      </aside>
    </form>
  </div>
</template>

<style scoped>
.checkout-page{max-width:1190px;margin:0 auto;padding:clamp(1rem,3vw,2.5rem)}.checkout-header{display:flex;align-items:flex-end;justify-content:space-between;gap:1rem;margin-bottom:1.3rem}.checkout-header h1{margin:.2rem 0;color:#30272a;font:750 clamp(1.8rem,3vw,2.5rem)/1.05 var(--display);letter-spacing:-.04em}.checkout-header p:last-child{margin:.4rem 0 0;color:#83757a;font-size:.8rem}.checkout-eyebrow{margin:0;color:var(--store-rose,#bd4f69);font-size:.61rem;font-weight:800;letter-spacing:.14em}.checkout-back{padding:.65rem .85rem;border:1px solid #eadfe1;border-radius:9px;background:#fff;color:#774a57;font-size:.72rem;font-weight:700;text-decoration:none}.checkout-progress{display:flex;align-items:center;justify-content:center;gap:.8rem;margin:0 auto 1.5rem;padding:1rem;border:1px solid #efe5e7;border-radius:13px;background:#ffffffb8}.checkout-progress>i{width:min(15vw,7rem);height:1px;background:#e6dadd}.checkout-step{display:flex;align-items:center;gap:.5rem;color:#a69ba0;font-size:.67rem}.checkout-step>span{display:grid;width:1.65rem;height:1.65rem;place-items:center;border:1px solid #e3d7da;border-radius:50%;background:#fff;font-size:.68rem;font-weight:800}.checkout-step.complete,.checkout-step.current{color:#62414b}.checkout-step.complete>span{border-color:#d8ede0;background:#eaf6ee;color:#3d875c}.checkout-step.current>span{border-color:var(--store-rose,#bd4f69);background:var(--store-rose,#bd4f69);color:#fff}.checkout-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(19rem,23rem);align-items:start;gap:1.1rem}.checkout-form-column{display:grid;gap:1rem}.checkout-card,.checkout-summary-card,.checkout-success,.checkout-empty{border:1px solid #eadfe1;border-radius:15px;background:#fff;box-shadow:0 12px 32px rgba(74,43,52,.05)}.checkout-card{display:grid;gap:1rem;padding:1.15rem 1.25rem}.checkout-card-heading{display:flex;align-items:center;gap:.75rem}.checkout-number{display:grid;width:2rem;height:2rem;place-items:center;border-radius:9px;background:#fbf0f2;color:#a14a61;font-size:.65rem;font-weight:800}.checkout-card-heading h2{margin:0;color:#35272c;font:700 1.05rem var(--display)}.checkout-card-heading p{margin:.2rem 0 0;color:#90848a;font-size:.68rem}.checkout-payment-options{display:grid;gap:.55rem}.checkout-payment-option{display:flex;align-items:center;gap:.7rem;padding:.75rem;border:1px solid #eee5e7;border-radius:10px;background:#fff;cursor:pointer}.checkout-payment-option.selected{border-color:color-mix(in srgb,var(--store-rose,#bd4f69) 48%,white);background:#fff9fa;box-shadow:0 0 0 2px color-mix(in srgb,var(--store-rose,#bd4f69) 9%,transparent)}.checkout-payment-option input{position:absolute;width:1px;height:1px;opacity:0}.checkout-radio{display:grid;width:1rem;height:1rem;flex:none;place-items:center;border:1.5px solid #c9bcc0;border-radius:50%}.checkout-payment-option.selected .checkout-radio{border:4px solid var(--store-rose,#bd4f69)}.checkout-payment-option>span:nth-of-type(2){display:grid;gap:.18rem}.checkout-payment-option strong{color:#44343a;font-size:.72rem}.checkout-payment-option small{color:#91858a;font-size:.62rem}.checkout-payment-mark{margin-left:auto;padding:.35rem .45rem;border-radius:6px;background:#f6f1f2;color:#786b71;font-size:.52rem;font-weight:800;letter-spacing:.05em}.checkout-provider{display:grid;gap:.4rem;color:#65575d;font-size:.68rem;font-weight:700}.checkout-provider select{min-height:2.5rem;padding:.55rem .65rem;border:1px solid #e3d7da;border-radius:8px;background:#fff;color:#45343a;font:inherit}.checkout-payment-hint{margin:0;padding:.7rem .8rem;border-radius:8px;background:#f8f5f6;color:#766a70;font-size:.65rem;line-height:1.55}.checkout-notes-card label{display:flex;justify-content:space-between;color:#44343a;font-size:.72rem;font-weight:700}.checkout-notes-card label span{color:#a0969a;font-size:.62rem;font-weight:400}.checkout-notes-card textarea{padding:.7rem;border:1px solid #e5dadd;border-radius:9px;font:inherit;font-size:.7rem;resize:vertical}.checkout-summary-card{position:sticky;top:1rem;padding:1.1rem}.checkout-summary-title{display:flex;align-items:center;justify-content:space-between;gap:.7rem;padding-bottom:.8rem;border-bottom:1px solid #f0e8e9}.checkout-summary-title h2{display:flex;align-items:center;gap:.45rem;margin:.25rem 0 0;color:#35272c;font:700 1.05rem var(--display)}.checkout-summary-title h2 span{display:grid;min-width:1.35rem;height:1.35rem;place-items:center;padding:0 .2rem;border-radius:99px;background:#fbf0f2;color:#93465a;font:700 .6rem system-ui}.checkout-summary-title>a{color:var(--store-rose-dark,#95394f);font-size:.66rem;font-weight:700;text-decoration:none}.checkout-order-lines{display:grid;gap:.7rem;max-height:15rem;overflow:auto;padding:.85rem 0}.checkout-order-line{display:grid;grid-template-columns:2.7rem minmax(0,1fr) auto;align-items:center;gap:.55rem}.checkout-order-image{position:relative;display:grid;width:2.7rem;height:2.7rem;place-items:center;overflow:visible;border-radius:8px;background:#f8f0f0;color:#a74860;font-size:.9rem}.checkout-order-image img{width:100%;height:100%;border-radius:8px;object-fit:cover}.checkout-order-image i{position:absolute;top:-.35rem;right:-.35rem;display:grid;min-width:1.15rem;height:1.15rem;place-items:center;padding:0 .15rem;border:1px solid #fff;border-radius:99px;background:#716269;color:#fff;font-size:.52rem;font-style:normal}.checkout-order-name{overflow:hidden;color:#56474d;font-size:.66rem;text-overflow:ellipsis;white-space:nowrap}.checkout-order-line>strong{color:#44343a;font-size:.65rem;white-space:nowrap}.checkout-discount{display:flex;gap:.45rem;padding:.65rem 0;border-top:1px solid #f0e8e9}.checkout-discount input{width:100%;min-width:0;padding:.55rem .65rem;border:1px solid #e4d9dc;border-radius:8px;font:inherit;font-size:.66rem}.checkout-discount button{padding:0 .75rem;border:1px solid #e5cbd1;border-radius:8px;background:#fff8fa;color:#94485b;font:inherit;font-size:.65rem;font-weight:750;cursor:pointer}.checkout-discount button:disabled{opacity:.6}.checkout-discount-message{margin:-.3rem 0 .5rem;color:#6f625f;font-size:.62rem}.checkout-totals{display:grid;gap:.6rem;padding-top:.8rem;border-top:1px solid #f0e8e9}.checkout-totals>div{display:flex;justify-content:space-between;gap:.7rem;color:#776b71;font-size:.68rem}.checkout-totals strong{color:#46373d}.delivery-calculated{max-width:9rem;color:#9a8c91;font-size:.6rem;text-align:right}.checkout-totals .discount-value{color:#45815e}.checkout-totals .checkout-grand-total{align-items:center;margin-top:.2rem;padding-top:.75rem;border-top:1px dashed #e7dcde;color:#302329;font-size:.8rem}.checkout-grand-total strong{font:750 1.3rem var(--display)}.checkout-login-note{margin:.7rem 0 0;padding:.65rem .75rem;border-radius:8px;background:#fff3e5;color:#785d3d;font-size:.63rem;line-height:1.5}.checkout-place-order{display:flex;align-items:center;justify-content:center;gap:.8rem;width:100%;min-height:3rem;margin-top:.8rem;padding:.65rem 1rem;border:0;border-radius:9px;background:var(--store-rose,#bd4f69);box-shadow:0 8px 18px color-mix(in srgb,var(--store-rose,#bd4f69) 22%,transparent);color:#fff;font:750 .75rem system-ui;cursor:pointer;transition:transform .18s,filter .18s}.checkout-place-order:hover{transform:translateY(-1px);filter:brightness(.92)}.checkout-place-order:disabled{opacity:.65;cursor:wait}.checkout-secure-note{margin:.65rem 0 0;color:#93868b;font-size:.6rem;text-align:center}.checkout-secure-note span{margin-right:.2rem}.checkout-success,.checkout-empty{display:grid;justify-items:center;gap:.55rem;max-width:42rem;margin:2rem auto;padding:2rem;text-align:center}.checkout-success-mark{display:grid;width:3.2rem;height:3.2rem;place-items:center;border-radius:50%;background:#eaf6ee;color:#388557;font-size:1.5rem;font-weight:800}.checkout-success h2,.checkout-empty h2{margin:.2rem 0;color:#35272c;font:700 1.3rem var(--display)}.checkout-success>p,.checkout-empty p{margin:0;color:#7f7379;font-size:.75rem}.checkout-success-total{font-size:.85rem!important}.checkout-payment-error{color:#9e413f!important}.checkout-success .btn{margin:.25rem}.checkout-empty{min-height:15rem}
@media(max-width:850px){.checkout-layout{grid-template-columns:1fr}.checkout-summary-card{position:static}.checkout-order-lines{max-height:none}}@media(max-width:560px){.checkout-page{padding:1rem .7rem 5rem}.checkout-header{align-items:flex-start;flex-direction:column}.checkout-progress{justify-content:flex-start;gap:.45rem;padding:.7rem .5rem}.checkout-progress>i{width:5vw}.checkout-step{gap:.3rem;font-size:.55rem}.checkout-step>span{width:1.4rem;height:1.4rem}.checkout-card{padding:.9rem}.checkout-summary-card{padding:.9rem}}
</style>
