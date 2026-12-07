import { Router } from 'express';
import { z } from 'zod';
import { isSafeHttpUrl, isValidSlug } from '@shared/security';
import {
  AGENT_CATEGORIES,
  ENTRY_TYPES,
  PRICING_MODELS,
  TOOL_CATEGORIES,
} from '@shared/types';
import { requireAdmin } from '../auth';
import type { ToolDatabase } from '../db';
import {
  createRateLimiter,
  hasRecentlyUpvoted,
  recordUpvoteGuard,
} from '../middleware/security';

const safeRequiredHttpUrl = z
  .string()
  .trim()
  .max(500, 'URL must be at most 500 characters')
  .refine(isSafeHttpUrl, 'URL must be a valid http:// or https:// address');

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
  usage_guide: z.object({
    overview: z
      .string()
      .trim()
      .min(15, 'Guide overview must be at least 15 characters')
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
  entryType: z.enum(['all', 'tool', 'agent']).optional().default('all'),
  sort: z.enum(['popular', 'newest']).optional().default('popular'),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(12),
});

export function normalizeToolPayload(
  data: z.infer<typeof createToolSchema> | z.infer<typeof publicSubmitToolSchema>,
) {
  return {
    ...data,
    usage_guide: {
      ...data.usage_guide,
      steps: data.usage_guide.steps.map((s, idx) => ({
        step_number: s.step_number ?? idx + 1,
        title: s.title,
        instruction: s.instruction,
      })),
    },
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

  router.get('/', async (req, res, next) => {
    const parsed = listToolsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid query parameters',
        details: parsed.error.flatten(),
      });
      return;
    }

    try {
      const result = await toolDb.listTools(parsed.data);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:slug', async (req, res, next) => {
    const slug = String(req.params.slug || '');
    if (!isValidSlug(slug)) {
      res.status(404).json({ error: 'AI tool not found' });
      return;
    }

    try {
      const tool = await toolDb.getToolBySlug(slug);
      if (!tool) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }
      const related_tools = await toolDb.getRelatedTools(
        tool.category,
        tool.slug,
        4,
      );
      res.json({ ...tool, related_tools });
    } catch (err) {
      next(err);
    }
  });

  router.post('/submit', submitLimiter, async (req, res) => {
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
  });

  router.post('/:slug/upvote', upvoteLimiter, async (req, res, next) => {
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

    try {
      const updated = await toolDb.upvoteTool(slug);
      if (!updated) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }
      recordUpvoteGuard(req, res, slug);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requireAdmin, async (req, res) => {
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
  });

  router.delete('/:slug', requireAdmin, async (req, res, next) => {
    const slug = String(req.params.slug || '');
    if (!isValidSlug(slug)) {
      res.status(404).json({ error: 'AI tool not found' });
      return;
    }

    try {
      const deleted = await toolDb.deleteToolBySlug(slug);
      if (!deleted) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }
      res.json({ deleted: true, slug });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createAgentsRouter(toolDb: ToolDatabase): Router {
  const router = Router();

  router.get('/', async (req, res, next) => {
    const parsed = listToolsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid query parameters',
        details: parsed.error.flatten(),
      });
      return;
    }

    try {
      const result = await toolDb.listTools({
        ...parsed.data,
        entryType: 'agent',
      });
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(200).json({
        ...result,
        agents: result.tools,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
