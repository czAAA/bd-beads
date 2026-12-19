#!/usr/bin/env node
// The local design server (bd-ux-design skill): one server for every topic in ../bd-beads-ux/, a homepage of them at
// `/`, each topic at `/<topic>/canvas.html` with its comments; live reload. Listens on 127.0.0.1, the LAN IP and the tailnet IP, no dependencies.
// Usage: run it with no arguments, or see SKILL.md, steps 6 and 7.
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile, execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { homePage } from './home.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const REPO = path.resolve(HERE, '../../..')
const FIRST_PORT = 4310
const PORT_TRIES = 60

/** This Mac's Tailscale IPv4 (in 100.64.0.0/10), or undefined when Tailscale is off. */
const tailnetIp = () =>
  Object.values(os.networkInterfaces())
    .flat()
    .find((net) => net.family === 'IPv4' && /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(net.address))?.address

/** This Mac's private IPv4 on Wi-Fi or Ethernet (en*), or undefined when it is on no local network. */
const lanIp = () =>
  Object.entries(os.networkInterfaces())
    .filter(([name]) => name.startsWith('en'))
    .flatMap(([, nets]) => nets)
    .find((net) => net.family === 'IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(net.address))?.address

/** Playwright from this checkout's node_modules, or the main checkout's when a worktree has none. */
export function loadPlaywright() {
  const roots = [REPO]
  try {
    roots.push(path.dirname(execFileSync('git', ['-C', REPO, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim()))
  } catch {
    // Not a git checkout: the one root has to do.
  }
  for (const root of roots) {
    try {
      return createRequire(path.join(root, 'package.json'))('playwright')
    } catch {
      // Try the next root.
    }
  }
  throw new Error('playwright not found: run `npm ci` in the repo')
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8',
}

/** The design root every session shares: bd-beads-ux beside the main checkout (also from a worktree), outside the
 *  repo so nothing in it can be committed. */
export function designRoot() {
  try {
    const common = execFileSync('git', ['-C', REPO, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim()
    return path.join(path.dirname(path.dirname(common)), 'bd-beads-ux')
  } catch {
    return path.join(path.dirname(REPO), 'bd-beads-ux')
  }
}
const TOPIC = /^[\w.-]+$/

/** Where an address is read from: the mounts first, then the design root, then the app's `public/`. */
function mounts(dir) {
  return [
    ['/_canvas/', HERE],
    ['/_ds/', path.join(REPO, 'docs/design/system')],
    ['/_app/styles/', path.join(REPO, 'src/styles')],
    ['/fonts/', path.join(REPO, 'public/fonts')],
    ['/', dir],
    ['/', path.join(REPO, 'public')],
  ]
}

function resolveFile(dir, urlPath) {
  for (const [prefix, root] of mounts(dir)) {
    if (!urlPath.startsWith(prefix)) continue
    const file = path.resolve(root, '.' + path.sep + urlPath.slice(prefix.length))
    if (file !== root && !file.startsWith(root + path.sep)) continue
    if (fs.existsSync(file) && fs.statSync(file).isFile()) return file
  }
  return null
}

function readComments(file) {
  try {
    const list = JSON.parse(fs.readFileSync(file, 'utf8'))
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function writeComments(file, list) {
  fs.writeFileSync(file, JSON.stringify(list, null, 2) + '\n')
}

function body(req) {
  return new Promise((resolve, reject) => {
    let text = ''
    req.on('data', (chunk) => {
      text += chunk
      if (text.length > 100_000) reject(new Error('too large'))
    })
    req.on('end', () => {
      try {
        resolve(text ? JSON.parse(text) : {})
      } catch (error) {
        reject(error)
      }
    })
  })
}

const COMMENT_FIELDS = ['board', 'state', 'theme', 'lang', 'x', 'y', 'target', 'text', 'resolved', 'reply']
const pick = (from) => Object.fromEntries(COMMENT_FIELDS.filter((key) => key in from).map((key) => [key, from[key]]))

/** Starts the server for the design root `dir` (a folder of topics). `port` 0 takes any free port; otherwise the first
 *  free from `port` up. `remote` also listens on the LAN and tailnet IPs, at the same port. */
export async function startServer({ dir, port = FIRST_PORT, watch = true, remote = false }) {
  dir = path.resolve(dir)
  const ips = remote ? { lan: lanIp(), tailnet: tailnetIp() } : {}
  const listeners = new Map() // topic ('' for the homepage) → open event streams
  const streams = (topic) => listeners.get(topic) ?? listeners.set(topic, new Set()).get(topic)
  const id = `${process.pid}-${Math.random().toString(36).slice(2)}` // tells this server's answers from another's
  const send = (res, status, data, type = 'application/json; charset=utf-8') => {
    res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'x-design-server': id })
    res.end(typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data))
  }

  async function comments(req, res, topic, id) {
    const commentsFile = path.join(dir, topic, 'comments.json')
    const list = readComments(commentsFile)
    if (req.method === 'GET') return send(res, 200, list)
    if (req.method === 'POST' && !id) {
      const given = pick(await body(req))
      if (!given.text || !String(given.text).trim()) return send(res, 400, { error: 'text is required' })
      const comment = {
        id: list.reduce((max, c) => Math.max(max, c.id), 0) + 1,
        board: '', state: 'default', x: 0, y: 0, resolved: false, reply: '',
        ...given,
        created: new Date().toISOString(),
      }
      writeComments(commentsFile, [...list, comment])
      return send(res, 201, comment)
    }
    const at = list.findIndex((c) => String(c.id) === id)
    if (at < 0) return send(res, 404, { error: 'no such comment' })
    if (req.method === 'PATCH') {
      list[at] = { ...list[at], ...pick(await body(req)) }
      writeComments(commentsFile, list)
      return send(res, 200, list[at])
    }
    if (req.method === 'DELETE') {
      writeComments(commentsFile, list.filter((_, i) => i !== at))
      return send(res, 200, { deleted: Number(id) })
    }
    return send(res, 405, { error: 'method not allowed' })
  }

  const handle = async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost')
      // Only this server's own pages: another site's page, or a name pointed at one of its addresses, is refused.
      const local = (host) => ['127.0.0.1', 'localhost', ips.lan, ips.tailnet].filter(Boolean).includes((host ?? '').replace(/:\d+$/, ''))
      if (!local(req.headers.host) || (req.headers.origin && !local(new URL(req.headers.origin).host))) return send(res, 403, { error: 'local only' })
      const urlPath = decodeURIComponent(url.pathname)
      const api = urlPath.match(/^\/([^/]+)\/api\/comments(?:\/(\d+))?$/)
      if (api) {
        if (!TOPIC.test(api[1]) || !fs.existsSync(path.join(dir, api[1], 'canvas.html'))) return send(res, 404, { error: 'no such topic' })
        return await comments(req, res, api[1], api[2])
      }
      const events = urlPath.match(/^\/(?:([^/]+)\/)?api\/events$/)
      if (events) {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' })
        res.write('retry: 1000\n\n')
        const set = streams(events[1] ?? '')
        set.add(res)
        req.on('close', () => set.delete(res))
        return
      }
      if (urlPath === '/' || urlPath === '/index.html') return send(res, 200, homePage(dir), TYPES['.html'])
      const topicHome = urlPath.match(/^\/([^/]+)\/?$/)
      if (topicHome && fs.existsSync(path.join(dir, topicHome[1], 'canvas.html'))) {
        res.writeHead(302, { location: `/${topicHome[1]}/canvas.html` })
        return res.end()
      }
      const file = resolveFile(dir, urlPath.endsWith('/') ? urlPath + 'index.html' : urlPath)
      if (!file) return send(res, 404, `not found: ${urlPath}`, 'text/plain; charset=utf-8')
      send(res, 200, fs.readFileSync(file), TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream')
    } catch (error) {
      send(res, 500, { error: String(error.message ?? error) })
    }
  }
  const server = http.createServer(handle)

  let watcher
  if (watch) {
    // A topic's page hears its own files; the homepage hears every change (a new topic, a new comment, a new title).
    let timer
    const pending = new Map()
    watcher = fs.watch(dir, { recursive: true }, (_event, name) => {
      if (!name || /(^|\/)(\.server\.(json|log)|audit\.(json|txt)|crops\/|node_modules\/|\.DS_Store)/.test(name)) return
      const parts = name.split(path.sep)
      const topic = parts.length > 1 ? parts[0] : ''
      pending.set(topic, pending.get(topic) === 'reload' || parts.at(-1) !== 'comments.json' ? 'reload' : 'comments')
      clearTimeout(timer)
      timer = setTimeout(() => {
        for (const [topic, event] of pending) for (const res of streams(topic)) res.write(`event: ${event}\ndata: 1\n\n`)
        if (pending.size) for (const res of streams('')) res.write('event: reload\ndata: 1\n\n')
        pending.clear()
      }, 150)
    })
  }

  const listen = (target, tryPort, host) =>
    new Promise((resolve, reject) => {
      target.once('error', reject)
      target.listen(tryPort, host, () => {
        target.off('error', reject)
        resolve(target.address().port)
      })
    })
  const stop = (target) =>
    new Promise((resolve) => {
      target.closeAllConnections()
      target.close(resolve)
    })
  const portTaken = () => Object.assign(new Error('port taken'), { code: 'EADDRINUSE' })
  // One port for every address. A bind can succeed and still be dead: `tailscale serve` answers its own port on the
  // tailnet IP, so each remote address is asked who answers before the port is taken. An address that can't be listened
  // on at all is left out.
  async function bind(tryPort, addresses) {
    const bound = await listen(server, tryPort, '127.0.0.1')
    const others = []
    const urls = {}
    try {
      for (const [name, ip] of addresses) {
        const other = http.createServer(handle)
        try {
          await listen(other, bound, ip)
        } catch (error) {
          if (error.code === 'EADDRINUSE') throw error
          continue
        }
        others.push(other)
        const url = `http://${ip}:${bound}/`
        const res = await fetch(url, { signal: AbortSignal.timeout(3000) }).catch(() => null)
        await res?.arrayBuffer()
        if (res?.headers.get('x-design-server') !== id) throw portTaken()
        urls[`${name}Url`] = url
      }
    } catch (error) {
      await Promise.all([server, ...others].map(stop))
      throw error
    }
    return { bound, others, urls }
  }
  /** The first free port from `port` up, or undefined when none of them serves every address. */
  async function search(addresses) {
    for (let tries = 0; tries <= PORT_TRIES; tries += 1) {
      try {
        return await bind(port ? port + tries : 0, addresses)
      } catch (error) {
        if (error.code !== 'EADDRINUSE') throw error
      }
    }
  }
  // Remote addresses that fail on every port (a firewall, a VPN) still leave the server on this Mac.
  const taken = (await search(Object.entries(ips).filter(([, ip]) => ip))) ?? (await search([]))
  if (!taken) throw new Error(`no free port from ${port}`)
  const { bound, others, urls } = taken
  return {
    port: bound,
    url: `http://127.0.0.1:${bound}/`,
    ...urls,
    close: () => {
      watcher?.close()
      for (const set of listeners.values()) for (const res of set) res.end()
      return Promise.all([server, ...others].map(stop))
    },
  }
}

function running(stateFile) {
  try {
    const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'))
    process.kill(state.pid, 0)
    return state
  } catch {
    return null
  }
}

async function main() {
  const args = process.argv.slice(2)
  const given = args[0] && !args[0].startsWith('--') ? path.resolve(args[0]) : null
  // A topic folder (it has canvas.html) names its topic; no folder means the shared root of every topic.
  const isTopic = !!given && fs.existsSync(path.join(given, 'canvas.html'))
  const root = isTopic ? path.dirname(given) : (given ?? designRoot())
  const topic = isTopic ? path.basename(given) : ''
  if ((given && !isTopic && !fs.existsSync(given)) || (!isTopic && args.some((a) => a === '--comments' || a === '--resolve'))) {
    console.error('usage: node serve.mjs [designDir] [--open] [--port N]   start the one server, or name the one running;\n' +
      '         designDir: a topic (prints its canvas) or the root (default: ../bd-beads-ux beside the main checkout)\n' +
      '       node serve.mjs --stop | --status\n' +
      '       node serve.mjs <topicDir> --comments [--all] | --resolve <id> "<reply>"')
    process.exit(2)
  }
  const commentsFile = isTopic ? path.join(given, 'comments.json') : ''
  if (args.includes('--comments')) {
    const list = readComments(commentsFile).filter((c) => args.includes('--all') || !c.resolved)
    for (const c of list) {
      const on = c.target ? ` on ${c.target}` : ''
      console.log(`#${c.id} ${c.board} [${c.state}/${c.theme ?? '-'}/${c.lang ?? '-'}] at ${c.x},${c.y}${on}: ${c.text}${c.resolved ? `  (resolved: ${c.reply})` : ''}`)
    }
    console.log(list.length ? `${list.length} ${args.includes('--all') ? 'in all' : 'open'}` : 'no open comments')
    return
  }
  if (args.includes('--resolve')) {
    const [id, reply = ''] = args.slice(args.indexOf('--resolve') + 1)
    const list = readComments(commentsFile)
    const comment = list.find((c) => String(c.id) === id)
    if (!comment) return console.error(`no comment #${id}`), process.exit(1)
    Object.assign(comment, { resolved: true, reply })
    writeComments(commentsFile, list)
    return console.log(`#${id} resolved`)
  }
  fs.mkdirSync(root, { recursive: true })
  const stateFile = path.join(root, '.server.json')
  const pageOf = (base) => base + (topic ? `${topic}/canvas.html` : '')
  // Never the 127.0.0.1 URL: these lines are what the owner is given.
  const report = (state) => {
    const restart = 'restart it: serve.mjs --stop, then start'
    for (const [name, ip, none] of [['lan', lanIp(), 'no local network'], ['tailnet', tailnetIp(), 'Tailscale is off']]) {
      const url = state[`${name}Url`]
      if (url && new URL(url).hostname === ip) console.log(`${name}: ${pageOf(url)}`)
      else console.log(`${name}: not served (${!ip ? none : url ? `the address changed; ${restart}` : `the running server does not listen there; ${restart}`})`)
    }
  }
  const open = (url) => args.includes('--open') && execFile('open', ['-a', 'Safari', url])
  const already = running(stateFile)
  if (args.includes('--status')) {
    if (already) report(already)
    else console.log('not running')
    process.exit(already ? 0 : 1)
  }
  if (args.includes('--stop')) {
    if (already) process.kill(already.pid)
    fs.rmSync(stateFile, { force: true })
    console.log(already ? `stopped ${already.url}` : 'not running')
    return
  }
  if (already) {
    report(already)
    open(pageOf(already.url))
    return
  }
  const portArg = args.indexOf('--port')
  const { url, lanUrl, tailnetUrl, port } = await startServer({ dir: root, remote: true, port: portArg >= 0 ? Number(args[portArg + 1]) : FIRST_PORT })
  fs.writeFileSync(stateFile, JSON.stringify({ pid: process.pid, port, url, lanUrl, tailnetUrl }) + '\n')
  const bye = () => {
    fs.rmSync(stateFile, { force: true })
    process.exit(0)
  }
  process.on('SIGINT', bye)
  process.on('SIGTERM', bye)
  report({ lanUrl, tailnetUrl })
  open(pageOf(url))
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
