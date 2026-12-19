import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { distanceMeters, randomPointInRadius } from '../src/utils/geo.js';
import { VoiceRoomService } from '../src/services/VoiceRoomService.js';
import { GameEngine } from '../src/services/GameEngine.js';
import { User } from '../src/models/User.js';
import { Room } from '../src/models/Room.js';
import { GameMatch } from '../src/models/GameMatch.js';

function createMockIo() {
  const emitted = [];
  const io = {
    emitted,
    to(target) {
      return {
        emit(event, payload) {
          emitted.push({ target, event, payload });
        },
      };
    },
  };
  return io;
}

test('geo distanceMeters and randomPointInRadius work accurately', () => {
  const d0 = distanceMeters(13.0827, 80.2707, 13.0827, 80.2707);
  assert.equal(d0, 0);

  // ~111m per 0.001 deg latitude
  const d1 = distanceMeters(13.0827, 80.2707, 13.0837, 80.2707);
  assert.ok(d1 > 105 && d1 < 115, `Expected ~111m, got ${d1}`);

  const pt = randomPointInRadius(13.0827, 80.2707, 2);
  const dist = distanceMeters(13.0827, 80.2707, pt.lat, pt.lng);
  assert.ok(dist <= 2005, `Point exceeded 2km radius: ${dist}`);
});

test('VoiceRoomService manages Thief-only peers and mute state', () => {
  const vrs = new VoiceRoomService();
  let peers = vrs.joinRoom('ABC123', { userId: 'u1', username: 'Thief1', socketId: 's1' });
  assert.equal(peers.length, 1);

  peers = vrs.joinRoom('ABC123', { userId: 'u2', username: 'Thief2', socketId: 's2' });
  assert.equal(peers.length, 2);

  peers = vrs.setMuted('ABC123', 'u1', true);
  assert.equal(peers.find((p) => p.userId === 'u1').isMuted, true);

  const affected = vrs.removeSocket('s1');
  assert.equal(affected.length, 1);
  assert.equal(affected[0].peers.length, 1);
});

test('GameEngine Option C visibility, capture, leadership transfer, and MongoDB scoring', async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/police_thief_heist_test');
  await Promise.all([User.deleteMany({}), Room.deleteMany({}), GameMatch.deleteMany({})]);

  const [policeUser, thiefLeader, thief2] = await User.create([
    { username: 'OfficerA', email: 'pa@test.io', password: 'password123' },
    { username: 'LeaderT', email: 'tl@test.io', password: 'password123' },
    { username: 'ShadowT', email: 'st@test.io', password: 'password123' },
  ]);

  const roomDoc = await Room.create({
    roomCode: 'TST123',
    name: 'Test Heist',
    hostId: policeUser._id,
    settings: {
      gameDuration: 20,
      mapRadius: 2,
      captureRadiusMeters: 10,
      initialThiefLeaderId: thiefLeader._id.toString(),
      mapCenter: { lat: 13.0827, lng: 80.2707 },
    },
    players: [
      { userId: policeUser._id, username: policeUser.username, team: 'police' },
      { userId: thiefLeader._id, username: thiefLeader.username, team: 'thief' },
      { userId: thief2._id, username: thief2.username, team: 'thief' },
    ],
  });

  const io = createMockIo();
  const engine = new GameEngine(io);
  const session = await engine.startMatch(roomDoc);

  assert.equal(session.phase, 'HIDING');
  assert.equal(session.thiefLeaderId, thiefLeader._id.toString());
  assert.ok(session.pois.length >= 7);

  // During HIDING, Police should not see active Thief coordinates
  const policeScoped = engine.buildPlayerScopedState(
    session,
    session.players.get(policeUser._id.toString())
  );
  const leaderViewForPolice = policeScoped.players.find(
    (p) => p.userId === thiefLeader._id.toString()
  );
  assert.equal(leaderViewForPolice.locationVisible, false);
  assert.equal(leaderViewForPolice.lat, null);

  // Move Police onto Thief Leader -> triggers capture + leadership transfer to thief2
  const leaderPlayer = session.players.get(thiefLeader._id.toString());
  engine.updatePlayerLocation('TST123', policeUser._id.toString(), {
    lat: leaderPlayer.lat,
    lng: leaderPlayer.lng,
  });

  assert.equal(leaderPlayer.status, 'CAUGHT');
  assert.equal(session.thiefLeaderId, thief2._id.toString());

  // Move Police onto thief2 -> triggers POLICE_WIN & ScoringService persistence
  const t2Player = session.players.get(thief2._id.toString());
  engine.updatePlayerLocation('TST123', policeUser._id.toString(), {
    lat: t2Player.lat,
    lng: t2Player.lng,
  });

  // Allow async endMatch DB writes to settle
  await new Promise((r) => setTimeout(r, 250));

  const matchDoc = await GameMatch.findOne({ roomCode: 'TST123' }).lean();
  assert.ok(matchDoc);
  assert.equal(matchDoc.winner, 'POLICE_WIN');

  const updatedPolice = await User.findById(policeUser._id).lean();
  assert.equal(updatedPolice.stats.gamesPlayed, 1);
  assert.equal(updatedPolice.stats.wins, 1);
  assert.equal(updatedPolice.stats.policeGames, 1);
  assert.equal(updatedPolice.stats.totalCaptures, 2);

  await mongoose.disconnect();
});

