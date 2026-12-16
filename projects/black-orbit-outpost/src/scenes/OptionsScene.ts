import Phaser from 'phaser';
import { InputMap } from '../input/InputMap';
import { settingsState, type SettingsState } from '../state/SettingsState';
import { saveService } from '../state/SaveService';
import { ACHIEVEMENTS, achievementService } from '../meta/Achievements';
import { audioBus } from '../audio/AudioBus';
import { Colors, GAME_HEIGHT, GAME_WIDTH } from '../theme';
import { makeTouchButton } from '../ui/TouchButton';

export class OptionsScene extends Phaser.Scene {
  private inputMap!: InputMap;
  private body!: Phaser.GameObjects.Text;

  constructor() {
    super('Options');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(Colors.voidNavy);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0a1018, 1).setOrigin(0);

    this.add
      .text(GAME_WIDTH / 2, 28, 'OPTIONS', {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '26px',
        color: '#e8f0f7',
      })
      .setOrigin(0.5);

    this.body = this.add
      .text(GAME_WIDTH / 2, 58, '', {
        fontFamily: '"Share Tech Mono", monospace',
        fontSize: '13px',
        color: '#e8f0f7',
        align: 'center',
        lineSpacing: 4,
      })
      .setOrigin(0.5, 0);

    const row = (y: number, label: string, onTap: () => void) =>
      makeTouchButton(this, {
        x: GAME_WIDTH / 2,
        y,
        w: Math.min(480, GAME_WIDTH - 60),
        h: 42,
        label,
        fontSize: 14,
        onTap,
      });

    let y = 300;
    row(y, 'TOGGLE GORE', () => this.toggle('gore'));
    y += 48;
    row(y, 'TOGGLE SHAKE', () => this.toggle('screenShake'));
    y += 48;
    row(y, 'TOGGLE AIM ASSIST', () => this.toggle('aimAssist'));
    y += 48;
    row(y, 'CYCLE DIALOGUE SPEED', () => this.cycleDialogue());
    y += 48;
    row(y, 'TOGGLE TOUCH CONTROLS', () => this.toggle('touchControls'));
    y += 48;
    row(y, 'CYCLE SFX VOLUME', () => this.cycleVolume());
    y += 56;

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: Math.min(y, GAME_HEIGHT - 48),
      w: 200,
      h: 44,
      label: '← BACK',
      stroke: Colors.warning,
      onTap: () => this.back(),
    });

    this.refresh();
    this.inputMap = new InputMap(this);
    this.inputMap.setTouchUiActive(true);
    audioBus.unlock();

    this.input.keyboard?.on('keydown-ONE', () => this.toggle('gore'));
    this.input.keyboard?.on('keydown-EIGHT', () => this.toggle('touchControls'));
    this.input.keyboard?.on('keydown-NINE', () => this.cycleVolume());
    this.input.keyboard?.on('keydown-ESC', () => this.back());
  }

  update(): void {
    if (this.inputMap.justConfirmed()) this.back();
  }

  private toggle(
    key: keyof Pick<
      SettingsState,
      'gore' | 'screenShake' | 'aimAssist' | 'colorblindTells' | 'touchControls'
    >,
  ): void {
    settingsState[key] = !settingsState[key];
    saveService.saveMetaOnly();
    this.refresh();
  }

  private cycleDialogue(): void {
    const order: SettingsState['dialogueSpeed'][] = ['slow', 'normal', 'fast'];
    const i = order.indexOf(settingsState.dialogueSpeed);
    settingsState.dialogueSpeed = order[(i + 1) % order.length];
    saveService.saveMetaOnly();
    this.refresh();
  }

  private cycleVolume(): void {
    const steps = [0, 0.4, 0.8, 1];
    const i = steps.findIndex((v) => Math.abs(v - settingsState.sfxVolume) < 0.05);
    const next = steps[(i + 1) % steps.length];
    audioBus.setVolume(next);
    saveService.saveMetaOnly();
    this.refresh();
  }

  private refresh(): void {
    const unlocked = achievementService.listUnlocked();
    const volPct = Math.round(settingsState.sfxVolume * 100);
    this.body.setText(
      [
        `Gore ${settingsState.gore ? 'ON' : 'OFF'}  ·  Shake ${settingsState.screenShake ? 'ON' : 'OFF'}  ·  Aim ${settingsState.aimAssist ? 'ON' : 'OFF'}`,
        `Dialogue ${settingsState.dialogueSpeed}  ·  Touch ${settingsState.touchControls ? 'ON' : 'OFF'}  ·  SFX ${volPct}%`,
        `Achievements ${unlocked.length}/${ACHIEVEMENTS.length}`,
      ].join('\n'),
    );
  }

  private back(): void {
    this.scene.start('Menu');
  }
}
