<script setup>
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Fields from '../components/Fields.vue'
import { auth as api } from '../api'
import { useAuth, useTenant } from '../store'
import { storage } from '../api/client'
import { shopName } from '../utils'
import { storefrontConfigForTenant } from '../storefrontConfig'
import { storefrontPath } from '../storefront'

const route = useRoute()
const router = useRouter()
const auth = useAuth()
const tenant = useTenant()
const safeNext = (value) => typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : ''
const authNext = computed(() => safeNext(route.query.next) || safeNext(storage.read('counter_after_auth')))
const isStorefrontAuth = computed(() => {
  if (!tenant.storefront?.slug) return false
  const storeHome = storefrontPath(tenant.storefront.slug)
  return authNext.value === storeHome || authNext.value.startsWith(`${storeHome}/`)
})
const theme = computed(() => storefrontConfigForTenant(isStorefrontAuth.value ? tenant.storefront : null))
const authStyle = computed(() => ({ '--storefront-accent': theme.value.accent, '--storefront-bg': theme.value.background, '--storefront-secondary': theme.value.secondary, '--storefront-text': theme.value.text, '--storefront-font': theme.value.font }))
const brandName = computed(() => isStorefrontAuth.value ? tenant.storefront?.name : typeof route.query.workspace === 'string' ? route.query.workspace : tenant.active?.name || shopName)
const homePath = computed(() => isStorefrontAuth.value ? storefrontPath(tenant.storefront.slug) : '/')
const nextQuery = computed(() => authNext.value ? { next: authNext.value } : {})
const mode = route.meta.mode

const email = { key: 'email', label: 'Email', type: 'email', required: true, wide: true, autocomplete: 'email' }
const newPassword = (key, text) => ({ key, label: text, type: 'password', required: true, minlength: 8, wide: true, autocomplete: 'new-password', hint: 'At least 8 characters.' })
const config = {
  login: { title: 'Sign in', button: 'Sign in', fields: [email, { key: 'password', label: 'Password', type: 'password', required: true, wide: true, autocomplete: 'current-password' }] },
  register: { title: 'Create your account', button: 'Create account', fields: [{ key: 'first_name', label: 'First name', required: true }, { key: 'last_name', label: 'Last name', required: true }, email, newPassword('password', 'Password')] },
  forgot: { title: 'Reset your password', button: 'Send reset link', fields: [email] },
  reset: { title: 'Choose a new password', button: 'Save password', fields: [{ key: 'token', label: 'Reset code from your email', required: true, wide: true }, newPassword('new_password', 'New password')] },
  activate: { title: 'Activate your account', button: 'Activate', fields: [{ key: 'token', label: 'Activation code from your email', required: true, wide: true }] },
}[mode]
const pageIntro = {
  login: 'Sign in to pick up where you left off.',
  register: 'Create an account and find your new everyday favourites.',
  forgot: 'Enter your email and we’ll send you a link to reset your password.',
  reset: 'Choose a new password to secure your account.',
  activate: 'Enter the activation code from your email to finish setting up your account.',
}[mode]
const pageEyebrow = {
  login: 'WELCOME BACK',
  register: 'A GOOD PLACE TO BEGIN',
  forgot: 'ACCOUNT RECOVERY',
  reset: 'ACCOUNT RECOVERY',
  activate: 'ONE LAST STEP',
}[mode]

const model = reactive(Object.fromEntries(config.fields.map((f) => [f.key, f.key === 'token' ? route.query.token || '' : ''])))
const busy = ref(false)
const failure = ref('')
const errors = ref({})
const done = ref(typeof route.query.notice === 'string' ? route.query.notice : '')
const needsActivation = computed(() => /activat|verif|inactive/i.test(failure.value))
async function submit() {
  busy.value = true
  failure.value = done.value = ''
  errors.value = {}
  try {
    if (mode === 'login') {
      const next = safeNext(route.query.next) || safeNext(storage.read('counter_after_auth'))
      const isPlatformLogin = !next || next === '/create-shop' || next === '/system/super-admin'
      const requestedTenantId = tenant.storefront?.id || (!isPlatformLogin ? tenant.activeId : null)
      await auth.login({
        ...model,
        email: String(model.email || '').trim().toLowerCase(),
        tenant_id: requestedTenantId || null,
      })
      storage.write('counter_after_auth', null)
      router.push(auth.isSuperAdmin ? '/system/super-admin' : next || (auth.isStaff ? '/dashboard' : '/shop'))
    } else if (mode === 'register') {
      const next = safeNext(route.query.next)
      if (next) storage.write('counter_after_auth', next)
      await api.register({ ...model })
      router.push({ path: '/login', query: { ...(next ? { next } : {}), notice: 'Account created. Check your email to activate it, then sign in.' } })
    } else if (mode === 'forgot') {
      await api.requestReset(model.email)
      done.value = 'If that email has an account, a reset link is on its way.'
    } else if (mode === 'reset') {
      await api.confirmReset({ ...model })
      router.push({ path: '/login', query: { ...nextQuery.value, notice: 'Password changed. Sign in with your new password.' } })
    } else {
      await api.activate(model.token)
      const next = safeNext(route.query.next) || safeNext(storage.read('counter_after_auth'))
      router.push({ path: '/login', query: { ...(next ? { next } : {}), notice: 'Account activated. You can sign in now.' } })
    }
  } catch (e) {
    failure.value = e.message
    errors.value = e.fields || {}
  } finally {
    busy.value = false
  }
}
async function resend() {
  try {
    await api.resendActivation(model.email)
    failure.value = ''
    done.value = 'Activation email sent.'
  } catch (e) { failure.value = e.message }
}
</script>