test('GameEngine shrinking zone reduces 100% -> 75% -> 50% -> 25% -> fixed 10%', () => {
  const io = createMockIo();
  const engine = new GameEngine(io);
  const startedAt = 1_000_000;
  const session1km = {
    mapRadius: 1,
    totalSeconds: 3600, // 60 minutes
    startedAt,
  };

  assert.equal(engine.computeZoneState(session1km, startedAt).currentRadiusMeters, 1000);
  assert.equal(engine.computeZoneState(session1km, startedAt + 15 * 60 * 1000).currentRadiusMeters, 750);
  assert.equal(engine.computeZoneState(session1km, startedAt + 30 * 60 * 1000).currentRadiusMeters, 500);
  assert.equal(engine.computeZoneState(session1km, startedAt + 45 * 60 * 1000).currentRadiusMeters, 250);
  assert.equal(engine.computeZoneState(session1km, startedAt + 54 * 60 * 1000).currentRadiusMeters, 100);
  assert.equal(engine.computeZoneState(session1km, startedAt + 60 * 60 * 1000).zonePercent, 10);

  const session5km = { mapRadius: 5, totalSeconds: 3600, startedAt };
  assert.equal(engine.computeZoneState(session5km, startedAt).currentRadiusMeters, 5000);
  assert.equal(engine.computeZoneState(session5km, startedAt + 30 * 60 * 1000).currentRadiusMeters, 2500);
  assert.equal(engine.computeZoneState(session5km, startedAt + 55 * 60 * 1000).currentRadiusMeters, 500);
});

test('GameEngine eliminates Police and Thieves outside the shrinking zone', async () => {
  const io = createMockIo();
  const engine = new GameEngine(io);
  const now = Date.now();
  const session = {
    roomCode: 'ZONE01',
    roomId: new mongoose.Types.ObjectId(),
    status: 'playing',
    startedAt: now,
    totalSeconds: 3600,
    mapRadius: 1, // 1000m
    mapCenter: { lat: 13.0827, lng: 80.2707 },
    captureRadiusMeters: 5,
    thiefLeaderId: 't1',
    lastBroadcastedLeaderPos: null,
    activeHeist: null,
    pois: [],
    players: new Map([
      [
        'p1',
        {
          userId: 'p1',
          username: 'Cop1',
          team: 'police',
          status: 'ACTIVE',
          lat: 13.0827,
          lng: 80.2707,
          captures: 0,
          heistCash: 0,
          revives: 0,
          boostsCollected: 0,
          stealthUntil: 0,
          safeZoneUntil: 0,
          speedBoostUntil: 0,
          radarRangeBoostUntil: 0,
          inParkHiding: false,
          proximityAlertActive: false,
        },
      ],
      [
        't1',
        {
          userId: 't1',
          username: 'Thief1',
          team: 'thief',
          status: 'ACTIVE',
          lat: 13.0827,
          lng: 80.2707,
          captures: 0,
          heistCash: 0,
          revives: 0,
          boostsCollected: 0,
          stealthUntil: 0,
          safeZoneUntil: 0,
          speedBoostUntil: 0,
          radarRangeBoostUntil: 0,
          inParkHiding: false,
          proximityAlertActive: false,
        },
      ],
      [
        't2',
        {
          userId: 't2',
          username: 'Thief2',
          team: 'thief',
          status: 'ACTIVE',
          lat: 13.084, // ~145m north of Cop1 (inside 1000m, outside 5m capture)
          lng: 80.2707,
          captures: 0,
          heistCash: 0,
          revives: 0,
          boostsCollected: 0,
          stealthUntil: 0,
          safeZoneUntil: 0,
          speedBoostUntil: 0,
          radarRangeBoostUntil: 0,
          inParkHiding: false,
          proximityAlertActive: false,
        },
      ],
    ]),
  };
  const endedCalls = [];
  engine.endMatch = async (_s, winner, reason) => {
    _s.status = 'finished';
    endedCalls.push({ winner, reason });
  };
  engine.sessions.set('ZONE01', session);

  // Move Thief1 ~1.5km north (outside 1000m zone) -> eliminated + leader transfers to t2
  engine.updatePlayerLocation('ZONE01', 't1', { lat: 13.0962, lng: 80.2707 });
  assert.equal(session.players.get('t1').status, 'ELIMINATED');
  assert.equal(session.thiefLeaderId, 't2');
  assert.equal(session.status, 'playing');

  // Move Cop1 ~1.5km north -> eliminated + triggers THIEF_WIN since no active Police remain
  engine.updatePlayerLocation('ZONE01', 'p1', { lat: 13.0962, lng: 80.2707 });
  assert.equal(session.players.get('p1').status, 'ELIMINATED');
  assert.equal(endedCalls.length, 1);
  assert.equal(endedCalls[0].winner, 'THIEF_WIN');
});

