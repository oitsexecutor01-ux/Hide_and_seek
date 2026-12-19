import React from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  Crosshair,
  MapPin,
  Mic,
  Landmark,
  Radio,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import { TacticalButton } from '../components/ui/TacticalButton';
import { TacticalCard } from '../components/ui/TacticalCard';
import { useAuth } from '../context/AuthContext';

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.12),_transparent_55%)]">
      <div className="max-w-6xl mx-auto px-4 py-12 sm:py-20">
        <div className="text-center max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900/90 border border-slate-700 text-xs font-mono uppercase tracking-widest text-sky-400">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Real-Time Outdoor GPS Multiplayer
          </div>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white">
            POLICE vs THIEF{' '}
            <span className="bg-gradient-to-r from-blue-400 via-sky-300 to-red-400 bg-clip-text text-transparent">
              STREET HEIST
            </span>
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
            Turn your city into a live tactical arena. Rob real-world OpenStreetMap banks,
            coordinate over Thief-only WebRTC voice comms, or hunt down the Thief Leader using
            100m proximity radar and fast-tracking precincts.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link to={user ? '/dashboard' : '/register'}>
              <TacticalButton size="lg">
                {user ? 'Open Tactical Dashboard' : 'Deploy Now'}
                <ArrowRight className="w-4 h-4" />
              </TacticalButton>
            </Link>
            <Link to="/rules">
              <TacticalButton variant="ghost" size="lg">
                <BookOpen className="w-4 h-4" />
                Field Manual (EN / தமிழ்)
              </TacticalButton>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-14">
          <TacticalCard
            title="Option C Visibility"
            icon={MapPin}
            accent="police"
          >
            <p className="text-sm text-slate-300">
              5-minute Hiding Phase followed by 30s Thief Leader GPS pings (or 15s with Police
              Station Fast Tracking) and 100m proximity alerts.
            </p>
          </TacticalCard>

          <TacticalCard
            title="Smart OSM Street POIs"
            icon={Landmark}
            accent="gold"
          >
            <p className="text-sm text-slate-300">
              Live OpenStreetMap Banks ($500 heists), Petrol Bunks, Food Stalls (Stealth),
              Hospitals (Revive / Safe Zone), Parks, and Radar Drops.
            </p>
          </TacticalCard>

          <TacticalCard
            title="Thief-Only WebRTC Voice"
            icon={Mic}
            accent="thief"
          >
            <p className="text-sm text-slate-300">
              Encrypted peer-to-peer squad voice channel exclusively for Thieves to coordinate
              heists, decoys, and jailbreak revives.
            </p>
          </TacticalCard>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
          <div className="p-5 rounded-xl bg-blue-950/25 border border-blue-500/30 flex items-start gap-3">
            <Shield className="w-6 h-6 text-blue-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-blue-200">Police Squad Objective</h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Track the Thief Leader, collect Radar Boosts, and enter the configured capture
                radius to send every Thief to the Jail Panel before time runs out.
              </p>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-red-950/25 border border-red-500/30 flex items-start gap-3">
            <Crosshair className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-red-200">Thief Crew Objective</h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Survive until the match timer expires! Loot $500 Banks, use Parks & Food Stalls
                to evade radar, and revive teammates at Hospitals.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
