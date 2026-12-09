import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import type {
  AgentCategory,
  CreateToolPayload,
  EntryType,
  GuideStep,
  PricingModel,
  SortOption,
  StarterPrompt,
  Tool,
  ToolAgent,
  ToolCategory,
  ToolStatus,
  ToolWithGuide,
  UpdateToolPayload,
  UsageGuide,
} from '../shared/types';
import { normalizeDedupUrl } from '../shared/security';
import { SEED_TOOLS } from './seedData';

const TOOL_ORDER_BY_ALLOWLIST: Record<SortOption, string> = {
  popular: 'ORDER BY t.is_featured DESC, t.upvotes_count DESC, t.created_at DESC',
  newest: 'ORDER BY t.created_at DESC, t.upvotes_count DESC, t.stars_count DESC',
  name: 'ORDER BY LOWER(t.name) ASC, t.upvotes_count DESC',
  featured:
    'ORDER BY t.is_featured DESC, t.upvotes_count DESC, t.stars_count DESC, t.created_at DESC',
};

const AGENT_ORDER_BY_ALLOWLIST: Record<SortOption, string> = {
  popular:
    'ORDER BY t.is_featured DESC, t.upvotes_count DESC, t.stars_count DESC, t.created_at DESC',
  newest: 'ORDER BY t.created_at DESC, t.upvotes_count DESC, t.stars_count DESC',
  name: 'ORDER BY LOWER(t.name) ASC, t.stars_count DESC',
  featured:
    'ORDER BY t.is_featured DESC, t.stars_count DESC, t.upvotes_count DESC, t.created_at DESC',
};

function resolveOrderBySql(
  sort: SortOption,
  entryType: 'all' | EntryType,
): string {
  const table =
    entryType === 'agent' ? AGENT_ORDER_BY_ALLOWLIST : TOOL_ORDER_BY_ALLOWLIST;
  return table[sort] ?? table.popular;
}

export type DatabaseErrorCode =
  | 'MISSING_DATABASE_URL'
  | 'INVALID_DATABASE_URL'
  | 'DB_CONNECTION_FAILED'
  | 'SCHEMA_INIT_FAILED'
  | 'DB_QUERY_FAILED';

export function redactConnectionSecrets(message: string): string {
  return message.replace(
    /\b(postgres(?:ql)?:\/\/)([^:@\s]+):([^@\s]+)@/gi,
    '$1***:***@',
  );
}

export class DatabaseConfigError extends Error {
  readonly code: 'MISSING_DATABASE_URL' | 'INVALID_DATABASE_URL';
  readonly status = 503;

  constructor(
    message: string,
    code: 'MISSING_DATABASE_URL' | 'INVALID_DATABASE_URL' = 'MISSING_DATABASE_URL',
  ) {
    super(message);
    this.name = 'DatabaseConfigError';
    this.code = code;
  }
}

export class DatabaseOperationError extends Error {
  readonly code: DatabaseErrorCode;
  readonly status: number;
  readonly causeCode?: string;

  constructor(
    message: string,
    code: DatabaseErrorCode,
    status = 500,
    causeCode?: string,
  ) {
    super(message);
    this.name = 'DatabaseOperationError';
    this.code = code;
    this.status = status;
    this.causeCode = causeCode;
  }
}

function cleanEnvConnectionUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
  return trimmed || undefined;
}

