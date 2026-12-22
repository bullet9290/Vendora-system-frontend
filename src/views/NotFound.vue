<template>
  <main class="not-found">
    <p class="eyebrow">404 · PAGE NOT FOUND</p>
    <h1>This page isn’t here.</h1>
    <p class="muted">The address may be incorrect, or the page may have moved.</p>
    <router-link class="btn" to="/">Go to Counter home</router-link>
  </main>
</template>

<style scoped>
.not-found { display:grid; justify-items:center; align-content:center; gap:.8rem; min-height:70vh; padding:2rem; text-align:center; }
.not-found h1 { margin:0; }
.not-found p { margin:0; }
</style>
