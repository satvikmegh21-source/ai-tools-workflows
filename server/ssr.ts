import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Request } from 'express';
import {
  BEST_COLLECTIONS,
  categoryToSlug,
  type InitialRouteData,
} from '../shared/seo';
import { TOOL_CATEGORIES } from '../shared/types';
import type { ToolDatabase } from './db';
import {
  buildHeadTags,
  PRODUCTION_SITE_URL,
  resolveRequestBaseUrl,
  resolveRouteData,
  resolveRouteSeoFallback,
  safeJsonForHtml,
} from './seo';

export { buildHeadTags, resolveRequestBaseUrl, resolveRouteData, resolveRouteSeoFallback };

type RenderFn = (url: string, initialData: InitialRouteData) => string;

let cachedTemplate: string | null = null;
let cachedRenderFn: RenderFn | null = null;

function resolveCandidateDirs(): string[] {
  const dirs = [process.cwd()];
  if (typeof __dirname === 'string' && __dirname) {
    dirs.push(__dirname, path.resolve(__dirname, '..'), path.resolve(__dirname, '..', '..'));
  }
  return Array.from(new Set(dirs));
}

export function getHtmlTemplate(): string {
  if (cachedTemplate) return cachedTemplate;

  const baseDirs = resolveCandidateDirs();
  const builtCandidates: string[] = [];
  for (const dir of baseDirs) {
    builtCandidates.push(
      path.resolve(dir, 'dist', 'server', 'index.html'),
      path.resolve(dir, 'dist', 'client', 'index.html'),
      path.resolve(dir, 'dist', 'index.html'),
      path.resolve(dir, 'dist', 'public', 'index.html'),
    );
  }

  for (const candidate of builtCandidates) {
    if (fs.existsSync(candidate)) {
      cachedTemplate = fs.readFileSync(candidate, 'utf8');
      return cachedTemplate;
    }
  }

  for (const dir of baseDirs) {
    const devFallback = path.resolve(dir, 'index.html');
    if (fs.existsSync(devFallback)) {
      return fs.readFileSync(devFallback, 'utf8');
    }
  }

  return `<!doctype html><html lang="en"><head><meta charset="UTF-8" /><link rel="icon" type="image/png" href="/logo.png?v=2" /><link rel="shortcut icon" href="/logo.png?v=2" /><link rel="apple-touch-icon" href="/logo.png?v=2" /><!--app-head--><!--SSR_JSON_LD--></head><body><div id="root"><!--app-html--></div><!--app-data--></body></html>`;
}

async function getRenderFn(): Promise<RenderFn | null> {
  if (cachedRenderFn) return cachedRenderFn;

  for (const dir of resolveCandidateDirs()) {
    const candidates = [
      path.resolve(dir, 'dist', 'server', 'entry-server.js'),
      path.resolve(dir, 'entry-server.js'),
    ];
    for (const ssrEntryPath of candidates) {
      if (!fs.existsSync(ssrEntryPath)) continue;
      try {
        const mod = (await import(pathToFileURL(ssrEntryPath).href)) as {
          render?: RenderFn;
        };
        if (typeof mod.render === 'function') {
          cachedRenderFn = mod.render;
          return cachedRenderFn;
        }
      } catch (err) {
        console.error('SSR entry import failed for', ssrEntryPath, err);
      }
    }
  }
  return null;
}

export function injectHeadAndBody(
  template: string,
  headTags: string,
  appHtml: string,
  dataScript: string,
): string {
  let html = template;
  const headBlockRegex = /<!--app-head-->[\s\S]*?<!--SSR_JSON_LD-->/;
  if (headBlockRegex.test(html)) {
    html = html.replace(headBlockRegex, headTags);
  } else if (html.includes('<!--app-head-->')) {
    html = html
      .replace('<!--app-head-->', headTags)
      .replace('<!--SSR_JSON_LD-->', '');
  } else if (html.includes('<!--SSR_JSON_LD-->')) {
    html = html.replace('<!--SSR_JSON_LD-->', headTags);
  } else {
    html = html.replace('</head>', `    ${headTags}\n  </head>`);
  }

  return html
    .replace('<!--app-html-->', appHtml)
    .replace('<!--app-data-->', dataScript);
}

