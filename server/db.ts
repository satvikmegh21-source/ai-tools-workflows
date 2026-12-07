import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { Pool, type PoolClient } from 'pg';
import type {
  CreateToolPayload,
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
} from '@shared/types';
import { SEED_TOOLS } from './seedData';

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

export interface ToolDatabase {
  getConnectionInfo(): DatabaseConnectionInfo;
  ping(): Promise<DatabasePingResult>;
  listTools(params: {
    search?: string;
    category?: string;
    pricing?: string;
    sort?: SortOption;
    page?: number;
    limit?: number;
  }): Promise<{
    tools: Tool[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    categoryCounts: Record<string, number>;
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
  agents_json?: string | ToolAgent[] | null;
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

function normalizeCreatedAt(value: string | Date): string {
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function mapToolRow(row: RawToolRow): Tool {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    tagline: row.tagline,
    description: row.description,
    category: row.category as ToolCategory,
    pricing_model: row.pricing_model as PricingModel,
    official_url: row.official_url,
    logo_url: row.logo_url,
    is_featured: Boolean(row.is_featured),
    upvotes_count: Number(row.upvotes_count ?? 0),
    created_at: normalizeCreatedAt(row.created_at),
    status: (row.status as ToolStatus | undefined) || 'approved',
    agents:
      row.agents_json !== undefined ? parseAgents(row.agents_json) : undefined,
  };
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

async function ensurePostgresSchema(connectionString: string): Promise<void> {
  const migrationPool = new Pool({
    connectionString,
    max: 1,
  });

  try {
    await migrationPool.query(`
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
        )
      );

      ALTER TABLE tools ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved';
      CREATE INDEX IF NOT EXISTS idx_tools_status ON tools(status);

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

      CREATE INDEX IF NOT EXISTS idx_usage_guides_tool_id ON usage_guides(tool_id);

      CREATE TABLE IF NOT EXISTS subscribers (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL
      );
    `);
  } finally {
    await migrationPool.end();
  }
}

async function seedPostgresIfEmpty(client: PoolClient): Promise<void> {
  const countRes = await client.query<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM tools',
  );
  const existingCount = Number(countRes.rows[0]?.total ?? '0');

  await client.query('BEGIN');
  try {
    if (existingCount === 0) {
      for (const seed of SEED_TOOLS) {
        const toolId = randomUUID();
        const guideId = randomUUID();
        await client.query(
          `INSERT INTO tools (
            id, slug, name, tagline, description, category, pricing_model,
            official_url, logo_url, is_featured, upvotes_count, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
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
          ) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, $9)`,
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
    } else {
      for (const seed of SEED_TOOLS) {
        await client.query(
          'UPDATE tools SET tagline = $1, description = $2 WHERE slug = $3',
          [seed.tagline, seed.description, seed.slug],
        );
        await client.query(
          `UPDATE usage_guides
           SET overview = $1,
               steps = $2::jsonb,
               starter_prompts = $3::jsonb,
               best_practices = $4::jsonb,
               agents = $5::jsonb
           WHERE guide_slug = $6`,
          [
            seed.usage_guide.overview,
            JSON.stringify(seed.usage_guide.steps),
            JSON.stringify(seed.usage_guide.starter_prompts),
            JSON.stringify(seed.usage_guide.best_practices),
            JSON.stringify(seed.usage_guide.agents ?? []),
            seed.slug,
          ],
        );
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

async function createPostgresToolDatabase(
  connectionString: string,
  migrationConnectionString?: string,
): Promise<ToolDatabase> {
  const connInfo = parsePostgresConnectionMeta(connectionString);
  await ensurePostgresSchema(migrationConnectionString || connectionString);

  const pool = new Pool({
    connectionString,
    max: 10,
  });

  const initClient = await pool.connect();
  try {
    await seedPostgresIfEmpty(initClient);
  } finally {
    initClient.release();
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
      sort = 'popular',
      page = 1,
      limit = 12,
    }) {
      const safePage = Math.max(1, Math.floor(page));
      const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
      const offset = (safePage - 1) * safeLimit;

      const whereClauses: string[] = ["t.status = 'approved'"];
      const bindings: Array<string | number> = [];

      const trimmedSearch = search.trim().slice(0, 100);
      if (trimmedSearch) {
        const likePattern = `%${escapeLikePattern(trimmedSearch)}%`;
        const idx = bindings.length + 1;
        whereClauses.push(
          `(t.name ILIKE $${idx} ESCAPE '\\' OR t.tagline ILIKE $${idx} ESCAPE '\\' OR t.description ILIKE $${idx} ESCAPE '\\' OR t.category ILIKE $${idx} ESCAPE '\\')`,
        );
        bindings.push(likePattern);
      }

      if (category && category !== 'All') {
        const idx = bindings.length + 1;
        whereClauses.push(`t.category = $${idx}`);
        bindings.push(category);
      }

      if (pricing && pricing !== 'All') {
        const idx = bindings.length + 1;
        whereClauses.push(`t.pricing_model = $${idx}`);
        bindings.push(pricing);
      }

      const whereSql =
        whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

      const orderBySql =
        sort === 'newest'
          ? 'ORDER BY t.created_at DESC, t.upvotes_count DESC'
          : 'ORDER BY t.is_featured DESC, t.upvotes_count DESC, t.created_at DESC';

      const limitIdx = bindings.length + 1;
      const offsetIdx = bindings.length + 2;

      const [totalRes, rowsRes, countRes, totalAllRes] = await Promise.all([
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
          "SELECT category, COUNT(*)::text AS count FROM tools WHERE status = 'approved' GROUP BY category",
        ),
        pool.query<{ count: string }>(
          "SELECT COUNT(*)::text AS count FROM tools WHERE status = 'approved'",
        ),
      ]);

      const categoryCounts: Record<string, number> = {
        All: Number(totalAllRes.rows[0]?.count ?? '0'),
      };
      for (const item of countRes.rows) {
        categoryCounts[item.category] = Number(item.count);
      }

      const total = Number(totalRes.rows[0]?.total ?? '0');
      const totalPages = Math.max(1, Math.ceil(total / safeLimit));

      return {
        tools: rowsRes.rows.map(mapToolRow),
        pagination: {
          page: safePage,
          limit: safeLimit,
          total,
          totalPages,
        },
        categoryCounts,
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
            official_url, logo_url, is_featured, upvotes_count, created_at, status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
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

    async updateTool(
      slug: string,
      payload: UpdateToolPayload,
    ): Promise<ToolWithGuide | null> {
      const fields: string[] = [];
      const values: Array<string | boolean | null> = [];
      const addField = (col: string, val: string | boolean | null) => {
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

function createSqliteToolDatabase(resolvedPath: string): ToolDatabase {
  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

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
      )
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
  db.exec('CREATE INDEX IF NOT EXISTS idx_tools_status ON tools(status);');

  const guideColumns = db
    .prepare('PRAGMA table_info(usage_guides)')
    .all() as Array<{ name: string }>;
  if (!guideColumns.some((col) => col.name === 'agents')) {
    db.exec("ALTER TABLE usage_guides ADD COLUMN agents TEXT NOT NULL DEFAULT '[]';");
  }

  const insertToolStmt = db.prepare(`
    INSERT INTO tools (
      id, slug, name, tagline, description, category, pricing_model,
      official_url, logo_url, is_featured, upvotes_count, created_at, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      sort = 'popular',
      page = 1,
      limit = 12,
    }) {
      const safePage = Math.max(1, Math.floor(page));
      const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
      const offset = (safePage - 1) * safeLimit;

      const whereClauses: string[] = ["t.status = 'approved'"];
      const bindings: Array<string | number> = [];

      const trimmedSearch = search.trim().slice(0, 100);
      if (trimmedSearch) {
        const likePattern = `%${escapeLikePattern(trimmedSearch)}%`;
        whereClauses.push(
          "(t.name LIKE ? ESCAPE '\\' OR t.tagline LIKE ? ESCAPE '\\' OR t.description LIKE ? ESCAPE '\\' OR t.category LIKE ? ESCAPE '\\')",
        );
        bindings.push(likePattern, likePattern, likePattern, likePattern);
      }

      if (category && category !== 'All') {
        whereClauses.push('t.category = ?');
        bindings.push(category);
      }

      if (pricing && pricing !== 'All') {
        whereClauses.push('t.pricing_model = ?');
        bindings.push(pricing);
      }

      const whereSql =
        whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

      const orderBySql =
        sort === 'newest'
          ? 'ORDER BY t.created_at DESC, t.upvotes_count DESC'
          : 'ORDER BY t.is_featured DESC, t.upvotes_count DESC, t.created_at DESC';

      const totalRow = db
        .prepare(`SELECT COUNT(*) as total FROM tools t ${whereSql}`)
        .get(...bindings) as { total: number };

      const rows = db
        .prepare(
          `SELECT t.*, g.agents as agents_json FROM tools t LEFT JOIN usage_guides g ON g.tool_id = t.id ${whereSql} ${orderBySql} LIMIT ? OFFSET ?`,
        )
        .all(...bindings, safeLimit, offset) as unknown as RawToolRow[];

      const countRows = db
        .prepare(
          "SELECT category, COUNT(*) as count FROM tools WHERE status = 'approved' GROUP BY category",
        )
        .all() as unknown as Array<{ category: string; count: number }>;

      const totalAllRow = db
        .prepare("SELECT COUNT(*) as count FROM tools WHERE status = 'approved'")
        .get() as { count: number };

      const categoryCounts: Record<string, number> = {
        All: totalAllRow.count,
      };
      for (const item of countRows) {
        categoryCounts[item.category] = item.count;
      }

      const total = totalRow.total;
      const totalPages = Math.max(1, Math.ceil(total / safeLimit));

      return {
        tools: rows.map(mapToolRow),
        pagination: {
          page: safePage,
          limit: safeLimit,
          total,
          totalPages,
        },
        categoryCounts,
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

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error(
      'DATABASE_URL is not configured. Check .env or pass an explicit database path for tests.',
    );
  }

  const unpooledUrl = process.env.DATABASE_URL_UNPOOLED?.trim() || undefined;
  return createPostgresToolDatabase(databaseUrl, unpooledUrl);
}
