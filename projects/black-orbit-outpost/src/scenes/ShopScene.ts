import Phaser from 'phaser';
import { InputMap } from '../input/InputMap';
import { runState } from '../state/RunState';
import { saveService } from '../state/SaveService';
import { storyDirector } from '../story/StoryDirector';
import { DialogueBox } from '../story/DialogueBox';
import { Colors, GAME_HEIGHT, GAME_WIDTH } from '../theme';
import { Atmosphere } from '../fx/Atmosphere';
import { makeTouchButton } from '../ui/TouchButton';

interface ShopItem {
  label: string;
  sub: string;
  cost: number;
  apply: () => string | null;
}

export class ShopScene extends Phaser.Scene {
  private inputMap!: InputMap;
  private dialogue!: DialogueBox;
  private status!: Phaser.GameObjects.Text;
  private ready = false;
  private clearedWave = 0;
  private items: ShopItem[] = [];

  constructor() {
    super('Shop');
  }

  create(): void {
    this.clearedWave = runState.wave;
    this.cameras.main.setBackgroundColor(Colors.voidNavy);
    new Atmosphere(this, { mode: 'overlay', dust: true, coreGlow: false });
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0c1420, 0.6).setOrigin(0);
    this.cameras.main.fadeIn(350, 7, 11, 18);

    this.add
      .text(
        GAME_WIDTH / 2,
        36,
        runState.act === 4 || runState.runMode === 'endless'
          ? 'VOID SCAVENGER'
          : runState.act === 3
            ? 'VOID SCAVENGER'
            : runState.act === 2
              ? 'COLD LOCKER'
              : 'DOCKYARD SHOP',
        {
          fontFamily: 'Orbitron, sans-serif',
          fontSize: '26px',
          color: '#e8b84a',
        },
      )
      .setOrigin(0.5);

    this.status = this.add
      .text(GAME_WIDTH / 2, 70, '', {
        fontFamily: '"Share Tech Mono", monospace',
        fontSize: '13px',
        color: '#7dffb3',
      })
      .setOrigin(0.5);

    this.items = [
      {
        label: 'FIELD MEDKIT',
        sub: '+50 HP',
        cost: 30,
        apply: () => {
          runState.playerHp = Math.min(runState.playerMaxHp, runState.playerHp + 50);
          return 'Medkit applied';
        },
      },
      {
        label: 'CORE PATCH',
        sub: '+200 core',
        cost: 35,
        apply: () => {
          runState.coreHp = Math.min(runState.coreMaxHp, runState.coreHp + 200);
          return 'Core patched';
        },
      },
      {
        label: 'HOLLOW POINTS',
        sub: '+2 damage',
        cost: 55,
        apply: () => {
          runState.damageBonus += 2;
          return 'Damage +2';
        },
      },
      {
        label: 'NEST CAL',
        sub: '+3 nest dmg',
        cost: 40,
        apply: () => {
          runState.nestDamageBonus += 3;
          return 'Nest damage +3';
        },
      },
      {
        label: 'EXT MAGS',
        sub: '+8 magazine',
        cost: 45,
        apply: () => {
          runState.ammoReserveBonus += 8;
          return 'Mag size +8';
        },
      },
      {
        label: 'SCRAP BUNDLE',
        sub: '+40 salvage',
        cost: 25,
        apply: () => {
          runState.salvage += 40;
          return '+40 salvage';
        },
      },
    ];

    const cols = 2;
    const btnW = Math.min(280, (GAME_WIDTH - 80) / 2);
    this.items.forEach((item, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = GAME_WIDTH / 2 - (btnW + 16) / 2 + col * (btnW + 16);
      const y = 120 + row * 78;
      makeTouchButton(this, {
        x,
        y,
        w: btnW,
        h: 64,
        label: `${item.label}  −${this.price(item.cost)}`,
        sub: item.sub,
        fontSize: 13,
        onTap: () => this.buy(i),
      });
    });

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: 380,
      w: Math.min(420, GAME_WIDTH - 80),
      h: 54,
      label: 'LEAVE SHOP →',
      stroke: Colors.arterialBright,
      onTap: () => this.leave(),
    });

    this.inputMap = new InputMap(this);
    this.inputMap.setTouchUiActive(true);
    this.dialogue = new DialogueBox(this);
    this.ready = false;
    this.refresh();

    const beatId = storyDirector.restBeatForWave(runState.act, this.clearedWave);
    if (beatId) {
      const beat = storyDirector.getBeat(beatId);
      if (beat) this.dialogue.play(beat);
    }

    this.input.keyboard?.on('keydown-ONE', () => this.buy(0));
    this.input.keyboard?.on('keydown-TWO', () => this.buy(1));
    this.input.keyboard?.on('keydown-THREE', () => this.buy(2));
    this.input.keyboard?.on('keydown-FOUR', () => this.buy(3));
    this.input.keyboard?.on('keydown-FIVE', () => this.buy(4));
    this.input.keyboard?.on('keydown-SIX', () => this.buy(5));

    saveService.saveRun();
  }

  update(): void {
    if (this.dialogue.isOpen()) {
      if (this.inputMap.justConfirmed()) this.dialogue.tryAdvance();
      return;
    }
    if (this.ready) return;
  }

  private leave(): void {
    if (this.dialogue.isOpen() || this.ready) return;
    this.ready = true;
    runState.wave += 1;
    saveService.saveRun();
    this.dialogue.destroy();
    this.scene.start('Combat');
  }

  private buy(index: number): void {
    if (this.dialogue.isOpen()) return;
    const item = this.items[index];
    if (!item) return;
    const cost = this.price(item.cost);
    if (runState.salvage < cost) {
      this.flash('Not enough salvage');
      return;
    }
    runState.salvage -= cost;
    const msg = item.apply();
    this.refresh();
    saveService.saveRun();
    if (msg) this.flash(msg);
  }

  private price(base: number): number {
    return Math.max(1, Math.round(base * (1 - (runState.shopDiscount || 0))));
  }

  private refresh(): void {
    this.status.setText(
      `Salvage ${runState.salvage} · HP ${runState.playerHp} · Core ${runState.coreHp} · DMG+${runState.damageBonus}`,
    );
  }

  private flash(msg: string): void {
    const t = this.add
      .text(GAME_WIDTH / 2, 450, msg, {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '16px',
        color: '#e8b84a',
      })
      .setOrigin(0.5)
      .setAlpha(0);
    this.tweens.add({
      targets: t,
      alpha: 1,
      duration: 150,
      yoyo: true,
      hold: 700,
      onComplete: () => t.destroy(),
    });
  }
}
