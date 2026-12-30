import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDB } from './config/db.js';
import { seedInitialData } from './utils/seedData.js';

// Modular API Routes
import specialistRoutes from './routes/specialistRoutes.js';
import slotRoutes from './routes/slotRoutes.js';
import appointmentRoutes from './routes/appointmentRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import departmentRoutes from './routes/departmentRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import wishlistRoutes from './routes/wishlistRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const port = process.env.PORT || 5000;

// CORS configuration supporting local dev, Vercel/Render production, and SSLCommerz payment callbacks
app.use((req, res, next) => {
  // Payment gateway form POST redirects come from SSLCommerz / bank / 'null' origins
  if (
    req.path.startsWith('/api/payments/success/') ||
    req.path.startsWith('/api/payments/fail/') ||
    req.path.startsWith('/api/payments/cancel/') ||
    req.path === '/api/payments/ipn'
  ) {
    return next();
  }
  return cors({
    origin: (origin, callback) => {
      if (!origin || origin === 'null') return callback(null, true);

      const allowedOrigins = [
        process.env.CLIENT_URL,
        'https://auracare-client.vercel.app',
        'https://auracare-health.vercel.app',
        'https://sandbox.sslcommerz.com',
        'https://securepay.sslcommerz.com',
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'http://localhost:3001',
        'http://127.0.0.1:3001',
      ].filter(Boolean);

      if (
        allowedOrigins.includes(origin) ||
        origin.endsWith('.vercel.app') ||
        origin.endsWith('.sslcommerz.com') ||
        process.env.NODE_ENV !== 'production'
      ) {
        return callback(null, true);
      }
      return callback(new Error('Blocked by CORS policy'));
    },
    credentials: true,
  })(req, res, next);
});

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Ensure MongoDB connection on every serverless request
app.use(async (req, res, next) => {
  if (req.path === '/' || req.path === '/api/health') {
    return next();
  }
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('Database connection error:', err.message);
    return res.status(503).json({
      success: false,
      message: 'Database temporarily unavailable. Please verify MONGODB_URI.',
    });
  }
});

// Health endpoints
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'AuraCare Telehealth API',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'auracare-server',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// Mount modular API routes
app.use('/api/specialists', specialistRoutes);
app.use('/api/slots', slotRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/upload', uploadRoutes);

// Global 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('❌ Unhandled Server Error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error occurred.',
  });
});

// Standalone server startup (skipped on Vercel serverless & test runner)
const isRunningTests =
  process.env.NODE_ENV === 'test' ||
  process.argv.some((arg) => arg.includes('test'));

if (!process.env.VERCEL && !isRunningTests) {
  async function startServer() {
    try {
      const db = await connectDB();
      if (db && process.env.AUTO_SEED === 'true') {
        await seedInitialData();
      }
      app.listen(port, () => {
        console.log(`🚀 AuraCare API Server running on http://localhost:${port}`);
      });
    } catch (err) {
      console.error('❌ Fatal server startup error:', err);
      process.exit(1);
    }
  }
  startServer();
}

export default app;
