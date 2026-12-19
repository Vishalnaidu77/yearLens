import path from 'node:path';
import multer from 'multer';
import { config } from '../config.js';
import { ALLOWED_EXTENSIONS } from '../parsers/index.js';

/**
 * Memory-only upload middleware with strict extension allowlist, file count, and size caps.
 * Never writes untrusted files to disk (prevents path traversal & disk exhaustion).
 */
export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 10,
    fileSize: config.maxUploadBytes,
    fields: 10,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      const err = new Error(`Unsupported file type "${ext || 'unknown'}". Allowed: .md, .txt, .csv, .ics, .json.`);
      err.status = 400;
      return cb(err, false);
    }
    return cb(null, true);
  },
});
