import { Room } from '../models/Room.js';
import { PoiService } from './PoiService.js';
import { ScoringService } from './ScoringService.js';
import { distanceMeters, randomPointInRadius } from '../utils/geo.js';

const HIDING_PHASE_SECONDS = 300; // 5 minutes
const BANK_HEIST_SECONDS = 120; // 2 minutes
const POLICE_RADAR_BOOST_SECONDS = 120; // 2 minutes
const PETROL_BOOST_SECONDS = 120; // 2 minutes
const STEALTH_MODE_SECONDS = 60; // 1 minute
const SAFE_ZONE_SECONDS = 30; // 30 seconds
const REVIVE_SAFE_ZONE_SECONDS = 120; // 2 minutes grace period after Jail release
const FAST_TRACKING_SECONDS = 120; // 2 minutes
const DRONE_CHARGE_SECONDS = 10; // 10 seconds at Police Station
const DRONE_SCAN_DURATION_SECONDS = 15; // 15 seconds active scan
const DRONE_SCAN_RADIUS_METERS = 200; // 200m scan radius
const TRAIL_SAMPLE_INTERVAL_MS = 20 * 1000; // record every 20s
const TRAIL_DELAY_MS = 5 * 60 * 1000; // visible to Police after 5 minutes
const TRAIL_RETENTION_MS = 8 * 60 * 1000; // prune after 8 minutes
const DECOY_COST = 250;
const DECOY_DURATION_SECONDS = 30; // 30 seconds
const DECOY_MAX_USES = 2;
const BAILOUT_COST = 1000;

export class GameEngine {
  constructor(io) {
    this.io = io;
    // Map<roomCode, GameSession>
    this.sessions = new Map();
  }

  getSession(roomCode) {
    return this.sessions.get(roomCode.toUpperCase()) || null;
  }

  async startMatch(roomDoc) {
    const roomCode = roomDoc.roomCode.toUpperCase();
    if (this.sessions.has(roomCode)) {
      return this.sessions.get(roomCode);
    }

    const totalSeconds = (roomDoc.settings?.gameDuration || 20) * 60;
    const hidingSeconds =
      totalSeconds > HIDING_PHASE_SECONDS
        ? HIDING_PHASE_SECONDS
        : Math.max(60, Math.floor(totalSeconds * 0.25));

    const mapCenter = roomDoc.settings?.mapCenter || { lat: 13.0827, lng: 80.2707 };
    const mapRadius = roomDoc.settings?.mapRadius || 5;
    const captureRadiusMeters = roomDoc.settings?.captureRadiusMeters || 5;

    const pois = await PoiService.generateMapPois(mapCenter.lat, mapCenter.lng, mapRadius);

    const players = new Map();
    const thiefIds = [];

    for (const rp of roomDoc.players) {
      if (rp.team !== 'police' && rp.team !== 'thief') continue;
      const uid = rp.userId.toString();
      const spawn = randomPointInRadius(mapCenter.lat, mapCenter.lng, Math.min(0.4, mapRadius * 0.25), 0.02);
      players.set(uid, {
        userId: uid,
        username: rp.username,
        team: rp.team,
        status: 'ACTIVE', // ACTIVE | CAUGHT | ELIMINATED
        isApprover: false,
        lat: spawn.lat,
        lng: spawn.lng,
        accuracy: 10,
        lastLocationAt: Date.now(),
        captures: 0,
        heistCash: 0,
        revives: 0,
        boostsCollected: 0,
        droneCharges: 0,
        // Active ability timestamps (ms)
        stealthUntil: 0,
        safeZoneUntil: 0,
        speedBoostUntil: 0,
        radarRangeBoostUntil: 0,
        inParkHiding: false,
        proximityAlertActive: false,
        locationHistory: [],
      });
      if (rp.team === 'thief') thiefIds.push(uid);
    }

    // Assign Thief Leader
    let thiefLeaderId = roomDoc.settings?.initialThiefLeaderId;
    if (!thiefLeaderId || !thiefIds.includes(thiefLeaderId)) {
      thiefLeaderId = thiefIds[0] || null;
    }

    const now = Date.now();
    const session = {
      roomCode,
      roomId: roomDoc._id,
      hostId: roomDoc.hostId.toString(),
      status: 'playing',
      phase: 'HIDING', // HIDING | LEADER_TRACKING
      startedAt: now,
      endsAt: now + totalSeconds * 1000,
      hidingEndsAt: now + hidingSeconds * 1000,
      totalSeconds,
      hidingSeconds,
      hidingOneMinWarned: false,
      mapCenter,
      mapRadius,
      initialMapRadiusMeters: mapRadius * 1000,
      currentMapRadiusMeters: mapRadius * 1000,
      zonePercent: 100,
      lastZoneStage: 0,
      nextShrinkAt: now + (totalSeconds * 1000) / 4,
      captureRadiusMeters,
      thiefLeaderId,
      thiefBankCash: 0,
      decoyActive: null,
      decoyUsesRemaining: DECOY_MAX_USES,
      policeRadarAllUntil: 0,
      fastTrackingUntil: 0,
      lastLeaderBroadcastAt: 0,
      lastBroadcastedLeaderPos: null,
      hospitalReviveUsed: false,
      cashReviveUsed: false,
      activeHeist: null, // { poiId, thiefId, thiefName, startedAt, completesAt }
      activeDroneCharge: null, // { poiId, poiName, policeId, policeName, startedAt, completesAt }
      activeDroneScan: null, // { lat, lng, radiusMeters, launchedBy, startedAt, expiresAt, detectedThieves }
      pois,
      players,
      intervalId: null,
    };

    roomDoc.status = 'playing';
    await roomDoc.save();

    this.sessions.set(roomCode, session);
    session.intervalId = setInterval(() => this.tick(roomCode), 1000);

    this.emitEvent(roomCode, 'GAME_STARTED', 'Match started! Hiding Phase active — Thieves spread out!', 'info');
    this.broadcastState(session);
    return session;
  }

