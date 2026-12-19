export function registerGameLocationHandlers(io, socket, gameEngine) {
  const userId = socket.user.id;

  socket.on('game:join-session', ({ roomCode }, ack) => {
    const code = (roomCode || '').trim().toUpperCase();
    const session = gameEngine.getSession(code);
    if (!session) {
      return ack?.({ ok: false, message: 'Active game session not found' });
    }

    socket.join(`room:${code}`);
    socket.data.roomCode = code;

    const viewer = session.players.get(userId);
    if (!viewer) {
      return ack?.({ ok: false, message: 'You are not a participant in this match' });
    }

    const scoped = gameEngine.buildPlayerScopedState(session, viewer);
    ack?.({ ok: true, state: scoped });
  });

  socket.on('game:location-update', ({ roomCode, lat, lng, accuracy }) => {
    const code = (roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || lat == null || lng == null) return;
    gameEngine.updatePlayerLocation(code, userId, { lat, lng, accuracy });
  });

  socket.on('game:poi-interact', ({ roomCode, poiId }, ack) => {
    const code = (roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !poiId) {
      return ack?.({ ok: false, message: 'Missing roomCode or poiId' });
    }
    const result = gameEngine.triggerPoiInteraction(code, userId, poiId);
    ack?.(result);
  });

  socket.on('game:deploy-decoy', ({ roomCode }, ack) => {
    const code = (roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code) {
      return ack?.({ ok: false, message: 'Missing roomCode' });
    }
    const result = gameEngine.deployDecoyLocation(code, userId);
    ack?.(result);
  });

  socket.on('game:become-approver', ({ roomCode }, ack) => {
    const code = (roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code) {
      return ack?.({ ok: false, message: 'Missing roomCode' });
    }
    const result = gameEngine.becomeApprover(code, userId);
    ack?.(result);
  });

  socket.on('game:bailout-thief', ({ roomCode, targetUserId }, ack) => {
    const code = (roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code) {
      return ack?.({ ok: false, message: 'Missing roomCode' });
    }
    const result = gameEngine.bailoutThief(code, userId, targetUserId || null);
    ack?.(result);
  });

  socket.on('game:launch-drone', ({ roomCode, lat, lng }, ack) => {
    const code = (roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || lat == null || lng == null) {
      return ack?.({ ok: false, message: 'Missing roomCode or coordinates' });
    }
    const result = gameEngine.launchDroneScan(code, userId, { lat, lng });
    ack?.(result);
  });
}
