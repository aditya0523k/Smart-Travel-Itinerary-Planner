import * as dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import 'express-async-errors';

import { testConnection } from './config/database';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth';
import itinerariesRoutes from './routes/itineraries';
import activitiesRoutes from './routes/activities';
import profilesRoutes from './routes/profiles';


const app = express();
const PORT = process.env.PORT || 3000;

/* ================== MIDDLEWARE ================== */
app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    const allowedOrigins = [
      'http://localhost:8080',
      'http://localhost:8081',
      'http://localhost:5173',
      process.env.FRONTEND_URL
    ].filter(Boolean);

    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/* ================== ROOT ================== */
app.get('/', (_req, res) => {
  res.json({
    name: 'Planora API',
    status: 'running',
    routes: {
      health: '/health',
      auth: '/api/auth',
      itineraries: '/api/itineraries',
      activities: '/api/activities',
      profiles: '/api/profiles',
    }
  });
});

/* ================== HEALTH ================== */
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

/* ================== API ROUTES ================== */
app.use('/api/auth', authRoutes);
app.use('/api/itineraries', itinerariesRoutes);
app.use('/api/activities', activitiesRoutes);
app.use('/api/profiles', profilesRoutes);

/* ================== 404 ================== */
app.use((req, res) => {
  res.status(404).json({
    error: 'Route not found',
    path: req.originalUrl
  });
});

/* ================== ERROR HANDLER ================== */
app.use(errorHandler);

/* ================== START SERVER ================== */
const startServer = async () => {
  try {
    await testConnection();
    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🗄️ Database: MySQL`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export default app;
