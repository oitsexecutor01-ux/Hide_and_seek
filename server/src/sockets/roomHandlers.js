import { Room } from '../models/Room.js';

export function registerRoomHandlers(io, socket, gameEngine) {
  const userId = socket.user.id;

  socket.on('room:join', async ({ roomCode }, ack) => {
    try {
      const code = (roomCode || '').trim().toUpperCase();
      const room = await Room.findOne({ roomCode: code });
      if (!room) {
        return ack?.({ ok: false, message: 'Room not found' });
      }

      const existing = room.players.find((p) => p.userId.toString() === userId);
      if (!existing) {
        if (room.players.length >= room.maxPlayers) {
          return ack?.({ ok: false, message: 'Room is full' });
        }
        room.players.push({
          userId,
          username: socket.user.username,
          team: 'unassigned',
          isOnline: true,
        });
      } else {
        existing.isOnline = true;
      }

      await room.save();
      socket.join(`room:${code}`);
      socket.data.roomCode = code;

      io.to(`room:${code}`).emit('room:updated', room.toObject());
      ack?.({ ok: true, room: room.toObject() });
    } catch (err) {
      ack?.({ ok: false, message: err.message });
    }
  });

  socket.on('room:leave', async ({ roomCode }, ack) => {
    try {
      const code = (roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code) return ack?.({ ok: true });

      const room = await Room.findOne({ roomCode: code });
      if (room && room.status === 'waiting') {
        room.players = room.players.filter((p) => p.userId.toString() !== userId);
        await room.save();
        io.to(`room:${code}`).emit('room:updated', room.toObject());
      } else if (room) {
        const player = room.players.find((p) => p.userId.toString() === userId);
        if (player) {
          player.isOnline = false;
          await room.save();
          io.to(`room:${code}`).emit('room:updated', room.toObject());
        }
      }

      socket.leave(`room:${code}`);
      socket.data.roomCode = null;
      ack?.({ ok: true });
    } catch (err) {
      ack?.({ ok: false, message: err.message });
    }
  });

  socket.on('room:switch-team', async ({ roomCode, team }, ack) => {
    try {
      const code = (roomCode || '').trim().toUpperCase();
      if (!['police', 'thief', 'unassigned'].includes(team)) {
        return ack?.({ ok: false, message: 'Invalid team' });
      }

      const room = await Room.findOne({ roomCode: code });
      if (!room) return ack?.({ ok: false, message: 'Room not found' });
      if (room.status !== 'waiting') {
        return ack?.({ ok: false, message: 'Cannot switch teams during active match' });
      }

      const isHost = room.hostId.toString() === userId;
      if (!room.allowTeamSwitch && !isHost) {
        return ack?.({ ok: false, message: 'Team switching is disabled by host' });
      }

      if (team === 'police') {
        const count = room.players.filter(
          (p) => p.team === 'police' && p.userId.toString() !== userId
        ).length;
        if (count >= room.policeMaxSize) {
          return ack?.({ ok: false, message: 'Police team is full' });
        }
      }
      if (team === 'thief') {
        const count = room.players.filter(
          (p) => p.team === 'thief' && p.userId.toString() !== userId
        ).length;
        if (count >= room.thiefMaxSize) {
          return ack?.({ ok: false, message: 'Thief team is full' });
        }
      }

      const player = room.players.find((p) => p.userId.toString() === userId);
      if (!player) return ack?.({ ok: false, message: 'Player not in room' });

      player.team = team;
      await room.save();
      io.to(`room:${code}`).emit('room:updated', room.toObject());
      ack?.({ ok: true, room: room.toObject() });
    } catch (err) {
      ack?.({ ok: false, message: err.message });
    }
  });

  socket.on('room:randomize-teams', async ({ roomCode }, ack) => {
    try {
      const code = (roomCode || '').trim().toUpperCase();
      const room = await Room.findOne({ roomCode: code });
      if (!room) return ack?.({ ok: false, message: 'Room not found' });
      if (room.hostId.toString() !== userId) {
        return ack?.({ ok: false, message: 'Only the host can randomize teams' });
      }
      if (room.status !== 'waiting') {
        return ack?.({ ok: false, message: 'Cannot randomize after match start' });
      }

      const shuffled = [...room.players].sort(() => Math.random() - 0.5);
      let policeCount = 0;
      let thiefCount = 0;

      for (const p of shuffled) {
        if (policeCount <= thiefCount && policeCount < room.policeMaxSize) {
          p.team = 'police';
          policeCount += 1;
        } else if (thiefCount < room.thiefMaxSize) {
          p.team = 'thief';
          thiefCount += 1;
        } else if (policeCount < room.policeMaxSize) {
          p.team = 'police';
          policeCount += 1;
        } else {
          p.team = 'unassigned';
        }
      }

      await room.save();
      io.to(`room:${code}`).emit('room:updated', room.toObject());
      ack?.({ ok: true, room: room.toObject() });
    } catch (err) {
      ack?.({ ok: false, message: err.message });
    }
  });

  socket.on('room:settings-updated', async ({ roomCode }, ack) => {
    try {
      const code = (roomCode || '').trim().toUpperCase();
      const room = await Room.findOne({ roomCode: code }).lean();
      if (room) {
        io.to(`room:${code}`).emit('room:updated', room);
      }
      ack?.({ ok: true });
    } catch (err) {
      ack?.({ ok: false, message: err.message });
    }
  });

  socket.on('room:start-match', async ({ roomCode }, ack) => {
    try {
      const code = (roomCode || '').trim().toUpperCase();
      const room = await Room.findOne({ roomCode: code });
      if (!room) return ack?.({ ok: false, message: 'Room not found' });
      if (room.hostId.toString() !== userId) {
        return ack?.({ ok: false, message: 'Only the host can start the match' });
      }

      const policeCount = room.players.filter((p) => p.team === 'police').length;
      const thiefCount = room.players.filter((p) => p.team === 'thief').length;
      if (policeCount < 1 || thiefCount < 1) {
        return ack?.({
          ok: false,
          message: 'Match requires at least 1 Police and 1 Thief to start',
        });
      }

      await gameEngine.startMatch(room);
      io.to(`room:${code}`).emit('room:match-started', { roomCode: code });
      ack?.({ ok: true });
    } catch (err) {
      ack?.({ ok: false, message: err.message });
    }
  });

  socket.on('disconnect', async () => {
    const code = socket.data.roomCode;
    if (!code) return;
    try {
      const room = await Room.findOne({ roomCode: code });
      if (!room) return;
      const player = room.players.find((p) => p.userId.toString() === userId);
      if (player) {
        player.isOnline = false;
        await room.save();
        io.to(`room:${code}`).emit('room:updated', room.toObject());
      }
    } catch {
      // ignore disconnect cleanup errors
    }
  });
}
