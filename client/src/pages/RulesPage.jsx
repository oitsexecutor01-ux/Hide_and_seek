import React, { useState } from 'react';
import { BookOpen, Languages, Shield, Crosshair, MapPin } from 'lucide-react';
import { TacticalCard } from '../components/ui/TacticalCard';

const CONTENT = {
  en: {
    title: 'Field Manual & Tactical Rules',
    subtitle: 'Everything you need to survive and dominate Police-Thief-Street-Heist.',
    phasesTitle: '1. Match Phases (Option C Visibility)',
    phases: [
      'Hiding Phase (5:00): Thieves spread out and hide. Police cannot see Thief GPS locations. A 1-minute warning is broadcast before tracking begins.',
      'Leader Tracking Phase: The Thief Leader’s GPS location pings to Police every 30 seconds (or every 15 seconds when Police Station Fast Tracking is active).',
      '100m Proximity Detection: Police receive a tactical alert when within 100m of an active Thief, unless the Thief is shielded by Food Stall Stealth Mode or a Park.',
      'Auto-Capture: Entering the host-configured Capture Radius (1m–200m) automatically captures the Thief and moves them to the Jail Panel.',
    ],
    poisTitle: '2. Interactive Street POIs (Trigger within 50m)',
    pois: [
      'Bank ($500): Thieves start a 2:00 Bank Heist countdown and must stay within 50m to secure $500.',
      'Police Radar Boost: Auto-collected within 30m (manual within 50m). Reveals ALL active Thieves for 2:00.',
      'Petrol Bunk: Police gain 200m Radar Range (2:00); Thieves gain Speed Boost (2:00).',
      'Food Stall (Thief only): Activates 1:00 Stealth Mode, hiding from 100m proximity alerts.',
      'Hospital (Thief only): Revives 1 CAUGHT teammate (once per match) or grants a 30s Safe Zone shield.',
      'Police Station (Police only): Activates Fast Tracking (15s Leader GPS updates).',
      'Park (Thief passive): Staying within 50m acts as a Hiding Spot and shields from 100m alerts.',
    ],
    winTitle: '3. Win Conditions',
    win: [
      'Police Win: Capture all active Thieves before the match timer expires.',
      'Thief Win: At least 1 Thief remains active when the match timer reaches 00:00.',
    ],
  },
  ta: {
    title: 'விளையாட்டு விதிமுறைகள் (Field Manual)',
    subtitle: 'போலீஸ் vs திருடன் தெருக் கொள்ளை விளையாட்டின் முழு விதிகள்.',
    phasesTitle: '1. விளையாட்டு நிலைகள் (Option C Visibility)',
    phases: [
      'மறைவு நேரம் (5 நிமிடங்கள்): திருடர்கள் நகரத்தில் பரவி மறையலாம். போலீசாருக்கு திருடர்களின் GPS இருப்பிடம் தெரியாது. 1 நிமிடம் முன்னதாக எச்சரிக்கை வரும்.',
      'தலைவர் கண்காணிப்பு நிலை: 5 நிமிடங்களுக்குப் பிறகு, திருடன் தலைவரின் GPS இருப்பிடம் ஒவ்வொரு 30 வினாடிக்கும் போலீசாருக்குத் தெரியும் (Police Station Fast Tracking இருந்தால் 15 வினாடிகள்).',
      '100 மீட்டர் அருகாமை எச்சரிக்கை: திருடனுக்கு 100 மீட்டருக்குள் போலீஸ் வந்தால் எச்சரிக்கை வரும் (Food Stall Stealth அல்லது Park-ல் இருந்தால் வராது).',
      'தானியங்கி கைது: நிர்ணயிக்கப்பட்ட Capture Radius-க்குள் போலீஸ் நுழைந்தால் திருடன் கைது செய்யப்பட்டு சிறை (Jail Panel) செல்வார்.',
    ],
    poisTitle: '2. வரைபட இடங்கள் (50 மீட்டருக்குள் செயல்படும்)',
    pois: [
      'வங்கி (Bank - $500): திருடர்கள் 50 மீட்டருக்குள் 2 நிமிடம் நின்று $500 கொள்ளையடிக்கலாம்.',
      'போலீஸ் ரேடார் பூஸ்ட்: 30 மீட்டருக்குள் தானாக சேகரிக்கப்படும். 2 நிமிடங்களுக்கு அனைத்து திருடர்களின் GPS-ம் தெரியும்.',
      'பெட்ரோல் பங்க்: போலீசாருக்கு 200m ரேடார் (2:00); திருடர்களுக்கு வேக ஊக்கி (2:00).',
      'உணவுக் கடை (Food Stall - திருடன் மட்டும்): 1:00 Stealth Mode — 100m எச்சரிக்கையிலிருந்து மறைக்கும்.',
      'மருத்துவமனை (Hospital - திருடன் மட்டும்): சிறையில் உள்ள 1 தோழரை மீட்கலாம் (ஒரு முறை) அல்லது 30s பாதுகாப்பு கவசம்.',
      'போலீஸ் நிலையம் (Police Station - போலீஸ் மட்டும்): Fast Tracking (15 வினாடி தலைவர் GPS).',
      'பூங்கா (Park - திருடன்): 50 மீட்டருக்குள் இருந்தால் பாதுகாப்பான மறைவிடமாக செயல்படும்.',
    ],
    winTitle: '3. வெற்றி விதிகள்',
    win: [
      'போலீஸ் வெற்றி: நேரம் முடிவதற்குள் அனைத்து திருடர்களையும் கைது செய்தால்.',
      'திருடர்கள் வெற்றி: நேரம் முடியும் போது குறைந்தது 1 திருடன் சுதந்திரமாக இருந்தால்.',
    ],
  },
};

export function RulesPage() {
  const [lang, setLang] = useState('en');
  const t = CONTENT[lang];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-sky-400" />
            {t.title}
          </h1>
          <p className="text-sm text-slate-400 mt-1">{t.subtitle}</p>
        </div>

        <button
          onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-sky-300 transition"
        >
          <Languages className="w-4 h-4" />
          {lang === 'en' ? 'தமிழில் படிக்க (Tamil)' : 'Switch to English'}
        </button>
      </div>

      <TacticalCard title={t.phasesTitle} icon={Shield} accent="police">
        <ul className="space-y-2.5 text-sm text-slate-300 list-disc pl-5">
          {t.phases.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </TacticalCard>

      <TacticalCard title={t.poisTitle} icon={MapPin} accent="gold">
        <ul className="space-y-2.5 text-sm text-slate-300 list-disc pl-5">
          {t.pois.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </TacticalCard>

      <TacticalCard title={t.winTitle} icon={Crosshair} accent="thief">
        <ul className="space-y-2.5 text-sm text-slate-300 list-disc pl-5">
          {t.win.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </TacticalCard>
    </div>
  );
}
