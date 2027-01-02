import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://fieldlabmedia.com';
const OUT = 'browser-audit-output';
await fs.mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const devices = [
  { name: 'desktop', viewport: { width: 1440, height: 1000 }, isMobile: false },
  { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
];

let urls = [];
try {
  const sitemapResponse = await fetch(`${BASE}/sitemap.xml`);
  if (!sitemapResponse.ok) throw new Error(`sitemap HTTP ${sitemapResponse.status}`);
  const xml = await sitemapResponse.text();
  const sitemapUrls = xml.split('<loc>').slice(1).map(part => part.split('</loc>')[0].trim());
  async function walk(dir = '.') {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const found = [];
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) found.push(...await walk(full));
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) found.push(full.replace(/^\.\//, ''));
    }
    return found;
  }
  const repoPages = (await walk()).map(file => {
    let route = file.split(String.fromCharCode(92)).join('/');
    if (route.toLowerCase() === 'index.html') route = '';
    else if (route.toLowerCase().endsWith('/index.html')) route = route.slice(0, -10);
    return new URL(route, BASE + '/').toString();
  });
  urls = [...new Set([...sitemapUrls, ...repoPages])];
} catch (error) {
  console.error('Could not load live sitemap:', error.message);
  process.exitCode = 1;
}
if (!urls.length) throw new Error('No URLs found in live sitemap.');
urls = [...new Set(urls)];

const results = [];
for (let i = 0; i < urls.length; i++) {
  const url = urls[i];
  const entry = { url, desktop: null, mobile: null };
  for (const device of devices) {
    const page = await browser.newPage({ viewport: device.viewport, isMobile: device.isMobile, hasTouch: !!device.hasTouch });
    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];
    const httpErrors = [];
    page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
    page.on('response', response => { if (response.status() >= 400) httpErrors.push({ url: response.url(), status: response.status() }); });
    page.on('pageerror', err => pageErrors.push(err.message));
    page.on('requestfailed', req => failedRequests.push({ url: req.url(), error: req.failure()?.errorText || 'failed' }));
    let responseStatus = null;
    let navigationError = null;
    try {
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
      try { await page.waitForLoadState('networkidle', { timeout: 2500 }); } catch {}
      responseStatus = response?.status() ?? null;
    } catch (error) {
      navigationError = error.message;
      try { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 }); } catch {}
    }
    const metrics = await page.evaluate(() => {
      const doc = document.documentElement;
      const body = document.body;
      const images = [...document.images].map(img => ({
        src: img.currentSrc || img.src,
        alt: img.getAttribute('alt'),
        loaded: img.complete && img.naturalWidth > 0,
        failed: img.complete && img.naturalWidth === 0
      }));
      const forms = [...document.forms].map(form => ({
        action: form.getAttribute('action') || '',
        method: (form.getAttribute('method') || 'get').toLowerCase(),
        fields: [...form.querySelectorAll('input,textarea,select,button')].length,
        hasSubmit: !!form.querySelector('button[type="submit"],input[type="submit"],button:not([type])')
      }));
      const links = [...document.querySelectorAll('a[href]')].map(a => a.href);
      return {
        title: document.title,
        h1Count: document.querySelectorAll('h1').length,
        viewportWidth: innerWidth,
        documentWidth: Math.max(doc.scrollWidth, body?.scrollWidth || 0),
        horizontalOverflow: Math.max(doc.scrollWidth, body?.scrollWidth || 0) > innerWidth + 2,
        images,
        forms,
        linksCount: links.length,
        navCount: document.querySelectorAll('nav').length,
        bodyTextLength: (body?.innerText || '').trim().length
      };
    }).catch(error => ({ evaluationError: error.message }));
    const pathname = new URL(url).pathname;
    const priorityScreenshotPaths = new Set(['/', '/gear/', '/gmrs-antenna-buying-guide/', '/3d-printing/', '/3d-printing/mesh-hardware/', '/premium-guides/']);
    const firstPartyHttpError = httpErrors.some(e => e.url.startsWith(BASE));
    const shouldCapture = priorityScreenshotPaths.has(pathname) || !!navigationError || !!metrics.horizontalOverflow || pageErrors.length > 0 || (metrics.images || []).some(img => img.failed) || firstPartyHttpError;
    let screenshot = null;
    if (shouldCapture) {
      const slug = pathname.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home';
      screenshot = path.join(OUT, `${String(i + 1).padStart(3,'0')}-${slug}-${device.name}.png`);
      try { await page.screenshot({ path: screenshot, fullPage: true, animations: 'disabled', timeout: 15000 }); }
      catch (error) { metrics.screenshotError = error.message; }
    }
    entry[device.name] = { status: responseStatus, navigationError, ...metrics, consoleErrors, pageErrors, failedRequests, httpErrors, screenshot };
    await page.close();
  }
  results.push(entry);
  console.log(`[${i + 1}/${urls.length}] ${url}`);
}
await browser.close();

