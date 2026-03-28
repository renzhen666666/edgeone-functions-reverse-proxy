// 映射表
const domain_mappings = {
  'www.example.com': { // 访问域名
    origin: 'origin.example.com', // 源站 ip/端口/域名
    host: 'host.example.com', // 访问源站时使用的 Host 头（默认与origin相同）
    https: true, // 是否使用 HTTPS 访问源站
    cache: true, // 是否缓存响应，默认 false
    cacheTtl: 3600, // 缓存时间，单位为秒，默认 3600（1小时）
    ip_from: true // 是否转发客户端 IP 信息，默认 true
  }
}

addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request))
})

async function handleRequest(request) {
  const url = new URL(request.url)
  const current_host = url.host

  // 强制使用 HTTPS
  if (url.protocol === 'http:') {
    url.protocol = 'https:'
    return Response.redirect(url.href, 301)
  }

  const host_config = getProxyPrefix(current_host)
  if (!host_config) {
    return new Response('Proxy prefix not matched', { status: 404 })
  }

  const isCacheable = host_config.cache &&
                     request.method === 'GET' &&
                     !request.headers.get('Authorization') &&
                     !request.headers.get('Cookie')

  // 尝试从缓存获取
  if (isCacheable) {
    try {
      const cacheKey = new Request(request.url, { method: 'GET' })
      const cache = caches.default
      const cachedResponse = await cache.match(cacheKey)
      if (cachedResponse) {
        const headers = new Headers(cachedResponse.headers)
        headers.set('X-Cache-Status', 'HIT')
        return new Response(cachedResponse.body, {
          status: cachedResponse.status,
          statusText: cachedResponse.statusText,
          headers
        })
      }
    } catch (e) {
      console.warn('Cache error:', e)
    }
  }

  let target_host = host_config.origin
  if (!target_host) {
    return new Response('No matching target host for prefix', { status: 404 })
  }

  const new_url = new URL(request.url)
  new_url.protocol = host_config.https ? 'https:' : 'http:'
  new_url.host = target_host

  const new_headers = new Headers(request.headers)
  new_headers.set('Host', host_config.host || target_host)
  new_headers.set('Referer', new_url.href)
  new_headers.set('X-Forwarded-Host', current_host)

  const shouldIncludeIP = host_config.ip_from !== undefined ? host_config.ip_from : true
  if (shouldIncludeIP) {
    // EdgeOne 使用 X-Forwarded-For 或其他头部获取客户端 IP
    const clientIP = request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
                     request.headers.get('X-Real-IP') ||
                     request.headers.get('True-Client-IP')
    if (clientIP) {
      new_headers.set('X-Forwarded-For', clientIP)
      new_headers.set('X-Real-IP', clientIP)
    }
  } else {
    new_headers.delete('X-Forwarded-For')
    new_headers.delete('X-Real-IP')
    new_headers.delete('X-Forwarded-Host')
    new_headers.delete('True-Client-IP')
  }

  try {
    const response = await fetch(new_url.href, {
      method: request.method,
      headers: new_headers,
      body: request.method !== 'GET' && request.method !== 'HEAD' ? request.body : undefined,
      redirect: 'manual'
    })

    const response_headers = new Headers(response.headers)
    response_headers.set('Access-Control-Allow-Origin', '*')
    response_headers.set('Access-Control-Allow-Credentials', 'true')
    response_headers.delete('Content-Security-Policy')
    response_headers.delete('Content-Security-Policy-Report-Only')

    if (isCacheable) {
      const cacheTtl = host_config.cacheTtl || 3600
      response_headers.set('Cache-Control', `public, max-age=${cacheTtl}`)
      response_headers.set('X-Cache-Status', 'MISS')
      response_headers.set('X-Cache-TTL', cacheTtl.toString())

      try {
        const cache = caches.default
        const cacheKey = new Request(request.url, { method: 'GET' })
        const responseToCache = new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers: response_headers
        })
        await cache.put(cacheKey, responseToCache)
      } catch (e) {
        console.warn('Failed to cache response:', e)
      }
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: response_headers
    })
  } catch (err) {
    return new Response(`Proxy Error: ${err.message}`, { status: 502 })
  }
}

function getProxyPrefix(hostname) {
  for (const [prefix, config] of Object.entries(domain_mappings)) {
    if (hostname == prefix) {
      return config
    } else if (prefix.endsWith('.') && hostname.startsWith(prefix)) {
      return config
    }
  }
  return null
}
