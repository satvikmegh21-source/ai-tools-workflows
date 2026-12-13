import type { IncomingMessage } from 'node:http';
import type { Request } from 'express';
import {
  buildAboutSeo,
  buildAdminSeo,
  buildAlternativesSeo,
  buildBestCollectionSeo,
  buildCategorySeo,
  buildCompareSeo,
  buildDashboardSeo,
  buildHomeSeo,
  buildNotFoundSeo,
  buildToolRouteSeo,
  buildToolSeo,
  getBestCollectionBySlug,
  normalizeBaseUrl,
  slugToCategory,
  type InitialRouteData,
  type SeoMetadata,
} from '../shared/seo';
import { isValidSlug } from '../shared/security';
import { TOOL_INTERFACES, type ToolInterface } from '../shared/types';
import type { ToolDatabase } from './db';

export const PRODUCTION_SITE_URL = 'https://koshai-orcin.vercel.app';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeJsonForHtml(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function resolveRequestBaseUrl(req?: Request | IncomingMessage): string {
  const configured = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL;
  if (configured && configured.trim()) {
    return normalizeBaseUrl(configured);
  }
  if (process.env.VERCEL) {
    return PRODUCTION_SITE_URL;
  }
  if (req && 'get' in req && typeof req.get === 'function') {
    const host = req.get('host');
    if (host) {
      return normalizeBaseUrl(`${req.protocol || 'http'}://${host}`);
    }
  }
  const rawHost = req?.headers?.host;
  if (typeof rawHost === 'string' && rawHost.trim()) {
    const isLocal =
      rawHost.startsWith('localhost') || rawHost.startsWith('127.0.0.1');
    return normalizeBaseUrl(`${isLocal ? 'http' : 'https'}://${rawHost}`);
  }
  return process.env.NODE_ENV === 'production'
    ? PRODUCTION_SITE_URL
    : 'http://localhost:3001';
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

function parseTruthyFlag(val: unknown): boolean {
  return val === '1' || val === 'true';
}

function parseInterfaceList(raw: unknown): ToolInterface[] {
  if (typeof raw !== 'string') return [];
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ToolInterface =>
      (TOOL_INTERFACES as readonly string[]).includes(s),
    );
}

export function resolveRouteSeoFallback(
  pathname: string,
  baseUrl: string,
): InitialRouteData {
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
  if (pathname === '/compare') {
    return {
      routeType: 'compare',
      path: pathname,
      statusCode: 200,
      baseUrl,
      seo: buildCompareSeo(baseUrl, []),
    };
  }
  if (pathname.startsWith('/best/')) {
    const slug = decodeURIComponent(pathname.slice('/best/'.length));
    const collection = getBestCollectionBySlug(slug);
    if (collection && !slug.includes('/')) {
      return {
        routeType: 'best',
        path: pathname,
        statusCode: 200,
        baseUrl,
        collectionSlug: collection.slug,
        seo: buildBestCollectionSeo(baseUrl, collection, []),
      };
    }
  }
  if (pathname.startsWith('/category/')) {
    const slug = decodeURIComponent(pathname.slice('/category/'.length));
    const category = slug ? slugToCategory(slug) : null;
    if (category && !slug.includes('/')) {
      return {
        routeType: 'category',
        path: pathname,
        statusCode: 200,
        baseUrl,
        category,
        seo: buildCategorySeo(baseUrl, category, []),
      };
    }
  }

  return {
    routeType: 'home',
    path: '/',
    statusCode: 200,
    baseUrl,
    seo: buildHomeSeo(baseUrl, 22),
  };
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

    const toolsData = await toolDb.listTools({
      search,
      category,
      pricing,
      entryType,
      sort,
      page,
      limit: 12,
      openSource: parseTruthyFlag(req.query.openSource),
      freeOrByok: parseTruthyFlag(req.query.freeOrByok),
      local: parseTruthyFlag(req.query.local),
      mcp: parseTruthyFlag(req.query.mcp),
      interfaces: parseInterfaceList(req.query.interface),
    });
    const totalAll =
      toolsData.entryCounts?.all ??
      toolsData.categoryCounts.All ??
      toolsData.pagination.total;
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
    const compareTools =
      slugs.length > 0 ? await toolDb.getToolsBySlugs(slugs) : [];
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

  if (pathname.startsWith('/best/')) {
    const collectionSlug = decodeURIComponent(pathname.slice('/best/'.length));
    const collection =
      collectionSlug && !collectionSlug.includes('/')
        ? getBestCollectionBySlug(collectionSlug)
        : null;
    if (!collection) {
      return {
        routeType: 'not-found',
        path: pathname,
        statusCode: 404,
        baseUrl,
        seo: buildNotFoundSeo(pathname),
      };
    }

    const toolsData = await toolDb.listTools({
      ...collection.filters,
      sort: 'popular',
      limit: 200,
    });
    return {
      routeType: 'best',
      path: pathname,
      statusCode: 200,
      baseUrl,
      collectionSlug: collection.slug,
      toolsData,
      seo: buildBestCollectionSeo(baseUrl, collection, toolsData.tools),
    };
  }

  if (pathname.startsWith('/alternatives/')) {
    const rawSlug = decodeURIComponent(
      pathname.slice('/alternatives/'.length),
    ).toLowerCase();
    if (!rawSlug || rawSlug.includes('/') || !isValidSlug(rawSlug)) {
      return {
        routeType: 'not-found',
        path: pathname,
        statusCode: 404,
        baseUrl,
        seo: buildNotFoundSeo(pathname),
      };
    }

    const result = await toolDb.getAlternativesForTool(rawSlug, 24);
    if (!result) {
      return {
        routeType: 'not-found',
        path: pathname,
        statusCode: 404,
        baseUrl,
        seo: buildNotFoundSeo(pathname),
      };
    }

    return {
      routeType: 'alternatives',
      path: pathname,
      statusCode: 200,
      baseUrl,
      alternativesTarget: result.target,
      alternativesList: result.alternatives,
      seo: buildAlternativesSeo(baseUrl, result.target, result.alternatives),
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

  if (pathname.startsWith('/tool/') || pathname.startsWith('/guide/')) {
    const isToolRoute = pathname.startsWith('/tool/');
    const prefix = isToolRoute ? '/tool/' : '/guide/';
    const slug = decodeURIComponent(pathname.slice(prefix.length)).toLowerCase();
    if (!slug || slug.includes('/') || !isValidSlug(slug)) {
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

    const relatedTools = await toolDb.getRelatedTools(
      tool.category,
      tool.slug,
      4,
    );
    return {
      routeType: isToolRoute ? 'tool' : 'guide',
      path: pathname,
      statusCode: 200,
      baseUrl,
      toolDetail: tool,
      relatedTools,
      seo: isToolRoute
        ? buildToolRouteSeo(baseUrl, tool)
        : buildToolSeo(baseUrl, tool),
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