  emitEvent(roomCode, type, message, severity = 'info', targetTeam = 'all') {
    const payload = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      message,
      severity,
      timestamp: Date.now(),
    };

    const session = this.sessions.get(roomCode);
    if (!session) return;

    if (targetTeam === 'all') {
      this.io.to(`room:${roomCode}`).emit('game:notification', payload);
    } else {
      for (const p of session.players.values()) {
        if (p.team === targetTeam) {
          this.io.to(`user:${p.userId}`).emit('game:notification', payload);
        }
      }
    }
  }

  async tick(roomCode) {
    const session = this.sessions.get(roomCode);
    if (!session || session.status !== 'playing') return;

    const now = Date.now();

    // 1. Check Match Timer Expiry -> THIEF_WIN
    if (now >= session.endsAt) {
      const anyActiveThief = Array.from(session.players.values()).some(
        (p) => p.team === 'thief' && p.status === 'ACTIVE'
      );
      if (anyActiveThief) {
        await this.endMatch(session, 'THIEF_WIN', 'Match timer expired with active Thieves remaining!');
        return;
      }
    }

    // 1b. Shrinking Zone Boundary check (100% -> 75% -> 50% -> 25% -> 10% fixed)
    const zone = this.computeZoneState(session, now);
    session.currentMapRadiusMeters = zone.currentRadiusMeters;
    session.zonePercent = zone.zonePercent;
    session.nextShrinkAt = zone.nextShrinkAt;
    if (zone.stageIndex > session.lastZoneStage) {
      session.lastZoneStage = zone.stageIndex;
      const radiusLabel =
        zone.currentRadiusMeters >= 1000
          ? `${(zone.currentRadiusMeters / 1000).toFixed(2).replace(/\.00$/, '')} km`
          : `${zone.currentRadiusMeters} m`;
      const suffix =
        zone.zonePercent === 10
          ? ' — Final 10% fixed zone until timer ends!'
          : '';
      this.emitEvent(
        roomCode,
        'ZONE_SHRINK',
        `Zone shrunk to ${radiusLabel} (${zone.zonePercent}%)${suffix}`,
        zone.zonePercent <= 25 ? 'alert' : 'warning'
      );
    }

    // 1c. Eliminate any ACTIVE Police or Thief outside the current zone
    await this.evaluateZoneEliminations(session, zone.currentRadiusMeters);
    if (session.status !== 'playing') return;

    // 2. Hiding Phase -> 1-minute warning & transition
    if (session.phase === 'HIDING') {
      const hidingRemainingSec = Math.ceil((session.hidingEndsAt - now) / 1000);
      if (hidingRemainingSec <= 60 && hidingRemainingSec > 0 && !session.hidingOneMinWarned) {
        session.hidingOneMinWarned = true;
        this.emitEvent(
          roomCode,
          'HIDING_WARNING',
          '1 minute remaining in Hiding Phase! Thief Leader GPS will soon ping.',
          'warning'
        );
      }
      if (now >= session.hidingEndsAt) {
        session.phase = 'LEADER_TRACKING';
        session.lastLeaderBroadcastAt = 0; // force immediate ping
        this.emitEvent(
          roomCode,
          'PHASE_TRACKING',
          'Hiding Phase complete! Thief Leader GPS tracking is now active.',
          'alert'
        );
      }
    }

    // 2b. Expire active Fake GPS Decoy if timer ended
    if (session.decoyActive && now >= session.decoyActive.expiresAt) {
      session.decoyActive = null;
      this.emitEvent(
        roomCode,
        'DECOY_EXPIRED',
        'Fake GPS Decoy signal expired.',
        'info',
        'thief'
      );
    }

    // 3. Leader Tracking Phase Ping (30s normal, 15s when Fast Tracking active)
    if (session.phase === 'LEADER_TRACKING' && session.thiefLeaderId) {
      const leader = session.players.get(session.thiefLeaderId);
      if (leader && leader.status === 'ACTIVE') {
        const pingIntervalMs = now < session.fastTrackingUntil ? 15000 : 30000;
        if (now - session.lastLeaderBroadcastAt >= pingIntervalMs) {
          session.lastLeaderBroadcastAt = now;
          const useDecoy = session.decoyActive && now < session.decoyActive.expiresAt;
          session.lastBroadcastedLeaderPos = {
            userId: leader.userId,
            username: leader.username,
            lat: useDecoy ? session.decoyActive.lat : leader.lat,
            lng: useDecoy ? session.decoyActive.lng : leader.lng,
            pingedAt: now,
          };
        }
      }
    }

    // 4. Active Bank Heist Countdown check
    if (session.activeHeist) {
      const thief = session.players.get(session.activeHeist.thiefId);
      const poi = session.pois.find((p) => p.id === session.activeHeist.poiId);
      if (!thief || thief.status !== 'ACTIVE' || !poi) {
        session.activeHeist = null;
      } else {
        const dist = distanceMeters(thief.lat, thief.lng, poi.lat, poi.lng);
        if (dist > 50) {
          this.emitEvent(
            roomCode,
            'HEIST_ABORTED',
            `${thief.username} moved >50m away from ${poi.name}. Bank Heist aborted!`,
            'warning',
            'thief'
          );
          session.activeHeist = null;
        } else if (now >= session.activeHeist.completesAt) {
          const loot = poi.cashRemaining || 500;
          poi.cashRemaining = 0;
          session.thiefBankCash += loot;
          thief.heistCash += loot;
          this.emitEvent(
            roomCode,
            'HEIST_SUCCESS',
            `BANK HEIST COMPLETE! ${thief.username} secured $${loot} from ${poi.name}!`,
            'success'
          );
          session.activeHeist = null;
        }
      }
    }

    // 4b. Active Police Station Drone Charge (10s) check
    if (session.activeDroneCharge) {
      const police = session.players.get(session.activeDroneCharge.policeId);
      const poi = session.pois.find((p) => p.id === session.activeDroneCharge.poiId);
      if (!police || police.status !== 'ACTIVE' || !poi) {
        session.activeDroneCharge = null;
      } else {
        const dist = distanceMeters(police.lat, police.lng, poi.lat, poi.lng);
        if (dist > 50) {
          this.emitEvent(
            roomCode,
            'DRONE_CHARGE_ABORTED',
            `${police.username} moved >50m away from ${poi.name}. Drone charge aborted!`,
            'warning',
            'police'
          );
          session.activeDroneCharge = null;
        } else if (now >= session.activeDroneCharge.completesAt) {
          police.droneCharges = (police.droneCharges || 0) + 1;
          session.fastTrackingUntil = now + FAST_TRACKING_SECONDS * 1000;
          this.emitEvent(
            roomCode,
            'DRONE_READY',
            `${police.username} charged a 200m Drone Scan at ${poi.name}! Tap the map to scan.`,
            'success',
            'police'
          );
          session.activeDroneCharge = null;
        }
      }
    }

    // 4c. Expire active Drone Scan
    if (session.activeDroneScan && now >= session.activeDroneScan.expiresAt) {
      session.activeDroneScan = null;
    }

    // 5. Broadcast synchronized state & timer
    this.broadcastState(session);
  }

  updatePlayerLocation(roomCode, userId, { lat, lng, accuracy = 10 }) {
    const session = this.sessions.get(roomCode.toUpperCase());
    if (!session || session.status !== 'playing') return null;

    const player = session.players.get(userId);
    if (!player) return null;

    player.lat = Number(lat);
    player.lng = Number(lng);
    player.accuracy = Number(accuracy);
    player.lastLocationAt = Date.now();

    if (player.status !== 'ACTIVE') {
      this.broadcastState(session);
      return session;
    }

    const now = Date.now();

    // Passive Park check & 5-minute delayed footprint trail recording for Thieves
    if (player.team === 'thief') {
      player.inParkHiding = session.pois.some(
        (poi) =>
          poi.type === 'park' &&
          distanceMeters(player.lat, player.lng, poi.lat, poi.lng) <= 50
      );

      if (!Array.isArray(player.locationHistory)) {
        player.locationHistory = [];
      }
      const lastPoint = player.locationHistory[player.locationHistory.length - 1];
      if (!lastPoint || now - lastPoint.timestamp >= TRAIL_SAMPLE_INTERVAL_MS) {
        player.locationHistory.push({
          lat: player.lat,
          lng: player.lng,
          timestamp: now,
        });
      }
      player.locationHistory = player.locationHistory.filter(
        (pt) => now - pt.timestamp <= TRAIL_RETENTION_MS
      );
    }

    // Auto-collect Police Radar Boost within 30m
    if (player.team === 'police') {
      for (const poi of session.pois) {
        if (poi.type === 'police_boost' && !poi.collected) {
          if (distanceMeters(player.lat, player.lng, poi.lat, poi.lng) <= 30) {
            this.activatePoiEffect(session, player, poi);
          }
        }
      }
    }

    // Check Zone Boundary Elimination first
    const zone = this.computeZoneState(session, now);
    session.currentMapRadiusMeters = zone.currentRadiusMeters;
    session.zonePercent = zone.zonePercent;
    session.nextShrinkAt = zone.nextShrinkAt;
    this.evaluateZoneEliminations(session, zone.currentRadiusMeters);
    if (session.status !== 'playing') return session;

    // Check Proximity & Capture
    this.evaluateProximityAndCaptures(session, now);
    this.broadcastState(session);
    return session;
  }

  async evaluateZoneEliminations(session, currentRadiusMeters) {
    for (const player of session.players.values()) {
      if (player.status !== 'ACTIVE') continue;
      const dist = distanceMeters(
        player.lat,
        player.lng,
        session.mapCenter.lat,
        session.mapCenter.lng
      );
      if (dist > currentRadiusMeters) {
        await this.eliminatePlayer(session, player, dist, currentRadiusMeters);
        if (session.status !== 'playing') return;
      }
    }
  }

  transferThiefLeadershipIfNeeded(session, thiefUserId) {
    if (session.thiefLeaderId !== thiefUserId) return;
    const nextLeader = Array.from(session.players.values()).find(
      (p) => p.team === 'thief' && p.status === 'ACTIVE'
    );
    session.thiefLeaderId = nextLeader ? nextLeader.userId : null;
    session.lastBroadcastedLeaderPos = null;
    if (nextLeader) {
      this.emitEvent(
        session.roomCode,
        'LEADER_TRANSFERRED',
        `Thief Leadership transferred to ${nextLeader.username}!`,
        'warning',
        'thief'
      );
    }
  }

  async eliminatePlayer(session, player, distMeters, radiusMeters) {
    player.status = 'ELIMINATED';

    if (session.activeHeist?.thiefId === player.userId) {
      session.activeHeist = null;
    }

    this.emitEvent(
      session.roomCode,
      'PLAYER_ELIMINATED',
      `${player.username} (${player.team.toUpperCase()}) was eliminated outside the Safe Zone (${Math.round(distMeters)}m > ${radiusMeters}m)!`,
      'alert'
    );

    if (player.team === 'thief') {
      this.transferThiefLeadershipIfNeeded(session, player.userId);
      const remainingThieves = Array.from(session.players.values()).filter(
        (p) => p.team === 'thief' && p.status === 'ACTIVE'
      );
      if (remainingThieves.length === 0) {
        await this.endMatch(
          session,
          'POLICE_WIN',
          'All Thieves were captured or eliminated outside the Safe Zone!'
        );
      }
    } else if (player.team === 'police') {
      const remainingPolice = Array.from(session.players.values()).filter(
        (p) => p.team === 'police' && p.status === 'ACTIVE'
      );
      if (remainingPolice.length === 0) {
        await this.endMatch(
          session,
          'THIEF_WIN',
          'All Police officers were eliminated outside the Safe Zone!'
        );
      }
    }
  }

  evaluateProximityAndCaptures(session, now) {
    const policePlayers = Array.from(session.players.values()).filter(
      (p) => p.team === 'police' && p.status === 'ACTIVE'
    );
    const activeThieves = Array.from(session.players.values()).filter(
      (p) => p.team === 'thief' && p.status === 'ACTIVE'
    );

    for (const police of policePlayers) {
      const radarRange = now < police.radarRangeBoostUntil ? 200 : 100;
      let nearestVisibleDist = Infinity;

      for (const thief of activeThieves) {
        if (thief.status !== 'ACTIVE') continue;
        const dist = distanceMeters(police.lat, police.lng, thief.lat, thief.lng);

        // Capture check (unless Thief has Hospital 30s Safe Zone shield)
        const hasSafeZone = now < thief.safeZoneUntil;
        if (dist <= session.captureRadiusMeters && !hasSafeZone) {
          this.captureThief(session, police, thief);
          continue;
        }

        // Proximity alert check (shielded by Stealth Mode, Park, or Safe Zone grace period)
        const isShielded = now < thief.stealthUntil || thief.inParkHiding || hasSafeZone;
        if (!isShielded && dist <= radarRange) {
          nearestVisibleDist = Math.min(nearestVisibleDist, dist);
        }
      }

      if (nearestVisibleDist < Infinity && !police.proximityAlertActive) {
        police.proximityAlertActive = true;
        this.io.to(`user:${police.userId}`).emit('game:notification', {
          id: `${now}-prox-${police.userId}`,
          type: 'PROXIMITY_ALERT',
          message: `PROXIMITY ALERT: Thief detected within ${Math.round(nearestVisibleDist)}m!`,
          severity: 'alert',
          timestamp: now,
        });
      } else if (nearestVisibleDist === Infinity) {
        police.proximityAlertActive = false;
      }
    }
  }

  captureThief(session, police, thief) {
    thief.status = 'CAUGHT';
    police.captures += 1;

    // Abort heist if this thief was robbing a bank
    if (session.activeHeist?.thiefId === thief.userId) {
      session.activeHeist = null;
    }

    this.emitEvent(
      session.roomCode,
      'THIEF_CAUGHT',
      `${police.username} captured ${thief.username}! Moved to Jail Panel.`,
      'alert'
    );

    // Transfer leadership if Leader was caught
    this.transferThiefLeadershipIfNeeded(session, thief.userId);

    // Check POLICE_WIN
    const remainingThieves = Array.from(session.players.values()).filter(
      (p) => p.team === 'thief' && p.status === 'ACTIVE'
    );
    if (remainingThieves.length === 0) {
      this.endMatch(session, 'POLICE_WIN', 'All Thieves have been captured!');
    }
  }

  deployDecoyLocation(roomCode, userId) {
    const session = this.sessions.get(roomCode.toUpperCase());
    if (!session || session.status !== 'playing') {
      return { ok: false, message: 'No active match' };
    }
    const player = session.players.get(userId);
    if (!player || player.team !== 'thief' || player.status !== 'ACTIVE') {
      return { ok: false, message: 'Only active Thieves can deploy a Fake GPS Decoy' };
    }
    const now = Date.now();
    if (session.decoyActive && now < session.decoyActive.expiresAt) {
      return { ok: false, message: 'A Fake GPS Decoy is already active' };
    }
    if ((session.decoyUsesRemaining || 0) <= 0) {
      return { ok: false, message: 'No Fake GPS Decoy uses remaining this match' };
    }
    if ((session.thiefBankCash || 0) < DECOY_COST) {
      return {
        ok: false,
        message: `Need $${DECOY_COST} Crew Bank Cash to deploy Fake GPS (have $${session.thiefBankCash || 0})`,
      };
    }

    const zone = this.computeZoneState(session, now);
    const zoneRadiusKm = zone.currentRadiusMeters / 1000;
    const minKm = Math.min(zoneRadiusKm * 0.35, 0.15);
    const fakePos = randomPointInRadius(
      session.mapCenter.lat,
      session.mapCenter.lng,
      zoneRadiusKm * 0.9,
      minKm
    );

    session.thiefBankCash -= DECOY_COST;
    session.decoyUsesRemaining -= 1;
    session.decoyActive = {
      lat: fakePos.lat,
      lng: fakePos.lng,
      activatedBy: player.username,
      startedAt: now,
      expiresAt: now + DECOY_DURATION_SECONDS * 1000,
    };

    if (session.phase === 'LEADER_TRACKING' && session.thiefLeaderId) {
      const leader = session.players.get(session.thiefLeaderId);
      if (leader && leader.status === 'ACTIVE') {
        session.lastLeaderBroadcastAt = now;
        session.lastBroadcastedLeaderPos = {
          userId: leader.userId,
          username: leader.username,
          lat: fakePos.lat,
          lng: fakePos.lng,
          pingedAt: now,
        };
      }
    }

    this.emitEvent(
      session.roomCode,
      'DECOY_DEPLOYED',
      `${player.username} deployed a Fake GPS Decoy for 30s (-$${DECOY_COST})!`,
      'success',
      'thief'
    );
    this.broadcastState(session);
    return { ok: true, message: 'Fake GPS Decoy deployed for 30s!' };
  }

  becomeApprover(roomCode, userId) {
    const session = this.sessions.get(roomCode.toUpperCase());
    if (!session || session.status !== 'playing') {
      return { ok: false, message: 'No active match' };
    }
    const player = session.players.get(userId);
    if (!player || player.team !== 'thief' || player.status !== 'CAUGHT') {
      return { ok: false, message: 'Only caught Thieves in Jail can turn Approver' };
    }

    const now = Date.now();
    player.team = 'police';
    player.status = 'ACTIVE';
    player.isApprover = true;
    player.safeZoneUntil = now + 10000;

    this.emitEvent(
      session.roomCode,
      'THIEF_APPROVER',
      `${player.username} turned Approver and joined Police to hunt the remaining Thieves!`,
      'alert'
    );
    this.broadcastState(session);
    return { ok: true, message: 'You turned Approver and joined Police!' };
  }

  bailoutThief(roomCode, userId, targetUserId = null) {
    const session = this.sessions.get(roomCode.toUpperCase());
    if (!session || session.status !== 'playing') {
      return { ok: false, message: 'No active match' };
    }
    const player = session.players.get(userId);
    if (!player || player.team !== 'thief' || player.status !== 'ACTIVE') {
      return { ok: false, message: 'Only active Thieves can bail out a teammate' };
    }
    if (session.cashReviveUsed) {
      return { ok: false, message: 'Cash Bailout already used this match (limit: 1)' };
    }
    if ((session.thiefBankCash || 0) < BAILOUT_COST) {
      return {
        ok: false,
        message: `Need $${BAILOUT_COST} Crew Bank Cash to bail out a teammate (have $${session.thiefBankCash || 0})`,
      };
    }

    const target = targetUserId
      ? session.players.get(targetUserId)
      : Array.from(session.players.values()).find(
          (p) => p.team === 'thief' && p.status === 'CAUGHT'
        );

    if (!target || target.team !== 'thief' || target.status !== 'CAUGHT') {
      return { ok: false, message: 'No caught Thief found in Jail to bail out' };
    }

    const now = Date.now();
    session.thiefBankCash -= BAILOUT_COST;
    session.cashReviveUsed = true;
    target.status = 'ACTIVE';
    target.safeZoneUntil = now + REVIVE_SAFE_ZONE_SECONDS * 1000;
    player.revives += 1;

    this.emitEvent(
      session.roomCode,
      'THIEF_BAILOUT',
      `${player.username} paid $${BAILOUT_COST} to bail out ${target.username} from Jail (2:00 Safe Zone grace)!`,
      'success'
    );
    this.broadcastState(session);
    return { ok: true, message: `Bailed out ${target.username} for $${BAILOUT_COST}!` };
  }

  launchDroneScan(roomCode, userId, { lat, lng }) {
    const session = this.sessions.get(roomCode.toUpperCase());
    if (!session || session.status !== 'playing') {
      return { ok: false, message: 'No active match' };
    }
    const player = session.players.get(userId);
    if (!player || player.team !== 'police' || player.status !== 'ACTIVE') {
      return { ok: false, message: 'Only active Police can launch a Drone Scan' };
    }
    if ((player.droneCharges || 0) <= 0) {
      return {
        ok: false,
        message: 'No Drone charges! Wait 10s at a Police Station to charge one.',
      };
    }

    const now = Date.now();
    const targetLat = Number(lat);
    const targetLng = Number(lng);
    player.droneCharges -= 1;

    const detectedThieves = [];
    for (const p of session.players.values()) {
      if (p.team !== 'thief' || p.status !== 'ACTIVE') continue;
      if (now < p.safeZoneUntil) continue; // Respect 2:00 Jail release grace period
      const dist = distanceMeters(targetLat, targetLng, p.lat, p.lng);
      if (dist <= DRONE_SCAN_RADIUS_METERS) {
        detectedThieves.push({
          userId: p.userId,
          username: p.username,
          lat: p.lat,
          lng: p.lng,
        });
      }
    }

    session.activeDroneScan = {
      lat: targetLat,
      lng: targetLng,
      radiusMeters: DRONE_SCAN_RADIUS_METERS,
      launchedBy: player.username,
      startedAt: now,
      expiresAt: now + DRONE_SCAN_DURATION_SECONDS * 1000,
      detectedThieves,
    };

    this.emitEvent(
      session.roomCode,
      'DRONE_SCAN_LAUNCHED',
      `Drone Scan (200m) by ${player.username}: ${detectedThieves.length} Thief/Thieves detected for 15s!`,
      detectedThieves.length > 0 ? 'alert' : 'info',
      'police'
    );
    this.emitEvent(
      session.roomCode,
      'DRONE_SCAN_WARNING',
      'Warning: Police launched a 200m Drone Scan!',
      'warning',
      'thief'
    );
    this.broadcastState(session);
    return {
      ok: true,
      message: `Drone Scan active: ${detectedThieves.length} Thief/Thieves detected within 200m!`,
    };
  }

  triggerPoiInteraction(roomCode, userId, poiId) {
    const session = this.sessions.get(roomCode.toUpperCase());
    if (!session || session.status !== 'playing') {
      return { ok: false, message: 'No active match' };
    }
    const player = session.players.get(userId);
    if (!player || player.status !== 'ACTIVE') {
      return { ok: false, message: 'Only active players can interact with POIs' };
    }
    const poi = session.pois.find((p) => p.id === poiId);
    if (!poi) {
      return { ok: false, message: 'POI not found' };
    }

    const dist = distanceMeters(player.lat, player.lng, poi.lat, poi.lng);
    if (dist > 50) {
      return { ok: false, message: `Move within 50m of ${poi.name} (currently ${Math.round(dist)}m)` };
    }

    return this.activatePoiEffect(session, player, poi);
  }

  activatePoiEffect(session, player, poi) {
    const now = Date.now();
    const roomCode = session.roomCode;

    switch (poi.type) {
      case 'bank': {
        if (player.team !== 'thief') {
          return { ok: false, message: 'Only Thieves can initiate a Bank Heist' };
        }
        if ((poi.cashRemaining || 0) <= 0) {
          return { ok: false, message: 'This bank vault is already empty' };
        }
        if (session.activeHeist) {
          return { ok: false, message: 'A Bank Heist is already in progress' };
        }
        session.activeHeist = {
          poiId: poi.id,
          poiName: poi.name,
          thiefId: player.userId,
          thiefName: player.username,
          startedAt: now,
          completesAt: now + BANK_HEIST_SECONDS * 1000,
        };
        this.emitEvent(
          roomCode,
          'HEIST_STARTED',
          `BANK HEIST STARTED at ${poi.name}! Stay within 50m for 2:00!`,
          'warning',
          'thief'
        );
        this.broadcastState(session);
        return { ok: true, message: 'Bank Heist started!' };
      }

      case 'police_boost': {
        if (player.team !== 'police') {
          return { ok: false, message: 'Only Police can collect Radar Boosts' };
        }
        if (poi.collected) {
          return { ok: false, message: 'Radar Boost already collected' };
        }
        poi.collected = true;
        player.boostsCollected += 1;
        session.policeRadarAllUntil = Math.max(
          session.policeRadarAllUntil,
          now + POLICE_RADAR_BOOST_SECONDS * 1000
        );
        this.emitEvent(
          roomCode,
          'POLICE_RADAR_BOOST',
          `${player.username} activated Radar Boost! All active Thieves revealed for 2:00!`,
          'alert'
        );
        this.broadcastState(session);
        return { ok: true, message: 'All Thieves revealed for 2 minutes!' };
      }

      case 'petrol_bunk': {
        if (poi.cooldownUntil && now < poi.cooldownUntil) {
          return { ok: false, message: 'Fuel Depot is recharging' };
        }
        poi.cooldownUntil = now + 180000;
        player.boostsCollected += 1;
        if (player.team === 'police') {
          player.radarRangeBoostUntil = now + PETROL_BOOST_SECONDS * 1000;
          this.emitEvent(
            roomCode,
            'PETROL_BOOST',
            `${player.username} gained 200m Radar Range Boost (2:00)!`,
            'info',
            'police'
          );
          this.broadcastState(session);
          return { ok: true, message: '200m Radar Range Boost active for 2:00!' };
        }
        player.speedBoostUntil = now + PETROL_BOOST_SECONDS * 1000;
        this.emitEvent(
          roomCode,
          'PETROL_BOOST',
          `${player.username} gained Speed Boost (2:00)!`,
          'info',
          'thief'
        );
        this.broadcastState(session);
        return { ok: true, message: 'Speed Boost active for 2:00!' };
      }

      case 'food_stall': {
        if (player.team !== 'thief') {
          return { ok: false, message: 'Food Stall Stealth Mode is Thief-only' };
        }
        if (poi.cooldownUntil && now < poi.cooldownUntil) {
          return { ok: false, message: 'Food Stall is on cooldown' };
        }
        poi.cooldownUntil = now + 120000;
        player.stealthUntil = now + STEALTH_MODE_SECONDS * 1000;
        this.emitEvent(
          roomCode,
          'STEALTH_MODE',
          `${player.username} activated 1:00 Stealth Mode (hidden from 100m proximity)!`,
          'success',
          'thief'
        );
        this.broadcastState(session);
        return { ok: true, message: 'Stealth Mode active for 1:00!' };
      }

      case 'hospital': {
        if (player.team !== 'thief') {
          return { ok: false, message: 'Hospital abilities are Thief-only' };
        }
        const caughtTeammate = Array.from(session.players.values()).find(
          (p) => p.team === 'thief' && p.status === 'CAUGHT'
        );
        if (caughtTeammate && !session.hospitalReviveUsed) {
          session.hospitalReviveUsed = true;
          caughtTeammate.status = 'ACTIVE';
          caughtTeammate.safeZoneUntil = now + REVIVE_SAFE_ZONE_SECONDS * 1000;
          player.revives += 1;
          this.emitEvent(
            roomCode,
            'THIEF_REVIVED',
            `${player.username} revived ${caughtTeammate.username} at ${poi.name}!`,
            'success'
          );
          this.broadcastState(session);
          return { ok: true, message: `Revived ${caughtTeammate.username}!` };
        }
        player.safeZoneUntil = now + SAFE_ZONE_SECONDS * 1000;
        this.emitEvent(
          roomCode,
          'SAFE_ZONE',
          `${player.username} activated 30s Safe Zone shield at ${poi.name}!`,
          'info',
          'thief'
        );
        this.broadcastState(session);
        return { ok: true, message: '30s Safe Zone shield activated!' };
      }

      case 'police_station': {
        if (player.team !== 'police') {
          return { ok: false, message: 'Police Station Drone & Fast Tracking is Police-only' };
        }
        if (session.activeDroneCharge) {
          return { ok: false, message: 'A Drone is already charging at the Police Station' };
        }
        session.activeDroneCharge = {
          poiId: poi.id,
          poiName: poi.name,
          policeId: player.userId,
          policeName: player.username,
          startedAt: now,
          completesAt: now + DRONE_CHARGE_SECONDS * 1000,
        };
        this.emitEvent(
          roomCode,
          'DRONE_CHARGING',
          `${player.username} started charging Drone at ${poi.name} (stay ≤50m for 10s)!`,
          'info',
          'police'
        );
        this.broadcastState(session);
        return { ok: true, message: 'Drone charging! Stay within 50m for 10s.' };
      }

      case 'park': {
        if (player.team !== 'thief') {
          return { ok: false, message: 'Parks act as passive Hiding Spots for Thieves' };
        }
        player.inParkHiding = true;
        this.broadcastState(session);
        return { ok: true, message: 'You are hidden inside the Park (shielded from 100m alerts)!' };
      }

      default:
        return { ok: false, message: 'Unknown POI type' };
    }
  }

  computeZoneState(session, now = Date.now()) {
    const initialRadiusMeters = (session.mapRadius || 5) * 1000;
    const totalMs = Math.max(1, (session.totalSeconds || 1200) * 1000);
    const elapsedRatio = Math.min(1, Math.max(0, (now - session.startedAt) / totalMs));

    const stages = [
      { threshold: 0, percent: 100 },
      { threshold: 0.25, percent: 75 },
      { threshold: 0.5, percent: 50 },
      { threshold: 0.75, percent: 25 },
      { threshold: 0.9, percent: 10 },
    ];

    let stageIndex = 0;
    for (let i = stages.length - 1; i >= 0; i -= 1) {
      if (elapsedRatio >= stages[i].threshold) {
        stageIndex = i;
        break;
      }
    }

    const zonePercent = stages[stageIndex].percent;
    const currentRadiusMeters = Math.round(initialRadiusMeters * (zonePercent / 100));
    const nextShrinkAt =
      stageIndex < stages.length - 1
        ? session.startedAt + stages[stageIndex + 1].threshold * totalMs
        : null;

    return {
      initialRadiusMeters,
      currentRadiusMeters,
      zonePercent,
      stageIndex,
      nextShrinkAt,
    };
  }

  buildPlayerScopedState(session, viewer) {
    const now = Date.now();
    const isPolice = viewer.team === 'police';
    const radarAllActive = now < session.policeRadarAllUntil;
    const zone = this.computeZoneState(session, now);

    const visiblePlayers = [];
    for (const p of session.players.values()) {
      const base = {
        userId: p.userId,
        username: p.username,
        team: p.team,
        status: p.status,
        isApprover: Boolean(p.isApprover),
        isLeader: p.userId === session.thiefLeaderId,
        captures: p.captures,
        heistCash: p.heistCash,
        droneCharges: p.droneCharges || 0,
        stealthActive: now < p.stealthUntil,
        safeZoneActive: now < p.safeZoneUntil,
        speedBoostActive: now < p.speedBoostUntil,
        radarRangeBoostActive: now < p.radarRangeBoostUntil,
        inParkHiding: p.inParkHiding,
      };

      // Police visibility rules (Option C):
      // - Always see all Police
      // - Always see CAUGHT Thieves (in Jail)
      // - During HIDING: cannot see active Thieves unless Radar Boost is active
      // - During LEADER_TRACKING: see all active Thieves if Radar Boost active, else only see lastBroadcastedLeaderPos
      // - Thieves in Safe Zone grace period (e.g. 2:00 after Jail release) are hidden from Police radar
      const inSafeZoneGrace = p.team === 'thief' && p.status === 'ACTIVE' && now < p.safeZoneUntil;
      if (!isPolice || p.team === 'police' || p.status === 'CAUGHT' || (radarAllActive && !inSafeZoneGrace)) {
        visiblePlayers.push({
          ...base,
          lat: p.lat,
          lng: p.lng,
          locationVisible: true,
        });
      } else {
        visiblePlayers.push({
          ...base,
          lat: null,
          lng: null,
          locationVisible: false,
        });
      }
    }

    return {
      roomCode: session.roomCode,
      status: session.status,
      phase: session.phase,
      serverNow: now,
      endsAt: session.endsAt,
      hidingEndsAt: session.hidingEndsAt,
      mapCenter: session.mapCenter,
      mapRadius: session.mapRadius,
      initialMapRadiusMeters: zone.initialRadiusMeters,
      currentMapRadiusMeters: zone.currentRadiusMeters,
      zonePercent: zone.zonePercent,
      nextShrinkAt: zone.nextShrinkAt,
      captureRadiusMeters: session.captureRadiusMeters,
      thiefLeaderId: session.thiefLeaderId,
      thiefBankCash: session.thiefBankCash,
      decoyActive: !isPolice && session.decoyActive && now < session.decoyActive.expiresAt ? session.decoyActive : null,
      decoyUsesRemaining: !isPolice ? session.decoyUsesRemaining : 0,
      decoyCost: DECOY_COST,
      hospitalReviveUsed: session.hospitalReviveUsed,
      cashReviveUsed: session.cashReviveUsed,
      bailoutCost: BAILOUT_COST,
      policeRadarAllActive: radarAllActive,
      policeRadarAllUntil: session.policeRadarAllUntil,
      fastTrackingActive: now < session.fastTrackingUntil,
      fastTrackingUntil: session.fastTrackingUntil,
      lastBroadcastedLeaderPos:
        session.phase === 'LEADER_TRACKING' ? session.lastBroadcastedLeaderPos : null,
      activeHeist: session.activeHeist,
      activeDroneCharge: isPolice ? session.activeDroneCharge : null,
      activeDroneScan:
        session.activeDroneScan && now < session.activeDroneScan.expiresAt
          ? isPolice
            ? session.activeDroneScan
            : {
                lat: session.activeDroneScan.lat,
                lng: session.activeDroneScan.lng,
                radiusMeters: session.activeDroneScan.radiusMeters,
                expiresAt: session.activeDroneScan.expiresAt,
              }
          : null,
      pois: session.pois,
      thiefTrails: isPolice
        ? Array.from(session.players.values())
            .filter((p) => p.team === 'thief' && p.status === 'ACTIVE')
            .map((p) => ({
              userId: p.userId,
              username: p.username,
              points: (p.locationHistory || []).filter(
                (pt) =>
                  now - pt.timestamp >= TRAIL_DELAY_MS &&
                  now - pt.timestamp <= TRAIL_RETENTION_MS
              ),
            }))
            .filter((t) => t.points.length > 0)
        : [],
      players: visiblePlayers,
    };
  }

  broadcastState(session) {
    for (const viewer of session.players.values()) {
      const scoped = this.buildPlayerScopedState(session, viewer);
      this.io.to(`user:${viewer.userId}`).emit('game:state', scoped);
    }
  }

  async endMatch(session, winner, reason) {
    if (session.status === 'finished') return;
    session.status = 'finished';
    if (session.intervalId) {
      clearInterval(session.intervalId);
      session.intervalId = null;
    }

    const durationSeconds = Math.max(1, Math.round((Date.now() - session.startedAt) / 1000));
    await Room.findByIdAndUpdate(session.roomId, { status: 'finished' });

    const summary = await ScoringService.finalizeMatch({
      roomCode: session.roomCode,
      roomId: session.roomId,
      winner,
      reason,
      durationSeconds,
      thiefBankCash: session.thiefBankCash,
      playersMap: session.players,
    });

    this.io.to(`room:${session.roomCode}`).emit('game:ended', summary);
    this.sessions.delete(session.roomCode);
  }
}
