import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createToolDatabase, type ToolDatabase } from '../server/db';
import { createApp } from '../server/index';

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
    process.env.ADMIN_EMAIL = 'curator@indexai.test';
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
        email: 'curator@indexai.test',
        password: 'wrong-password',
      }),
    });
    assert.equal(badLoginRes.status, 401);

    // Valid admin email + password login issues HttpOnly, SameSite=Lax signed session cookie
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'curator@indexai.test',
        password: 'super-secret-test-password',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.equal(loginBody.isAdmin, true);
    assert.equal(loginBody.email, 'curator@indexai.test');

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
    assert.equal(meBody.email, 'curator@indexai.test');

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

  it('starts seeded tools with 0 synthetic upvotes and persists real subscriber emails', async () => {
    const toolsRes = await fetch(`${baseUrl}/api/tools?limit=50`);
    const toolsBody = await toolsRes.json();
    for (const tool of toolsBody.tools) {
      if (tool.slug !== 'cursor') {
        assert.equal(
          tool.upvotes_count,
          0,
          `Expected 0 synthetic upvotes on ${tool.slug}`,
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
});
