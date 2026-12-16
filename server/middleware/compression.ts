import type { NextFunction, Request, Response } from 'express';
import zlib from 'node:zlib';

const COMPRESSIBLE_CONTENT_TYPE =
  /^(text\/|application\/(?:json|javascript|ecmascript|xml|xhtml\+xml)|image\/svg\+xml)/i;

const MIN_COMPRESS_BYTES = 1024;

function pickEncoding(req: Request): 'br' | 'gzip' | null {
  const header = req.headers['accept-encoding'];
  const raw = Array.isArray(header) ? header.join(',') : header || '';
  if (!raw) return null;
  if (/\bbr\b/i.test(raw)) return 'br';
  if (/\bgzip\b/i.test(raw)) return 'gzip';
  return null;
}

function isCompressibleResponse(req: Request, res: Response): boolean {
  if (req.method === 'HEAD') return false;
  if (res.statusCode < 200 || res.statusCode >= 300 || res.statusCode === 204) {
    return false;
  }
  if (res.getHeader('Content-Encoding')) return false;
  if (res.getHeader('Content-Range')) return false;

  const cacheControl = String(res.getHeader('Cache-Control') || '');
  if (/\bno-transform\b/i.test(cacheControl)) return false;

  const contentType = String(res.getHeader('Content-Type') || '');
  if (!COMPRESSIBLE_CONTENT_TYPE.test(contentType)) return false;

  const declaredLen = res.getHeader('Content-Length');
  if (declaredLen !== undefined) {
    const num = Number(declaredLen);
    if (Number.isFinite(num) && num < MIN_COMPRESS_BYTES) return false;
  }

  return true;
}

function appendVaryAcceptEncoding(res: Response): void {
  const existing = res.getHeader('Vary');
  if (!existing) {
    res.setHeader('Vary', 'Accept-Encoding');
    return;
  }
  const str = Array.isArray(existing) ? existing.join(', ') : String(existing);
  if (!/\baccept-encoding\b/i.test(str)) {
    res.setHeader('Vary', `${str}, Accept-Encoding`);
  }
}

function compressSync(buf: Buffer, encoding: 'br' | 'gzip'): Buffer {
  if (encoding === 'br') {
    return zlib.brotliCompressSync(buf, {
      params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
      },
    });
  }
  return zlib.gzipSync(buf, { level: 6 });
}

function createCompressor(
  encoding: 'br' | 'gzip',
): zlib.BrotliCompress | zlib.Gzip {
  if (encoding === 'br') {
    return zlib.createBrotliCompress({
      params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
      },
    });
  }
  return zlib.createGzip({ level: 6 });
}

/**
 * Zero-dependency Brotli / Gzip response compression middleware for Express.
 * Compresses HTML, JSON, XML, JS, CSS, and SVG payloads >= 1 KB cleanly.
 */
export function compressionMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const encoding = pickEncoding(req);
  if (!encoding) {
    next();
    return;
  }

  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);

  let streamInitialized = false;
  let passthrough = false;
  let downstreamPaused = false;
  let compressor: zlib.BrotliCompress | zlib.Gzip | null = null;

  const initStreamingCompressor = () => {
    streamInitialized = true;
    if (res.headersSent || !isCompressibleResponse(req, res)) {
      passthrough = true;
      return;
    }

    appendVaryAcceptEncoding(res);
    res.removeHeader('Content-Length');
    res.setHeader('Content-Encoding', encoding);

    const stream = createCompressor(encoding);
    compressor = stream;
    stream.on('data', (chunk: Buffer) => {
      if (!origWrite(chunk)) {
        downstreamPaused = true;
        stream.pause();
      }
    });
    res.on('drain', () => {
      if (downstreamPaused) {
        downstreamPaused = false;
        stream.resume();
      }
    });
    stream.on('drain', () => {
      // Forward compressor drain to upstream streams (e.g. express.static ReadStream)
      if (!downstreamPaused) {
        res.emit('drain');
      }
    });
    res.once('close', () => {
      if (!stream.destroyed) {
        stream.destroy();
      }
    });
  };

  res.write = ((
    chunk: unknown,
    encOrCb?: BufferEncoding | ((error: Error | null | undefined) => void),
    cb?: (error: Error | null | undefined) => void,
  ): boolean => {
    if (!streamInitialized) {
      initStreamingCompressor();
    }

    if (passthrough || !compressor) {
      return (origWrite as (...args: unknown[]) => boolean)(
        chunk,
        encOrCb,
        cb,
      );
    }

    const buf =
      typeof chunk === 'string'
        ? Buffer.from(
            chunk,
            typeof encOrCb === 'string' ? encOrCb : 'utf8',
          )
        : Buffer.isBuffer(chunk)
          ? chunk
          : Buffer.from(String(chunk));

    const callback = typeof encOrCb === 'function' ? encOrCb : cb;
    const ok = compressor.write(buf, callback);
    return ok && !downstreamPaused;
  }) as typeof res.write;

  res.end = ((
    chunk?: unknown,
    encOrCb?: BufferEncoding | (() => void),
    cb?: () => void,
  ): Response => {
    const callback = typeof encOrCb === 'function' ? encOrCb : cb;
    const strEncoding = typeof encOrCb === 'string' ? encOrCb : 'utf8';

    // Fast path for single-shot res.send / res.json / renderSsrPage payloads
    if (!streamInitialized) {
      if (chunk === undefined || chunk === null) {
        return (origEnd as (...args: unknown[]) => Response)(callback);
      }

      const buf =
        typeof chunk === 'string'
          ? Buffer.from(chunk, strEncoding)
          : Buffer.isBuffer(chunk)
            ? chunk
            : Buffer.from(String(chunk));

      if (buf.length < MIN_COMPRESS_BYTES || !isCompressibleResponse(req, res)) {
        return (origEnd as (...args: unknown[]) => Response)(buf, callback);
      }

      const compressed = compressSync(buf, encoding);
      if (compressed.length >= buf.length) {
        return (origEnd as (...args: unknown[]) => Response)(buf, callback);
      }

      appendVaryAcceptEncoding(res);
      res.setHeader('Content-Encoding', encoding);
      res.setHeader('Content-Length', compressed.length);
      return (origEnd as (...args: unknown[]) => Response)(
        compressed,
        callback,
      );
    }

    if (passthrough || !compressor) {
      return (origEnd as (...args: unknown[]) => Response)(
        chunk,
        encOrCb,
        cb,
      );
    }

    const active = compressor;
    active.once('end', () => {
      (origEnd as (...args: unknown[]) => Response)(callback);
    });

    if (chunk !== undefined && chunk !== null) {
      const buf =
        typeof chunk === 'string'
          ? Buffer.from(chunk, strEncoding)
          : Buffer.isBuffer(chunk)
            ? chunk
            : Buffer.from(String(chunk));
      active.end(buf);
    } else {
      active.end();
    }

    return res;
  }) as typeof res.end;

  next();
}
