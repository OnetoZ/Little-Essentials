const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

function isRealEnvValue(val) {
  const v = String(val || '').trim();
  if (!v) return false;
  if (/your_|_here|xxxxx|example|placeholder/i.test(v)) return false;
  return true;
}

/**
 * Check if Cloudflare R2 credentials are fully configured in environment
 */
function isR2Configured() {
  return Boolean(
    isRealEnvValue(process.env.CLOUDFLARE_ACCOUNT_ID) &&
    isRealEnvValue(process.env.R2_ACCESS_KEY_ID) &&
    isRealEnvValue(process.env.R2_SECRET_ACCESS_KEY) &&
    isRealEnvValue(process.env.R2_BUCKET_NAME)
  );
}

/**
 * Create S3 Client configured for Cloudflare R2
 */
function getR2Client() {
  if (!isR2Configured()) {
    return null;
  }

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY.trim();

  return new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
}

/**
 * Get public URL for an uploaded file
 */
function getPublicUrl(key) {
  if (!isR2Configured() && !isRealEnvValue(process.env.R2_PUBLIC_URL)) {
    return `/uploads/${key}`;
  }
  const publicBase = isRealEnvValue(process.env.R2_PUBLIC_URL)
    ? String(process.env.R2_PUBLIC_URL).trim().replace(/\/+$/, '')
    : '';
  if (publicBase) {
    return `${publicBase}/${key}`;
  }
  // Fallback to r2.dev or bucket path
  return `https://${process.env.R2_BUCKET_NAME}.${process.env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com/${key}`;
}

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/svg+xml',
]);

const ALLOWED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

/**
 * Upload a media buffer to Cloudflare R2 (or local /uploads storage while R2 is paused)
 *
 * @param {Object} options
 * @param {Buffer} options.fileBuffer - File binary data
 * @param {string} options.mimeType - MIME type (e.g. 'image/webp')
 * @param {string} options.originalName - Original file name for extension
 * @param {string} [options.folder='products'] - Target folder in bucket ('products', 'banners', 'videos')
 * @returns {Promise<{ key: string, url: string, size: number, mimeType: string, mediaType: string, storage: string }>}
 */
async function uploadMedia({ fileBuffer, mimeType, originalName, folder = 'products' }) {
  if (!fileBuffer || !Buffer.isBuffer(fileBuffer)) {
    throw new Error('Invalid file buffer provided for upload');
  }

  const isImage = ALLOWED_IMAGE_TYPES.has(mimeType);
  const isVideo = ALLOWED_VIDEO_TYPES.has(mimeType);

  if (!isImage && !isVideo) {
    throw new Error(
      `Unsupported media format (${mimeType}). Supported types: JPG, PNG, WEBP, AVIF, GIF, SVG, MP4, WEBM, MOV.`
    );
  }

  // File size limit: 10MB for images, 50MB for videos
  const maxBytes = isVideo ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
  if (fileBuffer.length > maxBytes) {
    const limitMb = isVideo ? 50 : 10;
    throw new Error(`File size (${(fileBuffer.length / (1024 * 1024)).toFixed(2)} MB) exceeds maximum allowed limit of ${limitMb} MB.`);
  }

  const ext = (path.extname(originalName || '') || (isImage ? '.jpg' : '.mp4')).toLowerCase();
  const cleanFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '') || 'products';
  const randomSuffix = crypto.randomBytes(8).toString('hex');
  const fileName = `${Date.now()}-${randomSuffix}${ext}`;
  const key = `${cleanFolder}/${fileName}`;

  if (isR2Configured()) {
    const client = getR2Client();
    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME.trim(),
      Key: key,
      Body: fileBuffer,
      ContentType: mimeType,
      CacheControl: 'public, max-age=31536000, immutable',
    });

    await client.send(command);

    return {
      key,
      url: getPublicUrl(key),
      size: fileBuffer.length,
      mimeType,
      mediaType: isVideo ? 'video' : 'image',
      storage: 'r2',
    };
  }

  // Fallback to local backend/uploads/<folder>/<fileName> while R2 is paused
  const targetDir = path.join(LOCAL_UPLOADS_DIR, cleanFolder);
  await fs.promises.mkdir(targetDir, { recursive: true });
  const targetPath = path.join(targetDir, fileName);
  await fs.promises.writeFile(targetPath, fileBuffer);

  return {
    key,
    url: `/uploads/${key}`,
    size: fileBuffer.length,
    mimeType,
    mediaType: isVideo ? 'video' : 'image',
    storage: 'local',
  };
}

/**
 * Delete a media object from Cloudflare R2 or local uploads folder by key
 */
async function deleteMedia(key) {
  if (!key) return;

  if (isR2Configured()) {
    const client = getR2Client();
    const command = new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME.trim(),
      Key: key,
    });

    await client.send(command);
    return { success: true, key, storage: 'r2' };
  }

  const normalizedKey = String(key).replace(/^\/?uploads\//, '');
  const resolved = path.resolve(LOCAL_UPLOADS_DIR, normalizedKey);
  if (!resolved.startsWith(LOCAL_UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid local media key');
  }

  try {
    await fs.promises.unlink(resolved);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return { success: true, key: normalizedKey, storage: 'local' };
}

module.exports = {
  isR2Configured,
  uploadMedia,
  deleteMedia,
  getPublicUrl,
  ALLOWED_IMAGE_TYPES,
  ALLOWED_VIDEO_TYPES,
  LOCAL_UPLOADS_DIR,
};
