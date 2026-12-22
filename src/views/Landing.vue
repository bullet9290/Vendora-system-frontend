<script setup>
import { ref } from 'vue'

const menuOpen = ref(false)
</script>

<template>
  <div class="platform">
    <header class="platform-header">
      <router-link to="/" class="platform-brand" aria-label="Counter home">
        <span class="platform-mark">C</span><span>counter<small>SELL BEAUTIFULLY</small></span>
      </router-link>
      <button class="platform-menu" type="button" :aria-expanded="menuOpen" aria-label="Toggle navigation" @click="menuOpen = !menuOpen">☰</button>
      <nav class="platform-nav" :class="{ open: menuOpen }">
        <a href="#features" @click="menuOpen = false">Features</a>
        <a href="#how-it-works" @click="menuOpen = false">How it works</a>
        <router-link class="platform-signin" to="/login">Sign in</router-link>
        <router-link class="platform-nav-cta" to="/create-shop">Request a shop <span aria-hidden="true">→</span></router-link>
      </nav>
    </header>

    <main>
      <section class="platform-hero">
        <div class="platform-hero-copy">
          <p class="platform-eyebrow"><span></span> YOUR BUSINESS, YOUR STORE</p>
          <h1>Good things deserve<br /><em>a great shop.</em></h1>
          <p class="platform-hero-description">Bring your products, orders and customers together. Request an online shop and share one simple link with the world after approval.</p>
          <div class="platform-actions">
            <router-link class="platform-primary" to="/create-shop">Request a shop <span aria-hidden="true">→</span></router-link>
            <router-link class="platform-secondary" to="/login">Sign in to your shop</router-link>
          </div>
          <div class="platform-proof"><span aria-hidden="true">✦</span> A beautiful storefront, ready for your business.</div>
        </div>
        <div class="platform-hero-art" aria-label="Preview of a personalized online shop">
          <span class="platform-orbit orbit-one"></span><span class="platform-orbit orbit-two"></span>
          <div class="platform-preview">
            <div class="preview-top"><span class="preview-dot"></span><span>YOUR BRAND</span><span class="preview-menu">•••</span></div>
            <div class="preview-image"><span class="preview-sun"></span><span class="preview-vase"></span><span class="preview-tag">YOUR SHOP<br /><strong>YOUR STYLE</strong></span></div>
            <div class="preview-bottom"><span><strong>Products to checkout</strong><small>Online shop and point of sale</small></span><span class="preview-arrow">↗</span></div>
          </div>
          <div class="platform-float-card float-link"><span class="float-icon">↗</span><span><small>YOUR SHOP LINK</small><strong>counter.shop/your-store</strong></span></div>
          <div class="platform-float-card float-orders"><span class="orders-icon">✓</span><span><small>READY TO GROW</small><strong>Products to checkout</strong></span></div>
          <span class="platform-art-flower" aria-hidden="true">✿</span>
        </div>
      </section>

      <section id="features" class="platform-features">
        <div class="platform-section-heading"><p class="platform-eyebrow">EVERYTHING IN ONE PLACE</p><h2>Less juggling. More growing.</h2><p>Tools that help you run your shop with confidence, from your first product to your next big order.</p></div>
        <div class="platform-feature-grid">
          <article class="platform-feature"><span class="feature-icon feature-rose">▧</span><h3>Your own online shop</h3><p>Share a memorable shop link with your customers. Your storefront and catalog belong to your business.</p></article>
          <article class="platform-feature"><span class="feature-icon feature-peach">✦</span><h3>Products, organized</h3><p>Keep products, collections and stock together, so your online catalog stays in step with your business.</p></article>
          <article class="platform-feature"><span class="feature-icon feature-green">↗</span><h3>Orders made clearer</h3><p>See sales and customer orders in one workspace, and keep an eye on how your shop is doing.</p></article>
        </div>
      </section>

      <section id="how-it-works" class="platform-steps">
        <div class="steps-copy"><p class="platform-eyebrow">A SIMPLE WAY TO GET STARTED</p><h2>Your shop is just a few steps away.</h2><p>Send a request and an administrator will review it, create your workspace and assign you as owner.</p><router-link class="platform-primary" to="/create-shop">Request a shop <span aria-hidden="true">→</span></router-link></div>
        <ol class="steps-list"><li><span>01</span><div><strong>Request your workspace</strong><small>Tell us your preferred shop name and link.</small></div></li><li><span>02</span><div><strong>Add your products</strong><small>Build a catalog that feels like your business.</small></div></li><li><span>03</span><div><strong>Share your shop</strong><small>Send your unique link to customers and start selling.</small></div></li></ol>
      </section>
    </main>

    <footer class="platform-footer"><router-link to="/" class="platform-brand"><span class="platform-mark">C</span><span>counter<small>SELL BEAUTIFULLY</small></span></router-link><span>Made for the people building something of their own.</span><router-link to="/create-shop">Request a shop <span aria-hidden="true">→</span></router-link></footer>
  </div>
