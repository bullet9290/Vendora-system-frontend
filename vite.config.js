import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const configuredTarget = (env.API_TARGET || '').trim() || 'http://localhost:8000'
  const targetWithProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(configuredTarget)
    ? configuredTarget
    : `https://${configuredTarget}`
  let targetUrl
  try {
    targetUrl = new URL(targetWithProtocol)
    if (!['http:', 'https:'].includes(targetUrl.protocol) || !targetUrl.hostname) throw new Error('Unsupported API_TARGET protocol')
  } catch {
    throw new Error(`Invalid API_TARGET "${configuredTarget}". Set it to a backend hostname or an http(s) URL.`)
  }
  const target = targetUrl.origin
  const isNgrok = /(^|\.)ngrok(-free)?\.(dev|app|io)$/i.test(targetUrl.hostname)
  // Requests to /api are forwarded to the backend, so no CORS setup is needed in development.
  const proxy = {
    '/api': {
      target,
      changeOrigin: true,
      rewrite: (p) => p.replace(/^\/api/, ''),
      ...(isNgrok ? {
        configure: (proxyServer) => {
          proxyServer.on('proxyReq', (proxyReq) => {
            proxyReq.setHeader('ngrok-skip-browser-warning', 'true')
          })
        },
      } : {}),
    },
  }
  return { plugins: [vue()], server: { proxy }, preview: { proxy } }
})
