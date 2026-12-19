import 'dotenv/config';
import dns from 'node:dns';
import http from 'http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import roomRoutes from './routes/roomRoutes.js';
import gameRoutes from './routes/gameRoutes.js';
import { setupSockets } from './sockets/index.js';

dns.setServers(['8.8.8.8', '8.8.4.4']);

const DEFAULT_ORIGINS = [
  'http://localhost:5173',
  'https://hideandseek-client.vercel.app',
];

function getCorsOptions() {
  const envOrigins = (process.env.CLIENT_URL || '')
    .split(',')
    .map((url) => url.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const allowedOrigins = new Set([...DEFAULT_ORIGINS, ...envOrigins]);

  return {
    origin(origin, callback) {
      // Allow requests with no origin (e.g. curl, mobile apps, server-to-server)
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  };
}

export function createApp() {
  const app = express();

  app.use(cors(getCorsOptions()));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'police-thief-street-heist' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/rooms', roomRoutes);
  app.use('/api/games', gameRoutes);

  return app;
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('index.js');

if (isDirectRun) {
  const PORT = process.env.PORT || 5000;
  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: getCorsOptions(),
  });

  setupSockets(io);

  connectDB()
    .then(() => {
      server.listen(PORT, () => {
        console.log(`[Server] Police-Thief-Street-Heist running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('[Server] Failed to connect to MongoDB:', err.message);
      process.exit(1);
    });
}