</template>

<style scoped>
.platform { --ink:#33262c; --muted:#796b70; --rose:#b74e68; --line:#f0e2e2; min-height:100vh; overflow:hidden; background:#fffaf8; color:var(--ink); }
.platform-header { position:relative; z-index:5; display:flex; align-items:center; justify-content:space-between; width:min(76rem,calc(100% - 3rem)); min-height:5.1rem; margin:auto; border-bottom:1px solid rgba(231,214,214,.7); }
.platform-brand { display:inline-flex; align-items:center; gap:.65rem; color:var(--ink); font:750 1.15rem/1 var(--display); text-decoration:none; letter-spacing:-.04em; }
.platform-brand small { display:block; margin-top:.28rem; color:#a18c91; font:700 .48rem/1 'Figtree',sans-serif; letter-spacing:.18em; }
.platform-mark { display:grid; place-items:center; width:2.35rem; height:2.35rem; border:1px solid #e6bac4; border-radius:50%; background:linear-gradient(145deg,#fff,#f8e4e6); color:var(--rose); font:700 1.25rem var(--display); box-shadow:inset 0 1px #fff,0 5px 15px #99495b14; }
.platform-nav { display:flex; align-items:center; gap:1.75rem; }.platform-nav a,.platform-footer>a:last-child { color:#66575c; font-size:.75rem; font-weight:650; text-decoration:none; transition:color .18s ease; }.platform-nav a:hover,.platform-footer>a:last-child:hover { color:var(--rose); }
.platform-nav .platform-nav-cta { padding:.68rem .95rem; border:1px solid var(--rose); border-radius:10px; background:var(--rose); box-shadow:0 6px 15px #a03f581f; color:white; }.platform-nav .platform-nav-cta:hover { background:#963c54; color:white; }.platform-menu { display:none; border:0; background:transparent; color:var(--ink); font-size:1.3rem; }
.platform-hero { position:relative; display:grid; grid-template-columns:1fr 1fr; align-items:center; gap:2.3rem; width:min(76rem,calc(100% - 3rem)); min-height:37rem; margin:auto; padding:2.4rem 0 3rem; }.platform-hero::before { position:absolute; z-index:0; top:-11rem; right:-20rem; width:42rem; height:42rem; border:1px solid #deb2bc3b; border-radius:50%; content:''; pointer-events:none; }
.platform-hero-copy { position:relative; z-index:1; max-width:35rem; padding:1rem 0; }.platform-eyebrow { margin:0 0 .85rem; color:#a5455d; font-size:.62rem; font-weight:800; letter-spacing:.17em; }.platform-eyebrow span { display:inline-block; width:.42rem; height:.42rem; margin-right:.4rem; border-radius:50%; background:#c55a72; box-shadow:0 0 0 4px #c55a721a; }
.platform-hero h1 { margin:0; color:#33252b; font:750 clamp(2.8rem,5.5vw,4.7rem)/.99 var(--display); letter-spacing:-.065em; }.platform-hero h1 em { color:var(--rose); font-style:normal; }.platform-hero-description { max-width:30rem; margin:1.35rem 0 0; color:var(--muted); font-size:.92rem; line-height:1.8; }
.platform-actions { display:flex; align-items:center; gap:1.3rem; margin-top:1.65rem; }.platform-primary { display:inline-flex; align-items:center; justify-content:center; gap:1.2rem; min-height:3rem; padding:.75rem 1.1rem; border:1px solid var(--rose); border-radius:10px; background:var(--rose); box-shadow:0 10px 24px #a2435d2e; color:#fff; font-size:.78rem; font-weight:750; text-decoration:none; transition:transform .18s ease,background .18s ease,box-shadow .18s ease; }.platform-primary:hover { transform:translateY(-2px); background:#963c54; box-shadow:0 14px 28px #a2435d3d; }.platform-secondary { color:#76676c; font-size:.75rem; font-weight:700; text-decoration:none; }.platform-secondary:hover { color:var(--rose); }.platform-proof { margin-top:1.5rem; color:#89797e; font-size:.67rem; }.platform-proof span { margin-right:.3rem; color:#bd7081; }
.platform-hero-art { position:relative; min-height:30rem; }.platform-orbit { position:absolute; display:block; border:1px solid #dfbac177; border-radius:50%; animation:platform-drift 9s ease-in-out infinite alternate; }.orbit-one { top:1.5rem; right:6%; width:25rem; height:25rem; }.orbit-two { top:4rem; right:15%; width:19rem; height:19rem; animation-delay:-2.5s; }
.platform-preview { position:absolute; top:4.7rem; left:12%; width:min(25rem,83%); overflow:hidden; border:1px solid #fffffff2; border-radius:20px; background:#ffffffc2; box-shadow:0 28px 70px #61364026,inset 0 1px #fff; backdrop-filter:blur(20px) saturate(145%); transform:rotate(-3deg); animation:platform-float 6s ease-in-out infinite alternate; }.preview-top { display:flex; align-items:center; gap:.55rem; height:2.7rem; padding:0 .9rem; color:#89797e; font-size:.5rem; font-weight:800; letter-spacing:.15em; }.preview-dot { width:.4rem; height:.4rem; border-radius:50%; background:#bc5b72; box-shadow:0 0 0 4px #fae7e9; }.preview-menu { margin-left:auto; letter-spacing:.12em; }
.preview-image { position:relative; display:grid; place-items:center; height:15rem; overflow:hidden; background:radial-gradient(ellipse at 75% 30%,#fff5ed 0,transparent 35%),linear-gradient(135deg,#f9e3df,#f3d9d3 50%,#edd0ca); }.preview-image::after { position:absolute; right:-2rem; bottom:-5rem; width:23rem; height:11rem; border-radius:50%; background:#ae645f1f; content:''; transform:rotate(-14deg); }.preview-sun { position:absolute; top:1.6rem; right:2.2rem; width:5rem; height:5rem; border-radius:50%; background:#fffbe7a6; box-shadow:0 0 30px #fff7d874; }.preview-vase { position:absolute; z-index:1; bottom:1.2rem; left:43%; width:4.2rem; height:8rem; border-radius:34% 34% 24% 24% / 19% 19% 16% 16%; background:linear-gradient(90deg,#d9a89a,#f3c9b9 48%,#d89f90); box-shadow:inset 8px 0 12px #ffffff66,0 12px 25px #72464124; transform:rotate(5deg); }.preview-vase::before { position:absolute; top:-.55rem; left:1.45rem; width:1.35rem; height:1rem; border-radius:20%; background:#d49c8f; content:''; }.preview-vase::after { position:absolute; top:-4.6rem; left:1.9rem; width:1px; height:4.5rem; background:#69816a; box-shadow:-1.3rem 1.5rem 0 -.5px #69816a,1.3rem 1rem 0 -.5px #69816a; transform:rotate(-6deg); }
.preview-tag { position:absolute; z-index:2; bottom:1.2rem; left:1.1rem; padding:.65rem .8rem; border:1px solid #ffffffcc; border-radius:10px; background:#ffffffa6; color:#987a7a; font-size:.46rem; font-weight:750; letter-spacing:.14em; line-height:1.65; backdrop-filter:blur(10px); }.preview-tag strong { color:#563e42; font-size:.7rem; }.preview-bottom { display:flex; align-items:center; justify-content:space-between; padding:1rem 1.1rem 1.1rem; }.preview-bottom strong,.preview-bottom small { display:block; }.preview-bottom strong { color:#4d3d42; font:650 .83rem var(--display); }.preview-bottom small { margin-top:.3rem; color:#89797e; font-size:.57rem; }.preview-arrow { display:grid; place-items:center; width:2.3rem; height:2.3rem; border-radius:50%; background:#fae8e9; color:#ab4d64; font-size:1rem; }
.platform-float-card { position:absolute; z-index:2; display:flex; align-items:center; gap:.65rem; padding:.7rem .85rem; border:1px solid #ffffffe6; border-radius:13px; background:#ffffffc9; box-shadow:0 14px 35px #5f3b411f,inset 0 1px #fff; backdrop-filter:blur(18px); animation:platform-float 5s ease-in-out infinite alternate; }.platform-float-card small,.platform-float-card strong { display:block; }.platform-float-card small { color:#a08b90; font-size:.46rem; font-weight:800; letter-spacing:.12em; }.platform-float-card strong { margin-top:.18rem; color:#504045; font-size:.65rem; }.float-link { top:3.2rem; right:1%; }.float-orders { right:0; bottom:3.2rem; animation-delay:-1.5s; }.float-icon,.orders-icon { display:grid; place-items:center; width:2.15rem; height:2.15rem; border-radius:10px; background:#fae8e9; color:#aa4b64; font-size:1rem; }.orders-icon { background:#eaf4ea; color:#548265; }.platform-art-flower { position:absolute; right:10%; bottom:1rem; color:#c17c87; font-size:2rem; animation:platform-spin 12s linear infinite; }
.platform-features { padding:4.2rem max(1.5rem,calc((100vw - 76rem)/2)) 4.8rem; background:linear-gradient(180deg,#fff4f1,#fffaf8); }.platform-section-heading { max-width:42rem; margin:0 auto 2.2rem; text-align:center; }.platform-section-heading h2,.steps-copy h2 { color:#34272c; font:700 clamp(1.9rem,3.8vw,2.8rem)/1.08 var(--display); letter-spacing:-.045em; }.platform-section-heading>p:last-child { max-width:34rem; margin:.8rem auto 0; color:var(--muted); font-size:.8rem; line-height:1.7; }.platform-feature-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:1rem; width:min(76rem,100%); margin:auto; }.platform-feature { min-height:12.3rem; padding:1.3rem; border:1px solid #ead8d8d1; border-radius:16px; background:#ffffffb8; box-shadow:0 10px 30px #784c5009,inset 0 1px #fff; transition:transform .2s ease,box-shadow .2s ease; }.platform-feature:hover { transform:translateY(-3px); box-shadow:0 15px 34px #784c5017,inset 0 1px #fff; }.feature-icon { display:grid; place-items:center; width:2.5rem; height:2.5rem; border-radius:12px; font-size:1.05rem; }.feature-rose { background:#fbe7e9; color:#ad4b63; }.feature-peach { background:#fff0df; color:#ac7043; }.feature-green { background:#e8f2e9; color:#598067; }.platform-feature h3 { margin:.95rem 0 .3rem; color:#403238; font:650 1.02rem var(--display); }.platform-feature p { max-width:19rem; margin:0; color:#827378; font-size:.7rem; line-height:1.7; }
.platform-steps { display:grid; grid-template-columns:.9fr 1.1fr; align-items:center; gap:3rem; width:min(72rem,calc(100% - 3rem)); margin:0 auto; padding:5rem 0; }.steps-copy { max-width:29rem; }.steps-copy h2 { max-width:26rem; }.steps-copy>p:not(.platform-eyebrow) { margin:1rem 0 1.3rem; color:var(--muted); font-size:.8rem; line-height:1.75; }.steps-list { display:grid; gap:.6rem; margin:0; padding:0; list-style:none; }.steps-list li { display:flex; align-items:center; gap:1rem; padding:1rem; border:1px solid var(--line); border-radius:13px; background:#ffffffb3; }.steps-list li>span { display:grid; place-items:center; width:2.4rem; height:2.4rem; flex:none; border-radius:50%; background:#fae8e9; color:#a74960; font:750 .7rem var(--display); }.steps-list strong,.steps-list small { display:block; }.steps-list strong { color:#49393f; font:650 .82rem var(--display); }.steps-list small { margin-top:.25rem; color:#85767a; font-size:.66rem; }
.platform-footer { display:flex; align-items:center; justify-content:space-between; gap:1rem; width:min(76rem,calc(100% - 3rem)); min-height:5rem; margin:auto; border-top:1px solid #efe1e0; }.platform-footer>span { color:#938388; font-size:.62rem; }.platform-footer>a:last-child { color:#9f465c; }
@keyframes platform-float { from { transform:translateY(0) rotate(-3deg); } to { transform:translateY(-9px) rotate(-2deg); } }@keyframes platform-drift { from { transform:translate(0,0); } to { transform:translate(-7px,9px); } }@keyframes platform-spin { to { transform:rotate(360deg); } }
@media(max-width:760px) { .platform-header,.platform-footer { width:calc(100% - 2rem); }.platform-menu { display:block; }.platform-nav { position:absolute; top:calc(100% - .3rem); right:0; left:0; display:none; align-items:stretch; gap:.2rem; padding:.7rem; border:1px solid var(--line); border-radius:13px; background:#fffaf8f5; box-shadow:0 15px 30px #6b485014; }.platform-nav.open { display:flex; flex-direction:column; }.platform-nav>a { padding:.7rem; }.platform-nav .platform-nav-cta { text-align:center; }.platform-hero { grid-template-columns:1fr; gap:0; width:calc(100% - 2.5rem); min-height:0; padding:3.5rem 0 1rem; }.platform-hero-copy { padding:0; }.platform-hero h1 { font-size:clamp(2.7rem,12vw,4.3rem); }.platform-hero-art { min-height:25rem; width:min(35rem,100%); margin:auto; }.orbit-one { right:5%; width:min(24rem,85vw); height:min(24rem,85vw); }.orbit-two { right:15%; width:min(18rem,68vw); height:min(18rem,68vw); }.platform-preview { left:7%; width:min(25rem,85%); }.float-link { right:-1%; }.float-orders { right:-1%; bottom:1rem; }.platform-features { padding:3.5rem 1.25rem; }.platform-feature-grid { grid-template-columns:1fr; }.platform-feature { min-height:0; }.platform-steps { grid-template-columns:1fr; gap:1.5rem; width:calc(100% - 2.5rem); padding:3.5rem 0; }.platform-footer { flex-wrap:wrap; padding:1rem 0; }.platform-footer>span { order:3; width:100%; } }
@media(prefers-reduced-motion:reduce) { .platform * { animation:none!important; transition:none!important; } }
</style>
