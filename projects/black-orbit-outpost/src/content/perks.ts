import { runState } from '../state/RunState';

export type PerkId =
  | 'hollow'
  | 'mags'
  | 'stim'
  | 'weld'
  | 'overclock'
  | 'magnet'
  | 'dash'
  | 'leech'
  | 'cryo'
  | 'plate'
  | 'scavenger'
  | 'adrenaline'
  | 'pierce'
  | 'laststand';

export interface PerkDef {
  id: PerkId;
  name: string;
  description: string;
  maxStacks: number;
}

export const PERKS: PerkDef[] = [
  { id: 'hollow', name: 'Hollow Points', description: '+3 weapon damage', maxStacks: 4 },
  { id: 'mags', name: 'Drum Mags', description: '+8 magazine size', maxStacks: 3 },
  { id: 'stim', name: 'Combat Stim', description: '+20 max HP and heal 20', maxStacks: 3 },
  { id: 'weld', name: 'Core Weld', description: '+90 max core and repair 90', maxStacks: 3 },
  { id: 'overclock', name: 'Nest Overclock', description: '+4 Autogun damage', maxStacks: 3 },
  { id: 'magnet', name: 'Scrap Magnet', description: '+2 salvage per kill', maxStacks: 3 },
  { id: 'dash', name: 'Dash Coil', description: 'Dash recharges faster', maxStacks: 2 },
  { id: 'leech', name: 'Life Leech', description: 'Heal 3 HP on kill', maxStacks: 2 },
  { id: 'cryo', name: 'Cryo Rounds', description: 'Hits slow hostiles', maxStacks: 1 },
  { id: 'plate', name: 'Ablative Plate', description: 'Take 15% less damage', maxStacks: 2 },
  { id: 'scavenger', name: 'Scavenger', description: 'Shop prices −20%', maxStacks: 2 },
  { id: 'adrenaline', name: 'Adrenaline', description: '+12% move speed', maxStacks: 2 },
  { id: 'pierce', name: 'Piercing Shot', description: 'Bullets pierce one extra body', maxStacks: 2 },
  { id: 'laststand', name: 'Last Stand', description: 'Low HP grants +4 damage', maxStacks: 1 },
];

export function perkStacks(id: PerkId): number {
  return runState.perkStacks[id] ?? 0;
}

export function rollPerkOffers(count = 3): PerkDef[] {
  const pool = PERKS.filter((p) => perkStacks(p.id) < p.maxStacks);
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

export function applyPerk(id: PerkId): void {
  const def = PERKS.find((p) => p.id === id);
  if (!def) return;
  if (perkStacks(id) >= def.maxStacks) return;
  runState.perkStacks[id] = perkStacks(id) + 1;

  switch (id) {
    case 'hollow':
      runState.damageBonus += 3;
      break;
    case 'mags':
      runState.ammoReserveBonus += 8;
      break;
    case 'stim':
      runState.playerMaxHp += 20;
      runState.playerHp = Math.min(runState.playerMaxHp, runState.playerHp + 20);
      break;
    case 'weld':
      runState.coreMaxHp += 90;
      runState.coreHp = Math.min(runState.coreMaxHp, runState.coreHp + 90);
      break;
    case 'overclock':
      runState.nestDamageBonus += 4;
      break;
    case 'magnet':
      runState.salvagePerKill += 2;
      break;
    case 'dash':
      runState.dashCooldownMs = Math.max(420, runState.dashCooldownMs - 180);
      break;
    case 'leech':
      runState.lifeLeech += 3;
      break;
    case 'cryo':
      runState.cryo = true;
      break;
    case 'plate':
      runState.damageTakenMult *= 0.85;
      break;
    case 'scavenger':
      runState.shopDiscount = Math.min(0.4, runState.shopDiscount + 0.2);
      break;
    case 'adrenaline':
      runState.moveSpeedMult += 0.12;
      break;
    case 'pierce':
      runState.pierce += 1;
      break;
    case 'laststand':
      runState.lastStand = true;
      break;
  }
}