export function renderFallbackHtml(pathname: string, baseUrl: string): string {
  const fallbackData = resolveRouteSeoFallback(pathname, baseUrl);
  const template = getHtmlTemplate();
  const headTags = buildHeadTags(fallbackData.seo, fallbackData.baseUrl);
  const dataScript = `<script>window.__INITIAL_DATA__=${safeJsonForHtml(fallbackData)};</script>`;
  return injectHeadAndBody(template, headTags, '', dataScript);
}

export async function renderSsrPage(
  req: Request,
  toolDb: ToolDatabase,
): Promise<{ statusCode: number; html: string }> {
  const baseUrl = resolveRequestBaseUrl(req);
  let initialData: InitialRouteData;
  try {
    initialData = await resolveRouteData(req, toolDb);
  } catch (err) {
    console.error('SSR route metadata DB fallback for', req.originalUrl, err);
    initialData = resolveRouteSeoFallback(req.path || '/', baseUrl);
  }

  const template = getHtmlTemplate();
  const headTags = buildHeadTags(initialData.seo, initialData.baseUrl);
  const dataScript = `<script>window.__INITIAL_DATA__=${safeJsonForHtml(initialData)};</script>`;

  let appHtml = '';
  const renderFn = await getRenderFn();
  if (
    renderFn &&
    initialData.routeType !== 'dashboard' &&
    initialData.routeType !== 'admin'
  ) {
    try {
      appHtml = renderFn(req.originalUrl || req.url, initialData);
    } catch (err) {
      console.error('SSR render fallback for', req.originalUrl, err);
    }
  }

  const html = injectHeadAndBody(template, headTags, appHtml, dataScript);

  return {
    statusCode: initialData.statusCode,
    html,
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function buildSitemapXml(
  baseUrl: string,
  toolDb: ToolDatabase,
): Promise<string> {
  let entries: Array<{ slug: string; category: string; created_at: string }> = [];
  try {
    entries = await toolDb.listSitemapEntries();
  } catch (err) {
    console.error('Sitemap entries DB fallback:', err);
  }

  const latestTimestamp =
    entries[0]?.created_at?.slice(0, 10) ||
    new Date().toISOString().slice(0, 10);

  const urls: Array<{
    loc: string;
    lastmod: string;
    changefreq: string;
    priority: string;
  }> = [
    {
      loc: `${baseUrl}/`,
      lastmod: latestTimestamp,
      changefreq: 'daily',
      priority: '1.0',
    },
    {
      loc: `${baseUrl}/about`,
      lastmod: latestTimestamp,
      changefreq: 'monthly',
      priority: '0.7',
    },
  ];

  for (const collection of BEST_COLLECTIONS) {
    urls.push({
      loc: `${baseUrl}/best/${collection.slug}`,
      lastmod: latestTimestamp,
      changefreq: 'weekly',
      priority: '0.9',
    });
  }

  for (const category of TOOL_CATEGORIES) {
    const catEntries = entries.filter((e) => e.category === category);
    const catLastMod =
      catEntries[0]?.created_at?.slice(0, 10) || latestTimestamp;
    urls.push({
      loc: `${baseUrl}/category/${categoryToSlug(category)}`,
      lastmod: catLastMod,
      changefreq: 'weekly',
      priority: '0.85',
    });
  }

  for (const entry of entries) {
    const encoded = encodeURIComponent(entry.slug);
    const lastmod = entry.created_at.slice(0, 10);
    urls.push({
      loc: `${baseUrl}/tool/${encoded}`,
      lastmod,
      changefreq: 'weekly',
      priority: '0.9',
    });
    urls.push({
      loc: `${baseUrl}/guide/${encoded}`,
      lastmod,
      changefreq: 'weekly',
      priority: '0.85',
    });
    urls.push({
      loc: `${baseUrl}/alternatives/${encoded}`,
      lastmod,
      changefreq: 'weekly',
      priority: '0.85',
    });
  }

  const body = urls
    .map(
      (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

export function buildRobotsTxt(baseUrl: string = PRODUCTION_SITE_URL): string {
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Disallow: /dashboard

Sitemap: ${baseUrl}/sitemap.xml
`;
}