test('GameEngine Fake GPS Decoy costs $250 and redirects Leader Ping for 30s', () => {
  const io = createMockIo();
  const engine = new GameEngine(io);
  const now = Date.now();
  const session = {
    roomCode: 'DECOY1',
    roomId: new mongoose.Types.ObjectId(),
    status: 'playing',
    phase: 'LEADER_TRACKING',
    startedAt: now - 10000,
    totalSeconds: 3600,
    mapRadius: 1,
    mapCenter: { lat: 13.0827, lng: 80.2707 },
    captureRadiusMeters: 5,
    thiefLeaderId: 't1',
    thiefBankCash: 500,
    decoyActive: null,
    decoyUsesRemaining: 2,
    policeRadarAllUntil: 0,
    fastTrackingUntil: 0,
    lastLeaderBroadcastAt: 0,
    lastBroadcastedLeaderPos: null,
    activeHeist: null,
    pois: [],
    players: new Map([
      [
        'p1',
        {
          userId: 'p1',
          username: 'Cop1',
          team: 'police',
          status: 'ACTIVE',
          lat: 13.0827,
          lng: 80.2707,
          stealthUntil: 0,
          safeZoneUntil: 0,
          speedBoostUntil: 0,
          radarRangeBoostUntil: 0,
        },
      ],
      [
        't1',
        {
          userId: 't1',
          username: 'Thief1',
          team: 'thief',
          status: 'ACTIVE',
          lat: 13.0827,
          lng: 80.2707,
          stealthUntil: 0,
          safeZoneUntil: 0,
          speedBoostUntil: 0,
          radarRangeBoostUntil: 0,
        },
      ],
    ]),
  };
  engine.sessions.set('DECOY1', session);

  const res = engine.deployDecoyLocation('DECOY1', 't1');
  assert.equal(res.ok, true);
  assert.equal(session.thiefBankCash, 250);
  assert.equal(session.decoyUsesRemaining, 1);
  assert.ok(session.decoyActive);
  assert.equal(Math.round((session.decoyActive.expiresAt - session.decoyActive.startedAt) / 1000), 30);

  // Police sees redirected Leader Ping, NOT decoyActive metadata
  const policeView = engine.buildPlayerScopedState(session, session.players.get('p1'));
  assert.equal(policeView.decoyActive, null);
  assert.equal(policeView.lastBroadcastedLeaderPos.lat, session.decoyActive.lat);
  assert.equal(policeView.lastBroadcastedLeaderPos.lng, session.decoyActive.lng);

  // Thief sees decoyActive metadata
  const thiefView = engine.buildPlayerScopedState(session, session.players.get('t1'));
  assert.ok(thiefView.decoyActive);
});

