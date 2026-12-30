import multer from 'multer';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024, // 8MB max
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, WEBP, and GIF images are allowed.'));
    }
  },
});

export const uploadMiddleware = upload.single('image');

/**
 * Uploads an image buffer to ImgBB API using IMGBB_API_KEY.
 * Falls back to a base64 data URI in local dev if IMGBB_API_KEY is not configured yet.
 */
export async function uploadToImgBB(fileBuffer, originalName = 'auracare-upload.jpg', mimeType = 'image/jpeg') {
  const apiKey = process.env.IMGBB_API_KEY;

  if (!apiKey || apiKey === 'your_imgbb_api_key_here') {
    console.warn('⚠️ IMGBB_API_KEY is not configured. Returning base64 data URL fallback.');
    return `data:${mimeType};base64,${fileBuffer.toString('base64')}`;
  }

  const base64Data = fileBuffer.toString('base64');
  const formData = new FormData();
  formData.append('image', base64Data);
  formData.append('name', originalName);

  const response = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
    method: 'POST',
    body: formData,
  });

  const data = await response.json();

  if (!data.success) {
    throw new Error(data.error?.message || 'Failed to upload image to ImgBB.');
  }

  return data.data?.display_url || data.data?.url || data.data?.image?.url;
}
