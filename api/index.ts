import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleServerlessRequest } from '../server/index';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  await handleServerlessRequest(req, res);
}
