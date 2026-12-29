import Phaser from 'phaser';
import { isTouchDevice } from '../platform/Mobile';
import { GAME_HEIGHT, GAME_WIDTH, Colors } from '../theme';
import { BootScene } from '../scenes/BootScene';
import { MenuScene } from '../scenes/MenuScene';
import { ActSelectScene } from '../scenes/ActSelectScene';
import { MetaScene } from '../scenes/MetaScene';
import { OptionsScene } from '../scenes/OptionsScene';
import { CombatScene } from '../scenes/CombatScene';
import { RestScene } from '../scenes/RestScene';
import { ShopScene } from '../scenes/ShopScene';
import { DraftScene } from '../scenes/DraftScene';
import { ResultsScene } from '../scenes/ResultsScene';

export function createGame(parent: string): Phaser.Game {
  const mobile = isTouchDevice();
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: Colors.voidNavy,
    pixelArt: false,
    banner: false,
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false,
      },
    },
    input: {
      gamepad: true,
      activePointers: mobile ? 4 : 3,
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      expandParent: true,
      fullscreenTarget: parent,
    },
    scene: [
      BootScene,
      MenuScene,
      ActSelectScene,
      MetaScene,
      OptionsScene,
      CombatScene,
      RestScene,
      DraftScene,
      ShopScene,
      ResultsScene,
    ],
  });
}
