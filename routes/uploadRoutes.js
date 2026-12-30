import { Router } from 'express';
import { uploadMiddleware, uploadToImgBB } from '../services/imgbbService.js';

const router = Router();

router.post('/image', (req, res) => {
  uploadMiddleware(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image file provided.' });
    }
    try {
      const url = await uploadToImgBB(req.file.buffer, req.file.originalname, req.file.mimetype);
      return res.json({
        success: true,
        message: 'Image uploaded successfully.',
        data: { url },
      });
    } catch (uploadErr) {
      console.error('❌ [uploadRoutes] ImgBB upload failed:', uploadErr);
      return res.status(500).json({
        success: false,
        message: uploadErr.message || 'Image upload failed.',
      });
    }
  });
});

export default router;
