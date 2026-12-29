import Phaser from 'phaser';
import { getAvailableChallenges, type ChallengeDef } from '../content/challenges';
import {
  maxWaveFor,
  RUN_MODES,
  THREATS,
  threatByLevel,
  type RunMode,
  type ThreatLevel,
} from '../content/runSetup';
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
  private selectedMode: RunMode = 'full';
  private selectedThreat: ThreatLevel = 2;
  private status!: Phaser.GameObjects.Text;

  constructor() {
    super('ActSelect');
  }

  create(data?: {
    threat?: ThreatLevel;
    mode?: RunMode;
    challengeId?: string | null;
  }): void {
    this.selectedThreat = data?.threat ?? 2;
    this.selectedMode = data?.mode ?? 'full';
    this.selectedChallenge =
      getAvailableChallenges(true).find((c) => c.id === data?.challengeId) ?? null;
    this.cameras.main.setBackgroundColor(Colors.voidNavy);
    new Atmosphere(this, { mode: 'overlay', dust: true, coreGlow: false });
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0c1420, 0.55).setOrigin(0);
    this.cameras.main.fadeIn(300, 7, 11, 18);

    this.add
      .text(GAME_WIDTH / 2, 22, 'SELECT RUN', {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '24px',
        color: '#e8f0f7',
      })
      .setOrigin(0.5);

    this.status = this.add
      .text(GAME_WIDTH / 2, 48, '', {
        fontFamily: '"Share Tech Mono", monospace',
        fontSize: '13px',
        color: '#e8b84a',
      })
      .setOrigin(0.5);

    this.drawChipRow(
      78,
      'THREAT',
      THREATS.map((t) => ({
        label: t.name,
        selected: this.selectedThreat === t.level,
        onTap: () => this.scene.restart({
          threat: t.level,
          mode: this.selectedMode,
          challengeId: this.selectedChallenge?.id ?? null,
        }),
      })),
    );

    this.drawChipRow(
      128,
      'LENGTH',
      RUN_MODES.map((m) => ({
        label: m.name,
        selected: this.selectedMode === m.id,
        onTap: () => this.scene.restart({
          threat: this.selectedThreat,
          mode: m.id,
          challengeId: this.selectedChallenge?.id ?? null,
        }),
      })),
    );

    const btnW = Math.min(520, GAME_WIDTH - 64);
    let y = 188;

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y,
      w: btnW,
      h: 50,
      label: 'ACT 1 — DOCKYARD DARK' + (metaState.act1Cleared ? '  ✓' : ''),
      sub: 'Elite: The Dockmaster',
      onTap: () => this.startAct(1),
    });
    y += 58;

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y,
      w: btnW,
      h: 50,
      label: 'ACT 2 — COLD STORAGE' + (metaState.act2Cleared ? '  ✓' : ''),
      sub: metaState.act1Cleared ? 'Elite: Cold Vault' : 'Locked — clear Act 1',
      stroke: metaState.act1Cleared ? Colors.biolume : Colors.steelDark,
      onTap: () => this.startAct(2),
    });
    y += 58;

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y,
      w: btnW,
      h: 50,
      label: 'ACT 3 — BLACK ORBIT' + (metaState.act3Cleared ? '  ✓' : ''),
      sub: metaState.act2Cleared ? 'Elite: Orbit Waker' : 'Locked — clear Act 2',
      stroke: metaState.act2Cleared ? Colors.arterialBright : Colors.steelDark,
      onTap: () => this.startAct(3),
    });
    y += 58;

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y,
      w: btnW,
      h: 50,
      label: 'ENDLESS VOID',
      sub: 'Survive escalating waves · bank marks anytime',
      stroke: Colors.antagonist,
      onTap: () => this.startAct(4),
    });
    y += 62;

    this.add
      .text(GAME_WIDTH / 2, y - 10, 'OPTIONAL CHALLENGE', {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '12px',
        color: '#8fa3b8',
      })
      .setOrigin(0.5);

    const challenges = getAvailableChallenges(true);
    const chipW = Math.min(148, (btnW - 24) / Math.max(3, Math.ceil(challenges.length / 2)));
    challenges.forEach((c, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = GAME_WIDTH / 2 - chipW - 10 + col * (chipW + 10);
      makeTouchButton(this, {
        x: cx,
        y: y + 28 + row * 52,
        w: chipW,
        h: 44,
        label: c.name,
        fontSize: 13,
        stroke: this.selectedChallenge?.id === c.id ? Colors.biolume : Colors.warning,
        onTap: () => {
          const next = this.selectedChallenge?.id === c.id ? null : c.id;
          this.scene.restart({
            threat: this.selectedThreat,
            mode: this.selectedMode,
            challengeId: next,
          });
        },
      });
    });

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT - 36,
      w: 200,
      h: 40,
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
    this.refreshStatus();

    this.input.keyboard?.on('keydown-ONE', () => this.startAct(1));
    this.input.keyboard?.on('keydown-TWO', () => this.startAct(2));
    this.input.keyboard?.on('keydown-THREE', () => this.startAct(3));
    this.input.keyboard?.on('keydown-FOUR', () => this.startAct(4));
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('Menu'));
  }

  update(): void {
    if (this.dialogue.isOpen()) {
      if (this.inputMap.justConfirmed()) this.dialogue.tryAdvance();
    }
  }

  private drawChipRow(
    y: number,
    title: string,
    chips: { label: string; selected?: boolean; onTap: () => void }[],
  ): void {
    this.add
      .text(120, y, title, {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '12px',
        color: '#8fa3b8',
      })
      .setOrigin(0, 0.5);
    const chipW = 150;
    chips.forEach((chip, i) => {
      makeTouchButton(this, {
        x: 280 + i * (chipW + 12),
        y,
        w: chipW,
        h: 42,
        label: chip.label,
        fontSize: 14,
        stroke: chip.selected ? Colors.biolume : Colors.steel,
        onTap: chip.onTap,
      });
    });
  }

  private refreshStatus(): void {
    const threat = threatByLevel(this.selectedThreat);
    const mode =
      this.selectedMode === 'endless'
        ? 'Endless'
        : this.selectedMode === 'skirmish'
          ? 'Skirmish 5 waves'
          : 'Full Siege 8 waves';
    const ch = this.selectedChallenge
      ? `Challenge: ${this.selectedChallenge.name} (×${this.selectedChallenge.marksMult})`
      : 'Challenge: none';
    this.status.setText(
      `Marks ${metaState.orbitMarks}  ·  ${threat.name}  ·  ${mode}  ·  ${ch}`,
    );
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
    runState.runSeed = Date.now();
    runState.threatLevel = this.selectedThreat;
    runState.runMode = act === 4 ? 'endless' : this.selectedMode;
    runState.maxWave = maxWaveFor(runState.runMode);
    this.applyThreat();
    this.applyChallenge();
    applyMetaUnlocksToRun();
    metaState.runsStarted += 1;
    saveService.saveRun();
    audioBus.startAmbient('combat');

    if (act === 4) {
      this.scene.start('Combat');
      return;
    }
    const beat = storyDirector.getBeat(storyDirector.introForAct(act));
    if (beat) {
      this.dialogue.play(beat, () => this.scene.start('Combat'));
    } else {
      this.scene.start('Combat');
    }
  }

  private applyThreat(): void {
    const t = threatByLevel(this.selectedThreat);
    runState.enemyHpMult *= t.hpMult;
    runState.enemySpeedMult *= t.speedMult;
  }

  private applyChallenge(): void {
    const c = this.selectedChallenge;
    if (!c) return;
    runState.challengeId = c.id;
    runState.enemyHpMult *= c.enemyHpMult ?? 1;
    runState.enemySpeedMult *= c.enemySpeedMult ?? 1;
    runState.spawnMult *= c.spawnMult ?? 1;
    runState.coreBleed = !!c.coreBleed;
    if (c.playerVuln) runState.damageTakenMult *= 1.4;
    if (c.salvageMult) runState.salvageGainMult *= c.salvageMult;
  }
}
