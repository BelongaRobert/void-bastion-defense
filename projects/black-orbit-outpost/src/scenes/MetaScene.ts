import Phaser from 'phaser';
import { UNLOCKS, canPurchase, isUnlocked, purchaseUnlock } from '../content/unlocks';
import { InputMap } from '../input/InputMap';
import { metaState } from '../state/RunState';
import { saveService } from '../state/SaveService';
import { Colors, GAME_HEIGHT, GAME_WIDTH } from '../theme';
import { makeTouchButton } from '../ui/TouchButton';

export class MetaScene extends Phaser.Scene {
  private inputMap!: InputMap;
  private status!: Phaser.GameObjects.Text;

  constructor() {
    super('Meta');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(Colors.voidNavy);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0a121c, 1).setOrigin(0);

    this.add
      .text(GAME_WIDTH / 2, 32, 'ORBIT MARKS', {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '26px',
        color: '#7dffb3',
      })
      .setOrigin(0.5);

    this.status = this.add
      .text(GAME_WIDTH / 2, 68, '', {
        fontFamily: '"Share Tech Mono", monospace',
        fontSize: '14px',
        color: '#e8b84a',
      })
      .setOrigin(0.5);

    const btnW = Math.min(520, GAME_WIDTH - 60);
    UNLOCKS.forEach((u, i) => {
      const owned = isUnlocked(u.id);
      const y = 110 + i * 72;
      makeTouchButton(this, {
        x: GAME_WIDTH / 2,
        y,
        w: btnW,
        h: 60,
        label: owned ? `${u.name}  ·  OWNED` : `${u.name}  ·  ${u.cost} marks`,
        sub: u.description,
        fontSize: 14,
        stroke: owned ? Colors.steelDark : Colors.biolume,
        onTap: () => this.buy(i),
      });
    });

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT - 48,
      w: 220,
      h: 44,
      label: '← BACK',
      stroke: Colors.warning,
      onTap: () => this.scene.start('ActSelect'),
    });

    this.inputMap = new InputMap(this);
    this.inputMap.setTouchUiActive(true);
    this.refresh();

    for (let i = 0; i < UNLOCKS.length; i++) {
      const n = i + 1;
      this.input.keyboard?.on(`keydown-${n}`, () => this.buy(i));
    }
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('ActSelect'));
  }

  update(): void {
    if (this.inputMap.justConfirmed()) {
      this.scene.start('ActSelect');
    }
  }

  private buy(index: number): void {
    const def = UNLOCKS[index];
    if (!def) return;
    const err = canPurchase(def);
    if (err) {
      this.status.setText(err);
      return;
    }
    purchaseUnlock(def);
    saveService.saveMetaOnly();
    this.refresh();
    this.status.setText(`Unlocked: ${def.name}`);
    // Rebuild scene so OWNED labels update
    this.scene.restart();
  }

  private refresh(): void {
    this.status.setText(`Orbit Marks: ${metaState.orbitMarks}`);
  }
}
