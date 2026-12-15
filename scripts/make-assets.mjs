// Renders the icon, launch images and QR code from SVG. Run: npm run assets
import fs from 'node:fs'
import QRCode from 'qrcode'
import { webkit } from '@playwright/test'
import { SPLASH } from './sizes.mjs'

// A diary with a thermometer on its page. No transparency: iOS rounds the corners itself.
const art = `<g stroke-linejoin="round" stroke-linecap="round">
  <rect x="132" y="104" width="236" height="304" rx="38" fill="#1F6F6B"/><rect x="172" y="104" width="196" height="304" rx="34" fill="#FFFDF9" stroke="#1F6F6B" stroke-width="16"/>
  <path d="M204 168h52M204 214h40M204 260h52" stroke="#CFC3B4" stroke-width="13" fill="none"/>
  <path d="M338 292V176a31 31 0 0 0-62 0v116a52 52 0 1 0 62 0z" fill="#FFFDF9" stroke="#2E2A27" stroke-width="14"/><path d="M307 206v120" stroke="#D55E00" stroke-width="19"/><circle cx="307" cy="334" r="29" fill="#D55E00"/></g>`
const svg = (inner, bg = '#F6E3CC') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${bg}"/>${inner}</svg>`
const icon = svg(`<g transform="translate(-9 0)">${art}</g>`)
fs.writeFileSync('public/icon.svg', icon)
const b = await webkit.launch()
const shot = async (html, w, h, r, path) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: r })
  await p.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;overflow:hidden}svg{display:block}</style>${html}`)
  await p.screenshot({ path })
  await p.close()
}
for (const [n, s] of [['icon-512', 512], ['icon-192', 192], ['apple-touch-icon', 180]]) await shot(icon.replace('<svg', `<svg width="${s}" height="${s}"`), s, s, 1, `public/${n}.png`)
await shot(svg(`<g transform="translate(45 51) scale(.8)">${art}</g>`).replace('<svg', '<svg width="512" height="512"'), 512, 512, 1, 'public/icon-maskable.png')
fs.mkdirSync('public/splash', { recursive: true })
for (const [w, h, r] of SPLASH) await shot(`<div style="background:#FBF6F0;height:100%;display:flex;align-items:center;justify-content:center"><div style="width:120px;height:120px;border-radius:27px;overflow:hidden">${icon.replace('<svg', '<svg width="120" height="120"')}</div></div>`, w, h, r, `public/splash/${w * r}x${h * r}.png`)
await b.close()
await QRCode.toFile('docs/qr.png', 'https://oyuksel-boop.github.io/ates-ilac-gunlugu/', { width: 640, margin: 3, color: { dark: '#2E2A27' } })
