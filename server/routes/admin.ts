import { Router } from 'express';
import { z } from 'zod';
import { isValidSlug } from '../../shared/security';
import { requireAdmin } from '../auth';
import { redactConnectionSecrets, type ToolDatabase } from '../db';
import { asyncHandler, createRateLimiter } from '../middleware/security';
import { syncAgentsFromFreeRegistries } from '../services/agentSyncService';
import {
  createToolSchema,
  normalizeToolPayload,
  normalizeUpdateToolPayload,
  updateToolSchema,
} from './tools';

const syncAgentsBodySchema = z
  .object({
    maxAgents: z.coerce.number().int().min(10).max(120).optional(),
  })
  .optional()
  .default({});

export function createAdminRouter(toolDb: ToolDatabase): Router {
  const router = Router();

  // Strictly protect every /api/admin endpoint with server-side session verification
  router.use(requireAdmin);

  const syncLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    keyPrefix: 'admin-sync',
    message: 'Sync rate limit reached. Please wait before syncing again.',
  });

  router.get(
    '/tools',
    asyncHandler(async (_req, res) => {
      const tools = await toolDb.listAdminTools();
      res.json({ tools });
    }),
  );

  router.post(
    '/tools',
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

  router.patch(
    '/tools/:slug',
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug || '');
      if (!isValidSlug(slug)) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }

      const parsed = updateToolSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
        return;
      }

      try {
        const updated = await toolDb.updateTool(
          slug,
          normalizeUpdateToolPayload(parsed.data),
        );
        if (!updated) {
          res.status(404).json({ error: 'AI tool not found' });
          return;
        }
        res.json(updated);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to update tool';
        res.status(400).json({ error: message });
      }
    }),
  );

  router.post(
    '/tools/:slug/approve',
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug || '');
      if (!isValidSlug(slug)) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }

      const updated = await toolDb.updateToolStatus(slug, 'approved');
      if (!updated) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }
      res.json(updated);
    }),
  );

  router.post(
    '/tools/:slug/reject',
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug || '');
      if (!isValidSlug(slug)) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }

      const updated = await toolDb.updateToolStatus(slug, 'rejected');
      if (!updated) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }
      res.json(updated);
    }),
  );

  router.delete(
    '/tools/:slug',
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

  router.post(
    '/sync-agents',
    syncLimiter,
    asyncHandler(async (req, res) => {
      const parsed = syncAgentsBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid sync configuration',
          details: parsed.error.flatten(),
        });
        return;
      }

      try {
        const summary = await syncAgentsFromFreeRegistries(toolDb, {
          maxAgents: parsed.data.maxAgents,
        });
        res.json(summary);
      } catch (err) {
        const rawMessage =
          err instanceof Error
            ? err.message
            : 'Unable to sync AI agents from GitHub registries.';
        const safeMessage = redactConnectionSecrets(rawMessage);
        console.error('[admin/sync-agents] Failed:', safeMessage);
        res.status(502).json({
          ok: false,
          error: safeMessage,
          code: 'AGENT_SYNC_FAILED',
        });
      }
    }),
  );

  return router;
}