test('GameEngine Approver flip and $1000 Cash Bailout from Jail', () => {
  const io = createMockIo();
  const engine = new GameEngine(io);
  const now = Date.now();
  const session = {
    roomCode: 'JAIL01',
    roomId: new mongoose.Types.ObjectId(),
    status: 'playing',
    phase: 'LEADER_TRACKING',
    startedAt: now - 10000,
    totalSeconds: 3600,
    mapRadius: 1,
    mapCenter: { lat: 13.0827, lng: 80.2707 },
    captureRadiusMeters: 5,
    thiefLeaderId: 't1',
    thiefBankCash: 1000,
    cashReviveUsed: false,
    hospitalReviveUsed: false,
    decoyActive: null,
    decoyUsesRemaining: 2,
    policeRadarAllUntil: 0,
    fastTrackingUntil: 0,
    lastLeaderBroadcastAt: 0,
    lastBroadcastedLeaderPos: null,
    activeHeist: null,
    pois: [],
    players: new Map([
      ['t1', { userId: 't1', username: 'Thief1', team: 'thief', status: 'ACTIVE', isApprover: false, revives: 0, stealthUntil: 0, safeZoneUntil: 0, speedBoostUntil: 0, radarRangeBoostUntil: 0 }],
      ['t2', { userId: 't2', username: 'Thief2', team: 'thief', status: 'CAUGHT', isApprover: false, revives: 0, stealthUntil: 0, safeZoneUntil: 0, speedBoostUntil: 0, radarRangeBoostUntil: 0 }],
      ['t3', { userId: 't3', username: 'Thief3', team: 'thief', status: 'CAUGHT', isApprover: false, revives: 0, stealthUntil: 0, safeZoneUntil: 0, speedBoostUntil: 0, radarRangeBoostUntil: 0 }],
    ]),
  };
  engine.sessions.set('JAIL01', session);

  // t1 pays $1000 to bail out t2 (once per match)
  const bailRes = engine.bailoutThief('JAIL01', 't1', 't2');
  assert.equal(bailRes.ok, true);
  assert.equal(session.thiefBankCash, 0);
  assert.equal(session.cashReviveUsed, true);
  assert.equal(session.players.get('t2').status, 'ACTIVE');
  assert.ok(session.players.get('t2').safeZoneUntil - Date.now() >= 115000);

  // Even with Police Radar Boost active, t2 in 2-minute Jail grace period stays hidden from Police
  session.policeRadarAllUntil = Date.now() + 60000;
  session.players.set('p1', { userId: 'p1', username: 'Cop1', team: 'police', status: 'ACTIVE', isApprover: false, stealthUntil: 0, safeZoneUntil: 0, speedBoostUntil: 0, radarRangeBoostUntil: 0 });
  const policeView = engine.buildPlayerScopedState(session, session.players.get('p1'));
  const t2View = policeView.players.find((p) => p.userId === 't2');
  assert.equal(t2View.locationVisible, false);

  // Second bailout in same match is blocked
  const bailRes2 = engine.bailoutThief('JAIL01', 't1', 't3');
  assert.equal(bailRes2.ok, false);

  // Caught thief t3 turns Approver (Sub-Police)
  const appRes = engine.becomeApprover('JAIL01', 't3');
  assert.equal(appRes.ok, true);
  assert.equal(session.players.get('t3').team, 'police');
  assert.equal(session.players.get('t3').status, 'ACTIVE');
  assert.equal(session.players.get('t3').isApprover, true);
});