function validatePostgresConnectionUrl(
  rawUrl: string,
): string {
  try {
    const parsed = new URL(rawUrl);
    if (
      (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') ||
      !parsed.hostname
    ) {
      throw new DatabaseConfigError(
        'Database configuration invalid: DATABASE_URL must use postgresql:// with a valid host.',
        'INVALID_DATABASE_URL',
      );
    }
    return rawUrl;
  } catch (err) {
    if (err instanceof DatabaseConfigError) throw err;
    throw new DatabaseConfigError(
      'Database configuration invalid: verify DATABASE_URL syntax.',
      'INVALID_DATABASE_URL',
    );
  }
}

export interface DatabaseConnectionInfo {
  provider: 'neon-postgres' | 'sqlite';
  host: string;
  database: string;
  isPooled: boolean;
}

export interface DatabasePingResult extends DatabaseConnectionInfo {
  ok: boolean;
  toolsCount: number;
  usageGuidesCount: number;
  subscribersCount: number;
}

export interface UpsertAgentInput {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: ToolCategory;
  agent_category: AgentCategory;
  pricing_model: PricingModel;
  official_url: string;
  repo_url: string | null;
  logo_url?: string | null;
  framework_or_stack: string | null;
  stars_count: number;
  usage_guide: CreateToolPayload['usage_guide'];
}

export interface UpsertAgentsResult {
  imported: number;
  updated: number;
  skipped: number;
}

export interface ToolDatabase {
  getConnectionInfo(): DatabaseConnectionInfo;
  ping(): Promise<DatabasePingResult>;
  listTools(params: {
    search?: string;
    category?: string;
    pricing?: string;
    entryType?: 'all' | EntryType;
    sort?: SortOption;
    page?: number;
    limit?: number;
  }): Promise<{
    tools: Tool[];
    items?: Tool[];
    total?: number;
    page?: number;
    totalPages?: number;
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    categoryCounts: Record<string, number>;
    entryCounts?: {
      all: number;
      tool: number;
      agent: number;
    };
  }>;
  listAdminTools(): Promise<Tool[]>;
  getToolBySlug(slug: string): Promise<ToolWithGuide | null>;
  getToolBySlugAnyStatus(slug: string): Promise<ToolWithGuide | null>;
  getRelatedTools(
    category: ToolCategory,
    excludeSlug: string,
    limit?: number,
  ): Promise<Tool[]>;
  listSitemapEntries(): Promise<
    Array<{ slug: string; category: ToolCategory; created_at: string }>
  >;
  upvoteTool(
    slug: string,
  ): Promise<{ slug: string; upvotes_count: number } | null>;
  createTool(
    payload: CreateToolPayload,
    initialStatus?: ToolStatus,
  ): Promise<ToolWithGuide>;
  upsertSyncedAgents(agents: UpsertAgentInput[]): Promise<UpsertAgentsResult>;
  updateTool(slug: string, payload: UpdateToolPayload): Promise<ToolWithGuide | null>;
  updateToolStatus(slug: string, status: ToolStatus): Promise<Tool | null>;
  deleteToolBySlug(slug: string): Promise<boolean>;
  addSubscriber(
    email: string,
  ): Promise<{ email: string; created: boolean; total: number }>;
  getSubscriberCount(): Promise<number>;
  close(): Promise<void>;
}

interface RawToolRow {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  pricing_model: string;
  official_url: string;
  logo_url: string | null;
  is_featured: number | boolean;
  upvotes_count: number | string;
  created_at: string | Date;
  status?: string | null;
  entry_type?: string | null;
  repo_url?: string | null;
  agent_category?: string | null;
  framework_or_stack?: string | null;
  stars_count?: number | string | null;
  agents_json?: string | ToolAgent[] | null;
}

interface ExistingDedupRow {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  pricing_model: string;
  official_url: string;
  repo_url: string | null;
  entry_type: string | null;
  agent_category: string | null;
  framework_or_stack: string | null;
  stars_count: number | string | null;
}

interface RawGuideRow {
  id: string;
  tool_id: string;
  guide_slug: string;
  overview: string;
  steps: string | GuideStep[];
  starter_prompts: string | StarterPrompt[];
  best_practices: string | string[];
  agents: string | ToolAgent[];
  video_tutorial_url: string | null;
}

function parseJsonValue<T>(raw: string | T | null | undefined, fallback: T): T {
  if (raw == null) return fallback;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function parseAgents(raw: string | ToolAgent[] | null | undefined): ToolAgent[] {
  const parsed = parseJsonValue<ToolAgent[]>(raw, []);
  return Array.isArray(parsed) ? parsed : [];
}

function normalizeCreatedAt(value: string | Date | null | undefined): string {
  if (!value) return new Date(0).toISOString();
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function mapToolRow(row: RawToolRow): Tool {
  return {
    id: String(row.id),
    slug: String(row.slug ?? ''),
    name: String(row.name ?? 'Untitled'),
    tagline: String(row.tagline ?? ''),
    description: String(row.description ?? ''),
    category: (row.category || 'Productivity') as ToolCategory,
    pricing_model: (row.pricing_model || 'Freemium') as PricingModel,
    official_url: String(row.official_url ?? ''),
    logo_url: row.logo_url ?? null,
    is_featured: Boolean(row.is_featured),
    upvotes_count: Number(row.upvotes_count ?? 0),
    created_at: normalizeCreatedAt(row.created_at),
    status: (row.status as ToolStatus | undefined) || 'approved',
    entry_type: row.entry_type === 'agent' ? 'agent' : 'tool',
    repo_url: row.repo_url ?? null,
    agent_category: (row.agent_category as AgentCategory | null) ?? null,
    framework_or_stack: row.framework_or_stack ?? null,
    stars_count: Number(row.stars_count ?? 0),
    agents:
      row.agents_json !== undefined ? parseAgents(row.agents_json) : undefined,
  };
}

function buildDedupIndex(rows: ExistingDedupRow[]) {
  const bySlug = new Map<string, ExistingDedupRow>();
  const byUrl = new Map<string, ExistingDedupRow>();

  const register = (row: ExistingDedupRow) => {
    bySlug.set(row.slug.toLowerCase(), row);
    const officialKey = normalizeDedupUrl(row.official_url);
    if (officialKey) byUrl.set(officialKey, row);
    const repoKey = normalizeDedupUrl(row.repo_url);
    if (repoKey) byUrl.set(repoKey, row);
  };

  for (const row of rows) {
    register(row);
  }

  return {
    findMatch(agent: UpsertAgentInput): ExistingDedupRow | undefined {
      const slugKey = agent.slug.toLowerCase();
      if (bySlug.has(slugKey)) return bySlug.get(slugKey);
      const repoKey = normalizeDedupUrl(agent.repo_url);
      if (repoKey && byUrl.has(repoKey)) return byUrl.get(repoKey);
      const webKey = normalizeDedupUrl(agent.official_url);
      if (webKey && byUrl.has(webKey)) return byUrl.get(webKey);
      return undefined;
    },
    register,
  };
}

function agentDiffersFromRow(
  existing: ExistingDedupRow,
  incoming: UpsertAgentInput,
): boolean {
  return (
    existing.name !== incoming.name.trim() ||
    existing.tagline !== incoming.tagline.trim() ||
    existing.description !== incoming.description.trim() ||
    existing.category !== incoming.category ||
    existing.pricing_model !== incoming.pricing_model ||
    existing.official_url !== incoming.official_url.trim() ||
    (existing.repo_url ?? null) !== (incoming.repo_url ?? null) ||
    (existing.agent_category ?? null) !== incoming.agent_category ||
    (existing.framework_or_stack ?? null) !==
      (incoming.framework_or_stack ?? null) ||
    Number(existing.stars_count ?? 0) !== Number(incoming.stars_count ?? 0)
  );
}

function mapGuideRow(row: RawGuideRow): UsageGuide {
  return {
    id: row.id,
    tool_id: row.tool_id,
    guide_slug: row.guide_slug,
    overview: row.overview,
    steps: parseJsonValue<GuideStep[]>(row.steps, []),
    starter_prompts: parseJsonValue<StarterPrompt[]>(row.starter_prompts, []),
    best_practices: parseJsonValue<string[]>(row.best_practices, []),
    agents: parseAgents(row.agents),
    video_tutorial_url: row.video_tutorial_url,
  };
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function parsePostgresConnectionMeta(
  connectionString: string,
): DatabaseConnectionInfo {
  try {
    const parsed = new URL(connectionString);
    const host = parsed.hostname || 'unknown-host';
    const database = parsed.pathname.replace(/^\//, '') || 'neondb';
    return {
      provider: 'neon-postgres',
      host,
      database,
      isPooled: host.includes('-pooler.'),
    };
  } catch {
    return {
      provider: 'neon-postgres',
      host: 'configured-postgres',
      database: 'neondb',
      isPooled: false,
    };
  }
}

function stripSslParamsFromUrl(connectionString: string): string {
  try {
    const parsed = new URL(connectionString);
    parsed.searchParams.delete('sslmode');
    parsed.searchParams.delete('channel_binding');
    return parsed.toString();
  } catch {
    return connectionString;
  }
}

function isTlsConnectionError(err: unknown): boolean {
  const message =
    err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  const code =
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code.toUpperCase()
      : '';
  return (
    code.includes('TLS') ||
    code.includes('CERT') ||
    message.includes('ssl') ||
    message.includes('certificate') ||
    message.includes('channel_binding') ||
    message.includes('self-signed')
  );
}

function normalizePostgresSslUrl(connectionString: string): {
  connectionString: string;
  verifyFull: boolean;
} {
  try {
    const parsed = new URL(connectionString);
    const sslMode = (parsed.searchParams.get('sslmode') || '').toLowerCase();
    const useLibpqCompat =
      (parsed.searchParams.get('uselibpqcompat') || '').toLowerCase() === 'true';

    if (useLibpqCompat) {
      return {
        connectionString: parsed.toString(),
        verifyFull: sslMode === 'verify-full',
      };
    }

    if (sslMode === 'prefer' || sslMode === 'require' || sslMode === 'verify-ca') {
      parsed.searchParams.set('sslmode', 'verify-full');
      return {
        connectionString: parsed.toString(),
        verifyFull: true,
      };
    }

    return {
      connectionString: parsed.toString(),
      verifyFull: sslMode === 'verify-full',
    };
  } catch {
    return {
      connectionString,
      verifyFull: connectionString.toLowerCase().includes('sslmode=verify-full'),
    };
  }
}

export function buildPgPoolConfig(
  connectionString: string,
  max: number,
  forceRelaxedSsl = false,
) {
  const lower = connectionString.toLowerCase();
  const isLocal =
    lower.includes('localhost') ||
    lower.includes('127.0.0.1') ||
    lower.includes('@db:');
  const sslDisabled = lower.includes('sslmode=disable');

  if (isLocal || sslDisabled) {
    return {
      connectionString,
      max,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 20000,
    };
  }

  if (forceRelaxedSsl) {
    return {
      connectionString: stripSslParamsFromUrl(connectionString),
      max,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 20000,
      ssl: { rejectUnauthorized: false },
    };
  }

  const normalized = normalizePostgresSslUrl(connectionString);
  return {
    connectionString: normalized.connectionString,
    max,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 20000,
    ssl: normalized.verifyFull
      ? { rejectUnauthorized: true }
      : { rejectUnauthorized: false },
  };
}

const POSTGRES_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS tools (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    tagline TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL CHECK (
      category IN (
        'LLMs & Chat',
        'Image Generation',
        'Video & Motion',
        'Coding & Dev',
        'Audio & Voice',
        'Research & Search',
        'Productivity'
      )
    ),
    pricing_model TEXT NOT NULL CHECK (
      pricing_model IN ('Free', 'Freemium', 'Paid', 'Open Source')
    ),
    official_url TEXT NOT NULL,
    logo_url TEXT,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    upvotes_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'approved' CHECK (
      status IN ('approved', 'pending', 'rejected')
    ),
    entry_type TEXT NOT NULL DEFAULT 'tool' CHECK (
      entry_type IN ('tool', 'agent')
    ),
    repo_url TEXT,
    agent_category TEXT,
    framework_or_stack TEXT,
    stars_count INTEGER NOT NULL DEFAULT 0
  );

  ALTER TABLE tools ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved';
  ALTER TABLE tools ADD COLUMN IF NOT EXISTS entry_type TEXT NOT NULL DEFAULT 'tool';
  ALTER TABLE tools ADD COLUMN IF NOT EXISTS repo_url TEXT;
  ALTER TABLE tools ADD COLUMN IF NOT EXISTS agent_category TEXT;
  ALTER TABLE tools ADD COLUMN IF NOT EXISTS framework_or_stack TEXT;
  ALTER TABLE tools ADD COLUMN IF NOT EXISTS stars_count INTEGER NOT NULL DEFAULT 0;
  CREATE INDEX IF NOT EXISTS idx_tools_status ON tools(status);
  CREATE INDEX IF NOT EXISTS idx_tools_entry_type ON tools(entry_type);
  CREATE INDEX IF NOT EXISTS idx_tools_agent_category ON tools(agent_category);

  CREATE UNIQUE INDEX IF NOT EXISTS idx_tools_slug ON tools(slug);
  CREATE INDEX IF NOT EXISTS idx_tools_category ON tools(category);
  CREATE INDEX IF NOT EXISTS idx_tools_pricing ON tools(pricing_model);
  CREATE INDEX IF NOT EXISTS idx_tools_upvotes ON tools(upvotes_count DESC);

  CREATE TABLE IF NOT EXISTS usage_guides (
    id TEXT PRIMARY KEY,
    tool_id TEXT NOT NULL UNIQUE REFERENCES tools(id) ON DELETE CASCADE,
    guide_slug TEXT NOT NULL UNIQUE,
    overview TEXT NOT NULL,
    steps JSONB NOT NULL,
    starter_prompts JSONB NOT NULL,
    best_practices JSONB NOT NULL,
    agents JSONB NOT NULL DEFAULT '[]'::jsonb,
    video_tutorial_url TEXT
  );

  ALTER TABLE usage_guides ADD COLUMN IF NOT EXISTS agents JSONB NOT NULL DEFAULT '[]'::jsonb;
  ALTER TABLE usage_guides ADD COLUMN IF NOT EXISTS video_tutorial_url TEXT;
  CREATE INDEX IF NOT EXISTS idx_usage_guides_tool_id ON usage_guides(tool_id);

  CREATE TABLE IF NOT EXISTS subscribers (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
  );
`;

function extractPgErrorCode(err: unknown): string | undefined {
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as { code?: unknown }).code === 'string'
  ) {
    return (err as { code: string }).code;
  }
  return undefined;
}

export function isDatabaseConnectionFailure(err: unknown): boolean {
  if (isTlsConnectionError(err)) return true;
  const code = (extractPgErrorCode(err) || '').toUpperCase();
  const message =
    err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();

  const connectionCodes = new Set([
    'DB_CONNECTION_FAILED',
    'ECONNREFUSED',
    'ENOTFOUND',
    'ETIMEDOUT',
    'ECONNRESET',
    'EAI_AGAIN',
    'EPIPE',
    '57P01',
    '53300',
    '53400',
    '08000',
    '08001',
    '08003',
    '08004',
    '08006',
    '28P01',
    '28000',
    '3D000',
  ]);

  if (connectionCodes.has(code)) return true;
  return (
    message.includes('connection terminated') ||
    message.includes('timeout exceeded') ||
    message.includes('connect econnrefused') ||
    message.includes('getaddrinfo') ||
    message.includes('password authentication failed')
  );
}

async function ensurePostgresSchema(
  pool: Pool,
  migrationConnectionString?: string,
): Promise<void> {
  if (migrationConnectionString) {
    const migrationPool = new Pool(
      buildPgPoolConfig(migrationConnectionString, 1),
    );
    migrationPool.on('error', (poolErr) => {
      console.warn(
        '[db] Migration pool error:',
        redactConnectionSecrets(poolErr.message),
      );
    });
    try {
      await migrationPool.query(POSTGRES_SCHEMA_SQL);
      return;
    } catch (err) {
      console.warn(
        '[db] Migration connection failed, falling back to primary pool:',
        err instanceof Error
          ? redactConnectionSecrets(err.message)
          : 'unknown error',
      );
    } finally {
      await migrationPool.end().catch(() => {});
    }
  }

  await pool.query(POSTGRES_SCHEMA_SQL);
}

async function seedPostgresIfEmpty(client: PoolClient): Promise<void> {
  const countRes = await client.query<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM tools',
  );
  const existingCount = Number(countRes.rows[0]?.total ?? '0');
  if (existingCount > 0) {
    return;
  }

  await client.query('BEGIN');
  try {
    for (const seed of SEED_TOOLS) {
      const toolId = randomUUID();
      const guideId = randomUUID();
      await client.query(
        `INSERT INTO tools (
          id, slug, name, tagline, description, category, pricing_model,
          official_url, logo_url, is_featured, upvotes_count, created_at, status, entry_type
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'approved', 'tool')
        ON CONFLICT (slug) DO NOTHING`,
        [
          toolId,
          seed.slug,
          seed.name,
          seed.tagline,
          seed.description,
          seed.category,
          seed.pricing_model,
          seed.official_url,
          seed.logo_url ?? null,
          Boolean(seed.is_featured),
          seed.upvotes_count,
          seed.created_at,
        ],
      );

      await client.query(
        `INSERT INTO usage_guides (
          id, tool_id, guide_slug, overview, steps, starter_prompts,
          best_practices, agents, video_tutorial_url
        ) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, $9)
        ON CONFLICT (guide_slug) DO NOTHING`,
        [
          guideId,
          toolId,
          seed.slug,
          seed.usage_guide.overview,
          JSON.stringify(seed.usage_guide.steps),
          JSON.stringify(seed.usage_guide.starter_prompts),
          JSON.stringify(seed.usage_guide.best_practices),
          JSON.stringify(seed.usage_guide.agents ?? []),
          seed.usage_guide.video_tutorial_url ?? null,
        ],
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

async function initializePostgresPool(
  connectionString: string,
  poolMax: number,
  migrationConnectionString?: string,
  forceRelaxedSsl = false,
): Promise<Pool> {
  const pool = new Pool(
    buildPgPoolConfig(connectionString, poolMax, forceRelaxedSsl),
  );
  pool.on('error', (poolErr) => {
    console.error(
      '[db] Unexpected idle Postgres client error:',
      redactConnectionSecrets(poolErr.message),
    );
  });

  try {
    try {
      await ensurePostgresSchema(
        pool,
        forceRelaxedSsl && migrationConnectionString
          ? stripSslParamsFromUrl(migrationConnectionString)
          : migrationConnectionString,
      );
    } catch (schemaErr) {
      if (isTlsConnectionError(schemaErr)) {
        throw schemaErr;
      }
      const causeCode = extractPgErrorCode(schemaErr);
      if (isDatabaseConnectionFailure(schemaErr)) {
        throw new DatabaseOperationError(
          'Database connection failed during startup.',
          'DB_CONNECTION_FAILED',
          503,
          causeCode,
        );
      }
      throw new DatabaseOperationError(
        'Database schema initialization failed.',
        'SCHEMA_INIT_FAILED',
        500,
        causeCode,
      );
    }

    const initClient = await pool.connect();
    try {
      await seedPostgresIfEmpty(initClient);
    } catch (seedErr) {
      const causeCode = extractPgErrorCode(seedErr);
      throw new DatabaseOperationError(
        'Database seeding failed during schema initialization.',
        isDatabaseConnectionFailure(seedErr)
          ? 'DB_CONNECTION_FAILED'
          : 'SCHEMA_INIT_FAILED',
        isDatabaseConnectionFailure(seedErr) ? 503 : 500,
        causeCode,
      );
    } finally {
      initClient.release();
    }
    return pool;
  } catch (err) {
    await pool.end().catch(() => {});
    if (
      err instanceof DatabaseOperationError ||
      err instanceof DatabaseConfigError
    ) {
      throw err;
    }
    if (isTlsConnectionError(err)) {
      throw err;
    }
    const causeCode = extractPgErrorCode(err);
    throw new DatabaseOperationError(
      isDatabaseConnectionFailure(err)
        ? 'Database connection failed.'
        : 'Database initialization failed.',
      isDatabaseConnectionFailure(err)
        ? 'DB_CONNECTION_FAILED'
        : 'SCHEMA_INIT_FAILED',
      isDatabaseConnectionFailure(err) ? 503 : 500,
      causeCode,
    );
  }
}

async function createPostgresToolDatabase(
  connectionString: string,
  migrationConnectionString?: string,
): Promise<ToolDatabase> {
  const connInfo = parsePostgresConnectionMeta(connectionString);
  const poolMax = process.env.VERCEL ? 5 : 10;

  let pool: Pool;
  try {
    pool = await initializePostgresPool(
      connectionString,
      poolMax,
      migrationConnectionString,
      false,
    );
  } catch (err) {
    if (!isTlsConnectionError(err)) {
      throw err;
    }
    console.warn(
      '[db] Initial Postgres TLS handshake failed; retrying with relaxed SSL verification.',
    );
    try {
      pool = await initializePostgresPool(
        connectionString,
        poolMax,
        migrationConnectionString,
        true,
      );
    } catch (retryErr) {
      if (retryErr instanceof DatabaseOperationError) throw retryErr;
      throw new DatabaseOperationError(
        'Database connection failed after TLS retry.',
        'DB_CONNECTION_FAILED',
        503,
        extractPgErrorCode(retryErr),
      );
    }
  }

  const api: ToolDatabase = {
    getConnectionInfo() {
      return connInfo;
    },

    async ping(): Promise<DatabasePingResult> {
      const [pingRes, toolsRes, guidesRes, subsRes] = await Promise.all([
        pool.query('SELECT 1 AS ok'),
        pool.query<{ total: string }>('SELECT COUNT(*)::text AS total FROM tools'),
        pool.query<{ total: string }>(
          'SELECT COUNT(*)::text AS total FROM usage_guides',
        ),
        pool.query<{ total: string }>(
          'SELECT COUNT(*)::text AS total FROM subscribers',
        ),
      ]);
      return {
        ...connInfo,
        ok: pingRes.rowCount === 1,
        toolsCount: Number(toolsRes.rows[0]?.total ?? '0'),
        usageGuidesCount: Number(guidesRes.rows[0]?.total ?? '0'),
        subscribersCount: Number(subsRes.rows[0]?.total ?? '0'),
      };
    },

    async listTools({
      search = '',
      category = '',
      pricing = '',
      entryType = 'all',
      sort = 'popular',
      page = 1,
      limit = 12,
    }) {
      const safePage = Math.max(1, Math.floor(page));
      const safeLimit = Math.min(200, Math.max(1, Math.floor(limit)));
      const offset = (safePage - 1) * safeLimit;

      const whereClauses: string[] = ["t.status = 'approved'"];
      const bindings: Array<string | number> = [];

      if (entryType === 'tool' || entryType === 'agent') {
        const idx = bindings.length + 1;
        whereClauses.push(`t.entry_type = $${idx}`);
        bindings.push(entryType);
      }

      const trimmedSearch = search.trim().slice(0, 100);
      if (trimmedSearch) {
        const likePattern = `%${escapeLikePattern(trimmedSearch)}%`;
        const idx = bindings.length + 1;
        whereClauses.push(
          `(t.name ILIKE $${idx} ESCAPE '\\' OR t.tagline ILIKE $${idx} ESCAPE '\\' OR t.description ILIKE $${idx} ESCAPE '\\' OR t.category ILIKE $${idx} ESCAPE '\\' OR COALESCE(t.agent_category, '') ILIKE $${idx} ESCAPE '\\' OR COALESCE(t.framework_or_stack, '') ILIKE $${idx} ESCAPE '\\')`,
        );
        bindings.push(likePattern);
      }

      if (category && category !== 'All') {
        const idx = bindings.length + 1;
        if (entryType === 'agent') {
          whereClauses.push(`(t.agent_category = $${idx} OR t.category = $${idx})`);
        } else {
          whereClauses.push(`t.category = $${idx}`);
        }
        bindings.push(category);
      }

      if (pricing && pricing !== 'All') {
        const idx = bindings.length + 1;
        whereClauses.push(`t.pricing_model = $${idx}`);
        bindings.push(pricing);
      }

      const whereSql =
        whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

      const orderBySql = resolveOrderBySql(sort, entryType);

      const limitIdx = bindings.length + 1;
      const offsetIdx = bindings.length + 2;

      const countCondition =
        entryType === 'tool' || entryType === 'agent'
          ? `status = 'approved' AND COALESCE(entry_type, 'tool') = '${entryType}'`
          : "status = 'approved'";

      const groupByCol =
        entryType === 'agent'
          ? "COALESCE(NULLIF(agent_category, ''), category)"
          : 'category';

      const [totalRes, rowsRes, countRes, totalAllRes, entryCountsRes] =
        await Promise.all([
          pool.query<{ total: string }>(
            `SELECT COUNT(*)::text AS total FROM tools t ${whereSql}`,
            bindings,
          ),
          pool.query<RawToolRow>(
            `SELECT t.*, g.agents AS agents_json
             FROM tools t
             LEFT JOIN usage_guides g ON g.tool_id = t.id
             ${whereSql}
             ${orderBySql}
             LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
            [...bindings, safeLimit, offset],
          ),
          pool.query<{ category: string; count: string }>(
            `SELECT ${groupByCol} AS category, COUNT(*)::text AS count FROM tools WHERE ${countCondition} GROUP BY ${groupByCol}`,
          ),
          pool.query<{ count: string }>(
            `SELECT COUNT(*)::text AS count FROM tools WHERE ${countCondition}`,
          ),
          pool.query<{ entry_type: string; count: string }>(
            "SELECT COALESCE(entry_type, 'tool') AS entry_type, COUNT(*)::text AS count FROM tools WHERE status = 'approved' GROUP BY COALESCE(entry_type, 'tool')",
          ),
        ]);

      const categoryCounts: Record<string, number> = {
        All: Number(totalAllRes.rows[0]?.count ?? '0'),
      };
      for (const item of countRes.rows) {
        categoryCounts[item.category] = Number(item.count);
      }

      const entryCounts = { all: 0, tool: 0, agent: 0 };
      for (const row of entryCountsRes.rows) {
        const cnt = Number(row.count);
        entryCounts.all += cnt;
        if (row.entry_type === 'agent') entryCounts.agent += cnt;
        else entryCounts.tool += cnt;
      }

      const total = Number(totalRes.rows[0]?.total ?? '0');
      const totalPages = Math.max(1, Math.ceil(total / safeLimit));
      const tools = rowsRes.rows.map(mapToolRow);

      return {
        tools,
        items: tools,
        total,
        page: safePage,
        totalPages,
        pagination: {
          page: safePage,
          limit: safeLimit,
          total,
          totalPages,
        },
        categoryCounts,
        entryCounts,
      };
    },

    async listAdminTools(): Promise<Tool[]> {
      const res = await pool.query<RawToolRow>(
        `SELECT t.*, g.agents AS agents_json
         FROM tools t
         LEFT JOIN usage_guides g ON g.tool_id = t.id
         ORDER BY
           CASE t.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
           t.created_at DESC`,
      );
      return res.rows.map(mapToolRow);
    },

    async getToolBySlug(slug: string): Promise<ToolWithGuide | null> {
      const toolRes = await pool.query<RawToolRow>(
        "SELECT * FROM tools WHERE slug = $1 AND status = 'approved'",
        [slug],
      );
      const toolRow = toolRes.rows[0];
      if (!toolRow) return null;

      const guideRes = await pool.query<RawGuideRow>(
        'SELECT * FROM usage_guides WHERE tool_id = $1',
        [toolRow.id],
      );
      const guideRow = guideRes.rows[0];
      if (!guideRow) return null;

      const guide = mapGuideRow(guideRow);
      return {
        ...mapToolRow(toolRow),
        agents: guide.agents,
        usage_guide: guide,
      };
    },

    async getToolBySlugAnyStatus(slug: string): Promise<ToolWithGuide | null> {
      const toolRes = await pool.query<RawToolRow>(
        'SELECT * FROM tools WHERE slug = $1',
        [slug],
      );
      const toolRow = toolRes.rows[0];
      if (!toolRow) return null;

      const guideRes = await pool.query<RawGuideRow>(
        'SELECT * FROM usage_guides WHERE tool_id = $1',
        [toolRow.id],
      );
      const guideRow = guideRes.rows[0];
      if (!guideRow) return null;

      const guide = mapGuideRow(guideRow);
      return {
        ...mapToolRow(toolRow),
        agents: guide.agents,
        usage_guide: guide,
      };
    },

    async getRelatedTools(
      category: ToolCategory,
      excludeSlug: string,
      limit = 4,
    ): Promise<Tool[]> {
      const sameCategoryRes = await pool.query<RawToolRow>(
        "SELECT * FROM tools WHERE status = 'approved' AND category = $1 AND slug != $2 ORDER BY is_featured DESC, upvotes_count DESC LIMIT $3",
        [category, excludeSlug, limit],
      );
      const mapped = sameCategoryRes.rows.map(mapToolRow);
      if (mapped.length >= limit) {
        return mapped;
      }

      const needed = limit - mapped.length;
      const excludeList = [excludeSlug, ...mapped.map((t) => t.slug)];
      const placeholders = excludeList.map((_, idx) => `$${idx + 1}`).join(', ');
      const fallbackRes = await pool.query<RawToolRow>(
        `SELECT * FROM tools WHERE status = 'approved' AND slug NOT IN (${placeholders}) ORDER BY upvotes_count DESC LIMIT $${excludeList.length + 1}`,
        [...excludeList, needed],
      );
      return [...mapped, ...fallbackRes.rows.map(mapToolRow)];
    },

    async listSitemapEntries() {
      const res = await pool.query<{
        slug: string;
        category: ToolCategory;
        created_at: string;
      }>(
        "SELECT slug, category, created_at FROM tools WHERE status = 'approved' ORDER BY is_featured DESC, upvotes_count DESC",
      );
      return res.rows;
    },

    async upvoteTool(slug: string) {
      const res = await pool.query<{ slug: string; upvotes_count: number }>(
        "UPDATE tools SET upvotes_count = upvotes_count + 1 WHERE slug = $1 AND status = 'approved' RETURNING slug, upvotes_count",
        [slug],
      );
      return res.rows[0] ?? null;
    },

    async createTool(
      payload: CreateToolPayload,
      initialStatus: ToolStatus = 'approved',
    ): Promise<ToolWithGuide> {
      const baseSlug = slugify(payload.slug || payload.name);
      if (!baseSlug) {
        throw new Error('Invalid tool name or slug');
      }

      let uniqueSlug = baseSlug;
      const existing = await pool.query<{ slug: string }>(
        'SELECT slug FROM tools WHERE slug = $1',
        [uniqueSlug],
      );
      if (existing.rows[0]) {
        uniqueSlug = `${baseSlug}-${randomUUID().slice(0, 6)}`;
      }

      const toolId = randomUUID();
      const guideId = randomUUID();
      const createdAt = new Date().toISOString();

      const normalizedSteps = payload.usage_guide.steps.map((step, index) => ({
        step_number: index + 1,
        title: step.title.trim(),
        instruction: step.instruction.trim(),
      }));

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          `INSERT INTO tools (
            id, slug, name, tagline, description, category, pricing_model,
            official_url, logo_url, is_featured, upvotes_count, created_at, status,
            entry_type, repo_url, agent_category, framework_or_stack, stars_count
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
          [
            toolId,
            uniqueSlug,
            payload.name.trim(),
            payload.tagline.trim(),
            payload.description.trim(),
            payload.category,
            payload.pricing_model,
            payload.official_url.trim(),
            payload.logo_url ?? null,
            Boolean(payload.is_featured),
            0,
            createdAt,
            initialStatus,
            payload.entry_type === 'agent' ? 'agent' : 'tool',
            payload.repo_url ?? null,
            payload.agent_category ?? null,
            payload.framework_or_stack ?? null,
            Number(payload.stars_count ?? 0),
          ],
        );

        await client.query(
          `INSERT INTO usage_guides (
            id, tool_id, guide_slug, overview, steps, starter_prompts,
            best_practices, agents, video_tutorial_url
          ) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, $9)`,
          [
            guideId,
            toolId,
            uniqueSlug,
            payload.usage_guide.overview.trim(),
            JSON.stringify(normalizedSteps),
            JSON.stringify(payload.usage_guide.starter_prompts),
            JSON.stringify(payload.usage_guide.best_practices),
            JSON.stringify(payload.usage_guide.agents ?? []),
            payload.usage_guide.video_tutorial_url ?? null,
          ],
        );
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }

      const created = await api.getToolBySlugAnyStatus(uniqueSlug);
      if (!created) {
        throw new Error('Failed to load newly created tool');
      }
      return created;
    },

    async upsertSyncedAgents(
      agents: UpsertAgentInput[],
    ): Promise<UpsertAgentsResult> {
      let imported = 0;
      let updated = 0;
      let skipped = 0;

      if (agents.length === 0) {
        return { imported, updated, skipped };
      }

      const client = await pool.connect();
      try {
        const existingRes = await client.query<ExistingDedupRow>(
          `SELECT id, slug, name, tagline, description, category, pricing_model,
                  official_url, repo_url, entry_type, agent_category, framework_or_stack, stars_count
           FROM tools`,
        );
        const index = buildDedupIndex(existingRes.rows);

        await client.query('BEGIN');
        for (const agent of agents) {
          const match = index.findMatch(agent);
          if (match) {
            if (match.entry_type === 'tool') {
              skipped += 1;
              continue;
            }
            if (!agentDiffersFromRow(match, agent)) {
              skipped += 1;
              continue;
            }
            await client.query(
              `UPDATE tools
               SET name = $1,
                   tagline = $2,
                   description = $3,
                   category = $4,
                   pricing_model = $5,
                   official_url = $6,
                   repo_url = $7,
                   agent_category = $8,
                   framework_or_stack = $9,
                   stars_count = $10,
                   entry_type = 'agent'
               WHERE id = $11`,
              [
                agent.name.trim(),
                agent.tagline.trim(),
                agent.description.trim(),
                agent.category,
                agent.pricing_model,
                agent.official_url.trim(),
                agent.repo_url ?? null,
                agent.agent_category,
                agent.framework_or_stack ?? null,
                Number(agent.stars_count ?? 0),
                match.id,
              ],
            );
            await client.query(
              `UPDATE usage_guides
               SET overview = $1,
                   steps = $2::jsonb,
                   starter_prompts = $3::jsonb,
                   best_practices = $4::jsonb,
                   agents = $5::jsonb
               WHERE tool_id = $6`,
              [
                agent.usage_guide.overview.trim(),
                JSON.stringify(agent.usage_guide.steps),
                JSON.stringify(agent.usage_guide.starter_prompts),
                JSON.stringify(agent.usage_guide.best_practices),
                JSON.stringify(agent.usage_guide.agents ?? []),
                match.id,
              ],
            );
            updated += 1;
            continue;
          }

          const toolId = randomUUID();
          const guideId = randomUUID();
          const createdAt = new Date().toISOString();
          await client.query(
            `INSERT INTO tools (
              id, slug, name, tagline, description, category, pricing_model,
              official_url, logo_url, is_featured, upvotes_count, created_at, status,
              entry_type, repo_url, agent_category, framework_or_stack, stars_count
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, FALSE, 0, $10, 'approved', 'agent', $11, $12, $13, $14)`,
            [
              toolId,
              agent.slug,
              agent.name.trim(),
              agent.tagline.trim(),
              agent.description.trim(),
              agent.category,
              agent.pricing_model,
              agent.official_url.trim(),
              agent.logo_url ?? null,
              createdAt,
              agent.repo_url ?? null,
              agent.agent_category,
              agent.framework_or_stack ?? null,
              Number(agent.stars_count ?? 0),
            ],
          );
          await client.query(
            `INSERT INTO usage_guides (
              id, tool_id, guide_slug, overview, steps, starter_prompts,
              best_practices, agents, video_tutorial_url
            ) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, $9)`,
            [
              guideId,
              toolId,
              agent.slug,
              agent.usage_guide.overview.trim(),
              JSON.stringify(agent.usage_guide.steps),
              JSON.stringify(agent.usage_guide.starter_prompts),
              JSON.stringify(agent.usage_guide.best_practices),
              JSON.stringify(agent.usage_guide.agents ?? []),
              agent.usage_guide.video_tutorial_url ?? null,
            ],
          );
          index.register({
            id: toolId,
            slug: agent.slug,
            name: agent.name.trim(),
            tagline: agent.tagline.trim(),
            description: agent.description.trim(),
            category: agent.category,
            pricing_model: agent.pricing_model,
            official_url: agent.official_url.trim(),
            repo_url: agent.repo_url ?? null,
            entry_type: 'agent',
            agent_category: agent.agent_category,
            framework_or_stack: agent.framework_or_stack ?? null,
            stars_count: Number(agent.stars_count ?? 0),
          });
          imported += 1;
        }
        await client.query('COMMIT');
        return { imported, updated, skipped };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },

    async updateTool(
      slug: string,
      payload: UpdateToolPayload,
    ): Promise<ToolWithGuide | null> {
      const fields: string[] = [];
      const values: Array<string | number | boolean | null> = [];
      const addField = (col: string, val: string | number | boolean | null) => {
        fields.push(`${col} = $${values.length + 1}`);
        values.push(val);
      };

      if (payload.name !== undefined) addField('name', payload.name.trim());
      if (payload.tagline !== undefined) addField('tagline', payload.tagline.trim());
      if (payload.description !== undefined)
        addField('description', payload.description.trim());
      if (payload.category !== undefined) addField('category', payload.category);
      if (payload.pricing_model !== undefined)
        addField('pricing_model', payload.pricing_model);
      if (payload.official_url !== undefined)
        addField('official_url', payload.official_url.trim());
      if (payload.logo_url !== undefined) addField('logo_url', payload.logo_url);
      if (payload.is_featured !== undefined)
        addField('is_featured', Boolean(payload.is_featured));
      if (payload.status !== undefined) addField('status', payload.status);
      if (payload.entry_type !== undefined)
        addField('entry_type', payload.entry_type);
      if (payload.repo_url !== undefined)
        addField('repo_url', payload.repo_url ?? null);
      if (payload.agent_category !== undefined)
        addField('agent_category', payload.agent_category ?? null);
      if (payload.framework_or_stack !== undefined)
        addField('framework_or_stack', payload.framework_or_stack ?? null);
      if (payload.stars_count !== undefined)
        addField('stars_count', Number(payload.stars_count ?? 0));

      if (fields.length > 0) {
        values.push(slug);
        const res = await pool.query(
          `UPDATE tools SET ${fields.join(', ')} WHERE slug = $${values.length}`,
          values,
        );
        if ((res.rowCount ?? 0) === 0) return null;
      }

      return api.getToolBySlugAnyStatus(slug);
    },

    async updateToolStatus(slug: string, status: ToolStatus): Promise<Tool | null> {
      const res = await pool.query<RawToolRow>(
        'UPDATE tools SET status = $1 WHERE slug = $2 RETURNING *',
        [status, slug],
      );
      return res.rows[0] ? mapToolRow(res.rows[0]) : null;
    },

    async deleteToolBySlug(slug: string): Promise<boolean> {
      const res = await pool.query('DELETE FROM tools WHERE slug = $1', [slug]);
      return (res.rowCount ?? 0) > 0;
    },

    async addSubscriber(email: string) {
      const normalized = email.trim().toLowerCase();
      const existing = await pool.query<{ id: string }>(
        'SELECT id FROM subscribers WHERE email = $1',
        [normalized],
      );

      let created = false;
      if (!existing.rows[0]) {
        await pool.query(
          'INSERT INTO subscribers (id, email, created_at) VALUES ($1, $2, $3)',
          [randomUUID(), normalized, new Date().toISOString()],
        );
        created = true;
      }

      const countRes = await pool.query<{ total: string }>(
        'SELECT COUNT(*)::text AS total FROM subscribers',
      );
      return {
        email: normalized,
        created,
        total: Number(countRes.rows[0]?.total ?? '0'),
      };
    },

    async getSubscriberCount(): Promise<number> {
      const res = await pool.query<{ total: string }>(
        'SELECT COUNT(*)::text AS total FROM subscribers',
      );
      return Number(res.rows[0]?.total ?? '0');
    },

    async close(): Promise<void> {
      await pool.end();
    },
  };

  return api;
}

async function createSqliteToolDatabase(
  resolvedPath: string,
): Promise<ToolDatabase> {
  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (resolvedPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS tools (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL CHECK (
        category IN (
          'LLMs & Chat',
          'Image Generation',
          'Video & Motion',
          'Coding & Dev',
          'Audio & Voice',
          'Research & Search',
          'Productivity'
        )
      ),
      pricing_model TEXT NOT NULL CHECK (
        pricing_model IN ('Free', 'Freemium', 'Paid', 'Open Source')
      ),
      official_url TEXT NOT NULL,
      logo_url TEXT,
      is_featured INTEGER NOT NULL DEFAULT 0,
      upvotes_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'approved' CHECK (
        status IN ('approved', 'pending', 'rejected')
      ),
      entry_type TEXT NOT NULL DEFAULT 'tool' CHECK (
        entry_type IN ('tool', 'agent')
      ),
      repo_url TEXT,
      agent_category TEXT,
      framework_or_stack TEXT,
      stars_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_tools_slug ON tools(slug);
    CREATE INDEX IF NOT EXISTS idx_tools_category ON tools(category);
    CREATE INDEX IF NOT EXISTS idx_tools_pricing ON tools(pricing_model);
    CREATE INDEX IF NOT EXISTS idx_tools_upvotes ON tools(upvotes_count DESC);

    CREATE TABLE IF NOT EXISTS usage_guides (
      id TEXT PRIMARY KEY,
      tool_id TEXT NOT NULL UNIQUE,
      guide_slug TEXT NOT NULL UNIQUE,
      overview TEXT NOT NULL,
      steps TEXT NOT NULL,
      starter_prompts TEXT NOT NULL,
      best_practices TEXT NOT NULL,
      agents TEXT NOT NULL DEFAULT '[]',
      video_tutorial_url TEXT,
      FOREIGN KEY (tool_id) REFERENCES tools(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_usage_guides_tool_id ON usage_guides(tool_id);

    CREATE TABLE IF NOT EXISTS subscribers (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );
  `);

  const toolColumns = db
    .prepare('PRAGMA table_info(tools)')
    .all() as Array<{ name: string }>;
  if (!toolColumns.some((col) => col.name === 'status')) {
    db.exec("ALTER TABLE tools ADD COLUMN status TEXT NOT NULL DEFAULT 'approved';");
  }
  if (!toolColumns.some((col) => col.name === 'entry_type')) {
    db.exec("ALTER TABLE tools ADD COLUMN entry_type TEXT NOT NULL DEFAULT 'tool';");
  }
  if (!toolColumns.some((col) => col.name === 'repo_url')) {
    db.exec('ALTER TABLE tools ADD COLUMN repo_url TEXT;');
  }
  if (!toolColumns.some((col) => col.name === 'agent_category')) {
    db.exec('ALTER TABLE tools ADD COLUMN agent_category TEXT;');
  }
  if (!toolColumns.some((col) => col.name === 'framework_or_stack')) {
    db.exec('ALTER TABLE tools ADD COLUMN framework_or_stack TEXT;');
  }
  if (!toolColumns.some((col) => col.name === 'stars_count')) {
    db.exec('ALTER TABLE tools ADD COLUMN stars_count INTEGER NOT NULL DEFAULT 0;');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_tools_status ON tools(status);');
  db.exec('CREATE INDEX IF NOT EXISTS idx_tools_entry_type ON tools(entry_type);');
  db.exec('CREATE INDEX IF NOT EXISTS idx_tools_agent_category ON tools(agent_category);');

  const guideColumns = db
    .prepare('PRAGMA table_info(usage_guides)')
    .all() as Array<{ name: string }>;
  if (!guideColumns.some((col) => col.name === 'agents')) {
    db.exec("ALTER TABLE usage_guides ADD COLUMN agents TEXT NOT NULL DEFAULT '[]';");
  }

  const insertToolStmt = db.prepare(`
    INSERT INTO tools (
      id, slug, name, tagline, description, category, pricing_model,
      official_url, logo_url, is_featured, upvotes_count, created_at, status,
      entry_type, repo_url, agent_category, framework_or_stack, stars_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertGuideStmt = db.prepare(`
    INSERT INTO usage_guides (
      id, tool_id, guide_slug, overview, steps, starter_prompts,
      best_practices, agents, video_tutorial_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const countRow = db
    .prepare('SELECT COUNT(*) as total FROM tools')
    .get() as { total: number };

  if (countRow.total === 0) {
    db.exec('BEGIN');
    try {
      for (const seed of SEED_TOOLS) {
        const toolId = randomUUID();
        const guideId = randomUUID();
        insertToolStmt.run(
          toolId,
          seed.slug,
          seed.name,
          seed.tagline,
          seed.description,
          seed.category,
          seed.pricing_model,
          seed.official_url,
          seed.logo_url ?? null,
          seed.is_featured ? 1 : 0,
          seed.upvotes_count,
          seed.created_at,
          'approved',
          'tool',
          null,
          null,
          null,
          0,
        );
        insertGuideStmt.run(
          guideId,
          toolId,
          seed.slug,
          seed.usage_guide.overview,
          JSON.stringify(seed.usage_guide.steps),
          JSON.stringify(seed.usage_guide.starter_prompts),
          JSON.stringify(seed.usage_guide.best_practices),
          JSON.stringify(seed.usage_guide.agents ?? []),
          seed.usage_guide.video_tutorial_url ?? null,
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  } else {
    const updateToolCopyStmt = db.prepare(
      'UPDATE tools SET tagline = ?, description = ? WHERE slug = ?',
    );
    const updateGuideCopyStmt = db.prepare(
      'UPDATE usage_guides SET overview = ?, steps = ?, starter_prompts = ?, best_practices = ?, agents = ? WHERE guide_slug = ?',
    );
    db.exec('BEGIN');
    try {
      for (const seed of SEED_TOOLS) {
        updateToolCopyStmt.run(seed.tagline, seed.description, seed.slug);
        updateGuideCopyStmt.run(
          seed.usage_guide.overview,
          JSON.stringify(seed.usage_guide.steps),
          JSON.stringify(seed.usage_guide.starter_prompts),
          JSON.stringify(seed.usage_guide.best_practices),
          JSON.stringify(seed.usage_guide.agents ?? []),
          seed.slug,
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const connInfo: DatabaseConnectionInfo = {
    provider: 'sqlite',
    host: resolvedPath === ':memory:' ? ':memory:' : 'local-file',
    database:
      resolvedPath === ':memory:' ? ':memory:' : path.basename(resolvedPath),
    isPooled: false,
  };

  const api: ToolDatabase = {
    getConnectionInfo() {
      return connInfo;
    },

    async ping(): Promise<DatabasePingResult> {
      const toolsRow = db
        .prepare('SELECT COUNT(*) as total FROM tools')
        .get() as { total: number };
      const guidesRow = db
        .prepare('SELECT COUNT(*) as total FROM usage_guides')
        .get() as { total: number };
      const subsRow = db
        .prepare('SELECT COUNT(*) as total FROM subscribers')
        .get() as { total: number };
      return {
        ...connInfo,
        ok: true,
        toolsCount: Number(toolsRow.total),
        usageGuidesCount: Number(guidesRow.total),
        subscribersCount: Number(subsRow.total),
      };
    },

    async listTools({
      search = '',
      category = '',
      pricing = '',
      entryType = 'all',
      sort = 'popular',
      page = 1,
      limit = 12,
    }) {
      const safePage = Math.max(1, Math.floor(page));
      const safeLimit = Math.min(200, Math.max(1, Math.floor(limit)));
      const offset = (safePage - 1) * safeLimit;

      const whereClauses: string[] = ["t.status = 'approved'"];
      const bindings: Array<string | number> = [];

      if (entryType === 'tool' || entryType === 'agent') {
        whereClauses.push('t.entry_type = ?');
        bindings.push(entryType);
      }

      const trimmedSearch = search.trim().slice(0, 100);
      if (trimmedSearch) {
        const likePattern = `%${escapeLikePattern(trimmedSearch)}%`;
        whereClauses.push(
          "(t.name LIKE ? ESCAPE '\\' OR t.tagline LIKE ? ESCAPE '\\' OR t.description LIKE ? ESCAPE '\\' OR t.category LIKE ? ESCAPE '\\' OR COALESCE(t.agent_category, '') LIKE ? ESCAPE '\\' OR COALESCE(t.framework_or_stack, '') LIKE ? ESCAPE '\\')",
        );
        bindings.push(
          likePattern,
          likePattern,
          likePattern,
          likePattern,
          likePattern,
          likePattern,
        );
      }

      if (category && category !== 'All') {
        if (entryType === 'agent') {
          whereClauses.push('(t.agent_category = ? OR t.category = ?)');
          bindings.push(category, category);
        } else {
          whereClauses.push('t.category = ?');
          bindings.push(category);
        }
      }

      if (pricing && pricing !== 'All') {
        whereClauses.push('t.pricing_model = ?');
        bindings.push(pricing);
      }

      const whereSql =
        whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

      const orderBySql = resolveOrderBySql(sort, entryType);

      const totalRow = db
        .prepare(`SELECT COUNT(*) as total FROM tools t ${whereSql}`)
        .get(...bindings) as { total: number };

      const rows = db
        .prepare(
          `SELECT t.*, g.agents as agents_json FROM tools t LEFT JOIN usage_guides g ON g.tool_id = t.id ${whereSql} ${orderBySql} LIMIT ? OFFSET ?`,
        )
        .all(...bindings, safeLimit, offset) as unknown as RawToolRow[];

      const countCondition =
        entryType === 'tool' || entryType === 'agent'
          ? `status = 'approved' AND entry_type = '${entryType}'`
          : "status = 'approved'";

      const groupByCol =
        entryType === 'agent'
          ? "COALESCE(NULLIF(agent_category, ''), category)"
          : 'category';

      const countRows = db
        .prepare(
          `SELECT ${groupByCol} as category, COUNT(*) as count FROM tools WHERE ${countCondition} GROUP BY ${groupByCol}`,
        )
        .all() as unknown as Array<{ category: string; count: number }>;

      const totalAllRow = db
        .prepare(`SELECT COUNT(*) as count FROM tools WHERE ${countCondition}`)
        .get() as { count: number };

      const entryTypeRows = db
        .prepare(
          "SELECT entry_type, COUNT(*) as count FROM tools WHERE status = 'approved' GROUP BY entry_type",
        )
        .all() as unknown as Array<{ entry_type: string; count: number }>;

      const entryCounts = { all: 0, tool: 0, agent: 0 };
      for (const item of entryTypeRows) {
        const cnt = Number(item.count);
        entryCounts.all += cnt;
        if (item.entry_type === 'agent') entryCounts.agent += cnt;
        else entryCounts.tool += cnt;
      }

      const categoryCounts: Record<string, number> = {
        All: totalAllRow.count,
      };
      for (const item of countRows) {
        categoryCounts[item.category] = item.count;
      }

      const total = totalRow.total;
      const totalPages = Math.max(1, Math.ceil(total / safeLimit));
      const tools = rows.map(mapToolRow);

      return {
        tools,
        items: tools,
        total,
        page: safePage,
        totalPages,
        pagination: {
          page: safePage,
          limit: safeLimit,
          total,
          totalPages,
        },
        categoryCounts,
        entryCounts,
      };
    },

    async listAdminTools(): Promise<Tool[]> {
      const rows = db
        .prepare(
          `SELECT t.*, g.agents as agents_json
           FROM tools t
           LEFT JOIN usage_guides g ON g.tool_id = t.id
           ORDER BY
             CASE t.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
             t.created_at DESC`,
        )
        .all() as unknown as RawToolRow[];
      return rows.map(mapToolRow);
    },

    async getToolBySlug(slug: string): Promise<ToolWithGuide | null> {
      const toolRow = db
        .prepare("SELECT * FROM tools WHERE slug = ? AND status = 'approved'")
        .get(slug) as unknown as RawToolRow | undefined;

      if (!toolRow) return null;

      const guideRow = db
        .prepare('SELECT * FROM usage_guides WHERE tool_id = ?')
        .get(toolRow.id) as unknown as RawGuideRow | undefined;

      if (!guideRow) return null;

      const guide = mapGuideRow(guideRow);
      return {
        ...mapToolRow(toolRow),
        agents: guide.agents,
        usage_guide: guide,
      };
    },

    async getToolBySlugAnyStatus(slug: string): Promise<ToolWithGuide | null> {
      const toolRow = db
        .prepare('SELECT * FROM tools WHERE slug = ?')
        .get(slug) as unknown as RawToolRow | undefined;

      if (!toolRow) return null;

      const guideRow = db
        .prepare('SELECT * FROM usage_guides WHERE tool_id = ?')
        .get(toolRow.id) as unknown as RawGuideRow | undefined;

      if (!guideRow) return null;

      const guide = mapGuideRow(guideRow);
      return {
        ...mapToolRow(toolRow),
        agents: guide.agents,
        usage_guide: guide,
      };
    },

    async getRelatedTools(
      category: ToolCategory,
      excludeSlug: string,
      limit = 4,
    ): Promise<Tool[]> {
      const sameCategory = db
        .prepare(
          "SELECT * FROM tools WHERE status = 'approved' AND category = ? AND slug != ? ORDER BY is_featured DESC, upvotes_count DESC LIMIT ?",
        )
        .all(category, excludeSlug, limit) as unknown as RawToolRow[];

      const mapped = sameCategory.map(mapToolRow);
      if (mapped.length >= limit) {
        return mapped;
      }

      const needed = limit - mapped.length;
      const excludeList = [excludeSlug, ...mapped.map((t) => t.slug)];
      const placeholders = excludeList.map(() => '?').join(', ');
      const fallback = db
        .prepare(
          `SELECT * FROM tools WHERE status = 'approved' AND slug NOT IN (${placeholders}) ORDER BY upvotes_count DESC LIMIT ?`,
        )
        .all(...excludeList, needed) as unknown as RawToolRow[];

      return [...mapped, ...fallback.map(mapToolRow)];
    },

    async listSitemapEntries() {
      return db
        .prepare(
          "SELECT slug, category, created_at FROM tools WHERE status = 'approved' ORDER BY is_featured DESC, upvotes_count DESC",
        )
        .all() as unknown as Array<{
        slug: string;
        category: ToolCategory;
        created_at: string;
      }>;
    },

    async upvoteTool(slug: string) {
      const updated = db
        .prepare(
          "UPDATE tools SET upvotes_count = upvotes_count + 1 WHERE slug = ? AND status = 'approved' RETURNING slug, upvotes_count",
        )
        .get(slug) as unknown as { slug: string; upvotes_count: number } | undefined;

      return updated ?? null;
    },

    async createTool(
      payload: CreateToolPayload,
      initialStatus: ToolStatus = 'approved',
    ): Promise<ToolWithGuide> {
      const baseSlug = slugify(payload.slug || payload.name);
      if (!baseSlug) {
        throw new Error('Invalid tool name or slug');
      }

      let uniqueSlug = baseSlug;
      const existing = db
        .prepare('SELECT slug FROM tools WHERE slug = ?')
        .get(uniqueSlug) as { slug: string } | undefined;

      if (existing) {
        uniqueSlug = `${baseSlug}-${randomUUID().slice(0, 6)}`;
      }

      const toolId = randomUUID();
      const guideId = randomUUID();
      const createdAt = new Date().toISOString();

      const normalizedSteps = payload.usage_guide.steps.map((step, index) => ({
        step_number: index + 1,
        title: step.title.trim(),
        instruction: step.instruction.trim(),
      }));

      db.exec('BEGIN');
      try {
        insertToolStmt.run(
          toolId,
          uniqueSlug,
          payload.name.trim(),
          payload.tagline.trim(),
          payload.description.trim(),
          payload.category,
          payload.pricing_model,
          payload.official_url.trim(),
          payload.logo_url ?? null,
          payload.is_featured ? 1 : 0,
          0,
          createdAt,
          initialStatus,
          payload.entry_type === 'agent' ? 'agent' : 'tool',
          payload.repo_url ?? null,
          payload.agent_category ?? null,
          payload.framework_or_stack ?? null,
          Number(payload.stars_count ?? 0),
        );

        insertGuideStmt.run(
          guideId,
          toolId,
          uniqueSlug,
          payload.usage_guide.overview.trim(),
          JSON.stringify(normalizedSteps),
          JSON.stringify(payload.usage_guide.starter_prompts),
          JSON.stringify(payload.usage_guide.best_practices),
          JSON.stringify(payload.usage_guide.agents ?? []),
          payload.usage_guide.video_tutorial_url ?? null,
        );

        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      const created = await api.getToolBySlugAnyStatus(uniqueSlug);
      if (!created) {
        throw new Error('Failed to load newly created tool');
      }
      return created;
    },

    async upsertSyncedAgents(
      agents: UpsertAgentInput[],
    ): Promise<UpsertAgentsResult> {
      let imported = 0;
      let updated = 0;
      let skipped = 0;

      if (agents.length === 0) {
        return { imported, updated, skipped };
      }

      const existingRows = db
        .prepare(
          `SELECT id, slug, name, tagline, description, category, pricing_model,
                  official_url, repo_url, entry_type, agent_category, framework_or_stack, stars_count
           FROM tools`,
        )
        .all() as unknown as ExistingDedupRow[];

      const index = buildDedupIndex(existingRows);

      const updateToolStmt = db.prepare(`
        UPDATE tools
        SET name = ?, tagline = ?, description = ?, category = ?, pricing_model = ?,
            official_url = ?, repo_url = ?, agent_category = ?, framework_or_stack = ?,
            stars_count = ?, entry_type = 'agent'
        WHERE id = ?
      `);
      const updateGuideStmt = db.prepare(`
        UPDATE usage_guides
        SET overview = ?, steps = ?, starter_prompts = ?, best_practices = ?, agents = ?
        WHERE tool_id = ?
      `);

      db.exec('BEGIN');
      try {
        for (const agent of agents) {
          const match = index.findMatch(agent);
          if (match) {
            if (match.entry_type === 'tool') {
              skipped += 1;
              continue;
            }
            if (!agentDiffersFromRow(match, agent)) {
              skipped += 1;
              continue;
            }
            updateToolStmt.run(
              agent.name.trim(),
              agent.tagline.trim(),
              agent.description.trim(),
              agent.category,
              agent.pricing_model,
              agent.official_url.trim(),
              agent.repo_url ?? null,
              agent.agent_category,
              agent.framework_or_stack ?? null,
              Number(agent.stars_count ?? 0),
              match.id,
            );
            updateGuideStmt.run(
              agent.usage_guide.overview.trim(),
              JSON.stringify(agent.usage_guide.steps),
              JSON.stringify(agent.usage_guide.starter_prompts),
              JSON.stringify(agent.usage_guide.best_practices),
              JSON.stringify(agent.usage_guide.agents ?? []),
              match.id,
            );
            updated += 1;
            continue;
          }

          const toolId = randomUUID();
          const guideId = randomUUID();
          const createdAt = new Date().toISOString();
          insertToolStmt.run(
            toolId,
            agent.slug,
            agent.name.trim(),
            agent.tagline.trim(),
            agent.description.trim(),
            agent.category,
            agent.pricing_model,
            agent.official_url.trim(),
            agent.logo_url ?? null,
            0,
            0,
            createdAt,
            'approved',
            'agent',
            agent.repo_url ?? null,
            agent.agent_category,
            agent.framework_or_stack ?? null,
            Number(agent.stars_count ?? 0),
          );
          insertGuideStmt.run(
            guideId,
            toolId,
            agent.slug,
            agent.usage_guide.overview.trim(),
            JSON.stringify(agent.usage_guide.steps),
            JSON.stringify(agent.usage_guide.starter_prompts),
            JSON.stringify(agent.usage_guide.best_practices),
            JSON.stringify(agent.usage_guide.agents ?? []),
            agent.usage_guide.video_tutorial_url ?? null,
          );
          index.register({
            id: toolId,
            slug: agent.slug,
            name: agent.name.trim(),
            tagline: agent.tagline.trim(),
            description: agent.description.trim(),
            category: agent.category,
            pricing_model: agent.pricing_model,
            official_url: agent.official_url.trim(),
            repo_url: agent.repo_url ?? null,
            entry_type: 'agent',
            agent_category: agent.agent_category,
            framework_or_stack: agent.framework_or_stack ?? null,
            stars_count: Number(agent.stars_count ?? 0),
          });
          imported += 1;
        }
        db.exec('COMMIT');
        return { imported, updated, skipped };
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },

    async updateTool(
      slug: string,
      payload: UpdateToolPayload,
    ): Promise<ToolWithGuide | null> {
      const fields: string[] = [];
      const values: Array<string | number | null> = [];
      const addField = (col: string, val: string | number | null) => {
        fields.push(`${col} = ?`);
        values.push(val);
      };

      if (payload.name !== undefined) addField('name', payload.name.trim());
      if (payload.tagline !== undefined) addField('tagline', payload.tagline.trim());
      if (payload.description !== undefined)
        addField('description', payload.description.trim());
      if (payload.category !== undefined) addField('category', payload.category);
      if (payload.pricing_model !== undefined)
        addField('pricing_model', payload.pricing_model);
      if (payload.official_url !== undefined)
        addField('official_url', payload.official_url.trim());
      if (payload.logo_url !== undefined) addField('logo_url', payload.logo_url);
      if (payload.is_featured !== undefined)
        addField('is_featured', payload.is_featured ? 1 : 0);
      if (payload.status !== undefined) addField('status', payload.status);
      if (payload.entry_type !== undefined)
        addField('entry_type', payload.entry_type);
      if (payload.repo_url !== undefined)
        addField('repo_url', payload.repo_url ?? null);
      if (payload.agent_category !== undefined)
        addField('agent_category', payload.agent_category ?? null);
      if (payload.framework_or_stack !== undefined)
        addField('framework_or_stack', payload.framework_or_stack ?? null);
      if (payload.stars_count !== undefined)
        addField('stars_count', Number(payload.stars_count ?? 0));

      if (fields.length > 0) {
        values.push(slug);
        const res = db
          .prepare(`UPDATE tools SET ${fields.join(', ')} WHERE slug = ?`)
          .run(...values);
        if (Number(res.changes ?? 0) === 0) return null;
      }

      return api.getToolBySlugAnyStatus(slug);
    },

    async updateToolStatus(slug: string, status: ToolStatus): Promise<Tool | null> {
      const updated = db
        .prepare('UPDATE tools SET status = ? WHERE slug = ? RETURNING *')
        .get(status, slug) as unknown as RawToolRow | undefined;
      return updated ? mapToolRow(updated) : null;
    },

    async deleteToolBySlug(slug: string): Promise<boolean> {
      const res = db.prepare('DELETE FROM tools WHERE slug = ?').run(slug);
      return Number(res.changes ?? 0) > 0;
    },

    async addSubscriber(email: string) {
      const normalized = email.trim().toLowerCase();
      const existing = db
        .prepare('SELECT id FROM subscribers WHERE email = ?')
        .get(normalized) as { id: string } | undefined;

      let created = false;
      if (!existing) {
        db.prepare(
          'INSERT INTO subscribers (id, email, created_at) VALUES (?, ?, ?)',
        ).run(randomUUID(), normalized, new Date().toISOString());
        created = true;
      }

      const row = db
        .prepare('SELECT COUNT(*) as total FROM subscribers')
        .get() as { total: number };

      return { email: normalized, created, total: row.total };
    },

    async getSubscriberCount(): Promise<number> {
      const row = db
        .prepare('SELECT COUNT(*) as total FROM subscribers')
        .get() as { total: number };
      return row.total;
    },

    async close() {
      db.close();
    },
  };

  return api;
}

export async function createToolDatabase(
  connectionOrPath?: string,
): Promise<ToolDatabase> {
  if (connectionOrPath === ':memory:') {
    return createSqliteToolDatabase(':memory:');
  }

  if (
    connectionOrPath &&
    (connectionOrPath.startsWith('postgres://') ||
      connectionOrPath.startsWith('postgresql://'))
  ) {
    return createPostgresToolDatabase(connectionOrPath);
  }

  if (connectionOrPath) {
    return createSqliteToolDatabase(connectionOrPath);
  }

  const rawDatabaseUrl =
    cleanEnvConnectionUrl(process.env.DATABASE_URL) ||
    cleanEnvConnectionUrl(process.env.POSTGRES_PRISMA_URL) ||
    cleanEnvConnectionUrl(process.env.POSTGRES_URL);

  if (!rawDatabaseUrl) {
    throw new DatabaseConfigError(
      'DATABASE_URL is not configured. Add your Neon pooled connection string in .env or Vercel Environment Variables.',
      'MISSING_DATABASE_URL',
    );
  }

  const databaseUrl = validatePostgresConnectionUrl(rawDatabaseUrl);
  const rawUnpooledUrl =
    cleanEnvConnectionUrl(process.env.DATABASE_URL_UNPOOLED) ||
    cleanEnvConnectionUrl(process.env.POSTGRES_URL_NON_POOLING);
  const unpooledUrl = rawUnpooledUrl
    ? validatePostgresConnectionUrl(rawUnpooledUrl)
    : undefined;

  return createPostgresToolDatabase(databaseUrl, unpooledUrl);
}
