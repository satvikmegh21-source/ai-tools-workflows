import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Request } from 'express';
import {
  buildAboutSeo,
  buildAdminSeo,
  buildCategorySeo,
  buildCompareSeo,
  buildDashboardSeo,
  buildHomeSeo,
  buildNotFoundSeo,
  buildToolSeo,
  categoryToSlug,
  normalizeBaseUrl,
  slugToCategory,
  type InitialRouteData,
  type SeoMetadata,
} from '../shared/seo';
import { TOOL_CATEGORIES, TOOL_INTERFACES, type ToolInterface } from '../shared/types';
import { isValidSlug } from '../shared/security';
import type { ToolDatabase } from './db';

type RenderFn = (url: string, initialData: InitialRouteData) => string;

let cachedTemplate: string | null = null;
let cachedRenderFn: RenderFn | null = null;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForHtml(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function resolveRequestBaseUrl(req: Request): string {
  const configured = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL;
  if (configured && configured.trim()) {
    return normalizeBaseUrl(configured);
  }
  const host = req.get('host');
  if (host) {
    return normalizeBaseUrl(`${req.protocol}://${host}`);
  }
  return 'http://localhost:3001';
}

export function buildHeadTags(seo: SeoMetadata, baseUrl: string): string {
  const canonicalUrl = `${baseUrl}${seo.canonicalPath}`;
  const robots = seo.robots ?? 'index, follow';

  const tags = [
    `<title>${escapeHtml(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`,
    `<meta name="robots" content="${escapeHtml(robots)}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`,
    `<meta property="og:type" content="${escapeHtml(seo.ogType)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:site_name" content="KoshAI" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`,
  ];

  for (const schema of seo.jsonLd) {
    tags.push(
      `<script data-seo-jsonld="true" type="application/ld+json">${safeJsonForHtml(schema)}</script>`,
    );
  }

  return tags.join('\n    ');
}

export async function resolveRouteData(
  req: Request,
  toolDb: ToolDatabase,
): Promise<InitialRouteData> {
  const baseUrl = resolveRequestBaseUrl(req);
  const pathname = req.path || '/';

  if (pathname === '/') {
    const search =
      typeof req.query.search === 'string' ? req.query.search : '';
    const category =
      typeof req.query.category === 'string' ? req.query.category : '';
    const pricing =
      typeof req.query.pricing === 'string' ? req.query.pricing : '';
    const sort = req.query.sort === 'newest' ? 'newest' : 'popular';
    const typeParam =
      typeof req.query.type === 'string' ? req.query.type : 'all';
    const entryType =
      typeParam === 'agent' || typeParam === 'tool' ? typeParam : 'all';
    const pageRaw = Number.parseInt(String(req.query.page ?? '1'), 10);
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
    const isTruthy = (val: unknown) => val === '1' || val === 'true';
    const rawIfaces =
      typeof req.query.interface === 'string'
        ? req.query.interface
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter((s): s is ToolInterface =>
              (TOOL_INTERFACES as readonly string[]).includes(s),
            )
        : [];

    const toolsData = await toolDb.listTools({
      search,
      category,
      pricing,
      entryType,
      sort,
      page,
      limit: 12,
      openSource: isTruthy(req.query.openSource),
      freeOrByok: isTruthy(req.query.freeOrByok),
      local: isTruthy(req.query.local),
      mcp: isTruthy(req.query.mcp),
      interfaces: rawIfaces,
    });
    const totalAll = toolsData.entryCounts?.all ?? toolsData.categoryCounts.All ?? toolsData.pagination.total;
    return {
      routeType: 'home',
      path: pathname,
      statusCode: 200,
      baseUrl,
      toolsData,
      seo: buildHomeSeo(baseUrl, totalAll),
    };
  }

  if (pathname === '/compare') {
    const rawTools =
      typeof req.query.tools === 'string'
        ? req.query.tools
        : typeof req.query.compare === 'string'
          ? req.query.compare
          : '';
    const slugs = Array.from(
      new Set(
        rawTools
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter((s) => isValidSlug(s)),
      ),
    ).slice(0, 4);
    const compareTools = slugs.length > 0 ? await toolDb.getToolsBySlugs(slugs) : [];
    return {
      routeType: 'compare',
      path: pathname,
      statusCode: 200,
      baseUrl,
      compareTools,
      compareSlugs: slugs,
      seo: buildCompareSeo(
        baseUrl,
        compareTools.map((tool) => tool.name),
      ),
    };
  }

  if (pathname === '/about') {
    return {
      routeType: 'about',
      path: pathname,
      statusCode: 200,
      baseUrl,
      seo: buildAboutSeo(baseUrl),
    };
  }

  if (pathname === '/dashboard') {
    return {
      routeType: 'dashboard',
      path: pathname,
      statusCode: 200,
      baseUrl,
      seo: buildDashboardSeo(),
    };
  }

  if (pathname === '/admin' || pathname === '/admin/login') {
    return {
      routeType: 'admin',
      path: pathname,
      statusCode: 200,
      baseUrl,
      seo: buildAdminSeo(pathname),
    };
  }

  if (pathname.startsWith('/category/')) {
    const slug = decodeURIComponent(pathname.slice('/category/'.length));
    const category = slug ? slugToCategory(slug) : null;
    if (!category || slug.includes('/')) {
      return {
        routeType: 'not-found',
        path: pathname,
        statusCode: 404,
        baseUrl,
        seo: buildNotFoundSeo(pathname),
      };
    }

    const toolsData = await toolDb.listTools({
      category,
      sort: 'popular',
      limit: 200,
    });
    return {
      routeType: 'category',
      path: pathname,
      statusCode: 200,
      baseUrl,
      category,
      toolsData,
      seo: buildCategorySeo(baseUrl, category, toolsData.tools),
    };
  }

  if (pathname.startsWith('/guide/')) {
    const slug = decodeURIComponent(pathname.slice('/guide/'.length));
    if (!slug || slug.includes('/')) {
      return {
        routeType: 'not-found',
        path: pathname,
        statusCode: 404,
        baseUrl,
        seo: buildNotFoundSeo(pathname),
      };
    }

    const tool = await toolDb.getToolBySlug(slug);
    if (!tool) {
      return {
        routeType: 'not-found',
        path: pathname,
        statusCode: 404,
        baseUrl,
        seo: buildNotFoundSeo(pathname),
      };
    }

    const relatedTools = await toolDb.getRelatedTools(tool.category, tool.slug, 4);
    return {
      routeType: 'guide',
      path: pathname,
      statusCode: 200,
      baseUrl,
      toolDetail: tool,
      relatedTools,
      seo: buildToolSeo(baseUrl, tool),
    };
  }

  return {
    routeType: 'not-found',
    path: pathname,
    statusCode: 404,
    baseUrl,
    seo: buildNotFoundSeo(pathname),
  };
}

function getHtmlTemplate(): string {
  if (cachedTemplate) return cachedTemplate;

  const clientHtmlPath = path.resolve(process.cwd(), 'dist', 'client', 'index.html');
  const rootHtmlPath = path.resolve(process.cwd(), 'index.html');
  const target = fs.existsSync(clientHtmlPath) ? clientHtmlPath : rootHtmlPath;
  const html = fs.readFileSync(target, 'utf8');

  if (fs.existsSync(clientHtmlPath)) {
    cachedTemplate = html;
  }
  return html;
}

async function getRenderFn(): Promise<RenderFn | null> {
  if (cachedRenderFn) return cachedRenderFn;

  const ssrEntryPath = path.resolve(
    process.cwd(),
    'dist',
    'server',
    'entry-server.js',
  );
  if (!fs.existsSync(ssrEntryPath)) {
    return null;
  }

  const mod = (await import(pathToFileURL(ssrEntryPath).href)) as {
    render?: RenderFn;
  };
  if (typeof mod.render === 'function') {
    cachedRenderFn = mod.render;
    return cachedRenderFn;
  }
  return null;
}

export async function renderSsrPage(
  req: Request,
  toolDb: ToolDatabase,
): Promise<{ statusCode: number; html: string }> {
  const initialData = await resolveRouteData(req, toolDb);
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

  const html = template
    .replace('<!--app-head-->', headTags)
    .replace('<!--app-html-->', appHtml)
    .replace('<!--app-data-->', dataScript);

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
  const entries = await toolDb.listSitemapEntries();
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
    urls.push({
      loc: `${baseUrl}/guide/${encodeURIComponent(entry.slug)}`,
      lastmod: entry.created_at.slice(0, 10),
      changefreq: 'weekly',
      priority: '0.9',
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

export function buildRobotsTxt(baseUrl: string): string {
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Disallow: /dashboard

Sitemap: ${baseUrl}/sitemap.xml
`;
}
