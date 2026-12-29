import Phaser from 'phaser';
import { applyPerk, rollPerkOffers, type PerkDef } from '../content/perks';
import { isShopWave } from '../content/waves';
import { InputMap } from '../input/InputMap';
import { runState } from '../state/RunState';
import { saveService } from '../state/SaveService';
import { Colors, GAME_HEIGHT, GAME_WIDTH } from '../theme';
import { Atmosphere } from '../fx/Atmosphere';
import { makeTouchButton } from '../ui/TouchButton';
import { audioBus } from '../audio/AudioBus';

export class DraftScene extends Phaser.Scene {
  private inputMap!: InputMap;
  private picked = false;
  private offers: PerkDef[] = [];

  constructor() {
    super('Draft');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(Colors.voidNavy);
    new Atmosphere(this, { mode: 'overlay', dust: true, coreGlow: false });
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0c1420, 0.62).setOrigin(0);
    this.cameras.main.fadeIn(280, 7, 11, 18);

    this.add
      .text(GAME_WIDTH / 2, 48, 'CHOOSE A RELIC', {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '28px',
        color: '#e8b84a',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 88, `Wave ${runState.wave} cleared · pick 1 upgrade`, {
        fontFamily: '"Share Tech Mono", monospace',
        fontSize: '15px',
        color: '#8fa3b8',
      })
      .setOrigin(0.5);

    this.offers = rollPerkOffers(3);
    this.picked = false;
    const cardW = Math.min(280, (GAME_WIDTH - 80) / 3);
    this.offers.forEach((perk, i) => {
      const x = GAME_WIDTH / 2 + (i - 1) * (cardW + 18);
      makeTouchButton(this, {
        x,
        y: 280,
        w: cardW,
        h: 168,
        label: perk.name,
        sub: perk.description,
        fontSize: 16,
        stroke: i === 1 ? Colors.warning : Colors.biolume,
        onTap: () => this.pick(perk),
      });
    });

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT - 70,
      w: 240,
      h: 48,
      label: 'SKIP RELIC',
      fontSize: 14,
      stroke: Colors.steel,
      onTap: () => this.leave(),
    });

    this.inputMap = new InputMap(this);
    this.inputMap.setTouchUiActive(true);
    this.input.keyboard?.on('keydown-ONE', () => this.pick(this.offers[0]));
    this.input.keyboard?.on('keydown-TWO', () => this.pick(this.offers[1]));
    this.input.keyboard?.on('keydown-THREE', () => this.pick(this.offers[2]));
    saveService.saveRun();
  }

  private pick(perk: PerkDef | undefined): void {
    if (this.picked || !perk) return;
    this.picked = true;
    audioBus.ui();
    applyPerk(perk.id);
    saveService.saveRun();
    this.leave();
  }

  private leave(): void {
    if (this.picked === false) this.picked = true;
    const next = isShopWave(runState.wave, runState.runMode) ? 'Shop' : 'Rest';
    this.scene.start(next);
  }
}
