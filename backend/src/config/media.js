/**
 * Evidence media handler:
 * Uses Cloudinary Free Tier when CLOUDINARY_* env vars are set;
 * otherwise falls back gracefully to compressed base64 Data URI so
 * local and zero-config deployments work immediately.
 */
const { v2: cloudinary } = require('cloudinary');

function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

async function uploadEvidenceImage(file) {
  if (!file) return { mediaUrl: '', mediaPublicId: '' };

  if (isCloudinaryConfigured()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });

    const dataUri = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: 'safeguard/incidents',
      resource_type: 'image',
      transformation: [{ width: 1200, crop: 'limit', quality: 'auto:good' }],
    });
    return {
      mediaUrl: result.secure_url,
      mediaPublicId: result.public_id,
    };
  }

  // Zero-config fallback: store base64 data URI directly
  const base64 = file.buffer.toString('base64');
  return {
    mediaUrl: `data:${file.mimetype};base64,${base64}`,
    mediaPublicId: 'inline-base64',
  };
}

module.exports = { isCloudinaryConfigured, uploadEvidenceImage };
