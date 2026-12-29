export type RunMode = 'skirmish' | 'full' | 'endless';
export type ThreatLevel = 1 | 2 | 3;

export interface ThreatDef {
  level: ThreatLevel;
  name: string;
  blurb: string;
  hpMult: number;
  speedMult: number;
  marksMult: number;
}

export const THREATS: ThreatDef[] = [
  { level: 1, name: 'Calm', blurb: 'Softer waves', hpMult: 0.85, speedMult: 0.92, marksMult: 0.8 },
  { level: 2, name: 'Standard', blurb: 'Intended fight', hpMult: 1, speedMult: 1, marksMult: 1 },
  { level: 3, name: 'Nightmare', blurb: 'Harder, richer marks', hpMult: 1.35, speedMult: 1.18, marksMult: 1.55 },
];

export const RUN_MODES: { id: RunMode; name: string; blurb: string }[] = [
  { id: 'skirmish', name: 'Skirmish', blurb: '5 waves · fast run' },
  { id: 'full', name: 'Full Siege', blurb: '8 waves · chapter elite' },
  { id: 'endless', name: 'Endless', blurb: 'No last wave' },
];

export function threatByLevel(level: number): ThreatDef {
  return THREATS.find((t) => t.level === level) ?? THREATS[1];
}

export function maxWaveFor(mode: RunMode): number {
  if (mode === 'endless') return 9999;
  if (mode === 'skirmish') return 5;
  return 8;
}
