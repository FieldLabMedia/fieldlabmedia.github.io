import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = process.cwd();
const errors = [];
const htmlFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && entry.name.endsWith(".html")) htmlFiles.push(full);
  }
}
function fail(message) { errors.push(message); }
function decode(value) {
  return value.replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');
}
function routeToFile(urlPath) {
  let p = decodeURIComponent(urlPath);
  if (!p || p === "/") p = "/index.html";
  let full = path.join(root, p.replace(/^\/+/, ""));
  if (fs.existsSync(full) && fs.statSync(full).isDirectory()) full = path.join(full, "index.html");
  if (!fs.existsSync(full) && !path.extname(full)) full = path.join(full, "index.html");
  return full;
}
walk(root);
const canonicalOwners = new Map();
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  const rel = path.relative(root, file).split(path.sep).join("/");
  // Catch accidental literal escaped-newline text in rendered markup without flagging JS/CSS source.
  const visibleMarkup = html.replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/<style\b[\s\S]*?<\/style>/gi, "");
  if (/\\n/.test(visibleMarkup)) fail(`${rel}: literal escaped newline found in HTML markup`);
  // Google Search Console ownership verification is a bare token file, not a page.
  if (!/<html\b/i.test(html)) continue;
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const description = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i)?.[1];
  const canonical = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1];
  if (!title) fail(`${rel}: missing title`);
  if (!description) fail(`${rel}: missing meta description`);
  if (!canonical) fail(`${rel}: missing canonical URL`);
  if (canonical) {
    if (canonicalOwners.has(canonical)) fail(`duplicate canonical ${canonical}: ${canonicalOwners.get(canonical)} and ${rel}`);
    canonicalOwners.set(canonical, rel);
    const robots = html.match(/<meta\s+name=["\']robots["\']\s+content=["\']([^"\']*)["\']/i)?.[1] || "";
    if (!/noindex/i.test(robots)) {
      const expectedPath = rel === "index.html" ? "/" : "/" + (rel.endsWith("/index.html") ? rel.slice(0, -11) : rel) + "/";
      const expectedCanonical = "https://fieldlabmedia.com" + expectedPath;
      if (canonical !== expectedCanonical) fail(`${rel}: canonical should match the public page URL (${expectedCanonical}), found ${canonical}`);
    }
  }
  const ids = new Set([...html.matchAll(/\bid=["']([^"']+)["']/gi)].map(m => m[1]));
  for (const m of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi)) {
    const raw = decode(m[1]).trim();
    if (!raw || /^(?:https?:|mailto:|tel:|javascript:|data:|blob:|\/\/)/i.test(raw)) continue;
    let u;
    try { u = new URL(raw, "https://fieldlabmedia.com/" + rel); } catch { fail(`${rel}: invalid local URL ${raw}`); continue; }
    if (u.origin !== "https://fieldlabmedia.com") continue;
    const target = routeToFile(u.pathname);
    if (!fs.existsSync(target)) { fail(`${rel}: missing local target ${raw}`); continue; }
    if (u.hash && target.endsWith(".html")) {
      const targetHtml = target === file ? html : fs.readFileSync(target, "utf8");
      const targetIds = new Set([...targetHtml.matchAll(/\bid=["']([^"']+)["']/gi)].map(x => x[1]));
      const named = new Set([...targetHtml.matchAll(/<a\b[^>]*\bname=["']([^"']+)["']/gi)].map(x => x[1]));
      const fragment = decodeURIComponent(u.hash.slice(1));
      if (!targetIds.has(fragment) && !named.has(fragment)) fail(`${rel}: missing fragment target ${raw}`);
    }
  }
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1], body = m[2].trim();
    if (!body || /\bsrc=/i.test(attrs) || /application\/ld\+json/i.test(attrs)) continue;
    try { new vm.Script(body, { filename: rel + ":inline-script" }); }
    catch (e) { fail(`${rel}: inline JavaScript syntax error: ${e.message}`); }
  }
  for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
    const tag = m[0];
    const href = decode(tag.match(/\bhref=["']([^"']+)["']/i)?.[1] || "");
    if (/afid=|sensecap_affiliate=|(?:[?&]ref=flm\b)|#ref=1985/i.test(href)) {
      const relAttr = tag.match(/\brel=["']([^"']+)["']/i)?.[1] || "";
      if (!/\bsponsored\b/i.test(relAttr)) fail(`${rel}: affiliate link missing rel=sponsored: ${href}`);
      const nearby = html.slice(Math.max(0, m.index - 500), Math.min(html.length, m.index + 900));
      if (!/commission|affiliate/i.test(nearby)) fail(`${rel}: affiliate disclosure not found near ${href}`);
    }
  }
}