<template>
  <div class="auth" :class="{ 'auth-tenant': isStorefrontAuth }" :style="authStyle">
    <div class="auth-layout">
      <aside class="auth-story">
        <router-link :to="homePath" class="auth-brand" :aria-label="`${brandName} home`">
          <img v-if="isStorefrontAuth && theme.logoUrl" class="auth-logo-image" :src="theme.logoUrl" alt="" /><span v-else class="auth-brand-mark" aria-hidden="true">C</span>
          <span>{{ brandName }}<small>EVERYDAY GOODS</small></span>
        </router-link>
        <div class="auth-story-copy">
          <p class="auth-story-eyebrow"><span aria-hidden="true"></span> {{ isStorefrontAuth ? theme.heroEyebrow : 'GOOD THINGS, FOUND HERE' }}</p>
          <h2 v-if="isStorefrontAuth">{{ theme.heroTitle }} <em>{{ theme.heroEmphasis }}</em></h2>
          <h2 v-else>Your everyday,<br /><em>beautifully found.</em></h2>
          <p>{{ isStorefrontAuth ? theme.heroDescription : 'Thoughtful picks for the little moments, daily rituals, and everything in between.' }}</p>
        </div>
        <div class="auth-art" aria-hidden="true">
          <span class="auth-art-orbit auth-art-orbit-one"></span>
          <span class="auth-art-orbit auth-art-orbit-two"></span>
          <span class="auth-art-flower">✿</span>
          <div class="auth-showcase-product">
            <img v-if="isStorefrontAuth && theme.logoUrl" class="auth-showcase-logo" :src="theme.logoUrl" alt="" /><span v-else class="auth-showcase-mark">C</span>
            <span class="auth-showcase-kicker">{{ isStorefrontAuth ? theme.catalogEyebrow : 'THE EVERYDAY EDIT' }}</span>
            <strong>{{ isStorefrontAuth ? theme.catalogTitle : 'A little something good.' }}</strong>
            <span class="auth-showcase-caption">{{ isStorefrontAuth ? theme.catalogSubtitle : 'Thoughtfully chosen for you' }}</span>
          </div>
          <div class="auth-showcase-note">
            <span class="auth-note-spark">✦</span>
            <span><strong>Find your new favourite</strong><small>Good things, all in one place.</small></span>
          </div>
        </div>
        <p class="auth-story-foot">{{ isStorefrontAuth ? theme.footerTagline : 'A thoughtful collection for everyday living.' }}</p>
      </aside>
      <section class="auth-main" aria-labelledby="auth-title">
        <form class="auth-card" @submit.prevent="submit">
          <router-link :to="homePath" class="auth-form-brand" :aria-label="`${brandName} home`">
            <img v-if="isStorefrontAuth && theme.logoUrl" class="auth-logo-image" :src="theme.logoUrl" alt="" /><span v-else class="auth-brand-mark" aria-hidden="true">C</span>
            <span>{{ brandName }}<small>EVERYDAY GOODS</small></span>
          </router-link>
          <div class="auth-heading">
            <p class="auth-eyebrow">{{ pageEyebrow }}</p>
            <h1 id="auth-title">{{ config.title }}</h1>
            <p>{{ pageIntro }}</p>
          </div>
          <p v-if="done" class="notice auth-message" role="status">{{ done }}</p>
          <Fields :fields="config.fields" :model="model" :errors="errors" />
          <p v-if="failure" class="alert auth-message" role="alert">{{ failure }}</p>
          <button v-if="needsActivation && model.email" type="button" class="auth-resend" @click="resend">Resend activation email</button>
          <button class="btn big auth-submit" :disabled="busy">{{ busy ? 'Working…' : config.button }}<span v-if="!busy" aria-hidden="true">→</span></button>
          <nav class="auth-links" aria-label="Account options">
            <template v-if="mode === 'login'">
              <router-link :to="{ path: '/forgot-password', query: nextQuery }">Forgot password?</router-link>
              <router-link :to="{ path: '/register', query: nextQuery }">Create an account</router-link>
              <router-link :to="{ path: '/activate', query: nextQuery }">Activate account</router-link>
            </template>
            <router-link v-else :to="{ path: '/login', query: nextQuery }">Back to sign in</router-link>
            <router-link v-if="mode === 'forgot'" :to="{ path: '/reset-password', query: nextQuery }">I already have a code</router-link>
            <router-link :to="homePath" class="auth-browse">{{ isStorefrontAuth ? 'Back to the shop' : 'Visit Counter home' }} ?</router-link>
          </nav>
        </form>
        <p class="auth-main-foot"><router-link :to="homePath">{{ isStorefrontAuth ? `Return to ${brandName}` : 'Return to the shop' }}</router-link></p>
      </section>
    </div>
  </div>
</template>