test('GameEngine Police Station 10s Drone charge and 200m Drone Scan', async () => {
  const io = createMockIo();
  const engine = new GameEngine(io);
  const now = Date.now();
  const session = {
    roomCode: 'DRONE1',
    roomId: new mongoose.Types.ObjectId(),
    status: 'playing',
    phase: 'LEADER_TRACKING',
    startedAt: now - 10000,
    totalSeconds: 3600,
    mapRadius: 1,
    mapCenter: { lat: 13.0827, lng: 80.2707 },
    captureRadiusMeters: 5,
    thiefLeaderId: 't1',
    thiefBankCash: 0,
    policeRadarAllUntil: 0,
    fastTrackingUntil: 0,
    lastLeaderBroadcastAt: 0,
    lastBroadcastedLeaderPos: null,
    activeHeist: null,
    activeDroneCharge: null,
    activeDroneScan: null,
    pois: [
      { id: 'ps1', type: 'police_station', name: 'Precinct #1', lat: 13.0827, lng: 80.2707 },
    ],
    players: new Map([
      ['p1', { userId: 'p1', username: 'Cop1', team: 'police', status: 'ACTIVE', lat: 13.0827, lng: 80.2707, droneCharges: 0, stealthUntil: 0, safeZoneUntil: 0, speedBoostUntil: 0, radarRangeBoostUntil: 0 }],
      ['t1', { userId: 't1', username: 'Thief1', team: 'thief', status: 'ACTIVE', lat: 13.0835, lng: 80.2707, droneCharges: 0, stealthUntil: 0, safeZoneUntil: 0, speedBoostUntil: 0, radarRangeBoostUntil: 0 }],
      ['t2', { userId: 't2', username: 'Thief2', team: 'thief', status: 'ACTIVE', lat: 13.0900, lng: 80.2707, droneCharges: 0, stealthUntil: 0, safeZoneUntil: 0, speedBoostUntil: 0, radarRangeBoostUntil: 0 }],
    ]),
  };
  engine.sessions.set('DRONE1', session);

  const chargeRes = engine.triggerPoiInteraction('DRONE1', 'p1', 'ps1');
  assert.equal(chargeRes.ok, true);
  assert.ok(session.activeDroneCharge);

  session.activeDroneCharge.completesAt = Date.now() - 10;
  await engine.tick('DRONE1');
  assert.equal(session.activeDroneCharge, null);
  assert.equal(session.players.get('p1').droneCharges, 1);

  const scanRes = engine.launchDroneScan('DRONE1', 'p1', { lat: 13.0827, lng: 80.2707 });
  assert.equal(scanRes.ok, true);
  assert.equal(session.players.get('p1').droneCharges, 0);
  assert.equal(session.activeDroneScan.detectedThieves.length, 1);
  assert.equal(session.activeDroneScan.detectedThieves[0].userId, 't1');
});

test('GameEngine 5-minute delayed footprint trail is visible to Police after 5m', () => {
  const io = createMockIo();
  const engine = new GameEngine(io);
  const now = Date.now();
  const session = {
    roomCode: 'TRAIL1',
    roomId: new mongoose.Types.ObjectId(),
    status: 'playing',
    phase: 'LEADER_TRACKING',
    startedAt: now - 600000,
    totalSeconds: 3600,
    mapRadius: 1,
    mapCenter: { lat: 13.0827, lng: 80.2707 },
    captureRadiusMeters: 5,
    thiefLeaderId: 't1',
    thiefBankCash: 0,
    policeRadarAllUntil: 0,
    fastTrackingUntil: 0,
    lastLeaderBroadcastAt: 0,
    lastBroadcastedLeaderPos: null,
    activeHeist: null,
    activeDroneCharge: null,
    activeDroneScan: null,
    pois: [],
    players: new Map([
      ['p1', { userId: 'p1', username: 'Cop1', team: 'police', status: 'ACTIVE', lat: 13.0827, lng: 80.2707, stealthUntil: 0, safeZoneUntil: 0, speedBoostUntil: 0, radarRangeBoostUntil: 0 }],
      [
        't1',
        {
          userId: 't1',
          username: 'Thief1',
          team: 'thief',
          status: 'ACTIVE',
          lat: 13.0835,
          lng: 80.2707,
          stealthUntil: 0,
          safeZoneUntil: 0,
          speedBoostUntil: 0,
          radarRangeBoostUntil: 0,
          locationHistory: [
            { lat: 13.0828, lng: 80.2707, timestamp: now - 6 * 60 * 1000 }, // 6m ago -> visible
            { lat: 13.0831, lng: 80.2707, timestamp: now - 5 * 60 * 1000 - 1000 }, // 5m+ ago -> visible
            { lat: 13.0835, lng: 80.2707, timestamp: now - 60 * 1000 }, // 1m ago -> hidden
          ],
        },
      ],
    ]),
  };
  engine.sessions.set('TRAIL1', session);

  const policeView = engine.buildPlayerScopedState(session, session.players.get('p1'));
  assert.equal(policeView.thiefTrails.length, 1);
  assert.equal(policeView.thiefTrails[0].points.length, 2);

  const thiefView = engine.buildPlayerScopedState(session, session.players.get('t1'));
  assert.equal(thiefView.thiefTrails.length, 0);
});
