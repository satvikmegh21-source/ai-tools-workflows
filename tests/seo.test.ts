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
    assert.match(xml, /<loc>http:\/\/localhost:3001\/guide\/claude-sonnet<\/loc>/);
    assert.match(xml, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  });
});
