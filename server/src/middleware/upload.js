import multer from 'multer';
import { ALLOWED_IMAGE_MIME_TYPES } from '../config/constants.js';

const storage = multer.memoryStorage();

function fileFilter(_req, file, cb) {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
    const err = new Error('Only JPEG, PNG, and WEBP image files are allowed.');
    err.statusCode = 400;
    return cb(err, false);
  }
  cb(null, true);
}

const maxMb = Number(process.env.MAX_UPLOAD_SIZE_MB) || 5;

export const uploadScreenshots = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: maxMb * 1024 * 1024,
    files: 10,
  },
});
