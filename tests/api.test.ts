import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import vercelHandler from '../api/index';
import vercelCatchAllHandler from '../api/[...route]';
import {
  buildPgPoolConfig,
  createToolDatabase,
  type ToolDatabase,
} from '../server/db';
import { createApp } from '../server/index';
import { SEED_TOOLS } from '../server/seedData';
import {
  deduplicateFetchedAgents,
  parseAwesomeBulletsMarkdown,
  parseE2bAwesomeMarkdown,
  parseGitHubSearchAgents,
  safeParseJsonPayload,
  syncAgentsFromFreeRegistries,
} from '../server/services/agentSyncService';
import { scoreAgentsForPreferences } from '../src/components/AgentMatcherModal';
import {
  extractTemplateVariables,
  inferCopyBlockType,
  interpolateTemplateVariables,
} from '../src/components/watermelon/CopyBlock';
import {
  ApiClientError,
  normalizeToolsListResponse,
  parseJsonResponse,
} from '../src/api/client';

describe('AI Tools Directory API', () => {
  let toolDb: ToolDatabase;
  let baseUrl: string;
  let server: ReturnType<ReturnType<typeof createApp>['listen']>;
  const savedEnv = {
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET,
  };

  before(async () => {
    toolDb = await createToolDatabase(':memory:');
    const app = createApp(toolDb);
    process.env.ADMIN_EMAIL = 'curator@koshai.test';
    process.env.ADMIN_PASSWORD = 'super-secret-test-password';
    process.env.ADMIN_SESSION_SECRET = 'test-session-secret-key-0123456789';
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
    if (savedEnv.ADMIN_EMAIL === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = savedEnv.ADMIN_EMAIL;
    if (savedEnv.ADMIN_PASSWORD === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = savedEnv.ADMIN_PASSWORD;
    if (savedEnv.ADMIN_SESSION_SECRET === undefined)
      delete process.env.ADMIN_SESSION_SECRET;
    else process.env.ADMIN_SESSION_SECRET = savedEnv.ADMIN_SESSION_SECRET;
  });

  it('auto-seeds at least 18 diverse AI tools across categories', async () => {
    const res = await fetch(`${baseUrl}/api/tools?limit=50`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.pagination.total >= 18);
    assert.equal(body.tools.length, body.pagination.total);
    assert.ok(body.categoryCounts['LLMs & Chat'] >= 3);
    assert.ok(body.categoryCounts['Coding & Dev'] >= 3);
  });

  it('supports server-side search, category, pricing, sort, and pagination', async () => {
    const res = await fetch(
      `${baseUrl}/api/tools?category=${encodeURIComponent('Coding & Dev')}&pricing=Freemium&sort=popular&page=1&limit=2`,
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.tools.length, 2);
    assert.equal(body.pagination.page, 1);
    assert.equal(body.pagination.limit, 2);
    assert.ok(body.pagination.total >= 3);
    for (const tool of body.tools) {
      assert.equal(tool.category, 'Coding & Dev');
      assert.equal(tool.pricing_model, 'Freemium');
    }

    const searchRes = await fetch(`${baseUrl}/api/tools?search=Claude`);
    assert.equal(searchRes.status, 200);
    const searchBody = await searchRes.json();
    assert.ok(
      searchBody.tools.some((t: { slug: string }) => t.slug === 'claude-sonnet'),
    );
  });

  it('returns full tool details joined with usage_guide on GET /api/tools/:slug', async () => {
    const res = await fetch(`${baseUrl}/api/tools/claude-sonnet`);
    assert.equal(res.status, 200);
    const tool = await res.json();
    assert.equal(tool.slug, 'claude-sonnet');
    assert.ok(tool.usage_guide);
    assert.ok(Array.isArray(tool.usage_guide.steps));
    assert.ok(tool.usage_guide.steps.length >= 3);
    assert.ok(Array.isArray(tool.usage_guide.starter_prompts));
    assert.ok(tool.usage_guide.starter_prompts.length >= 1);

    const missing = await fetch(`${baseUrl}/api/tools/nonexistent-tool-xyz`);
    assert.equal(missing.status, 404);
  });

  it('increments upvotes_count persistently on POST /api/tools/:slug/upvote', async () => {
    const beforeRes = await fetch(`${baseUrl}/api/tools/cursor`);
    const beforeTool = await beforeRes.json();

    const upvoteRes = await fetch(`${baseUrl}/api/tools/cursor/upvote`, {
      method: 'POST',
    });
    assert.equal(upvoteRes.status, 200);
    const updated = await upvoteRes.json();
    assert.equal(updated.upvotes_count, beforeTool.upvotes_count + 1);

    const afterRes = await fetch(`${baseUrl}/api/tools/cursor`);
    const afterTool = await afterRes.json();
    assert.equal(afterTool.upvotes_count, beforeTool.upvotes_count + 1);
  });

  it('blocks unauthenticated POST /api/tools and allows authenticated admin creation', async () => {
    const validPayload = {
      name: 'Linear Ask',
      tagline: 'Instant issue search and sprint summaries directly inside Linear.',
      description:
        'Linear Ask enables product and engineering teams to query issue history, generate project updates, and triage duplicate bug reports.',
      category: 'Productivity',
      pricing_model: 'Paid',
      official_url: 'https://linear.app',
      usage_guide: {
        overview:
          'Keep issue titles descriptive and link customer reports so Linear Ask summarizes blockers accurately.',
        steps: [
          {
            step_number: 1,
            title: 'Invoke Ask from Command Menu',
            instruction:
              'Press Cmd+K inside Linear and type Ask followed by a sprint or bug question.',
          },
        ],
        starter_prompts: [
          {
            label: 'Sprint Risk Digest',
            prompt_text:
              'List all high-priority issues in the active cycle that have had no updates in 4 days.',
          },
        ],
        best_practices: [
          'Tip: Scope queries to a specific team or cycle for faster, sharper answers.',
        ],
      },
    };

    // Unauthenticated creation & /api/admin endpoints must be rejected with 401
    const unauthEndpoints: Array<{ method: string; path: string; body?: unknown }> =
      [
        { method: 'POST', path: '/api/tools', body: validPayload },
        { method: 'GET', path: '/api/admin/tools' },
        { method: 'POST', path: '/api/admin/tools', body: validPayload },
        {
          method: 'PATCH',
          path: '/api/admin/tools/cursor',
          body: { is_featured: true },
        },
        { method: 'POST', path: '/api/admin/tools/cursor/approve' },
        { method: 'POST', path: '/api/admin/tools/cursor/reject' },
        { method: 'DELETE', path: '/api/admin/tools/cursor' },
      ];

    for (const check of unauthEndpoints) {
      const unauthRes = await fetch(`${baseUrl}${check.path}`, {
        method: check.method,
        headers: check.body ? { 'Content-Type': 'application/json' } : undefined,
        body: check.body ? JSON.stringify(check.body) : undefined,
      });
      assert.equal(
        unauthRes.status,
        401,
        `Expected 401 for unauthenticated ${check.method} ${check.path}`,
      );
    }

    // Invalid admin email/password must be rejected with 401
    const badLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'curator@koshai.test',
        password: 'wrong-password',
      }),
    });
    assert.equal(badLoginRes.status, 401);

    // Valid admin email + password login issues HttpOnly, SameSite=Lax signed session cookie
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'curator@koshai.test',
        password: 'super-secret-test-password',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.equal(loginBody.isAdmin, true);
    assert.equal(loginBody.email, 'curator@koshai.test');

    const setCookie = loginRes.headers.get('set-cookie');
    assert.ok(setCookie, 'Expected Set-Cookie header on admin login');
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);
    const cookiePair = setCookie.split(';')[0];

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.isAdmin, true);
    assert.equal(meBody.email, 'curator@koshai.test');

    // Invalid payload as admin returns 400
    const invalidRes = await fetch(`${baseUrl}/api/tools`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
      },
      body: JSON.stringify({ name: 'A' }),
    });
    assert.equal(invalidRes.status, 400);

    // Public community submission creates a pending tool hidden from public listing until approved
    const submitRes = await fetch(`${baseUrl}/api/tools/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload),
    });
    assert.equal(submitRes.status, 201);
    const submitted = await submitRes.json();
    assert.equal(submitted.slug, 'linear-ask');
    assert.equal(submitted.status, 'pending');

    const publicBeforeApprove = await fetch(`${baseUrl}/api/tools/linear-ask`);
    assert.equal(publicBeforeApprove.status, 404);

    // Admin approves, edits, rejects, approves, and deletes via /api/admin
    const approveRes = await fetch(
      `${baseUrl}/api/admin/tools/linear-ask/approve`,
      {
        method: 'POST',
        headers: { Cookie: cookiePair },
      },
    );
    assert.equal(approveRes.status, 200);
    const publicAfterApprove = await fetch(`${baseUrl}/api/tools/linear-ask`);
    assert.equal(publicAfterApprove.status, 200);

    const patchRes = await fetch(`${baseUrl}/api/admin/tools/linear-ask`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
      },
      body: JSON.stringify({ is_featured: true }),
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.is_featured, true);

    const rejectRes = await fetch(
      `${baseUrl}/api/admin/tools/linear-ask/reject`,
      {
        method: 'POST',
        headers: { Cookie: cookiePair },
      },
    );
    assert.equal(rejectRes.status, 200);
    const publicAfterReject = await fetch(`${baseUrl}/api/tools/linear-ask`);
    assert.equal(publicAfterReject.status, 404);

    const reapproveRes = await fetch(
      `${baseUrl}/api/admin/tools/linear-ask/approve`,
      {
        method: 'POST',
        headers: { Cookie: cookiePair },
      },
    );
    assert.equal(reapproveRes.status, 200);
  });

  it('preserves seeded upvotes baseline and persists real subscriber emails', async () => {
    const toolsRes = await fetch(`${baseUrl}/api/tools?limit=50`);
    const toolsBody = await toolsRes.json();
    const expectedUpvotesBySlug = new Map(
      SEED_TOOLS.map((item) => [item.slug, item.upvotes_count]),
    );
    for (const tool of toolsBody.tools) {
      if (tool.slug !== 'cursor' && expectedUpvotesBySlug.has(tool.slug)) {
        assert.equal(
          tool.upvotes_count,
          expectedUpvotesBySlug.get(tool.slug),
          `Expected seeded upvotes_count on ${tool.slug}`,
        );
      }
    }

    const beforeSubs = await fetch(`${baseUrl}/api/subscribers/count`).then((r) =>
      r.json(),
    );
    assert.equal(beforeSubs.total, 0);

    const badSub = await fetch(`${baseUrl}/api/subscribers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email' }),
    });
    assert.equal(badSub.status, 400);

    const goodSub = await fetch(`${baseUrl}/api/subscribers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'builder@example.com' }),
    });
    assert.equal(goodSub.status, 201);
    const subBody = await goodSub.json();
    assert.equal(subBody.created, true);
    assert.equal(subBody.total, 1);

    const afterSubs = await fetch(`${baseUrl}/api/subscribers/count`).then((r) =>
      r.json(),
    );
    assert.equal(afterSubs.total, 1);
  });

  it('requires admin auth on POST /api/admin/sync-agents and serves filtered GET /api/agents', async () => {
    const unauthSync = await fetch(`${baseUrl}/api/admin/sync-agents`, {
      method: 'POST',
    });
    assert.equal(unauthSync.status, 401);

    const ghSample = parseGitHubSearchAgents({
      items: [
        {
          name: 'browser-use',
          full_name: 'browser-use/browser-use',
          html_url: 'https://github.com/browser-use/browser-use',
          homepage: 'https://browser-use.com',
          description: 'Make websites accessible for AI agents via Playwright.',
          stargazers_count: 42000,
          language: 'Python',
          topics: ['ai-agent', 'browser'],
        },
        {
          name: 'evil-xss-agent',
          html_url: 'javascript:alert(1)',
          description: 'Malicious javascript URL should be stripped.',
          stargazers_count: 9999,
        },
      ],
    });
    assert.equal(ghSample.length, 1);
    assert.equal(ghSample[0].starsCount, 42000);

    const alothSample = parseAwesomeBulletsMarkdown(`
## Frameworks & Libraries
### Multi-Agent Orchestration
- [AG2](https://github.com/ag2ai/ag2) — Successor to AutoGen multi-agent framework for collaborative AI workflows.
### Research Papers
- [Ignored Paper](https://arxiv.org/abs/2401.00001) — Should not be imported as a runnable agent.
`);
    assert.equal(alothSample.length, 1);
    assert.equal(alothSample[0].name, 'AG2');

    const e2bSample = parseE2bAwesomeMarkdown(`
# Open source projects
## [AgentGPT](https://agentgpt.reworkd.ai/)
Browser-based autonomous GPT agent workspace
<details>
### Category
Multi-agent
### Description
- No-code autonomous goal planner running in the browser.
### Links
- [Website](https://agentgpt.reworkd.ai/)
- [GitHub](https://github.com/reworkd/AgentGPT)
</details>
`);
    assert.equal(e2bSample.length, 1);
    assert.equal(e2bSample[0].repoUrl, 'https://github.com/reworkd/AgentGPT');

    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('api.github.com')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                name: 'browser-use',
                full_name: 'browser-use/browser-use',
                html_url: 'https://github.com/browser-use/browser-use',
                homepage: 'https://browser-use.com',
                description: 'Make websites accessible for AI agents via Playwright.',
                stargazers_count: 42000,
                language: 'Python',
                topics: ['ai-agent', 'browser'],
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url.includes('aloth/awesome-ai-agents')) {
        return new Response(
          `## Frameworks\n### Coding\n- [Aider](https://github.com/Aider-AI/aider) — AI pair programming directly in your git terminal.\n- [Browser Use](https://github.com/browser-use/browser-use/) — Duplicate URL across sources should merge cleanly.\n`,
          { status: 200 },
        );
      }
      return new Response(
        `## [AgentGPT](https://agentgpt.reworkd.ai/)\nBrowser-based autonomous agent workspace\n<details>\n### Category\nMulti-agent\n### Description\n- Assigns goals and coordinates steps autonomously.\n### Links\n- [GitHub](https://github.com/reworkd/AgentGPT)\n</details>\n`,
        { status: 200 },
      );
    };

    const firstSync = await syncAgentsFromFreeRegistries(toolDb, {
      fetchFn: mockFetch,
    });
    assert.equal(firstSync.imported, 3);
    assert.equal(firstSync.updated, 0);

    // Re-running with identical data should skip instead of creating duplicates
    const secondSync = await syncAgentsFromFreeRegistries(toolDb, {
      fetchFn: mockFetch,
    });
    assert.equal(secondSync.imported, 0);
    assert.equal(secondSync.updated, 0);
    assert.equal(secondSync.skipped, 3);

    const agentsRes = await fetch(
      `${baseUrl}/api/agents?category=${encodeURIComponent('Browser & Computer Use')}&pricing=${encodeURIComponent('Open Source')}&search=browser`,
    );
    assert.equal(agentsRes.status, 200);
    const agentsBody = await agentsRes.json();
    assert.equal(agentsBody.agents.length, 1);
    assert.equal(agentsBody.agents[0].entry_type, 'agent');
    assert.equal(agentsBody.agents[0].stars_count, 42000);
    assert.ok(agentsBody.entryCounts.agent >= 3);

    const guideRes = await fetch(`${baseUrl}/api/tools/browser-use`);
    assert.equal(guideRes.status, 200);
    const guideBody = await guideRes.json();
    assert.ok(guideBody.usage_guide.steps.length >= 3);

    // Verify deduplicateFetchedAgents merges stars cleanly
    const merged = deduplicateFetchedAgents([
      ...ghSample,
      {
        name: 'Browser Use Duplicate',
        websiteUrl: 'https://browser-use.com/',
        repoUrl: 'https://github.com/browser-use/browser-use.git',
        tagline: 'Duplicate agent entry',
        description: 'Duplicate agent description with lower stars',
        starsCount: 100,
      },
    ]);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].stars_count, 42000);
  });

  it('safely handles HTML 404/500 responses, empty payloads, UTF-8 BOM, and malformed JSON across client, API, and sync', async () => {
    // 1. Client parseJsonResponse rejects HTML 500 without throwing SyntaxError: JSON.parse
    const htmlRes = new Response('<!DOCTYPE html><html><body>Server Error</body></html>', {
      status: 500,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
    await assert.rejects(
      () => parseJsonResponse(htmlRes, '/api/agents', 'Failed to fetch AI agents'),
      (err: unknown) => {
        assert.ok(err instanceof ApiClientError);
        assert.equal(err.status, 500);
        assert.equal(err.routePath, '/api/agents');
        assert.match(err.message, /\/api\/agents/);
        assert.match(err.message, /500/);
        assert.ok(!err.message.includes('JSON.parse'));
        return true;
      },
    );

    // 2. Client parseJsonResponse handles empty payload gracefully
    const emptyRes = new Response('', {
      status: 502,
      headers: { 'content-type': 'application/json' },
    });
    await assert.rejects(
      () => parseJsonResponse(emptyRes, '/api/tools'),
      (err: unknown) => {
        assert.ok(err instanceof ApiClientError);
        assert.equal(err.status, 502);
        assert.equal(err.routePath, '/api/tools');
        assert.match(err.message, /Empty JSON response body/);
        return true;
      },
    );

    // 3. Client parseJsonResponse handles malformed JSON starting with 'R' without raw JSON.parse error
    const malformedJsonRes = new Response('Rate limit exceeded', {
      status: 429,
      headers: { 'content-type': 'application/json' },
    });
    await assert.rejects(
      () => parseJsonResponse(malformedJsonRes, '/api/admin/sync-agents'),
      (err: unknown) => {
        assert.ok(err instanceof ApiClientError);
        assert.equal(err.status, 429);
        assert.match(err.message, /Malformed JSON payload/);
        assert.match(err.message, /\/api\/admin\/sync-agents/);
        return true;
      },
    );

    // 4. Client parseJsonResponse strips UTF-8 BOM from valid JSON payloads
    const bomRes = new Response('\uFEFF{"ok":true,"count":3}', {
      status: 200,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
    const parsedBom = await parseJsonResponse<{ ok: boolean; count: number }>(
      bomRes,
      '/api/health',
    );
    assert.deepEqual(parsedBom, { ok: true, count: 3 });

    // 5. Server /api/* error & missing endpoints always return Content-Type: application/json
    const apiRootMissing = await fetch(`${baseUrl}/api`);
    assert.equal(apiRootMissing.status, 404);
    assert.match(
      apiRootMissing.headers.get('content-type') ?? '',
      /application\/json/i,
    );
    const apiRootJson = await apiRootMissing.json();
    assert.equal(apiRootJson.error, 'API route not found');

    const nonexistentRes = await fetch(`${baseUrl}/api/nonexistent`);
    assert.equal(nonexistentRes.status, 404);
    assert.match(
      nonexistentRes.headers.get('content-type') ?? '',
      /application\/json/i,
    );
    const nonexistentJson = await nonexistentRes.json();
    assert.equal(nonexistentJson.error, 'API route not found');
    assert.equal(nonexistentJson.path, '/api/nonexistent');

    const badJsonPost = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: 'Rate-broken-body',
    });
    assert.equal(badJsonPost.status, 400);
    assert.match(
      badJsonPost.headers.get('content-type') ?? '',
      /application\/json/i,
    );
    const badJsonBody = await badJsonPost.json();
    assert.equal(badJsonBody.error, 'Invalid JSON request body.');

    // 6. Sync service safeParseJsonPayload & partial non-JSON upstream failure
    assert.throws(
      () => safeParseJsonPayload('<!DOCTYPE html>', 'GitHub Search API', 503, 'text/html'),
      /Unexpected non-JSON response/,
    );
    assert.deepEqual(
      safeParseJsonPayload('\uFEFF{"items":[]}', 'GitHub Search API', 200, 'application/json'),
      { items: [] },
    );

    const partialResilientSync = await syncAgentsFromFreeRegistries(toolDb, {
      fetchFn: async (input) => {
        const url = String(input);
        if (url.includes('api.github.com')) {
          return new Response('<html>502 Bad Gateway</html>', {
            status: 200,
            headers: { 'content-type': 'text/html' },
          });
        }
        if (url.includes('aloth/awesome-ai-agents')) {
          return new Response(
            `## Frameworks\n### Coding\n- [Safe Sync Agent](https://github.com/example/safe-sync-agent) — Resilient coding agent synced when another upstream returns HTML.\n`,
            { status: 200, headers: { 'content-type': 'text/plain' } },
          );
        }
        return new Response('', { status: 200 });
      },
    });
    assert.equal(partialResilientSync.imported, 1);
    assert.equal(partialResilientSync.sources[0].ok, false);
    assert.match(partialResilientSync.sources[0].error ?? '', /non-JSON response/i);
    assert.equal(partialResilientSync.sources[1].ok, true);
    assert.equal(partialResilientSync.sources[2].ok, false);
  });

  it('normalizes array/{tools}/{data} payloads, rejects HTTP 200 HTML index.html, and validates Vercel config', async () => {
    const sampleTool = {
      id: '1',
      slug: 'sample-tool',
      name: 'Sample Tool',
      tagline: 'Sample AI tool tagline for testing',
      description: 'Sample AI tool description for testing normalization.',
      category: 'Productivity' as const,
      pricing_model: 'Free' as const,
      official_url: 'https://example.com',
      logo_url: null,
      is_featured: false,
      upvotes_count: 0,
      created_at: new Date().toISOString(),
    };

    const fromArray = normalizeToolsListResponse([sampleTool], '/api/tools', 12);
    assert.equal(fromArray.tools.length, 1);
    assert.equal(fromArray.pagination.total, 1);
    assert.equal(fromArray.categoryCounts.All, 1);

    const fromItemsObj = normalizeToolsListResponse(
      { items: [sampleTool] },
      '/api/tools',
      12,
    );
    assert.equal(fromItemsObj.tools.length, 1);
    assert.equal(fromItemsObj.tools[0].slug, 'sample-tool');

    const fromDataObj = normalizeToolsListResponse(
      { data: [sampleTool] },
      '/api/tools',
      12,
    );
    assert.equal(fromDataObj.tools.length, 1);
    assert.equal(fromDataObj.tools[0].slug, 'sample-tool');

    const html200Res = new Response('<!doctype html><html><body>SPA</body></html>', {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
    await assert.rejects(
      () => parseJsonResponse(html200Res, '/api/tools', 'Failed to fetch tools'),
      (err: unknown) => {
        assert.ok(err instanceof ApiClientError);
        assert.equal(err.status, 200);
        assert.match(err.message, /HTML response/);
        assert.match(err.message, /\/api\/tools/);
        return true;
      },
    );

    // Verify GET /api/tools?sort=popular&page=1&limit=12 and /api/health
    const liveToolsRes = await fetch(`${baseUrl}/api/tools?sort=popular&page=1&limit=12`);
    assert.equal(liveToolsRes.status, 200);
    assert.match(
      liveToolsRes.headers.get('content-type') ?? '',
      /application\/json/i,
    );
    const liveToolsBody = await liveToolsRes.json();
    assert.ok(Array.isArray(liveToolsBody.tools));
    assert.ok(Array.isArray(liveToolsBody.items));
    assert.equal(typeof liveToolsBody.total, 'number');

    const nameSortRes = await fetch(`${baseUrl}/api/tools?sort=name&page=1&limit=5`);
    assert.equal(nameSortRes.status, 200);

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = await healthRes.json();
    assert.equal(healthBody.ok, true);
    assert.equal(healthBody.dbConnected, true);
    assert.equal(healthBody.db, true);
    assert.equal(healthBody.code, 'OK');
    assert.equal(typeof healthBody.timestamp, 'string');

    // Verify vercel.json, api/index.ts, & api/[...route].ts exports
    const vercelConfigPath = path.resolve(process.cwd(), 'vercel.json');
    const vercelConfig = JSON.parse(fs.readFileSync(vercelConfigPath, 'utf8')) as {
      outputDirectory: string;
      functions?: Record<string, { includeFiles?: string }>;
      rewrites: Array<{ source: string; destination: string }>;
      headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    assert.equal(vercelConfig.outputDirectory, 'dist/client');
    assert.equal(
      vercelConfig.functions?.['api/**/*.ts']?.includeFiles,
      'dist/server/**',
    );
    assert.equal(vercelConfig.rewrites[0]?.source, '/api/(.*)');
    assert.equal(vercelConfig.rewrites[0]?.destination, '/api/index');
    const sitemapRewrite = vercelConfig.rewrites.find(
      (r) => r.source === '/sitemap.xml',
    );
    assert.ok(sitemapRewrite?.destination.startsWith('/api/index'));
    const spaFallback = vercelConfig.rewrites.find(
      (r) =>
        r.source.includes('api(?:/|$)') &&
        r.destination.startsWith('/api/index'),
    );
    assert.ok(spaFallback);
    assert.ok(
      !new RegExp(`^${spaFallback.source.replace(/^\//, '')}$`).test('api/tools'),
      'SPA fallback must not capture /api/* paths',
    );
    assert.ok(
      !new RegExp(`^${spaFallback.source.replace(/^\//, '')}$`).test('api/tools/submit'),
      'SPA fallback must not capture POST /api/tools/submit',
    );
    assert.ok(
      !new RegExp(`^${spaFallback.source.replace(/^\//, '')}$`).test('assets/index-123.js'),
      'SPA fallback must not capture static /assets/* files',
    );
    assert.ok(
      !new RegExp(`^${spaFallback.source.replace(/^\//, '')}$`).test('logo.png'),
      'SPA fallback must not capture /logo.png',
    );
    assert.ok(
      !new RegExp(`^${spaFallback.source.replace(/^\//, '')}$`).test('favicon.ico'),
      'SPA fallback must not capture /favicon.ico',
    );
    assert.ok(
      vercelConfig.headers?.some((h) => h.source === '/api/(.*)'),
      'vercel.json should declare no-store headers on /api/(.*)',
    );
    assert.equal(typeof vercelHandler, 'function');
    assert.equal(typeof vercelCatchAllHandler, 'function');
  });

  it('handles empty query defaults, empty results, and structured 500 JSON error codes cleanly', async () => {
    const emptyParamsRes = await fetch(
      `${baseUrl}/api/tools?sort=&page=&limit=`,
    );
    assert.equal(emptyParamsRes.status, 200);
    const emptyParamsBody = await emptyParamsRes.json();
    assert.equal(emptyParamsBody.page, 1);
    assert.equal(emptyParamsBody.pagination.limit, 12);

    const noMatchRes = await fetch(
      `${baseUrl}/api/tools?search=zzz-definitely-missing-tool-999&sort=popular&page=1&limit=12`,
    );
    assert.equal(noMatchRes.status, 200);
    const noMatchBody = await noMatchRes.json();
    assert.deepEqual(noMatchBody.tools, []);
    assert.deepEqual(noMatchBody.items, []);
    assert.equal(noMatchBody.total, 0);
    assert.equal(noMatchBody.totalPages, 1);

    // Verify 500 JSON payload includes safe code & redacted detail without secrets in non-prod
    const failingDb = {
      ...toolDb,
      async listTools() {
        const err = new Error(
          'column "missing_col" does not exist on postgres://user:topsecret@db.neon.tech/neondb',
        ) as Error & { code?: string };
        err.code = '42703';
        throw err;
      },
    } as unknown as ToolDatabase;

    const failingApp = createApp(failingDb);
    const failServer = await new Promise<
      ReturnType<ReturnType<typeof createApp>['listen']>
    >((resolve) => {
      const s = failingApp.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const addr = failServer.address() as AddressInfo;
      const failRes = await fetch(
        `http://127.0.0.1:${addr.port}/api/tools?sort=popular&page=1&limit=12`,
      );
      assert.equal(failRes.status, 500);
      assert.match(
        failRes.headers.get('content-type') ?? '',
        /application\/json/i,
      );
      const failBody = await failRes.json();
      assert.equal(failBody.ok, false);
      assert.equal(failBody.error, 'Database query failed while loading data.');
      assert.equal(failBody.code, 'DB_QUERY_FAILED');
      assert.equal(failBody.pgCode, '42703');
      assert.ok(failBody.detail);
      assert.ok(!failBody.detail.includes('topsecret'));

      // Client helper preserves structured error + code + detail and nested Vercel error messages
      await assert.rejects(
        () =>
          parseJsonResponse(
            new Response(
              JSON.stringify({
                error: 'Internal server error',
                code: '42703',
                detail: 'column missing',
              }),
              {
                status: 500,
                headers: { 'content-type': 'application/json' },
              },
            ),
            '/api/tools?sort=popular&page=1&limit=12',
            'Failed to fetch tools',
          ),
        /Internal server error — code: 42703 — column missing.*HTTP 500/,
      );

      await assert.rejects(
        () =>
          parseJsonResponse(
            new Response(
              JSON.stringify({
                error: {
                  code: 'FUNCTION_INVOCATION_FAILED',
                  message: 'A server error has occurred',
                },
              }),
              {
                status: 500,
                headers: { 'content-type': 'application/json' },
              },
            ),
            '/api/tools',
            'Failed to fetch tools',
          ),
        /A server error has occurred — code: FUNCTION_INVOCATION_FAILED.*HTTP 500/,
      );

      // Production mode redacts detail while keeping code
      const prevNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const prodFailRes = await fetch(
          `http://127.0.0.1:${addr.port}/api/tools?sort=popular&page=1&limit=12`,
        );
        assert.equal(prodFailRes.status, 500);
        const prodFailBody = await prodFailRes.json();
        assert.equal(prodFailBody.ok, false);
        assert.equal(
          prodFailBody.error,
          'Database query failed while loading data.',
        );
        assert.equal(prodFailBody.code, 'DB_QUERY_FAILED');
        assert.equal(prodFailBody.pgCode, '42703');
        assert.equal(prodFailBody.detail, undefined);
      } finally {
        if (prevNodeEnv === undefined) {
          delete process.env.NODE_ENV;
        } else {
          process.env.NODE_ENV = prevNodeEnv;
        }
      }
    } finally {
      await new Promise<void>((resolve) => failServer.close(() => resolve()));
    }

    // Verify /api/health & /api/tools return structured DB_CONNECTION_FAILED JSON when DB ping fails
    const connErrDb = {
      ...toolDb,
      async ping() {
        const err = new Error(
          'connect ECONNREFUSED postgres://admin:secretpw@ep-example-pooler.neon.tech/neondb',
        ) as Error & { code?: string };
        err.code = 'ECONNREFUSED';
        throw err;
      },
    } as unknown as ToolDatabase;

    const connErrServer = await new Promise<
      ReturnType<ReturnType<typeof createApp>['listen']>
    >((resolve) => {
      const s = createApp(connErrDb).listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const connAddr = connErrServer.address() as AddressInfo;
      const badHealthRes = await fetch(
        `http://127.0.0.1:${connAddr.port}/api/health`,
      );
      assert.equal(badHealthRes.status, 503);
      const badHealthBody = await badHealthRes.json();
      assert.equal(badHealthBody.ok, false);
      assert.equal(badHealthBody.dbConnected, false);
      assert.equal(badHealthBody.code, 'DB_CONNECTION_FAILED');
      assert.equal(typeof badHealthBody.error, 'string');
      assert.equal(typeof badHealthBody.timestamp, 'string');
      assert.ok(!JSON.stringify(badHealthBody).includes('secretpw'));
    } finally {
      await new Promise<void>((resolve) => connErrServer.close(() => resolve()));
    }
  });

  it('returns structured 503 MISSING_DATABASE_URL JSON across serverless /api/tools and /api/health when DATABASE_URL is absent', async () => {
    const g = globalThis as typeof globalThis & { __koshaiAppPromise?: unknown };
    const savedAppPromise = g.__koshaiAppPromise;
    const savedEnvVars = {
      NODE_ENV: process.env.NODE_ENV,
      DATABASE_URL: process.env.DATABASE_URL,
      POSTGRES_PRISMA_URL: process.env.POSTGRES_PRISMA_URL,
      POSTGRES_URL: process.env.POSTGRES_URL,
      DATABASE_URL_UNPOOLED: process.env.DATABASE_URL_UNPOOLED,
      POSTGRES_URL_NON_POOLING: process.env.POSTGRES_URL_NON_POOLING,
    };

    g.__koshaiAppPromise = undefined;
    process.env.NODE_ENV = 'test';
    delete process.env.DATABASE_URL;
    delete process.env.POSTGRES_PRISMA_URL;
    delete process.env.POSTGRES_URL;
    delete process.env.DATABASE_URL_UNPOOLED;
    delete process.env.POSTGRES_URL_NON_POOLING;

    const serverlessHttp = http.createServer((req, res) => {
      void vercelHandler(req, res);
    });
    await new Promise<void>((resolve) =>
      serverlessHttp.listen(0, '127.0.0.1', () => resolve()),
    );

    try {
      const addr = serverlessHttp.address() as AddressInfo;
      const toolsRes = await fetch(
        `http://127.0.0.1:${addr.port}/api/tools?sort=popular&page=1&limit=12`,
      );
      assert.equal(toolsRes.status, 503);
      assert.match(
        toolsRes.headers.get('content-type') ?? '',
        /application\/json/i,
      );
      const toolsErrBody = await toolsRes.json();
      assert.equal(toolsErrBody.ok, false);
      assert.equal(toolsErrBody.code, 'MISSING_DATABASE_URL');
      assert.match(toolsErrBody.error, /DATABASE_URL/i);

      const healthRes = await fetch(`http://127.0.0.1:${addr.port}/api/health`);
      assert.equal(healthRes.status, 503);
      const healthErrBody = await healthRes.json();
      assert.equal(healthErrBody.ok, false);
      assert.equal(healthErrBody.dbConnected, false);
      assert.equal(healthErrBody.code, 'MISSING_DATABASE_URL');
      assert.equal(typeof healthErrBody.timestamp, 'string');
    } finally {
      await new Promise<void>((resolve) =>
        serverlessHttp.close(() => resolve()),
      );
      g.__koshaiAppPromise = savedAppPromise;
      for (const [k, v] of Object.entries(savedEnvVars)) {
        if (v === undefined) {
          delete process.env[k];
        } else {
          process.env[k] = v;
        }
      }
    }
  });

  it('handles POST /api/tools/submit through api/[...route].ts with JSON response (never 405 empty body)', async () => {
    const catchAllHttp = http.createServer((req, res) => {
      void vercelCatchAllHandler(req, res);
    });
    await new Promise<void>((resolve) =>
      catchAllHttp.listen(0, '127.0.0.1', () => resolve()),
    );

    const g = globalThis as typeof globalThis & { __koshaiAppPromise?: unknown };
    const savedAppPromise = g.__koshaiAppPromise;
    const savedNodeEnv = process.env.NODE_ENV;

    try {
      const memDb = await createToolDatabase(':memory:');
      const { createApp: mkApp } = await import('../server/index');
      g.__koshaiAppPromise = Promise.resolve(mkApp(memDb));

      const addr = catchAllHttp.address() as AddressInfo;
      const submitRes = await fetch(
        `http://127.0.0.1:${addr.port}/api/tools/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Vercel CatchAll Tool',
            tagline: 'Validates POST /api/tools/submit via catch-all function.',
            description:
              'Submitted through api/[...route].cjs to verify native Vercel POST handling.',
            category: 'LLMs & Chat',
            pricing_model: 'Freemium',
            official_url: 'https://example.com/catchall-tool',
            usage_guide: {
              overview: 'Provide clear context before running the tool.',
              steps: [
                {
                  step_number: 1,
                  title: 'Configure Context',
                  instruction: 'Set up your workspace prompt inputs cleanly.',
                },
              ],
              starter_prompts: [],
              best_practices: [],
              agents: [],
              video_tutorial_url: null,
            },
          }),
        },
      );

      assert.equal(submitRes.status, 201);
      assert.match(
        submitRes.headers.get('content-type') ?? '',
        /application\/json/i,
      );
      const created = await submitRes.json();
      assert.equal(created.name, 'Vercel CatchAll Tool');
      assert.equal(created.status, 'pending');
      await memDb.close();
    } finally {
      g.__koshaiAppPromise = savedAppPromise;
      if (savedNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = savedNodeEnv;
      await new Promise<void>((resolve) =>
        catchAllHttp.close(() => resolve()),
      );
    }
  });

  it('supports /api/login, /api/admin/login (JSON & form-urlencoded), strict cookie attributes, missing secret 503, and clamps 505 errors', async () => {
    const savedEnvVars = {
      NODE_ENV: process.env.NODE_ENV,
      VERCEL: process.env.VERCEL,
      ADMIN_EMAIL: process.env.ADMIN_EMAIL,
      ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
      ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET,
    };

    try {
      // Accidental leading/trailing whitespace in env vars is trimmed safely
      process.env.ADMIN_EMAIL = '  curator@koshai.test  ';
      process.env.ADMIN_PASSWORD = '  super-secret-pass-123  ';
      process.env.ADMIN_SESSION_SECRET = 'test-session-secret-key-0123456789';

      // Empty credentials -> 400 JSON
      const emptyLoginRes = await fetch(`${baseUrl}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(emptyLoginRes.status, 400);
      const emptyLoginBody = await emptyLoginRes.json();
      assert.equal(emptyLoginBody.ok, false);
      assert.equal(emptyLoginBody.code, 'MISSING_CREDENTIALS');

      // Wrong password on /api/admin/login -> 401 JSON
      const badAdminRes = await fetch(`${baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'curator@koshai.test',
          password: 'wrong-password',
        }),
      });
      assert.equal(badAdminRes.status, 401);
      const badAdminBody = await badAdminRes.json();
      assert.equal(badAdminBody.ok, false);
      assert.equal(badAdminBody.code, 'INVALID_CREDENTIALS');

      // URL-encoded login on /api/login succeeds (express.urlencoded registered)
      const formLoginRes = await fetch(`${baseUrl}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'email=curator%40koshai.test&password=super-secret-pass-123',
      });
      assert.equal(formLoginRes.status, 200);
      const formLoginBody = await formLoginRes.json();
      assert.equal(formLoginBody.isAdmin, true);
      const setCookieHeader = formLoginRes.headers.get('set-cookie') ?? '';
      assert.match(setCookieHeader, /HttpOnly/i);
      assert.match(setCookieHeader, /SameSite=Lax/i);
      assert.match(setCookieHeader, /Path=\//i);

      // In production/Vercel, Secure=true is enforced on cookies & missing ADMIN_SESSION_SECRET returns 503 JSON
      process.env.NODE_ENV = 'production';
      process.env.VERCEL = '1';
      const prodLoginRes = await fetch(`${baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'curator@koshai.test',
          password: 'super-secret-pass-123',
        }),
      });
      assert.equal(prodLoginRes.status, 200);
      assert.match(prodLoginRes.headers.get('set-cookie') ?? '', /Secure/i);

      delete process.env.ADMIN_SESSION_SECRET;
      const missingSecretRes = await fetch(`${baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'curator@koshai.test',
          password: 'super-secret-pass-123',
        }),
      });
      assert.equal(missingSecretRes.status, 503);
      const missingSecretBody = await missingSecretRes.json();
      assert.equal(missingSecretBody.ok, false);
      assert.equal(missingSecretBody.code, 'MISSING_ADMIN_SESSION_SECRET');

      // Global error status guard never returns invalid HTTP 505
      const status505Db = {
        ...toolDb,
        async listTools() {
          const err = new Error('Simulated 505 upstream status') as Error & {
            status?: number;
          };
          err.status = 505;
          throw err;
        },
      } as unknown as ToolDatabase;

      const statusServer = await new Promise<
        ReturnType<ReturnType<typeof createApp>['listen']>
      >((resolve) => {
        const s = createApp(status505Db).listen(0, '127.0.0.1', () =>
          resolve(s),
        );
      });
      try {
        const statusAddr = statusServer.address() as AddressInfo;
        const clampedRes = await fetch(
          `http://127.0.0.1:${statusAddr.port}/api/tools?sort=popular&page=1&limit=12`,
        );
        assert.notEqual(clampedRes.status, 505);
        assert.equal(clampedRes.status, 503);
        const clampedBody = await clampedRes.json();
        assert.equal(clampedBody.ok, false);
        assert.equal(typeof clampedBody.code, 'string');
      } finally {
        await new Promise<void>((resolve) =>
          statusServer.close(() => resolve()),
        );
      }
    } finally {
      for (const [k, v] of Object.entries(savedEnvVars)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });

  it('normalizes Neon Postgres SSL pool config without pg-connection-string warnings', async () => {
    const neonCfg = buildPgPoolConfig(
      'postgresql://user:pass@ep-demo-pooler.ap-southeast-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
      5,
    );
    assert.match(neonCfg.connectionString, /sslmode=verify-full/);
    assert.deepEqual(neonCfg.ssl, { rejectUnauthorized: true });

    const { Pool } = await import('pg');
    const warnings: string[] = [];
    const onWarn = (w: Error) => warnings.push(w.message);
    process.on('warning', onWarn);
    const pool = new Pool(neonCfg);
    await new Promise((r) => setTimeout(r, 20));
    process.off('warning', onWarn);
    await pool.end();
    assert.equal(
      warnings.some((m) => m.includes('SSL modes')),
      false,
      'Must not emit pg-connection-string SSL mode warning',
    );

    const compatCfg = buildPgPoolConfig(
      'postgresql://user:pass@ep-demo-pooler.neon.tech/neondb?uselibpqcompat=true&sslmode=require',
      5,
    );
    assert.match(compatCfg.connectionString, /uselibpqcompat=true/);
    assert.match(compatCfg.connectionString, /sslmode=require/);
    assert.deepEqual(compatCfg.ssl, { rejectUnauthorized: false });

    const relaxedCfg = buildPgPoolConfig(
      'postgresql://user:pass@ep-demo-pooler.neon.tech/neondb?sslmode=require&channel_binding=require',
      5,
      true,
    );
    assert.ok(!relaxedCfg.connectionString.includes('sslmode='));
    assert.ok(!relaxedCfg.connectionString.includes('channel_binding='));
    assert.deepEqual(relaxedCfg.ssl, { rejectUnauthorized: false });

    const localCfg = buildPgPoolConfig(
      'postgresql://postgres:postgres@localhost:5432/neondb',
      5,
    );
    assert.equal(localCfg.ssl, undefined);
  });

  it('filters by developer constraints (openSource, freeOrByok, local, mcp, interface) and serves /api/tools/compare', async () => {
    const openLocalRes = await fetch(
      `${baseUrl}/api/tools?openSource=1&local=true&interface=cli`,
    );
    assert.equal(openLocalRes.status, 200);
    const openLocalBody = await openLocalRes.json();
    assert.equal(openLocalBody.ok, true);
    assert.ok(openLocalBody.tools.length >= 2);
    for (const tool of openLocalBody.tools) {
      assert.equal(tool.is_open_source, true);
      assert.equal(tool.supports_local_models, true);
      assert.ok(Array.isArray(tool.interfaces) && tool.interfaces.includes('cli'));
    }

    const mcpRes = await fetch(`${baseUrl}/api/tools?mcp=1&interface=ide,cli`);
    assert.equal(mcpRes.status, 200);
    const mcpBody = await mcpRes.json();
    assert.ok(mcpBody.tools.some((t: { slug: string }) => t.slug === 'cursor'));
    for (const tool of mcpBody.tools) {
      assert.equal(tool.supports_mcp, true);
      assert.ok(
        tool.interfaces.includes('ide') || tool.interfaces.includes('cli'),
      );
    }

    const byokRes = await fetch(`${baseUrl}/api/tools?freeOrByok=1`);
    assert.equal(byokRes.status, 200);
    const byokBody = await byokRes.json();
    assert.ok(byokBody.tools.length >= 3);
    for (const tool of byokBody.tools) {
      assert.ok(tool.pricing_tier === 'free' || tool.pricing_tier === 'byok');
    }

    const compareRes = await fetch(
      `${baseUrl}/api/tools/compare?tools=cursor,claude-sonnet,n8n`,
    );
    assert.equal(compareRes.status, 200);
    const compareBody = await compareRes.json();
    assert.equal(compareBody.ok, true);
    assert.equal(compareBody.tools.length, 3);
    assert.deepEqual(
      compareBody.tools.map((t: { slug: string }) => t.slug),
      ['cursor', 'claude-sonnet', 'n8n'],
    );
    assert.ok(Array.isArray(compareBody.tools[0].usage_guide.steps));
  });

  it('extracts and interpolates {{VARIABLE}} templates cleanly for CopyBlock', () => {
    const template =
      'git clone {{REPO_URL}} && cd {{REPO_DIR}} && open {{REPO_URL}}';
    assert.deepEqual(extractTemplateVariables(template), [
      'REPO_URL',
      'REPO_DIR',
    ]);
    assert.equal(
      interpolateTemplateVariables(template, {
        REPO_URL: 'https://github.com/org/app',
      }),
      'git clone https://github.com/org/app && cd {{REPO_DIR}} && open https://github.com/org/app',
    );
    assert.equal(
      inferCopyBlockType('{\n  "mcpServers": {}\n}', 'MCP Config'),
      'JSON / MCP CONFIG',
    );
    assert.equal(
      inferCopyBlockType('docker run -it n8nio/n8n', 'Docker Quickstart'),
      'BASH',
    );
    assert.equal(inferCopyBlockType('Summarize {{DOC}}', 'Review'), 'PROMPT');
  });

  it('scores and ranks AI agents accurately against Discover Agents preferences', () => {
    const scored = scoreAgentsForPreferences(
      [
        {
          id: '1',
          slug: 'cloud-helper',
          name: 'Cloud Helper',
          tagline: 'Paid browser assistant',
          description: 'Cloud only helper.',
          category: 'Productivity',
          pricing_model: 'Paid',
          official_url: 'https://cloud.example.com',
          logo_url: null,
          is_featured: false,
          upvotes_count: 10,
          created_at: '2026-01-01T00:00:00.000Z',
          entry_type: 'agent',
          agent_category: 'Personal Assistant',
          is_open_source: false,
          pricing_tier: 'paid',
          supports_local_models: false,
          supports_mcp: false,
          interfaces: ['web'],
        },
        {
          id: '2',
          slug: 'local-cli-coder',
          name: 'Local CLI Coder',
          tagline: 'Open source MCP CLI coding agent',
          description: 'Runs locally with Ollama.',
          category: 'Coding & Dev',
          pricing_model: 'Open Source',
          official_url: 'https://github.com/org/local-cli-coder',
          logo_url: null,
          is_featured: true,
          upvotes_count: 50,
          created_at: '2026-01-01T00:00:00.000Z',
          entry_type: 'agent',
          agent_category: 'Coding',
          is_open_source: true,
          pricing_tier: 'free',
          supports_local_models: true,
          supports_mcp: true,
          interfaces: ['cli', 'api'],
          stars_count: 15000,
        },
      ],
      {
        pricing: 'free_os',
        source: 'open_local',
        environment: 'cli',
        capability: 'mcp_autonomous',
      },
    );

    assert.equal(scored[0].agent.slug, 'local-cli-coder');
    assert.ok(scored[0].score > scored[1].score);
    assert.ok(scored[0].reasons.includes('Open Source'));
    assert.ok(scored[0].reasons.includes('Local / Ollama'));
    assert.ok(scored[0].reasons.includes('CLI'));
    assert.ok(scored[0].reasons.includes('MCP Support'));
  });

  it('compresses large JSON/HTML responses with Brotli/Gzip and invalidates read cache immediately on mutations', async () => {
    const brRes = await fetch(`${baseUrl}/api/tools?limit=50`, {
      headers: { 'Accept-Encoding': 'br, gzip' },
    });
    assert.equal(brRes.status, 200);
    assert.equal(brRes.headers.get('content-encoding'), 'br');
    const brBody = (await brRes.json()) as { tools: Array<{ slug: string }> };
    assert.ok(brBody.tools.length >= 18);

    // Concurrent reads should resolve consistently, and upvote must invalidate cache immediately
    const beforeTool = await toolDb.getToolBySlug('cursor');
    assert.ok(beforeTool);
    const prevUpvotes = beforeTool.upvotes_count;

    const upRes = await fetch(`${baseUrl}/api/tools/cursor/upvote`, {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.99' },
    });
    assert.equal(upRes.status, 200);

    const afterRes = await fetch(`${baseUrl}/api/tools/cursor`);
    assert.equal(afterRes.status, 200);
    const afterTool = (await afterRes.json()) as { upvotes_count: number };
    assert.equal(afterTool.upvotes_count, prevUpvotes + 1);

    const assetsDir = path.resolve(process.cwd(), 'dist', 'client', 'assets');
    if (fs.existsSync(assetsDir)) {
      const largeJs = fs
        .readdirSync(assetsDir)
        .filter((f) => f.endsWith('.js'))
        .map((f) => ({
          name: f,
          size: fs.statSync(path.join(assetsDir, f)).size,
        }))
        .sort((a, b) => b.size - a.size)[0];
      if (largeJs && largeJs.size > 65536) {
        const assetRes = await fetch(`${baseUrl}/assets/${largeJs.name}`, {
          headers: { 'Accept-Encoding': 'br' },
        });
        assert.equal(assetRes.status, 200);
        assert.equal(assetRes.headers.get('content-encoding'), 'br');
        const text = await assetRes.text();
        assert.equal(Buffer.byteLength(text, 'utf8'), largeJs.size);
      }
    }
  });
});
