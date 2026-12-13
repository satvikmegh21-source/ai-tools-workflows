import { Router } from 'express';
import { z } from 'zod';
import {
  isSafePublicHttpUrl,
  isValidSlug,
  stripDangerousHtml,
} from '../../shared/security';
import {
  AGENT_CATEGORIES,
  ENTRY_TYPES,
  PRICING_MODELS,
  PRICING_TIERS,
  TOOL_CATEGORIES,
  TOOL_INTERFACES,
  type ToolInterface,
} from '../../shared/types';
import { requireAdmin } from '../auth';
import type { ToolDatabase } from '../db';
import {
  asyncHandler,
  createRateLimiter,
  hasRecentlyUpvoted,
  recordUpvoteGuard,
} from '../middleware/security';

const safeRequiredHttpUrl = z
  .string()
  .trim()
  .max(500, 'URL must be at most 500 characters')
  .refine(
    isSafePublicHttpUrl,
    'URL must be a valid public http:// or https:// address',
  );

const safeOptionalHttpUrl = z
  .union([safeRequiredHttpUrl, z.literal(''), z.null()])
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

export const createToolSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  slug: z
    .string()
    .trim()
    .max(64)
    .regex(/^[a-zA-Z0-9_-]*$/, 'Slug contains invalid characters')
    .optional(),
  tagline: z
    .string()
    .trim()
    .min(10, 'Tagline must be at least 10 characters')
    .max(180),
  description: z
    .string()
    .trim()
    .min(20, 'Description must be at least 20 characters')
    .max(2000),
  category: z.enum(TOOL_CATEGORIES),
  pricing_model: z.enum(PRICING_MODELS),
  official_url: safeRequiredHttpUrl,
  logo_url: safeOptionalHttpUrl,
  is_featured: z.boolean().optional(),
  entry_type: z.enum(ENTRY_TYPES).optional().default('tool'),
  repo_url: safeOptionalHttpUrl,
  agent_category: z.enum(AGENT_CATEGORIES).nullable().optional(),
  framework_or_stack: z.string().trim().max(80).nullable().optional(),
  stars_count: z.coerce.number().int().min(0).max(5_000_000).optional(),
  is_open_source: z.boolean().optional(),
  pricing_tier: z.enum(PRICING_TIERS).optional(),
  supports_local_models: z.boolean().optional(),
  supports_mcp: z.boolean().optional(),
  interfaces: z.array(z.enum(TOOL_INTERFACES)).min(1).max(5).optional(),
  license: z.string().trim().max(60).nullable().optional(),
  usage_guide: z.object({
    overview: z
      .string()
      .trim()
      .min(10, 'Guide overview must be at least 10 characters')
      .max(2000),
    steps: z
      .array(
        z.object({
          step_number: z.number().int().positive().optional(),
          title: z.string().trim().min(2).max(120),
          instruction: z.string().trim().min(5).max(1000),
        }),
      )
      .min(1, 'At least one usage step is required')
      .max(12),
    starter_prompts: z
      .array(
        z.object({
          label: z.string().trim().min(2).max(80),
          prompt_text: z.string().trim().min(5).max(2000),
        }),
      )
      .max(10)
      .default([]),
    best_practices: z.array(z.string().trim().min(3).max(500)).max(15).default([]),
    agents: z
      .array(
        z.object({
          name: z.string().trim().min(2).max(80),
          role: z.string().trim().min(2).max(60),
          use_case: z.string().trim().min(5).max(400),
        }),
      )
      .max(12)
      .default([]),
    video_tutorial_url: safeOptionalHttpUrl,
  }),
});

// Strict schema for unauthenticated public submissions: strips is_featured & slug mass-assignment
export const publicSubmitToolSchema = createToolSchema.omit({
  is_featured: true,
  slug: true,
});

export const updateToolSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  tagline: z.string().trim().min(10).max(180).optional(),
  description: z.string().trim().min(20).max(2000).optional(),
  category: z.enum(TOOL_CATEGORIES).optional(),
  pricing_model: z.enum(PRICING_MODELS).optional(),
  official_url: safeRequiredHttpUrl.optional(),
  logo_url: safeOptionalHttpUrl,
  is_featured: z.boolean().optional(),
  status: z.enum(['approved', 'pending', 'rejected']).optional(),
  entry_type: z.enum(ENTRY_TYPES).optional(),
  repo_url: safeOptionalHttpUrl,
  agent_category: z.enum(AGENT_CATEGORIES).nullable().optional(),
  framework_or_stack: z.string().trim().max(80).nullable().optional(),
  stars_count: z.coerce.number().int().min(0).max(5_000_000).optional(),
  is_open_source: z.boolean().optional(),
  pricing_tier: z.enum(PRICING_TIERS).optional(),
  supports_local_models: z.boolean().optional(),
  supports_mcp: z.boolean().optional(),
  interfaces: z.array(z.enum(TOOL_INTERFACES)).min(1).max(5).optional(),
  license: z.string().trim().max(60).nullable().optional(),
});