const summary = {
  site: BASE,
  auditedAt: new Date().toISOString(),
  pageCount: results.length,
  viewports: devices.map(d => ({ name: d.name, ...d.viewport })),
  desktopMobileScreenshots: results.reduce((n, r) => n + Number(!!r.desktop?.screenshot && !r.desktop?.screenshotError) + Number(!!r.mobile?.screenshot && !r.mobile?.screenshotError), 0),
  issues: results.flatMap(r => ['desktop','mobile'].flatMap(device => {
    const x = r[device] || {};
    const issues = [];
    if (x.status && x.status >= 400) issues.push({ url:r.url, device, type:'http-status', detail:x.status });
    if (x.navigationError) issues.push({ url:r.url, device, type:'navigation', detail:x.navigationError });
    if (x.horizontalOverflow) issues.push({ url:r.url, device, type:'horizontal-overflow', detail:`${x.documentWidth}px document vs ${x.viewportWidth}px viewport` });
    if (x.h1Count !== undefined && x.h1Count !== 1) issues.push({ url:r.url, device, type:'h1-count', detail:x.h1Count });
    for (const img of (x.images || [])) {
      if (img.failed) issues.push({ url:r.url, device, type:'broken-image', detail:img.src });
      if (img.alt === null || img.alt.trim() === '') issues.push({ url:r.url, device, type:'missing-image-alt', detail:img.src });
    }
    for (const e of (x.pageErrors || [])) issues.push({ url:r.url, device, type:'page-error', detail:e });
    for (const e of (x.httpErrors || [])) issues.push({ url:r.url, device, type:'http-response', detail:`HTTP ${e.status} ${e.url}` });
    for (const e of (x.failedRequests || [])) issues.push({ url:r.url, device, type:'request-failed', detail:`${e.url} — ${e.error}` });
    for (const e of (x.consoleErrors || [])) issues.push({ url:r.url, device, type:'console-error', detail:e });
    return issues;
  })),
  pages: results
};
await fs.writeFile(path.join(OUT, 'report.json'), JSON.stringify(summary, null, 2));
const lines = [
  '# FLM Full-Site Browser Audit',
  '',
  `- Audited: ${summary.auditedAt}`,
  `- Pages: ${summary.pageCount}`,
  `- Screenshots: ${summary.desktopMobileScreenshots}`,
  `- Findings: ${summary.issues.length}`,
  '',
  '| Page | Desktop | Mobile | Desktop overflow | Mobile overflow |',
  '|---|---:|---:|---|---|',
  ...results.map(r => `| ${r.url} | ${r.desktop?.status ?? 'ERR'} | ${r.mobile?.status ?? 'ERR'} | ${r.desktop?.horizontalOverflow ? 'YES' : 'no'} | ${r.mobile?.horizontalOverflow ? 'YES' : 'no'} |`),
  '',
  '## Findings',
  ...summary.issues.map(x => `- **${x.type}** (${x.device}) — ${x.url} — ${String(x.detail).replaceAll('|','\\|')}`)
];
await fs.writeFile(path.join(OUT, 'report.md'), lines.join('\n'));
for (const issue of summary.issues) console.log(`FINDING | ${issue.type} | ${issue.device} | ${issue.url} | ${String(issue.detail).replaceAll('\\n',' ')}`);
console.log(`Audit complete: ${results.length} pages, ${summary.issues.length} findings.`);
