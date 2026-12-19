import { voiceRoomService } from '../services/VoiceRoomService.js';

export function registerVoiceHandlers(io, socket, gameEngine) {
  const userId = socket.user.id;
  const username = socket.user.username;

  function verifyThief(roomCode) {
    const code = (roomCode || '').trim().toUpperCase();
    const session = gameEngine.getSession(code);
    if (!session) return { ok: false, code, message: 'No active game session' };
    const player = session.players.get(userId);
    if (!player || player.team !== 'thief') {
      return { ok: false, code, message: 'Voice chat is restricted exclusively to the Thief team' };
    }
    return { ok: true, code, player };
  }

  socket.on('voice:join', ({ roomCode }, ack) => {
    const check = verifyThief(roomCode);
    if (!check.ok) return ack?.({ ok: false, message: check.message });

    const peers = voiceRoomService.joinRoom(check.code, {
      userId,
      username,
      socketId: socket.id,
    });

    for (const peer of peers) {
      io.to(peer.socketId).emit('voice:peers', { peers });
    }
    ack?.({ ok: true, peers });
  });

  socket.on('voice:leave', ({ roomCode }, ack) => {
    const code = (roomCode || '').trim().toUpperCase();
    const peers = voiceRoomService.leaveRoom(code, userId);
    for (const peer of peers) {
      io.to(peer.socketId).emit('voice:peers', { peers });
    }
    ack?.({ ok: true });
  });

  socket.on('voice:mute', ({ roomCode, isMuted }) => {
    const check = verifyThief(roomCode);
    if (!check.ok) return;
    const peers = voiceRoomService.setMuted(check.code, userId, isMuted);
    for (const peer of peers) {
      io.to(peer.socketId).emit('voice:peers', { peers });
    }
  });

  socket.on('voice:signal', ({ roomCode, targetUserId, signal }) => {
    const check = verifyThief(roomCode);
    if (!check.ok) return;
    const targetSocketId = voiceRoomService.getPeerSocketId(check.code, targetUserId);
    if (!targetSocketId) return;

    io.to(targetSocketId).emit('voice:signal', {
      fromUserId: userId,
      fromUsername: username,
      signal,
    });
  });

  socket.on('disconnect', () => {
    const affected = voiceRoomService.removeSocket(socket.id);
    for (const { peers } of affected) {
      for (const peer of peers) {
        io.to(peer.socketId).emit('voice:peers', { peers });
      }
    }
  });
}