const sitemapPath = path.join(root, "sitemap.xml");
if (!fs.existsSync(sitemapPath)) fail("missing sitemap.xml");
else {
  const sitemap = fs.readFileSync(sitemapPath, "utf8");
  if (/\\n/.test(sitemap)) fail("sitemap.xml: literal escaped newline found");
  const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/gi)].map(m => m[1].trim());
  const seenSitemapUrls = new Set();
  const sitemapPaths = new Set();
  for (const rawUrl of sitemapUrls) {
    let u;
    try { u = new URL(rawUrl); } catch { fail(`invalid sitemap URL: ${rawUrl}`); continue; }
    if (u.origin !== "https://fieldlabmedia.com") fail(`sitemap URL uses unexpected host or protocol: ${rawUrl}`);
    if (seenSitemapUrls.has(rawUrl)) fail(`duplicate sitemap URL: ${rawUrl}`);
    seenSitemapUrls.add(rawUrl);
    sitemapPaths.add(u.pathname);
    const target = routeToFile(u.pathname);
    if (!fs.existsSync(target)) fail(`sitemap URL has no local file: ${rawUrl}`);
  }
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, "utf8");
    if (!/<html\b/i.test(html)) continue;
    const robots = html.match(/<meta\s+name=["\']robots["\']\s+content=["\']([^"\']*)["\']/i)?.[1] || "";
    if (/noindex/i.test(robots)) continue;
    const rel = path.relative(root, file).split(path.sep).join("/");
    const expectedPath = rel === "index.html" ? "/" : "/" + (rel.endsWith("/index.html") ? rel.slice(0, -11) : rel) + "/";
    if (!sitemapPaths.has(expectedPath)) fail(`${rel}: indexable page missing from sitemap (${expectedPath})`);
  }
}
const robotsPath = path.join(root, "robots.txt");
if (!fs.existsSync(robotsPath)) fail("missing robots.txt");
else {
  const robots = fs.readFileSync(robotsPath, "utf8");
  if (!/User-agent:\s*\*/i.test(robots)) fail("robots.txt: missing a general User-agent: * rule");
  if (!/Sitemap:\s*https:\/\/fieldlabmedia\.com\/sitemap\.xml/i.test(robots)) {
    fail("robots.txt: missing the canonical HTTPS sitemap URL");
  }
}

const swPath = path.join(root, "sw.js");
if (fs.existsSync(swPath)) {
  const sw = fs.readFileSync(swPath, "utf8");
  try { new vm.Script(sw, { filename: "sw.js" }); }
  catch (e) { fail(`sw.js: JavaScript syntax error: ${e.message}`); }
  const shell = sw.match(/const APP_SHELL = \[([\s\S]*?)\];/)?.[1] || "";
  for (const m of shell.matchAll(/["']([^"']+)["']/g)) {
    const target = routeToFile(m[1]);
    if (!fs.existsSync(target)) fail(`service-worker app-shell file missing: ${m[1]}`);
  }
}

console.log(`Checked ${htmlFiles.length} HTML pages, local links, canonical URLs, inline scripts, affiliate disclosures, sitemap entries and service-worker app-shell paths.`);
if (errors.length) {
  console.error(errors.map((e, i) => `${i + 1}. ${e}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log("All static site smoke checks passed.");
}
