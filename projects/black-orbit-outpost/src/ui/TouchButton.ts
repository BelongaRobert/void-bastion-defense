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

/** Large tappable menu / HUD button for mobile + desktop click. */
export function makeTouchButton(scene: Phaser.Scene, opts: TouchButtonOpts): Phaser.GameObjects.Container {
  const fill = opts.fill ?? 0x121c2a;
  const stroke = opts.stroke ?? Colors.biolume;
  const depth = opts.depth ?? DEPTH.hud + 10;

  const bg = scene.add
    .rectangle(0, 0, opts.w, opts.h, fill, 0.92)
    .setStrokeStyle(2, stroke, 0.85)
    .setInteractive({ useHandCursor: true });

  const label = scene.add
    .text(0, opts.sub ? -10 : 0, opts.label, {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: `${opts.fontSize ?? 18}px`,
      color: '#e8f0f7',
      align: 'center',
    })
    .setOrigin(0.5);

  const kids: Phaser.GameObjects.GameObject[] = [bg, label];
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

  const press = () => {
    bg.setFillStyle(stroke, 0.35);
    scene.tweens.add({
      targets: root,
      scale: 0.96,
      duration: 60,
      yoyo: true,
    });
  };
  const release = () => {
    bg.setFillStyle(fill, 0.92);
    audioBus.ui();
    audioBus.unlock();
    opts.onTap();
  };

  bg.on('pointerdown', press);
  bg.on('pointerup', release);
  bg.on('pointerout', () => bg.setFillStyle(fill, 0.92));

  return root;
}
