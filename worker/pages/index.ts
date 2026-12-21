import { renderToReadableStream } from "react-dom/server.edge"
import React from "react"
import { PasteBin } from "../../frontend/pages/PasteBin.js"
import { decode, escapeHtml } from "../common.js"
import manifest from "../../dist/frontend/.vite/ssr-manifest.json"
import { PASSWD_SEP } from "../../shared/constants.js"
import { getAssetPaths, renderCssLinks, renderPreloadLinks, DARK_MODE_SCRIPT } from "../ssrUtils.js"

export async function renderIndexPage(env: Env, pathname: string): Promise<string | null> {
  // Admin URLs (containing password separator) skip SSR because they need client-side fetch
  if (pathname.includes(PASSWD_SEP)) {
    return null
  }

  // Build React element
  const turnstileSiteKey = (env as unknown as Record<string, string | undefined>).TURNSTILE_SITE_KEY
  const config: Env = {
    DEPLOY_URL: env.DEPLOY_URL,
    REPO: env.REPO,
    MAX_EXPIRATION: env.MAX_EXPIRATION,
    DEFAULT_EXPIRATION: env.DEFAULT_EXPIRATION,
    INDEX_PAGE_TITLE: env.INDEX_PAGE_TITLE,
    ...(turnstileSiteKey ? { TURNSTILE_SITE_KEY: turnstileSiteKey } : {}),
  } as Env

  const reactElement = React.createElement(React.StrictMode, null, React.createElement(PasteBin, { config }))

  // Render to HTML stream
  const stream = await renderToReadableStream(reactElement)
  const reader = stream.getReader() as ReadableStreamDefaultReader<Uint8Array>
  let html = ""
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    html += decode(value.buffer as ArrayBuffer)
  }

  // Get resource paths from manifest
  const { jsFile, cssPaths, preloadPaths } = getAssetPaths(manifest, "index.html")

  // Generate complete HTML
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<link rel="icon" href="/favicon.ico" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(env.INDEX_PAGE_TITLE)}</title>
${renderCssLinks(cssPaths)}
${renderPreloadLinks(preloadPaths)}
<script>
${DARK_MODE_SCRIPT}
${turnstileSiteKey ? `window.__TURNSTILE_SITE_KEY__ = ${JSON.stringify(turnstileSiteKey)};` : ""}
</script>
${turnstileSiteKey ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>' : ""}
</head>
<body>
<div id="root">${html}</div>
<a href="https://solleam.com/tools" title="返回 Solleam 工具矩阵" style="position:fixed;right:16px;bottom:16px;z-index:9999;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:rgba(24,24,27,0.82);color:#f4f4f5;font:500 12px/1 -apple-system,BlinkMacSystemFont,sans-serif;text-decoration:none;backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.14);box-shadow:0 4px 12px rgba(0,0,0,0.15);">← Solleam</a>
<script type="module" src="/${jsFile}"></script>
</body>
</html>`
}
