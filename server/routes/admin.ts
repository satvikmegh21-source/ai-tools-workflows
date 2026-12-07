import { Router } from 'express';
import { z } from 'zod';
import { isValidSlug } from '@shared/security';
import { requireAdmin } from '../auth';
import type { ToolDatabase } from '../db';
import { syncAgentsFromFreeRegistries } from '../services/agentSyncService';
import {
  createToolSchema,
  normalizeToolPayload,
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

  router.get('/tools', async (_req, res, next) => {
    try {
      const tools = await toolDb.listAdminTools();
      res.json({ tools });
    } catch (err) {
      next(err);
    }
  });

  router.post('/tools', async (req, res) => {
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

  router.patch('/tools/:slug', async (req, res) => {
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
      const updated = await toolDb.updateTool(slug, parsed.data);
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
  });

  router.post('/tools/:slug/approve', async (req, res, next) => {
    const slug = String(req.params.slug || '');
    if (!isValidSlug(slug)) {
      res.status(404).json({ error: 'AI tool not found' });
      return;
    }

    try {
      const updated = await toolDb.updateToolStatus(slug, 'approved');
      if (!updated) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  router.post('/tools/:slug/reject', async (req, res, next) => {
    const slug = String(req.params.slug || '');
    if (!isValidSlug(slug)) {
      res.status(404).json({ error: 'AI tool not found' });
      return;
    }

    try {
      const updated = await toolDb.updateToolStatus(slug, 'rejected');
      if (!updated) {
        res.status(404).json({ error: 'AI tool not found' });
        return;
      }
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/tools/:slug', async (req, res, next) => {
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

  router.post('/sync-agents', async (req, res) => {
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
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to sync AI agents from GitHub registries.';
      console.error('[admin/sync-agents] Failed:', message);
      res.status(502).json({ error: message });
    }
  });

  return router;
}
