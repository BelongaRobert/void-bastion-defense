import Phaser from 'phaser';
import { Colors, DEPTH } from '../theme';
import { audioBus } from '../audio/AudioBus';

export interface TouchButtonOpts {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub?: string;
  fill?: number;
  stroke?: number;
  fontSize?: number;
  depth?: number;
  onTap: () => void;
}

/** Game-space pixels. FIT scaling shrinks the canvas on phones, so this must be generous. */
const TAP_SLOP = 96;
const TAP_DEBOUNCE_MS = 140;

/** Large tappable menu / HUD button for mobile + desktop click. */
export function makeTouchButton(scene: Phaser.Scene, opts: TouchButtonOpts): Phaser.GameObjects.Container {
  const fill = opts.fill ?? 0x121c2a;
  const stroke = opts.stroke ?? Colors.biolume;
  const depth = opts.depth ?? DEPTH.hud + 10;
  const hitW = opts.w + 16;
  const hitH = opts.h + 14;

  const hit = scene.add
    .rectangle(0, 0, hitW, hitH, 0x000000, 0.001)
    .setInteractive({ useHandCursor: true });

  const bg = scene.add
    .rectangle(0, 0, opts.w, opts.h, fill, 0.92)
    .setStrokeStyle(2, stroke, 0.85);

  const label = scene.add
    .text(0, opts.sub ? -10 : 0, opts.label, {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: `${opts.fontSize ?? 18}px`,
      color: '#e8f0f7',
      align: 'center',
    })
    .setOrigin(0.5);

  const kids: Phaser.GameObjects.GameObject[] = [hit, bg, label];
  if (opts.sub) {
    kids.push(
      scene.add
        .text(0, 14, opts.sub, {
          fontFamily: '"Share Tech Mono", monospace',
          fontSize: '12px',
          color: '#8fa3b8',
        })
        .setOrigin(0.5),
    );
  }

  const root = scene.add.container(opts.x, opts.y, kids).setDepth(depth);

  let armed = false;
  let downX = 0;
  let downY = 0;
  let lastFire = 0;

  const press = (p: Phaser.Input.Pointer) => {
    armed = true;
    downX = p.x;
    downY = p.y;
    bg.setFillStyle(stroke, 0.35);
    scene.tweens.add({
      targets: bg,
      scaleX: 0.97,
      scaleY: 0.97,
      duration: 60,
      yoyo: true,
    });
  };

  const fire = (p: Phaser.Input.Pointer) => {
    bg.setFillStyle(fill, 0.92);
    if (!armed) return;
    armed = false;
    const dist = Phaser.Math.Distance.Between(downX, downY, p.x, p.y);
    if (dist > TAP_SLOP) return;
    const now = scene.time.now;
    if (now - lastFire < TAP_DEBOUNCE_MS) return;
    lastFire = now;
    audioBus.ui();
    audioBus.unlock();
    opts.onTap();
  };

  hit.on('pointerdown', press);
  hit.on('pointerup', fire);
  hit.on('pointerupoutside', fire);

  return root;
}
