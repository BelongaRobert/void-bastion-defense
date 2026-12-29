import Phaser from 'phaser';
import { Colors, GAME_HEIGHT, GAME_WIDTH } from '../theme';
import { isDeckLikely, setRichPresence } from '../platform/DesktopBridge';
import { isTouchDevice, prefersLargeUi } from '../platform/Mobile';
import { metaState, resetRun, runState, applyMetaUnlocksToRun } from '../state/RunState';
import { saveService } from '../state/SaveService';
import { settingsState } from '../state/SettingsState';
import { audioBus } from '../audio/AudioBus';
import { isDevBuild } from '../platform/BuildFlags';
import { Atmosphere, revealText } from '../fx/Atmosphere';
import { makeTouchButton } from '../ui/TouchButton';

export class MenuScene extends Phaser.Scene {
  private canContinue = false;
  private atmosphere!: Atmosphere;

  constructor() {
    super('Menu');
  }

  create(): void {
    saveService.load();
    this.canContinue = saveService.hasContinue();
    audioBus.unlock();
    audioBus.startAmbient('menu');

    if (
      (isDeckLikely() || prefersLargeUi()) &&
      !localStorage.getItem('boo_deck_ui_init')
    ) {
      settingsState.uiScale = 'large';
      settingsState.touchControls = true;
      settingsState.dialogueTextScale = 'large';
      localStorage.setItem('boo_deck_ui_init', '1');
      saveService.saveMetaOnly();
    }
    // Always prefer touch pads on phones
    if (isTouchDevice()) {
      settingsState.touchControls = true;
      settingsState.uiScale = 'large';
    }

    setRichPresence('In menus');
    this.cameras.main.setBackgroundColor(Colors.voidNavy);
    this.atmosphere = new Atmosphere(this, { dense: true, coreGlow: true, dust: true });

    const coreY = GAME_HEIGHT * 0.34;
    const core = this.add.image(GAME_WIDTH / 2, coreY, 'core').setDisplaySize(120, 120);
    core.setTint(Colors.core).setAlpha(0.95).setDepth(5);
    this.tweens.add({
      targets: core,
      scale: { from: 1, to: 1.07 },
      duration: 2800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    const ring = this.add
      .circle(GAME_WIDTH / 2, coreY, 82, Colors.biolume, 0)
      .setStrokeStyle(2, Colors.biolume, 0.45)
      .setDepth(4);
    this.tweens.add({
      targets: ring,
      scale: { from: 0.92, to: 1.18 },
      alpha: { from: 0.55, to: 0.12 },
      duration: 2400,
      yoyo: true,
      repeat: -1,
    });

    const brand = this.add
      .text(GAME_WIDTH / 2, 48, 'BLACK ORBIT OUTPOST', {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: isTouchDevice() ? '32px' : '42px',
        color: '#e8f0f7',
      })
      .setOrigin(0.5)
      .setDepth(20);
    revealText(this, brand, 60, 14);

    const tag = this.add
      .text(GAME_WIDTH / 2, 92, 'Hold the core. Survive the dark.', {
        fontFamily: '"Share Tech Mono", monospace',
        fontSize: '15px',
        color: '#7dffb3',
      })
      .setOrigin(0.5)
      .setDepth(20);
    revealText(this, tag, 200, 8);

    const btnW = Math.min(420, GAME_WIDTH - 80);
    const btnH = 52;
    const startY = GAME_HEIGHT - 268;
    const gap = 60;

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: startY,
      w: btnW,
      h: btnH,
      label: 'NEW RUN',
      sub: 'Threat · length · act · relics',
      onTap: () => this.go('ActSelect'),
    });
    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: startY + gap,
      w: btnW,
      h: btnH,
      label: this.canContinue ? 'CONTINUE' : 'CONTINUE',
      sub: this.canContinue ? 'Resume saved run' : 'No save yet',
      stroke: this.canContinue ? Colors.biolume : Colors.steelDark,
      onTap: () => {
        if (!this.canContinue) {
          this.flash('No saved run yet');
          return;
        }
        audioBus.startAmbient('combat');
        saveService.load();
        this.atmosphere?.destroy();
        this.scene.start('Combat');
      },
    });
    makeTouchButton(this, {
      x: GAME_WIDTH / 2 - btnW / 4 - 8,
      y: startY + gap * 2,
      w: btnW / 2 - 10,
      h: btnH - 4,
      label: 'META',
      fontSize: 16,
      stroke: Colors.warning,
      onTap: () => this.go('Meta'),
    });
    makeTouchButton(this, {
      x: GAME_WIDTH / 2 + btnW / 4 + 8,
      y: startY + gap * 2,
      w: btnW / 2 - 10,
      h: btnH - 4,
      label: 'OPTIONS',
      fontSize: 16,
      stroke: Colors.steel,
      onTap: () => this.go('Options'),
    });

    if (isDevBuild()) {
      makeTouchButton(this, {
        x: GAME_WIDTH / 2,
        y: startY + gap * 3 + 4,
        w: btnW,
        h: 40,
        label: 'DEV · ACT 3 ELITE',
        fontSize: 14,
        stroke: Colors.antagonist,
        onTap: () => this.beginDev(3, 8),
      });
    }

    this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT - 28,
        menuFooter(),
        {
          fontFamily: '"Share Tech Mono", monospace',
          fontSize: '12px',
          color: '#8fa3b8',
        },
      )
      .setOrigin(0.5)
      .setDepth(20);

    this.cameras.main.fadeIn(500, 7, 11, 18);

    // Keyboard shortcuts still work on desktop
    this.input.keyboard?.on('keydown-ONE', () => this.go('ActSelect'));
    this.input.keyboard?.on('keydown-TWO', () => {
      if (!this.canContinue) return;
      audioBus.ui();
      saveService.load();
      audioBus.startAmbient('combat');
      this.atmosphere?.destroy();
      this.scene.start('Combat');
    });
    this.input.keyboard?.on('keydown-THREE', () => this.go('Meta'));
    this.input.keyboard?.on('keydown-FOUR', () => this.go('Options'));
    if (isDevBuild()) {
      this.input.keyboard?.on('keydown-ZERO', () => this.beginDev(3, 8));
    }
  }

  update(): void {
    this.atmosphere?.update(this.time.now);
  }

  private flash(msg: string): void {
    const t = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 300, msg, {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '16px',
        color: '#e8b84a',
      })
      .setOrigin(0.5)
      .setDepth(30);
    this.tweens.add({
      targets: t,
      alpha: 0,
      duration: 900,
      delay: 400,
      onComplete: () => t.destroy(),
    });
  }

  private go(scene: string): void {
    this.atmosphere?.destroy();
    this.scene.start(scene);
  }

  private beginDev(act: number, wave: number): void {
    resetRun();
    runState.act = act;
    runState.wave = wave;
    runState.salvage = 200;
    runState.hasAutogunNest = true;
    runState.autogunNestPos = { x: 900, y: 400 };
    runState.hardpointsPlaced = 1;
    runState.damageBonus = 6;
    runState.nestDamageBonus = 5;
    runState.ammoReserveBonus = 14;
    metaState.act1Cleared = true;
    metaState.act2Cleared = true;
    applyMetaUnlocksToRun();
    metaState.runsStarted += 1;
    saveService.saveRun();
    audioBus.startAmbient('elite');
    this.atmosphere?.destroy();
    this.scene.start('Combat');
  }
}

function menuFooter(): string {
  const marks = `Marks ${metaState.orbitMarks}`;
  if (isStandaloneApp()) return `${marks}  ·  Black Orbit  ·  Belongarobert`;
  if (isTouchDevice()) {
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    const install = ios ? 'Share · Add to Home Screen' : 'Install app · Add to Home Screen';
    return `${marks}  ·  ${install}  ·  Belongarobert`;
  }
  return `${marks}  ·  Mobile browser ready  ·  Belongarobert`;
}

function isStandaloneApp(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}
