import { test } from 'node:test'
import assert from 'node:assert/strict'
import { meetingLoginHandler } from '../src/web-login.ts'

function response() {
  return { status: 0, headers: {}, body: '',
    writeHead(status, headers) { this.status = status; this.headers = headers },
    end(body) { this.body = body?.toString() ?? '' },
  }
}
test('login commits a same-origin document while preserving the stock signed cookie', () => {
  const res = response()
  const handler = meetingLoginHandler({ authorizeIndex(req, exchange) {
    assert.equal(req.url, '/?token=secret')
    assert.equal(req.headers.host, 'host.ts.net:8443')
    exchange.writeHead(303, { location: './', 'set-cookie': 'signed; HttpOnly; SameSite=Strict' })
    exchange.end(); return false
  } })
  handler({ method: 'GET', url: '/meeting-app/login?token=secret', headers: { host: 'host.ts.net:8443' } }, res)
  assert.equal(res.status, 200)
  assert.equal(res.headers['Set-Cookie'], 'signed; HttpOnly; SameSite=Strict')
  assert.equal(res.headers.Location, undefined)
  assert.equal(res.headers['Cache-Control'], 'no-store')
  assert.match(res.body, /href="\/">打开会议/)
  assert.doesNotMatch(res.body, /secret/)
})
test('missing or rejected login does not mint a cookie or show the success link', () => {
  for (const url of ['/meeting-app/login', '/meeting-app/login?token=bad']) {
    const res = response()
    meetingLoginHandler({ authorizeIndex(req, exchange) {
      exchange.writeHead(401, {}); exchange.end(); return false
    } })({ method: 'GET', url, headers: {} }, res)
    assert.equal(res.status, 401)
    assert.equal(res.headers['Set-Cookie'], undefined)
    assert.doesNotMatch(res.body, /打开会议/)
    assert.match(res.body, /name="token"/)
  }
})
test('existing cookie can enter and duplicate tokens remain duplicate for carrier rejection', () => {
  const res = response()
  meetingLoginHandler({ authorizeIndex(req) { assert.equal(req.url, '/'); return true } })({ method: 'GET', url: '/meeting-app/login', headers: {} }, res)
  assert.equal(res.status, 200)
  const rejected = response()
  meetingLoginHandler({ authorizeIndex(req, exchange) {
    assert.equal(req.url, '/?token=one&token=two')
    exchange.writeHead(401, {}); exchange.end(); return false
  } })({ method: 'GET', url: '/meeting-app/login?token=one&token=two', headers: {} }, rejected)
  assert.equal(rejected.status, 401)
})
test('login does not exchange credentials on unsafe HTTP methods', () => {
  const res = response()
  meetingLoginHandler({ authorizeIndex() { throw new Error('must not run') } })({ method: 'POST' }, res)
  assert.equal(res.status, 405)
})
