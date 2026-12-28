import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { env } from '../config/env';

/**
 * Uploads are held in memory: the file is handed straight to the storage driver
 * and then to the AI service, so it never touches a temporary path on disk.
 */
const storage = multer.memoryStorage();

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/tiff',
];

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Unsupported file type. Please upload a PDF, JPEG, PNG, WebP or TIFF report.'));
  }
};

/**
 * The declared MIME type comes from the client and can be anything. Before the file
 * is stored we check that its first bytes really match what it claims to be, so a
 * text or executable file renamed to .pdf is refused instead of being stored and
 * failing later in the OCR step.
 */
export function contentMatchesDeclaredType(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 8) return false;
  const startsWith = (...bytes: number[]) => bytes.every((b, i) => buffer[i] === b);
  switch (mimeType) {
    case 'application/pdf':
      // The header may be preceded by a little junk, so look in the first KB.
      return buffer.subarray(0, 1024).includes('%PDF-');
    case 'image/jpeg':
    case 'image/jpg':
      return startsWith(0xff, 0xd8, 0xff);
    case 'image/png':
      return startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case 'image/webp':
      return buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    case 'image/tiff':
      return startsWith(0x49, 0x49, 0x2a, 0x00) || startsWith(0x4d, 0x4d, 0x00, 0x2a);
    default:
      return false;
  }
}

export const uploadMiddleware = multer({
  storage,
  limits: { fileSize: env.maxUploadBytes, files: 1 },
  fileFilter,
});

/**
 * Translates multer's errors into the same response envelope the rest of the
 * API uses, so the frontend never sees a raw stack trace.
 */
export const handleUploadErrors = (
  err: any,
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  if (!err) return next();

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `That file is too large. The maximum size is ${env.MAX_UPLOAD_MB} MB.`
        : `Upload failed: ${err.message}`;
    return res.status(413).json({ success: false, data: null, message });
  }

  return res.status(400).json({
    success: false,
    data: null,
    message: err.message || 'The file could not be accepted.',
  });
};