const optionalBooleanFlag = z.preprocess((val) => {
  if (val === undefined || val === '' || val === 'false' || val === '0' || val === false) {
    return undefined;
  }
  if (val === 'true' || val === '1' || val === true) {
    return true;
  }
  return val;
}, z.boolean().optional());

const optionalInterfacesQuery = z
  .union([z.string().max(100), z.array(z.string().max(30)).max(5)])
  .optional()
  .transform((val, ctx): ToolInterface[] => {
    if (val === undefined) return [];
    const tokens = (Array.isArray(val) ? val.join(',') : val)
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const valid = new Set<ToolInterface>();
    for (const token of tokens) {
      if (!(TOOL_INTERFACES as readonly string[]).includes(token)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Invalid interface filter: ${token}`,
        });
        return [];
      }
      valid.add(token as ToolInterface);
    }
    return Array.from(valid);
  });

const listToolsQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(''),
  category: z
    .union([
      z.literal(''),
      z.literal('All'),
      z.enum(TOOL_CATEGORIES),
      z.enum(AGENT_CATEGORIES),
    ])
    .optional()
    .default(''),
  pricing: z
    .union([z.literal(''), z.literal('All'), z.enum(PRICING_MODELS)])
    .optional()
    .default(''),
  entryType: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.enum(['all', 'tool', 'agent']).default('all'),
  ),
  sort: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.enum(['popular', 'newest', 'name', 'featured']).default('popular'),
  ),
  page: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.coerce.number().int().min(1).max(500).default(1),
  ),
  limit: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.coerce.number().int().min(1).max(200).default(12),
  ),
  openSource: optionalBooleanFlag,
  freeOrByok: optionalBooleanFlag,
  local: optionalBooleanFlag,
  mcp: optionalBooleanFlag,
  interface: optionalInterfacesQuery,
});

export function normalizeToolPayload(
  data: z.infer<typeof createToolSchema> | z.infer<typeof publicSubmitToolSchema>,
) {
  return {
    ...data,
    name: stripDangerousHtml(data.name),
    tagline: stripDangerousHtml(data.tagline),
    description: stripDangerousHtml(data.description),
    framework_or_stack: data.framework_or_stack
      ? stripDangerousHtml(data.framework_or_stack)
      : data.framework_or_stack,
    license:
      typeof data.license === 'string' && data.license.trim().length > 0
        ? stripDangerousHtml(data.license)
        : (data.license ?? null),
    usage_guide: {
      ...data.usage_guide,
      overview: stripDangerousHtml(data.usage_guide.overview),
      steps: data.usage_guide.steps.map((s, idx) => ({
        step_number: s.step_number ?? idx + 1,
        title: stripDangerousHtml(s.title),
        instruction: stripDangerousHtml(s.instruction),
      })),
      starter_prompts: data.usage_guide.starter_prompts.map((p) => ({
        label: stripDangerousHtml(p.label),
        prompt_text: stripDangerousHtml(p.prompt_text),
      })),
      best_practices: data.usage_guide.best_practices.map((b) =>
        stripDangerousHtml(b),
      ),
      agents: (data.usage_guide.agents ?? []).map((a) => ({
        name: stripDangerousHtml(a.name),
        role: stripDangerousHtml(a.role),
        use_case: stripDangerousHtml(a.use_case),
      })),
    },
  };
}

export function normalizeUpdateToolPayload(
  data: z.infer<typeof updateToolSchema>,
) {
  return {
    ...data,
    ...(data.name !== undefined ? { name: stripDangerousHtml(data.name) } : {}),
    ...(data.tagline !== undefined
      ? { tagline: stripDangerousHtml(data.tagline) }
      : {}),
    ...(data.description !== undefined
      ? { description: stripDangerousHtml(data.description) }
      : {}),
    ...(data.framework_or_stack
      ? { framework_or_stack: stripDangerousHtml(data.framework_or_stack) }
      : {}),
    ...(typeof data.license === 'string'
      ? { license: stripDangerousHtml(data.license) || null }
      : data.license === null
        ? { license: null }
        : {}),
  };
}

export function createToolsRouter(toolDb: ToolDatabase): Router {
  const router = Router();

  const submitLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    keyPrefix: 'tools-submit',
    message: 'Submission rate limit reached. Please wait 15 minutes before submitting again.',
  });

  const upvoteLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 30,
    keyPrefix: 'tools-upvote',
    message: 'Too many upvote requests. Please slow down.',
  });

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const parsed = listToolsQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: 'Invalid query parameters',
          code: 'INVALID_QUERY',
          details: parsed.error.flatten(),
        });
        return;
      }

      const { interface: interfaces, ...rest } = parsed.data;
      const result = await toolDb.listTools({
        ...rest,
        interfaces,
      });
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(200).json({
        ok: true,
        ...result,
      });
    }),
  );

  router.get(
    '/compare',
    asyncHandler(async (req, res) => {
      const rawParam =
        typeof req.query.tools === 'string'
          ? req.query.tools
          : typeof req.query.slugs === 'string'
            ? req.query.slugs
            : '';

      const rawSlugs = rawParam
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

      if (rawSlugs.length === 0) {
        res.status(200).json({ ok: true, tools: [] });
        return;
      }

      if (rawSlugs.some((slug) => !isValidSlug(slug))) {
        res.status(400).json({
          ok: false,
          error: 'Invalid tool slug in comparison query',
          code: 'INVALID_QUERY',
        });
        return;
      }

      const uniqueSlugs = Array.from(new Set(rawSlugs)).slice(0, 4);
      const tools = await toolDb.getToolsBySlugs(uniqueSlugs);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(200).json({ ok: true, tools });
    }),
  );

  router.get(
    '/:slug/alternatives',
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug || '').trim().toLowerCase();
      if (!isValidSlug(slug)) {
        res.status(404).json({
          ok: false,
          error: 'AI tool not found',
          code: 'NOT_FOUND',
        });
        return;
      }

      const rawLimit = Number.parseInt(String(req.query.limit ?? '24'), 10);
      const limit = Number.isFinite(rawLimit)
        ? Math.min(Math.max(1, rawLimit), 50)
        : 24;

      const data = await toolDb.getAlternativesForTool(slug, limit);
      if (!data) {
        res.status(404).json({
          ok: false,
          error: 'AI tool not found',
          code: 'NOT_FOUND',
        });
        return;
      }

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(200).json({
        ok: true,
        target: data.target,
        alternatives: data.alternatives,
        total: data.alternatives.length,
      });
    }),
  );

  router.get(
    '/:slug',
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug || '');
      if (!isValidSlug(slug)) {
        res.status(404).json({
          ok: false,
          error: 'AI tool not found',
          code: 'NOT_FOUND',
        });
        return;
      }

      const tool = await toolDb.getToolBySlug(slug);
      if (!tool) {
        res.status(404).json({
          ok: false,
          error: 'AI tool not found',
          code: 'NOT_FOUND',
        });
        return;
      }
      const related_tools = await toolDb.getRelatedTools(
        tool.category,
        tool.slug,
        4,
      );
      res.json({ ok: true, ...tool, related_tools });
    }),
  );

  router.post(
    '/submit',
    submitLimiter,
    asyncHandler(async (req, res) => {
      const parsed = publicSubmitToolSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
        return;
      }

      try {
        const created = await toolDb.createTool(
          {
            ...normalizeToolPayload(parsed.data),
            is_featured: false,
          },
          'pending',
        );
        res.status(201).json(created);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to submit tool';
        res.status(400).json({ error: message });
      }
    }),
  );

  router.post(
    '/:slug/upvote',
    upvoteLimiter,
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug || '');
      if (!isValidSlug(slug)) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }

      if (hasRecentlyUpvoted(req, slug)) {
        res.status(409).json({
          error: 'Duplicate upvote blocked. You have already upvoted this tool.',
        });
        return;
      }

      const updated = await toolDb.upvoteTool(slug);
      if (!updated) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }
      recordUpvoteGuard(req, res, slug);
      res.json(updated);
    }),
  );

  router.post(
    '/',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const parsed = createToolSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
        return;
      }

      try {
        const created = await toolDb.createTool(
          normalizeToolPayload(parsed.data),
          'approved',
        );
        res.status(201).json(created);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to create tool';
        res.status(400).json({ error: message });
      }
    }),
  );

  router.delete(
    '/:slug',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug || '');
      if (!isValidSlug(slug)) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }

      const deleted = await toolDb.deleteToolBySlug(slug);
      if (!deleted) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }
      res.json({ deleted: true, slug });
    }),
  );

  return router;
}

export function createAgentsRouter(toolDb: ToolDatabase): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const parsed = listToolsQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: 'Invalid query parameters',
          code: 'INVALID_QUERY',
          details: parsed.error.flatten(),
        });
        return;
      }

      const { interface: interfaces, ...rest } = parsed.data;
      const result = await toolDb.listTools({
        ...rest,
        interfaces,
        entryType: 'agent',
      });
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(200).json({
        ok: true,
        ...result,
        agents: result.tools,
      });
    }),
  );

  return router;
}
