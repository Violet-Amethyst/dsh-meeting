import { readFileSync } from 'node:fs'

const BASE = '/meeting-app/'
const manifest = {
  id: '/', name: 'DSH 会议助手', short_name: '会议助手', lang: 'zh-CN',
  start_url: '/', scope: '/', display: 'standalone',
  background_color: '#ffffff', theme_color: '#ffffff',
  icons: [192, 512].map(size => ({
    src: `${BASE}deepseek-${size}.png`, sizes: `${size}x${size}`,
    type: 'image/png', purpose: 'any',
  })),
}

/** The meeting plugin owns its install metadata; authentication stays with DSH. */
export function installMeetingPwa(ctx) {
  ctx.inject(['webServer'], web => {
    web.effect(() => {
      const assets = new Map([
        [`${BASE}manifest.webmanifest`, { type: 'application/manifest+json', body: Buffer.from(JSON.stringify(manifest)) }],
        ...[180, 192, 512].map(size => [`${BASE}deepseek-${size}.png`, {
          type: 'image/png', body: readFileSync(new URL(`./pwa/deepseek-${size}.png`, import.meta.url)),
        }]),
      ])
      const disposers = [...assets].map(([path, asset]) => web.webServer.register({
        kind: 'exact', path,
        handler: (req, res) => {
          if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.writeHead(405, { Allow: 'GET, HEAD' }); res.end(); return
          }
          res.writeHead(200, {
            'Content-Type': asset.type,
            'Content-Length': asset.body.length,
            'Cache-Control': 'no-cache',
          })
          res.end(req.method === 'HEAD' ? undefined : asset.body)
        },
      }))
      disposers.push(web.webServer.tapIndex(html => html
        .replace(/<link\b[^>]*\brel=["']manifest["'][^>]*>/gi, '')
        .replace(/<head(?:\s[^>]*)?>/i, open => `${open}
<link rel="manifest" href="${BASE}manifest.webmanifest">
<link rel="apple-touch-icon" sizes="180x180" href="${BASE}deepseek-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="会议助手">
<meta name="theme-color" content="#ffffff">`)))
      return () => disposers.reverse().forEach(dispose => dispose())
    }, 'meeting: home screen web app')
  })
}
