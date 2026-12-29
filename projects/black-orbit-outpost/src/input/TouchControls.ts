import Phaser from 'phaser';
import { Colors, DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../theme';

/**
 * Mobile twin-control pad:
 * - Left floating stick: move
 * - Right fire button (hold): shoot toward nearest / move dir
 * - Dash / Reload / SMG / Shotgun action pads
 */
export class TouchControls {
  private root: Phaser.GameObjects.Container;
  private stickRoot: Phaser.GameObjects.Container;
  private stickBase: Phaser.GameObjects.Arc;
  private stickKnob: Phaser.GameObjects.Arc;
  private stickRing: Phaser.GameObjects.Arc;
  private fireBtn: Phaser.GameObjects.Arc;
  private fireLabel: Phaser.GameObjects.Text;
  private stickId: number | null = null;
  private fireId: number | null = null;
  private move = new Phaser.Math.Vector2(0, 0);
  private firing = false;
  private enabled = false;
  private dashPulse = false;
  private reloadPulse = false;
  private weapon1Pulse = false;
  private weapon2Pulse = false;
  private stickOrigin = { x: 150, y: GAME_HEIGHT - 130 };
  private fireOrigin = { x: GAME_WIDTH - 150, y: GAME_HEIGHT - 130 };
  private readonly maxRadius = 68;
  private actionHit: { id: string; x: number; y: number; r: number }[] = [];

  constructor(private scene: Phaser.Scene) {
    this.stickBase = scene.add
      .circle(0, 0, this.maxRadius, 0x0a121c, 0.55)
      .setStrokeStyle(3, Colors.steel, 0.55);
    this.stickRing = scene.add
      .circle(0, 0, this.maxRadius + 8, Colors.biolume, 0)
      .setStrokeStyle(1, Colors.biolume, 0.25);
    this.stickKnob = scene.add.circle(0, 0, 30, Colors.biolume, 0.55).setStrokeStyle(2, 0xe8f0f7, 0.5);

    this.fireBtn = scene.add
      .circle(0, 0, 58, Colors.arterial, 0.42)
      .setStrokeStyle(3, Colors.arterialBright, 0.9);
    this.fireLabel = scene.add
      .text(0, 0, 'FIRE', {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '15px',
        color: '#e8f0f7',
      })
      .setOrigin(0.5);

    this.stickRoot = scene.add.container(this.stickOrigin.x, this.stickOrigin.y, [
      this.stickRing,
      this.stickBase,
      this.stickKnob,
    ]);
    const fire = scene.add.container(this.fireOrigin.x, this.fireOrigin.y, [
      this.fireBtn,
      this.fireLabel,
    ]);

    const dash = this.makeAction(GAME_WIDTH - 280, GAME_HEIGHT - 210, 'DASH', Colors.warning, 'dash');
    const reload = this.makeAction(GAME_WIDTH - 70, GAME_HEIGHT - 250, 'RLD', Colors.steel, 'reload');
    const w1 = this.makeAction(GAME_WIDTH - 280, GAME_HEIGHT - 80, 'SMG', Colors.biolume, 'weapon1');
    const w2 = this.makeAction(GAME_WIDTH - 70, GAME_HEIGHT - 80, 'SG', Colors.warning, 'weapon2');

    this.root = scene.add
      .container(0, 0, [this.stickRoot, fire, dash, reload, w1, w2])
      .setDepth(DEPTH.hud + 50)
      .setScrollFactor(0)
      .setVisible(false);

    scene.input.addPointer(3);
    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
  }

  private makeAction(
    x: number,
    y: number,
    label: string,
    color: number,
    id: string,
  ): Phaser.GameObjects.Container {
    const r = 34;
    this.actionHit.push({ id, x, y, r: r + 16 });
    const bg = this.scene.add.circle(0, 0, r, color, 0.28).setStrokeStyle(2, color, 0.85);
    const t = this.scene.add
      .text(0, 0, label, {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '12px',
        color: '#e8f0f7',
      })
      .setOrigin(0.5);
    return this.scene.add.container(x, y, [bg, t]);
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.root.setVisible(on);
    if (!on) this.resetAll();
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getMove(): Phaser.Math.Vector2 {
    return this.move.clone();
  }

  isFiring(): boolean {
    return this.firing;
  }

  consumeDash(): boolean {
    if (!this.dashPulse) return false;
    this.dashPulse = false;
    return true;
  }

  consumeReload(): boolean {
    if (!this.reloadPulse) return false;
    this.reloadPulse = false;
    return true;
  }

  consumeWeapon1(): boolean {
    if (!this.weapon1Pulse) return false;
    this.weapon1Pulse = false;
    return true;
  }

  consumeWeapon2(): boolean {
    if (!this.weapon2Pulse) return false;
    this.weapon2Pulse = false;
    return true;
  }

  destroy(): void {
    this.scene.input.off('pointerdown', this.onDown, this);
    this.scene.input.off('pointermove', this.onMove, this);
    this.scene.input.off('pointerup', this.onUp, this);
    this.root.destroy(true);
  }

  private resetAll(): void {
    this.move.set(0, 0);
    this.firing = false;
    this.stickId = null;
    this.fireId = null;
    this.stickKnob.setPosition(0, 0);
    this.fireBtn.setFillStyle(Colors.arterial, 0.42);
  }

  private hitAction(p: Phaser.Input.Pointer): string | null {
    for (const a of this.actionHit) {
      if (Phaser.Math.Distance.Between(p.x, p.y, a.x, a.y) <= a.r) return a.id;
    }
    return null;
  }

  private onDown(p: Phaser.Input.Pointer): void {
    if (!this.enabled) return;
    const action = this.hitAction(p);
    if (action) {
      if (action === 'dash') this.dashPulse = true;
      if (action === 'reload') this.reloadPulse = true;
      if (action === 'weapon1') this.weapon1Pulse = true;
      if (action === 'weapon2') this.weapon2Pulse = true;
      return;
    }

    // Left half = move stick (origin floats to finger)
    if (p.x < GAME_WIDTH * 0.48 && this.stickId === null) {
      this.stickId = p.id;
      this.stickOrigin = { x: p.x, y: Math.min(p.y, GAME_HEIGHT - 90) };
      this.stickRoot.setPosition(this.stickOrigin.x, this.stickOrigin.y);
      this.updateStick(p);
      return;
    }

    // Right half = fire
    if (p.x >= GAME_WIDTH * 0.52 && this.fireId === null) {
      this.fireId = p.id;
      this.firing = true;
      this.fireBtn.setFillStyle(Colors.arterialBright, 0.75);
      this.scene.tweens.add({
        targets: this.fireBtn,
        scale: 1.08,
        duration: 80,
        yoyo: true,
      });
    }
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (!this.enabled) return;
    if (p.id === this.stickId) this.updateStick(p);
  }

  private onUp(p: Phaser.Input.Pointer): void {
    if (!this.enabled) return;
    if (p.id === this.stickId) {
      this.stickId = null;
      this.move.set(0, 0);
      this.stickKnob.setPosition(0, 0);
      // Reset stick home
      this.stickOrigin = { x: 150, y: GAME_HEIGHT - 130 };
      this.stickRoot.setPosition(this.stickOrigin.x, this.stickOrigin.y);
    }
    if (p.id === this.fireId) {
      this.fireId = null;
      this.firing = false;
      this.fireBtn.setFillStyle(Colors.arterial, 0.42);
    }
  }

  private updateStick(p: Phaser.Input.Pointer): void {
    const dx = p.x - this.stickOrigin.x;
    const dy = p.y - this.stickOrigin.y;
    const len = Math.hypot(dx, dy) || 1;
    const clamped = Math.min(len, this.maxRadius);
    const nx = (dx / len) * clamped;
    const ny = (dy / len) * clamped;
    this.stickKnob.setPosition(nx, ny);
    this.move.set(nx / this.maxRadius, ny / this.maxRadius);
    if (this.move.lengthSq() > 1) this.move.normalize();
  }
}

export function prefersTouchControls(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    // Dynamic import avoided — keep light
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    const touch = navigator.maxTouchPoints > 0;
    return !!(coarse || (touch && window.innerWidth < 1100));
  } catch {
    return false;
  }
}
