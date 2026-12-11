const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
  isR2Configured,
  getPublicUrl,
  uploadMedia,
  deleteMedia,
  ALLOWED_IMAGE_TYPES,
  ALLOWED_VIDEO_TYPES,
  LOCAL_UPLOADS_DIR,
} = require('../src/services/r2');

describe('Cloudflare R2 & Local Fallback Media Storage Module', () => {
  it('detects when R2 environment variables are unconfigured or placeholders', () => {
    const configured = isR2Configured();
    assert.equal(typeof configured, 'boolean');

    process.env.CLOUDFLARE_ACCOUNT_ID = 'your_account_id_here';
    process.env.R2_ACCESS_KEY_ID = 'your_access_key_id_here';
    process.env.R2_SECRET_ACCESS_KEY = 'your_secret_access_key_here';
    process.env.R2_BUCKET_NAME = 'little-essentials-media';
    assert.equal(isR2Configured(), false);
    delete process.env.CLOUDFLARE_ACCOUNT_ID;
    delete process.env.R2_ACCESS_KEY_ID;
    delete process.env.R2_SECRET_ACCESS_KEY;
    delete process.env.R2_BUCKET_NAME;
  });

  it('whitelists common e-commerce image and video formats', () => {
    assert.equal(ALLOWED_IMAGE_TYPES.has('image/webp'), true);
    assert.equal(ALLOWED_IMAGE_TYPES.has('image/jpeg'), true);
    assert.equal(ALLOWED_IMAGE_TYPES.has('image/png'), true);
    assert.equal(ALLOWED_IMAGE_TYPES.has('image/avif'), true);
    assert.equal(ALLOWED_VIDEO_TYPES.has('video/mp4'), true);
    assert.equal(ALLOWED_VIDEO_TYPES.has('video/webm'), true);
    assert.equal(ALLOWED_IMAGE_TYPES.has('application/pdf'), false);
  });

  it('rejects unsupported media types when attempting upload', async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = 'test_acc';
    process.env.R2_ACCESS_KEY_ID = 'test_key';
    process.env.R2_SECRET_ACCESS_KEY = 'test_secret';
    process.env.R2_BUCKET_NAME = 'test-bucket';

    await assert.rejects(
      async () => {
        await uploadMedia({
          fileBuffer: Buffer.from('hello'),
          mimeType: 'application/pdf',
          originalName: 'doc.pdf',
        });
      },
      {
        message: /Unsupported media format/,
      }
    );

    delete process.env.CLOUDFLARE_ACCOUNT_ID;
    delete process.env.R2_ACCESS_KEY_ID;
    delete process.env.R2_SECRET_ACCESS_KEY;
    delete process.env.R2_BUCKET_NAME;
  });

  it('formats public URLs correctly with custom domain or local fallback', () => {
    process.env.R2_PUBLIC_URL = 'https://media.littleessentials.com';
    const url = getPublicUrl('products/kettle.webp');
    assert.equal(url, 'https://media.littleessentials.com/products/kettle.webp');
    delete process.env.R2_PUBLIC_URL;

    const localUrl = getPublicUrl('products/kettle.webp');
    assert.equal(localUrl, '/uploads/products/kettle.webp');
  });

  it('stores and deletes uploaded images locally when R2 is unconfigured', async () => {
    delete process.env.CLOUDFLARE_ACCOUNT_ID;
    delete process.env.R2_ACCESS_KEY_ID;
    delete process.env.R2_SECRET_ACCESS_KEY;
    delete process.env.R2_BUCKET_NAME;

    const uploaded = await uploadMedia({
      fileBuffer: Buffer.from('fake-png-bytes'),
      mimeType: 'image/png',
      originalName: 'kettle.png',
      folder: 'test-uploads',
    });

    assert.equal(uploaded.storage, 'local');
    assert.match(uploaded.url, /^\/uploads\/test-uploads\/.+\.png$/);
    const savedPath = path.join(LOCAL_UPLOADS_DIR, uploaded.key);
    assert.equal(fs.existsSync(savedPath), true);

    await deleteMedia(uploaded.key);
    assert.equal(fs.existsSync(savedPath), false);
    await fs.promises.rm(path.join(LOCAL_UPLOADS_DIR, 'test-uploads'), { recursive: true, force: true });
  });

  it('rejects path traversal on local deleteMedia', async () => {
    await assert.rejects(
      async () => {
        await deleteMedia('../../package.json');
      },
      {
        message: /Invalid local media key/,
      }
    );
  });
});
