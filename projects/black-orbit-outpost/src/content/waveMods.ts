export interface WaveModDef {
  id: string;
  name: string;
  blurb: string;
  spawnMult?: number;
  hpMult?: number;
  speedMult?: number;
  salvageMult?: number;
}

export const WAVE_MODS: WaveModDef[] = [
  { id: 'none', name: 'Clear Night', blurb: 'No extra pressure.', spawnMult: 1, hpMult: 1, speedMult: 1, salvageMult: 1 },
  { id: 'swarm', name: 'Swarm', blurb: 'More bodies hit the yard.', spawnMult: 1.28, salvageMult: 1.15 },
  { id: 'rush', name: 'Rush', blurb: 'Hostiles move faster.', speedMult: 1.18, salvageMult: 1.1 },
  { id: 'iron', name: 'Iron Hide', blurb: 'Tougher flesh.', hpMult: 1.22, salvageMult: 1.15 },
  { id: 'bounty', name: 'Bounty', blurb: 'Kills pay extra salvage.', salvageMult: 1.45 },
  { id: 'quiet', name: 'Quiet Dark', blurb: 'Fewer bodies, richer scrap.', spawnMult: 0.78, salvageMult: 1.25 },
];

export function rollWaveMod(wave: number, seed: number): WaveModDef {
  if (wave <= 1) return WAVE_MODS[0];
  const n = Math.abs(Math.sin(seed * 0.001 + wave * 12.9898) * 43758.5453);
  const idx = 1 + Math.floor((n % 1) * (WAVE_MODS.length - 1));
  return WAVE_MODS[idx] ?? WAVE_MODS[0];
}
