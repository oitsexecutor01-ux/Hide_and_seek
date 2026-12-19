import express from 'express';
import { Room } from '../models/Room.js';
import { protectHTTP } from '../middleware/auth.js';

const router = express.Router();
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

async function generateUniqueRoomCode() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
    }
    const exists = await Room.exists({ roomCode: code });
    if (!exists) return code;
  }
  throw new Error('Failed to generate unique room code');
}

function clamp(val, min, max, fallback) {
  const n = Number(val);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

// GET /api/rooms/public
router.get('/public', protectHTTP, async (req, res) => {
  try {
    const rooms = await Room.find({
      visibility: 'public',
      status: { $in: ['waiting', 'playing'] },
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    res.json({ rooms });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/rooms/my-rooms
router.get('/my-rooms', protectHTTP, async (req, res) => {
  try {
    const rooms = await Room.find({
      'players.userId': req.user._id,
      status: { $in: ['waiting', 'playing'] },
    })
      .sort({ updatedAt: -1 })
      .lean();
    res.json({ rooms });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/rooms
router.post('/', protectHTTP, async (req, res) => {
  try {
    const {
      name,
      visibility = 'public',
      maxPlayers = 10,
      policeMaxSize = 5,
      thiefMaxSize = 5,
      allowTeamSwitch = true,
      settings = {},
    } = req.body;

    const clampedMaxPlayers = clamp(maxPlayers, 2, 20, 10);
    const clampedPoliceMax = clamp(policeMaxSize, 1, 19, Math.ceil(clampedMaxPlayers / 2));
    const clampedThiefMax = clamp(thiefMaxSize, 1, 19, Math.floor(clampedMaxPlayers / 2));
    const roomCode = await generateUniqueRoomCode();

    const room = await Room.create({
      roomCode,
      name: (name || `${req.user.username}'s Heist`).trim().slice(0, 48),
      hostId: req.user._id,
      visibility: visibility === 'private' ? 'private' : 'public',
      maxPlayers: clampedMaxPlayers,
      policeMaxSize: clampedPoliceMax,
      thiefMaxSize: clampedThiefMax,
      allowTeamSwitch: Boolean(allowTeamSwitch),
      settings: {
        gameDuration: clamp(settings.gameDuration, 5, 180, 20),
        mapRadius: clamp(settings.mapRadius, 1, 25, 5),
        captureRadiusMeters: clamp(settings.captureRadiusMeters, 1, 200, 5),
        initialThiefLeaderId: settings.initialThiefLeaderId || null,
        mapCenter: {
          lat: Number(settings.mapCenter?.lat ?? 13.0827),
          lng: Number(settings.mapCenter?.lng ?? 80.2707),
        },
      },
      players: [
        {
          userId: req.user._id,
          username: req.user.username,
          team: 'unassigned',
          isOnline: true,
        },
      ],
    });

    res.status(201).json({ room });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/rooms/join
router.post('/join', protectHTTP, async (req, res) => {
  try {
    const code = (req.body.roomCode || '').trim().toUpperCase();
    if (!code || code.length !== 6) {
      return res.status(400).json({ message: 'Valid 6-character room code is required' });
    }

    const room = await Room.findOne({ roomCode: code });
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }
    if (room.status === 'finished') {
      return res.status(400).json({ message: 'This match has already ended' });
    }

    const alreadyIn = room.players.find(
      (p) => p.userId.toString() === req.user._id.toString()
    );
    if (!alreadyIn) {
      if (room.players.length >= room.maxPlayers) {
        return res.status(400).json({ message: 'Room is full' });
      }
      if (room.status === 'playing') {
        return res.status(400).json({ message: 'Match already in progress' });
      }
      room.players.push({
        userId: req.user._id,
        username: req.user.username,
        team: 'unassigned',
        isOnline: true,
      });
      await room.save();
    }

    res.json({ room });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/rooms/:code
router.get('/:code', protectHTTP, async (req, res) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const room = await Room.findOne({ roomCode: code }).lean();
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }
    res.json({ room });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PATCH /api/rooms/:code/settings
router.patch('/:code/settings', protectHTTP, async (req, res) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const room = await Room.findOne({ roomCode: code });
    if (!room) return res.status(404).json({ message: 'Room not found' });
    if (room.hostId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the host can update match settings' });
    }
    if (room.status !== 'waiting') {
      return res.status(400).json({ message: 'Cannot change settings after match start' });
    }

    const { gameDuration, mapRadius, captureRadiusMeters, initialThiefLeaderId, mapCenter } =
      req.body;

    if (gameDuration !== undefined) {
      room.settings.gameDuration = clamp(gameDuration, 5, 180, room.settings.gameDuration);
    }
    if (mapRadius !== undefined) {
      room.settings.mapRadius = clamp(mapRadius, 1, 25, room.settings.mapRadius);
    }
    if (captureRadiusMeters !== undefined) {
      room.settings.captureRadiusMeters = clamp(
        captureRadiusMeters,
        1,
        200,
        room.settings.captureRadiusMeters
      );
    }
    if (initialThiefLeaderId !== undefined) {
      room.settings.initialThiefLeaderId = initialThiefLeaderId || null;
    }
    if (mapCenter?.lat !== undefined && mapCenter?.lng !== undefined) {
      room.settings.mapCenter = {
        lat: Number(mapCenter.lat),
        lng: Number(mapCenter.lng),
      };
    }

    await room.save();
    res.json({ room });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
