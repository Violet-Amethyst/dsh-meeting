/** Keep the stock signed-cookie exchange, but finish login in a committed page. */
export const MEETING_LOGIN_PATH = '/meeting-app/login'

function page(success: boolean): string {
  return `<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DeepSeek Harness 登录</title>
<style>body{margin:0;background:#f6f7fb;color:#20232a;font:17px/1.6 -apple-system,BlinkMacSystemFont,sans-serif}main{max-width:420px;margin:12vh auto;padding:28px;background:white;border-radius:20px}h1{font-size:24px}a,button{display:block;padding:14px;border:0;border-radius:12px;background:#4d6bfe;color:white;text-align:center;text-decoration:none;font:inherit}input{box-sizing:border-box;width:100%;padding:12px;margin:8px 0 16px;border:1px solid #ccd1da;border-radius:10px;font:inherit}p{color:#555f6e}@media(max-width:500px){main{margin:8vh 16px}}</style>
</head><body><main><h1>DeepSeek Harness</h1>${success
    ? '<p>登录已完成。点下面的按钮进入会议。</p><a href="/">打开会议</a><p>进入后，可在 Safari 中添加到主屏幕。</p>'
    : '<p>请使用电脑上提供的最新登录链接或二维码。只打开网址，尚不能登录。</p><form action="/meeting-app/login" method="get"><label for="token">登录码</label><input id="token" name="token" type="password" autocomplete="off" required><button type="submit">登录</button></form>'}
</main></body></html>`
}

/** Delegate all credential validation and cookie signing to the existing carrier. */
export function meetingLoginHandler(connection) {
  return (req, res) => {
    if (req.method !== 'GET') { res.writeHead(405, { Allow: 'GET' }); res.end(); return }
    const url = new URL(req.url ?? MEETING_LOGIN_PATH, 'http://dsh.invalid')
    const tokens = url.searchParams.getAll('token')
    const query = new URLSearchParams()
    for (const token of tokens) query.append('token', token)
    let status = 200
    let exchangeHeaders = {}
    const authorized = connection.authorizeIndex({
      method: req.method, headers: req.headers,
      url: tokens.length === 0 ? '/' : `/?${query}`,
    }, {
      writeHead(code, headers) { status = code; exchangeHeaders = headers ?? {} },
      end() {},
    })
    const success = authorized || status === 303
    const body = Buffer.from(page(success))
    const cookie = exchangeHeaders['set-cookie']
    res.writeHead(success ? 200 : 401, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      ...cookie === undefined ? {} : { 'Set-Cookie': cookie },
    })
    res.end(body)
  }
}

export function installMeetingWebLogin(ctx) {
  ctx.inject(['webServer', 'connection'], web => {
    web.effect(() => web.webServer.register({
      kind: 'exact', path: MEETING_LOGIN_PATH,
      handler: meetingLoginHandler(web.connection),
    }), 'meeting: first browser login')
  })
}
