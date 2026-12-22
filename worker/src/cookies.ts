import type { Env } from './env'

// `HttpOnly` and `__Host-`, so no script reads them and no other host of the domain (dev is a subdomain of
// production's) can set one for this host.

/** Only a Worker run by hand on `http://localhost` is not on https: a browser refuses a `__Host-` cookie there, so
 * its cookies go without the prefix and without `Secure`. */
function secure(env: Env): boolean {
  return !env.PUBLIC_ORIGIN?.startsWith('http://')
}

function cookieName(env: Env, name: string): string {
  return secure(env) ? `__Host-${name}` : name
}

export function readCookie(request: Request, env: Env, name: string): string | null {
  const wanted = cookieName(env, name)
  for (const part of (request.headers.get('Cookie') ?? '').split(';')) {
    const at = part.indexOf('=')
    if (at > 0 && part.slice(0, at).trim() === wanted) return part.slice(at + 1).trim()
  }
  return null
}

/** 0 seconds clears the cookie. Values are base64url or hex, so nothing needs escaping. */
export function setCookie(env: Env, name: string, value: string, maxAgeSeconds: number): string {
  const attributes = ['Path=/', `Max-Age=${maxAgeSeconds}`, 'HttpOnly', ...(secure(env) ? ['Secure'] : []), 'SameSite=Lax']
  return `${cookieName(env, name)}=${value}; ${attributes.join('; ')}`
}
