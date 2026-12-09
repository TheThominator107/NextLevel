/* Cloudflare Pages: give each public page its own address with the right title and description.
   nextpasssoccer.com/pricing (and the other pages in seo-pages.js) is the same app as the home page,
   but Google and link previews see that page's title, description and canonical address straight away.
   Everything else passes through untouched. */
import { PAGE_SEO, SITE } from "../seo-pages.js";


export async function onRequest(ctx){
  const { request, env, next } = ctx;
  if(request.method !== "GET" && request.method !== "HEAD") return next();
  const url = new URL(request.url);
  const m = /^\/([a-z-]+)\/?$/.exec(url.pathname);
  const seo = m && PAGE_SEO[m[1]];
  if(!seo) return next();
  if(url.pathname.endsWith("/")) return Response.redirect(url.origin + "/" + m[1] + url.search, 301);

  const page = await env.ASSETS.fetch(new URL("/", url));
  if(!page.ok) return next();
  const title = `${seo.title} · NextPass`, canon = `${SITE}/${m[1]}`;
  const set = (attr, value) => ({ element(el){ el.setAttribute(attr, value); } });
  const out = new HTMLRewriter()
    .on("title", { element(el){ el.setInnerContent(title); } })
    .on('meta[name="description"]', set("content", seo.desc))
    .on('meta[property="og:title"]', set("content", title))
    .on('meta[property="og:description"]', set("content", seo.desc))
    .on('meta[property="og:url"]', set("content", canon))
    .on('meta[name="twitter:title"]', set("content", title))
    .on('meta[name="twitter:description"]', set("content", seo.desc))
    .on('link[rel="canonical"]', set("href", canon))
    .transform(page);
  const headers = new Headers(out.headers);
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("Cache-Control", "no-cache");
  headers.set("Strict-Transport-Security", "max-age=31536000");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return new Response(out.body, { status: 200, headers });
}
