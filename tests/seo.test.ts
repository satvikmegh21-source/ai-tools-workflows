import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createToolDatabase, type ToolDatabase } from '../server/db';
import { createApp } from '../server/index';

function extractJsonLdBlocks(html: string): Array<Record<string, unknown>> {
  const matches = [
    ...html.matchAll(
      /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
    ),
  ];
  return matches.map((m) => JSON.parse(m[1]) as Record<string, unknown>);
}

function countH1Tags(html: string): number {
  const matches = html.match(/<h1[\s>]/g);
  return matches ? matches.length : 0;
}

function stripSsrComments(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, '');
}

describe('Technical SEO, SSR & Crawlability', () => {
  let toolDb: ToolDatabase;
  let baseUrl: string;
  let server: ReturnType<ReturnType<typeof createApp>['listen']>;

  before(async () => {
    toolDb = await createToolDatabase(':memory:');
    const app = createApp(toolDb);
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    await toolDb.close();
  });

  it('renders complete SSR HTML on / with single H1, canonical, FAQPage JSON-LD, and directory links', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();

    assert.equal(countH1Tags(html), 1, 'Home route must contain exactly 1 <h1>');
    assert.match(html, /<meta name="google-site-verification" content="Mb4v9UC83mAoi8pbMud3e4ovkvoqjuRhgZpbDEEtYQg" \/>/);
    assert.match(html, /<link rel="icon" type="image\/png" href="\/logo\.png\?v=2" \/>/);
    assert.match(html, /<link rel="shortcut icon" href="\/logo\.png\?v=2" \/>/);
    assert.match(html, /<link rel="apple-touch-icon" href="\/logo\.png\?v=2" \/>/);
    assert.match(html, /<link rel="canonical" href="http:\/\/localhost:3001\/" \/>/);
    assert.match(html, /<meta name="description" content="[^"]+"/);
    assert.match(html, /href="\/guide\/claude-sonnet"/);
    assert.match(html, /href="\/category\/coding-and-dev"/);
    assert.match(html, /href="\/about"/);
    assert.match(html, /Add New/);
    assert.match(html, /Discover Agents/);
    assert.match(html, /Theme: Light/);
    assert.doesNotMatch(html, /Admin Sign In/);
    assert.doesNotMatch(html, /Curator Admin/);

    const schemas = extractJsonLdBlocks(html);
    assert.ok(
      schemas.some((s) => s['@type'] === 'WebSite'),
      'Expected WebSite JSON-LD on /',
    );
    assert.ok(
      schemas.some((s) => s['@type'] === 'FAQPage'),
      'Expected FAQPage JSON-LD on /',
    );
  });

  it('strips filter query params on / canonical tag so duplicate filter URLs consolidate', async () => {
    const res = await fetch(`${baseUrl}/?category=Coding+%26+Dev&pricing=Freemium`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /<meta name="google-site-verification" content="Mb4v9UC83mAoi8pbMud3e4ovkvoqjuRhgZpbDEEtYQg" \/>/);
    assert.match(html, /<link rel="icon" type="image\/png" href="\/logo\.png\?v=2" \/>/);
    assert.match(html, /<link rel="shortcut icon" href="\/logo\.png\?v=2" \/>/);
    assert.match(html, /<link rel="apple-touch-icon" href="\/logo\.png\?v=2" \/>/);
    assert.match(html, /<link rel="canonical" href="http:\/\/localhost:3001\/" \/>/);
  });

  it('renders SSR HTML for /category/:slug with BreadcrumbList & FAQPage JSON-LD', async () => {
    const res = await fetch(`${baseUrl}/category/coding-and-dev`);
    assert.equal(res.status, 200);
    const html = stripSsrComments(await res.text());

    assert.equal(countH1Tags(html), 1);
    assert.match(html, /Coding &amp; Dev: AI Tools/);
    assert.match(
      html,
      /<link rel="canonical" href="http:\/\/localhost:3001\/category\/coding-and-dev" \/>/,
    );
    assert.match(html, /aria-label="Breadcrumb"/);

    const schemas = extractJsonLdBlocks(html);
    assert.ok(schemas.some((s) => s['@type'] === 'BreadcrumbList'));
    assert.ok(schemas.some((s) => s['@type'] === 'FAQPage'));
  });

  it('renders SSR HTML for /guide/:slug with single H1, BreadcrumbList, FAQPage, Person JSON-LD, curator bio, and related tools', async () => {
    const res = await fetch(`${baseUrl}/guide/claude-sonnet`);
    assert.equal(res.status, 200);
    const html = stripSsrComments(await res.text());

    assert.equal(countH1Tags(html), 1);
    assert.match(html, /Claude: How to Use &amp; Best Prompts/);
    assert.match(
      html,
      /<link rel="canonical" href="http:\/\/localhost:3001\/guide\/claude-sonnet" \/>/,
    );
    assert.match(html, /Tested &amp; curated by Satvik, B\.Tech CS student/);
    assert.match(html, /Claude Models, Agents &amp; Modes/);
    assert.match(html, /Claude Opus 4/);
    assert.match(html, /Claude Code/);
    assert.match(html, /Related AI Tools &amp; Guides/);
    assert.match(html, /aria-label="Breadcrumb"/);

    const schemas = extractJsonLdBlocks(html);
    assert.ok(schemas.some((s) => s['@type'] === 'BreadcrumbList'));
    assert.ok(schemas.some((s) => s['@type'] === 'FAQPage'));
    assert.ok(schemas.some((s) => s['@type'] === 'Person'));
  });

  it('renders SSR HTML for /about with Person Schema.org JSON-LD', async () => {
    const res = await fetch(`${baseUrl}/about`);
    assert.equal(res.status, 200);
    const html = await res.text();

    assert.equal(countH1Tags(html), 1);
    assert.match(html, /About KoshAI &amp; Our Review Methodology/);
    assert.match(html, /<link rel="canonical" href="http:\/\/localhost:3001\/about" \/>/);

    const schemas = extractJsonLdBlocks(html);
    const person = schemas.find((s) => s['@type'] === 'Person');
    assert.ok(person, 'Expected Person JSON-LD on /about');
    assert.equal(person.name, 'Satvik');
  });

  it('serves /admin and /admin/login directly with 200 and noindex, nofollow', async () => {
    for (const route of ['/admin', '/admin/login']) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200);
      const html = await res.text();
      assert.match(html, /<meta name="robots" content="noindex, nofollow" \/>/);
    }
  });

  it('returns genuine 404 Not Found for missing pages, categories, and guides', async () => {
    const missingPage = await fetch(`${baseUrl}/this-page-does-not-exist`);
    assert.equal(missingPage.status, 404);
    const missingPageHtml = await missingPage.text();
    assert.equal(countH1Tags(missingPageHtml), 1);
    assert.match(missingPageHtml, /Page Not Found/);

    const missingGuide = await fetch(`${baseUrl}/guide/nonexistent-tool-abc`);
    assert.equal(missingGuide.status, 404);

    const missingCategory = await fetch(`${baseUrl}/category/nonexistent-cat`);
    assert.equal(missingCategory.status, 404);
  });

  it('normalizes trailing slashes with a single 301 redirect (no redirect chains)', async () => {
    const res = await fetch(`${baseUrl}/about/`, { redirect: 'manual' });
    assert.equal(res.status, 301);
    assert.equal(res.headers.get('location'), '/about');
  });

  it('generates dynamic /sitemap.xml and /robots.txt covering all routes and tools', async () => {
    const robotsRes = await fetch(`${baseUrl}/robots.txt`);
    assert.equal(robotsRes.status, 200);
    const robots = await robotsRes.text();
    assert.match(robots, /Disallow: \/admin/);
    assert.match(robots, /Disallow: \/api\//);
    assert.match(robots, /Sitemap: http:\/\/localhost:3001\/sitemap\.xml/);

    const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    const xml = await sitemapRes.text();
    assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
    assert.match(xml, /<loc>http:\/\/localhost:3001\/<\/loc>/);
    assert.match(xml, /<loc>http:\/\/localhost:3001\/about<\/loc>/);
    assert.match(xml, /<loc>http:\/\/localhost:3001\/category\/coding-and-dev<\/loc>/);
    assert.match(xml, /<loc>http:\/\/localhost:3001\/best\/open-source-ai-agents<\/loc>/);
    assert.match(xml, /<loc>http:\/\/localhost:3001\/best\/mcp-servers<\/loc>/);
    assert.match(xml, /<loc>http:\/\/localhost:3001\/tool\/claude-sonnet<\/loc>/);
    assert.match(xml, /<loc>http:\/\/localhost:3001\/guide\/claude-sonnet<\/loc>/);
    assert.match(xml, /<loc>http:\/\/localhost:3001\/alternatives\/claude-sonnet<\/loc>/);
    assert.match(xml, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
    assert.match(
      sitemapRes.headers.get('cache-control') ?? '',
      /s-maxage=3600/,
    );
  });

  it('renders SSR HTML & metadata for /tool/:slug, /alternatives/:slug, /best/:collectionSlug, and /compare', async () => {
    // 1. /tool/:slug with SoftwareApplication JSON-LD and Alternatives link
    const toolRes = await fetch(`${baseUrl}/tool/cursor`);
    assert.equal(toolRes.status, 200);
    const toolHtml = stripSsrComments(await toolRes.text());
    assert.equal(countH1Tags(toolHtml), 1);
    assert.match(
      toolHtml,
      /<title>Cursor — Features, Pricing, MCP &amp; Workflow Playbook \| KoshAI<\/title>/,
    );
    assert.match(
      toolHtml,
      /<meta property="og:title" content="Cursor — Features, Pricing, MCP &amp; Workflow Playbook \| KoshAI" \/>/,
    );
    assert.match(
      toolHtml,
      /<link rel="canonical" href="http:\/\/localhost:3001\/tool\/cursor" \/>/,
    );
    assert.match(toolHtml, /href="\/alternatives\/cursor"/);
    const toolSchemas = extractJsonLdBlocks(toolHtml);
    assert.ok(
      toolSchemas.some((s) => s['@type'] === 'SoftwareApplication'),
      'Expected SoftwareApplication JSON-LD on /tool/:slug',
    );

    // 2. /alternatives/:slug with ItemList JSON-LD and open-source/free priority
    const altRes = await fetch(`${baseUrl}/alternatives/cursor`);
    assert.equal(altRes.status, 200);
    const altHtml = stripSsrComments(await altRes.text());
    assert.equal(countH1Tags(altHtml), 1);
    assert.match(
      altHtml,
      /<title>Best Open-Source &amp; Free Alternatives to Cursor \(2026\) \| KoshAI<\/title>/,
    );
    assert.match(
      altHtml,
      /<link rel="canonical" href="http:\/\/localhost:3001\/alternatives\/cursor" \/>/,
    );
    const altSchemas = extractJsonLdBlocks(altHtml);
    assert.ok(
      altSchemas.some((s) => s['@type'] === 'ItemList'),
      'Expected ItemList JSON-LD on /alternatives/:slug',
    );

    // 3. /best/:collectionSlug (open-source-ai-agents & mcp-servers)
    const bestRes = await fetch(`${baseUrl}/best/open-source-ai-agents`);
    assert.equal(bestRes.status, 200);
    const bestHtml = stripSsrComments(await bestRes.text());
    assert.equal(countH1Tags(bestHtml), 1);
    assert.match(
      bestHtml,
      /<title>Best Open-Source AI Agents &amp; Coding Tools \(2026\) \| KoshAI<\/title>/,
    );
    assert.match(
      bestHtml,
      /<link rel="canonical" href="http:\/\/localhost:3001\/best\/open-source-ai-agents" \/>/,
    );
    const bestSchemas = extractJsonLdBlocks(bestHtml);
    assert.ok(
      bestSchemas.some((s) => s['@type'] === 'ItemList'),
      'Expected ItemList JSON-LD on /best/:collectionSlug',
    );

    // 4. /compare?tools=cursor,claude-sonnet dynamic title
    const cmpRes = await fetch(`${baseUrl}/compare?tools=cursor,claude-sonnet`);
    assert.equal(cmpRes.status, 200);
    const cmpHtml = await cmpRes.text();
    assert.match(cmpHtml, /<title>Compare Cursor vs Claude \| KoshAI<\/title>/);

    // 5. Missing collection / alternative returns genuine 404
    const missingBest = await fetch(`${baseUrl}/best/unknown-collection`);
    assert.equal(missingBest.status, 404);
    const missingAlt = await fetch(`${baseUrl}/alternatives/nonexistent-tool`);
    assert.equal(missingAlt.status, 404);
  });

  it('escapes HTML meta attributes safely and provides /api/tools/:slug/alternatives JSON', async () => {
    const altApiRes = await fetch(`${baseUrl}/api/tools/cursor/alternatives`);
    assert.equal(altApiRes.status, 200);
    const altApiBody = (await altApiRes.json()) as {
      ok: boolean;
      target: { slug: string };
      alternatives: Array<{ slug: string; is_open_source?: boolean }>;
    };
    assert.equal(altApiBody.ok, true);
    assert.equal(altApiBody.target.slug, 'cursor');
    assert.ok(altApiBody.alternatives.length >= 1);
    assert.ok(altApiBody.alternatives.every((a) => a.slug !== 'cursor'));

    // Footer internal linking hub on / links directly to /best/* and /alternatives/*
    const homeRes = await fetch(`${baseUrl}/`);
    const homeHtml = await homeRes.text();
    assert.match(homeHtml, /Popular Searches &amp; Collections/);
    assert.match(homeHtml, /href="\/best\/open-source-ai-agents"/);
    assert.match(homeHtml, /href="\/alternatives\/cursor"/);

    // Raw PNG/ICO favicon endpoints return image bytes (never HTML fallback)
    const logoRes = await fetch(`${baseUrl}/logo.png?v=2`);
    assert.equal(logoRes.status, 200);
    assert.match(logoRes.headers.get('content-type') ?? '', /image\/png/i);
    const logoBuf = Buffer.from(await logoRes.arrayBuffer());
    assert.ok(logoBuf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])));

    const icoRes = await fetch(`${baseUrl}/favicon.ico`);
    assert.equal(icoRes.status, 200);
    assert.match(
      icoRes.headers.get('content-type') ?? '',
      /image\/(x-icon|vnd\.microsoft\.icon|png)/i,
    );
  });
});
