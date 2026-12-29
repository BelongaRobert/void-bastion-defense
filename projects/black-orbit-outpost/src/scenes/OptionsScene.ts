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
  private goreBtn!: Phaser.GameObjects.Container;
  private shakeBtn!: Phaser.GameObjects.Container;
  private aimBtn!: Phaser.GameObjects.Container;
  private dialogueBtn!: Phaser.GameObjects.Container;
  private touchBtn!: Phaser.GameObjects.Container;
  private sfxBtn!: Phaser.GameObjects.Container;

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
        w: Math.min(520, GAME_WIDTH - 60),
        h: 46,
        label,
        fontSize: 15,
        onTap,
      });

    let y = 128;
    this.goreBtn = row(y, this.goreLabel(), () => this.toggle('gore'));
    y += 52;
    this.shakeBtn = row(y, this.shakeLabel(), () => this.toggle('screenShake'));
    y += 52;
    this.aimBtn = row(y, this.aimLabel(), () => this.toggle('aimAssist'));
    y += 52;
    this.dialogueBtn = row(y, this.dialogueLabel(), () => this.cycleDialogue());
    y += 52;
    this.touchBtn = row(y, this.touchLabel(), () => this.toggle('touchControls'));
    y += 52;
    this.sfxBtn = row(y, this.sfxLabel(), () => this.cycleVolume());
    y += 60;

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
    // Toggles are explicit buttons. A stray tap must not leave Options.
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

  private setBtnLabel(btn: Phaser.GameObjects.Container | undefined, text: string): void {
    const label = btn?.list.find(
      (child) => child instanceof Phaser.GameObjects.Text,
    ) as Phaser.GameObjects.Text | undefined;
    label?.setText(text);
  }

  private goreLabel(): string {
    return `GORE  ${settingsState.gore ? 'ON' : 'OFF'}`;
  }
  private shakeLabel(): string {
    return `SHAKE  ${settingsState.screenShake ? 'ON' : 'OFF'}`;
  }
  private aimLabel(): string {
    return `AIM ASSIST  ${settingsState.aimAssist ? 'ON' : 'OFF'}`;
  }
  private dialogueLabel(): string {
    return `DIALOGUE  ${settingsState.dialogueSpeed.toUpperCase()}`;
  }
  private touchLabel(): string {
    return `TOUCH CONTROLS  ${settingsState.touchControls ? 'ON' : 'OFF'}`;
  }
  private sfxLabel(): string {
    return `SFX  ${Math.round(settingsState.sfxVolume * 100)}%`;
  }

  private refresh(): void {
    const unlocked = achievementService.listUnlocked();
    this.setBtnLabel(this.goreBtn, this.goreLabel());
    this.setBtnLabel(this.shakeBtn, this.shakeLabel());
    this.setBtnLabel(this.aimBtn, this.aimLabel());
    this.setBtnLabel(this.dialogueBtn, this.dialogueLabel());
    this.setBtnLabel(this.touchBtn, this.touchLabel());
    this.setBtnLabel(this.sfxBtn, this.sfxLabel());
    this.body.setText(`Achievements ${unlocked.length}/${ACHIEVEMENTS.length}`);
  }

  private back(): void {
    this.scene.start('Menu');
  }
}
