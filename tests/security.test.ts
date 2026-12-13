import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import {
  isSafeHttpUrl,
  isSafePublicHttpUrl,
  isValidSlug,
  sanitizeHttpUrl,
  stripDangerousHtml,
} from '../shared/security';
import { createToolDatabase, type ToolDatabase } from '../server/db';
import { hashPasswordScrypt, verifyScryptHash } from '../server/auth';
import { createApp } from '../server/index';
import { resetSecurityStateForTests } from '../server/middleware/security';

describe('Application Security Controls', () => {
  let toolDb: ToolDatabase;
  let baseUrl: string;
  let server: ReturnType<ReturnType<typeof createApp>['listen']>;

  const basePayload = {
    name: 'Safe Tool',
    tagline: 'A practical developer tool for verified workflow testing.',
    description:
      'Safe Tool validates inputs, enforces http/https links, and processes queries cleanly.',
    category: 'Coding & Dev',
    pricing_model: 'Free',
    official_url: 'https://example.com',
    usage_guide: {
      overview: 'Install the CLI and run a single command to verify output.',
      steps: [
        {
          title: 'Install CLI',
          instruction: 'Run npm install and execute a dry run check.',
        },
      ],
      starter_prompts: [],
      best_practices: [],
    },
  };

  before(async () => {
    resetSecurityStateForTests();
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
    resetSecurityStateForTests();
  });

  it('rejects javascript:, data:, and vbscript: URLs cleanly', () => {
    assert.equal(sanitizeHttpUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(sanitizeHttpUrl('vbscript:msgbox(1)'), null);
    assert.equal(sanitizeHttpUrl('  https://example.com/path '), 'https://example.com/path');
    assert.equal(isSafeHttpUrl('http://localhost:3001'), true);
    assert.equal(isValidSlug('claude-sonnet'), true);
    assert.equal(isValidSlug('../etc/passwd'), false);
  });

  it('blocks unsafe URI schemes on POST /api/tools/submit', async () => {
    for (const badField of [
      { official_url: 'javascript:alert(1)' },
      { logo_url: 'data:image/svg+xml,<svg onload=alert(1)/>' },
      {
        usage_guide: {
          ...basePayload.usage_guide,
          video_tutorial_url: 'vbscript:msgbox(1)',
        },
      },
    ]) {
      const res = await fetch(`${baseUrl}/api/tools/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...basePayload, ...badField }),
      });
      assert.equal(res.status, 400);
    }
  });

  it('prevents mass assignment on public tool submission (status & is_featured)', async () => {
    resetSecurityStateForTests();
    const res = await fetch(`${baseUrl}/api/tools/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...basePayload,
        slug: 'custom-override',
        is_featured: true,
        status: 'approved',
        upvotes_count: 9999,
      }),
    });
    assert.equal(res.status, 201);
    const created = await res.json();
    assert.equal(created.status, 'pending');
    assert.equal(created.is_featured, false);
    assert.equal(created.upvotes_count, 0);
    assert.equal(created.slug, 'safe-tool');

    const publicLookup = await fetch(`${baseUrl}/api/tools/safe-tool`);
    assert.equal(publicLookup.status, 404);
  });

  it('blocks duplicate upvotes from the same caller with 409', async () => {
    resetSecurityStateForTests();
    const first = await fetch(`${baseUrl}/api/tools/claude-sonnet/upvote`, {
      method: 'POST',
    });
    assert.equal(first.status, 200);
    const cookie = (first.headers.get('set-cookie') || '').split(';')[0];
    assert.ok(cookie.startsWith('koshai_votes='));

    const dup = await fetch(`${baseUrl}/api/tools/claude-sonnet/upvote`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    assert.equal(dup.status, 409);
  });

  it('sets HTTP security headers, strict CORS, and safe error handling', async () => {
    const res = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://untrusted-attacker.example' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.ok(res.headers.get('content-security-policy'));
    assert.equal(res.headers.get('access-control-allow-origin'), null);

    // Malformed JSON must return clean 400 without stack trace
    const badJson = await fetch(`${baseUrl}/api/subscribers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"email":',
    });
    assert.equal(badJson.status, 400);
    const errText = await badJson.text();
    assert.doesNotMatch(errText, /SyntaxError|at /);
  });

  it('validates query params, escapes SQL LIKE wildcards, and enforces rate limits', async () => {
    const badQuery = await fetch(`${baseUrl}/api/tools?limit=9999`);
    assert.equal(badQuery.status, 400);

    const badSort = await fetch(`${baseUrl}/api/tools?sort=DROP_TABLE`);
    assert.equal(badSort.status, 400);

    // Searching "%" must not match every row via unescaped SQL wildcard
    const wildcardSearch = await fetch(
      `${baseUrl}/api/tools?search=${encodeURIComponent('%%%%%')}`,
    );
    assert.equal(wildcardSearch.status, 200);
    const wildcardBody = await wildcardSearch.json();
    assert.equal(wildcardBody.pagination.total, 0);

    // Rate limit submission abuse after threshold
    resetSecurityStateForTests();
    let hit429 = false;
    for (let i = 0; i < 12; i += 1) {
      const r = await fetch(`${baseUrl}/api/tools/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...basePayload, name: `Rate Tool ${i}` }),
      });
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true, 'Expected 429 Too Many Requests on flooding');
  });

  it('blocks SSRF private/loopback URLs and strips script tags/event handlers on submission', async () => {
    assert.equal(isSafePublicHttpUrl('http://127.0.0.1:8080/admin'), false);
    assert.equal(isSafePublicHttpUrl('http://localhost:3001/api/health'), false);
    assert.equal(
      isSafePublicHttpUrl('http://169.254.169.254/latest/meta-data/'),
      false,
    );
    assert.equal(isSafePublicHttpUrl('http://10.0.0.5/internal'), false);
    assert.equal(isSafePublicHttpUrl('http://192.168.1.10/router'), false);
    assert.equal(isSafePublicHttpUrl('https://github.com/vercel/next.js'), true);

    const cleaned = stripDangerousHtml(
      'Run tool <script>alert(1)</script> with <img src=x onerror=alert(2)> safely.',
    );
    assert.doesNotMatch(cleaned, /<script|onerror=|alert\(1\)/i);

    resetSecurityStateForTests();
    for (const ssrfUrl of [
      'http://127.0.0.1:3001',
      'http://localhost/internal',
      'http://169.254.169.254/latest/meta-data',
      'http://192.168.1.1',
    ]) {
      const res = await fetch(`${baseUrl}/api/tools/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...basePayload, official_url: ssrfUrl }),
      });
      assert.equal(res.status, 400);
    }

    const xssSubmitRes = await fetch(`${baseUrl}/api/tools/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...basePayload,
        name: 'Clean <script>alert(1)</script> Agent',
        description:
          'Safe AI tool description <script>fetch("https://evil.test")</script> for verified workflow testing.',
      }),
    });
    assert.equal(xssSubmitRes.status, 201);
    const created = await xssSubmitRes.json();
    assert.doesNotMatch(created.name, /<script|alert/i);
    assert.doesNotMatch(created.description, /<script|evil\.test/i);
  });

  it('enforces scrypt password verification, /api/sync auth & rate limiting, 100kb payload cap, and HSTS headers', async () => {
    const hashed = hashPasswordScrypt('audit-scrypt-password');
    assert.equal(verifyScryptHash('audit-scrypt-password', hashed), true);
    assert.equal(verifyScryptHash('wrong-password', hashed), false);

    const saved = {
      NODE_ENV: process.env.NODE_ENV,
      ADMIN_EMAIL: process.env.ADMIN_EMAIL,
      ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
      ADMIN_PASSWORD_HASH: process.env.ADMIN_PASSWORD_HASH,
      ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET,
    };

    try {
      process.env.NODE_ENV = 'production';
      process.env.ADMIN_EMAIL = 'audit@koshai.test';
      delete process.env.ADMIN_PASSWORD;
      process.env.ADMIN_PASSWORD_HASH = hashed;
      process.env.ADMIN_SESSION_SECRET = 'audit-session-secret-0123456789';

      const syncUnauthRes = await fetch(`${baseUrl}/api/sync`, {
        method: 'POST',
      });
      assert.equal(syncUnauthRes.status, 401);
      const syncUnauthBody = await syncUnauthRes.json();
      assert.equal(syncUnauthBody.ok, false);
      assert.equal(syncUnauthBody.code, 'UNAUTHORIZED');

      const loginHashRes = await fetch(`${baseUrl}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'audit@koshai.test',
          password: 'audit-scrypt-password',
        }),
      });
      assert.equal(loginHashRes.status, 200);
      assert.ok(
        loginHashRes.headers
          .get('strict-transport-security')
          ?.includes('max-age=31536000'),
      );

      // Oversized > 100kb payload is rejected cleanly with 413 JSON
      const largeBody = JSON.stringify({ pad: 'a'.repeat(130 * 1024) });
      const bigRes = await fetch(`${baseUrl}/api/subscribers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: largeBody,
      });
      assert.equal(bigRes.status, 413);
      const bigJson = await bigRes.json();
      assert.equal(bigJson.ok, false);
      assert.equal(bigJson.code, 'PAYLOAD_TOO_LARGE');
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });

  it('rejects malformed interface filters and invalid slugs on /api/tools/compare', async () => {
    const badIfaceRes = await fetch(
      `${baseUrl}/api/tools?interface=cli;DROP TABLE tools`,
    );
    assert.equal(badIfaceRes.status, 400);
    const badIfaceBody = await badIfaceRes.json();
    assert.equal(badIfaceBody.ok, false);
    assert.equal(badIfaceBody.code, 'INVALID_QUERY');

    const badCompareRes = await fetch(
      `${baseUrl}/api/tools/compare?tools=cursor,../../etc/passwd`,
    );
    assert.equal(badCompareRes.status, 400);
    const badCompareBody = await badCompareRes.json();
    assert.equal(badCompareBody.ok, false);
    assert.equal(badCompareBody.code, 'INVALID_QUERY');
  });
});
