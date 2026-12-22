import Phaser from 'phaser';
import { getAvailableChallenges, type ChallengeDef } from '../content/challenges';
import { InputMap } from '../input/InputMap';
import {
  applyMetaUnlocksToRun,
  metaState,
  resetRun,
  runState,
} from '../state/RunState';
import { saveService } from '../state/SaveService';
import { DialogueBox } from '../story/DialogueBox';
import { storyDirector } from '../story/StoryDirector';
import { Colors, GAME_HEIGHT, GAME_WIDTH } from '../theme';
import { Atmosphere } from '../fx/Atmosphere';
import { audioBus } from '../audio/AudioBus';
import { makeTouchButton } from '../ui/TouchButton';

export class ActSelectScene extends Phaser.Scene {
  private inputMap!: InputMap;
  private dialogue!: DialogueBox;
  private starting = false;
  private selectedChallenge: ChallengeDef | null = null;
  private status!: Phaser.GameObjects.Text;

  constructor() {
    super('ActSelect');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(Colors.voidNavy);
    new Atmosphere(this, { mode: 'overlay', dust: true, coreGlow: false });
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0c1420, 0.55).setOrigin(0);
    this.cameras.main.fadeIn(300, 7, 11, 18);

    this.add
      .text(GAME_WIDTH / 2, 36, 'SELECT ACT', {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '28px',
        color: '#e8f0f7',
      })
      .setOrigin(0.5);

    this.status = this.add
      .text(GAME_WIDTH / 2, 72, '', {
        fontFamily: '"Share Tech Mono", monospace',
        fontSize: '13px',
        color: '#e8b84a',
      })
      .setOrigin(0.5);

    const btnW = Math.min(520, GAME_WIDTH - 64);
    let y = 120;

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y,
      w: btnW,
      h: 56,
      label: 'ACT 1 — DOCKYARD DARK' + (metaState.act1Cleared ? '  ✓' : ''),
      sub: 'Elite: The Dockmaster',
      onTap: () => this.startAct(1),
    });
    y += 68;

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y,
      w: btnW,
      h: 56,
      label: 'ACT 2 — COLD STORAGE' + (metaState.act2Cleared ? '  ✓' : ''),
      sub: metaState.act1Cleared ? 'Elite: Cold Vault' : 'Locked — clear Act 1',
      stroke: metaState.act1Cleared ? Colors.biolume : Colors.steelDark,
      onTap: () => this.startAct(2),
    });
    y += 68;

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y,
      w: btnW,
      h: 56,
      label: 'ACT 3 — BLACK ORBIT' + (metaState.act3Cleared ? '  ✓' : ''),
      sub: metaState.act2Cleared ? 'Elite: Orbit Waker' : 'Locked — clear Act 2',
      stroke: metaState.act2Cleared ? Colors.arterialBright : Colors.steelDark,
      onTap: () => this.startAct(3),
    });
    y += 78;

    this.add
      .text(GAME_WIDTH / 2, y - 18, 'OPTIONAL CHALLENGE', {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '13px',
        color: '#8fa3b8',
      })
      .setOrigin(0.5);

    const challenges = getAvailableChallenges(metaState.act1Cleared);
    const chipW = Math.min(160, (btnW - 20) / Math.max(3, challenges.length + 1));
    challenges.forEach((c, i) => {
      const cx = GAME_WIDTH / 2 - ((challenges.length - 1) * (chipW + 10)) / 2 + i * (chipW + 10);
      makeTouchButton(this, {
        x: cx,
        y: y + 28,
        w: chipW,
        h: 44,
        label: c.name,
        fontSize: 12,
        stroke: Colors.warning,
        onTap: () => {
          this.selectedChallenge = c;
          this.refreshStatus();
        },
      });
    });

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: y + 88,
      w: 160,
      h: 40,
      label: 'NO CHALLENGE',
      fontSize: 12,
      stroke: Colors.steel,
      onTap: () => {
        this.selectedChallenge = null;
        this.refreshStatus();
      },
    });

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT - 48,
      w: 200,
      h: 44,
      label: '← MENU',
      fontSize: 16,
      stroke: Colors.steel,
      onTap: () => this.scene.start('Menu'),
    });

    this.inputMap = new InputMap(this);
    this.inputMap.setTouchUiActive(true);
    this.dialogue = new DialogueBox(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.dialogue.destroy());
    this.starting = false;
    this.selectedChallenge = null;
    this.refreshStatus();

    this.input.keyboard?.on('keydown-ONE', () => this.startAct(1));
    this.input.keyboard?.on('keydown-TWO', () => this.startAct(2));
    this.input.keyboard?.on('keydown-THREE', () => this.startAct(3));
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('Menu'));
  }

  update(): void {
    if (this.dialogue.isOpen()) {
      if (this.inputMap.justConfirmed()) this.dialogue.tryAdvance();
    }
  }

  private refreshStatus(): void {
    const ch = this.selectedChallenge
      ? `Challenge: ${this.selectedChallenge.name} (×${this.selectedChallenge.marksMult})`
      : 'Challenge: none';
    this.status.setText(`Marks ${metaState.orbitMarks}  ·  ${ch}`);
  }

  private startAct(act: number): void {
    if (this.starting || this.dialogue.isOpen()) return;
    if (act === 2 && !metaState.act1Cleared) {
      this.status.setText('Clear Act 1 first');
      return;
    }
    if (act === 3 && !metaState.act2Cleared) {
      this.status.setText('Clear Act 2 first');
      return;
    }
    this.starting = true;
    audioBus.ui();
    resetRun();
    runState.act = act;
    runState.wave = 1;
    this.applyChallenge();
    applyMetaUnlocksToRun();
    metaState.runsStarted += 1;
    saveService.saveRun();
    audioBus.startAmbient('combat');

    const beat = storyDirector.getBeat(storyDirector.introForAct(act));
    if (beat) {
      this.dialogue.play(beat, () => this.scene.start('Combat'));
    } else {
      this.scene.start('Combat');
    }
  }

  private applyChallenge(): void {
    const c = this.selectedChallenge;
    if (!c) return;
    runState.challengeId = c.id;
    runState.enemyHpMult = c.enemyHpMult ?? 1;
    runState.enemySpeedMult = c.enemySpeedMult ?? 1;
    runState.spawnMult = c.spawnMult ?? 1;
    runState.coreBleed = !!c.coreBleed;
  }
}
