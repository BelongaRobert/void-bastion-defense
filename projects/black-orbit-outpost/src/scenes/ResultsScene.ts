import Phaser from 'phaser';
import { CHALLENGES } from '../content/challenges';
import { InputMap } from '../input/InputMap';
import { metaState, resetRun, runState } from '../state/RunState';
import { saveService } from '../state/SaveService';
import { achievementService } from '../meta/Achievements';
import { DialogueBox } from '../story/DialogueBox';
import { storyDirector } from '../story/StoryDirector';
import { Colors, GAME_HEIGHT, GAME_WIDTH } from '../theme';
import { Atmosphere, revealText } from '../fx/Atmosphere';
import { audioBus } from '../audio/AudioBus';
import { makeTouchButton } from '../ui/TouchButton';

export class ResultsScene extends Phaser.Scene {
  private inputMap!: InputMap;
  private dialogue!: DialogueBox;
  private done = false;

  constructor() {
    super('Results');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(Colors.voidNavy);
    new Atmosphere(this, { dense: true, coreGlow: true, dust: true });
    audioBus.startAmbient('menu');
    audioBus.waveClear();
    this.cameras.main.fadeIn(500, 7, 11, 18);

    const act = runState.act;
    const endless = runState.runMode === 'endless' || act === 4;
    const challenge = CHALLENGES.find((c) => c.id === runState.challengeId);
    const marksMult = (challenge?.marksMult ?? 1) * (runState.threatLevel === 3 ? 1.55 : runState.threatLevel === 1 ? 0.8 : 1);
    const baseMarks = endless
      ? 10 + runState.wave * 4 + Math.floor(runState.salvage / 20)
      : 25 + Math.floor(runState.salvage / 20) + (act === 2 ? 15 : 0) + (act === 3 ? 30 : 0);
    const marks = Math.floor(baseMarks * marksMult);

    if (!endless) {
      if (act === 1) {
        metaState.act1Cleared = true;
        metaState.bestAct1Wave = Math.max(metaState.bestAct1Wave, runState.maxWave);
      } else if (act === 2) {
        metaState.act2Cleared = true;
        metaState.bestAct2Wave = Math.max(metaState.bestAct2Wave, runState.maxWave);
      } else {
        metaState.act3Cleared = true;
        metaState.bestAct3Wave = Math.max(metaState.bestAct3Wave, runState.maxWave);
        achievementService.unlock('campaign_clear');
      }
    }

    metaState.orbitMarks += marks;
    if (metaState.orbitMarks >= 100) achievementService.unlock('marks_100');
    if (runState.challengeId) achievementService.unlock('challenge_clear');
    if (runState.coreHp / runState.startCoreMax >= 0.8) {
      achievementService.unlock('perfect_core');
    }

    saveService.clearRun();
    saveService.saveMetaOnly();

    const eliteName = endless
      ? `Wave ${runState.wave}`
      : act === 3
        ? 'Orbit Waker'
        : act === 2
          ? 'Cold Vault'
          : 'The Dockmaster';
    const actTitle = endless
      ? 'RUN BANKED'
      : act === 3
        ? 'ACT 3 COMPLETE'
        : act === 2
          ? 'ACT 2 COMPLETE'
          : 'ACT 1 COMPLETE';
    const zone = endless
      ? `Endless Void — held through wave ${runState.wave}`
      : act === 3
        ? 'Black Orbit — secured'
        : act === 2
          ? 'Cold Storage — secured'
          : 'Dockyard Dark — secured';
    const next = endless
      ? 'The dark is still out there. Start another run.'
      : act === 1
        ? 'Act 2 — Cold Storage — unlocked'
        : act === 2
          ? 'Act 3 — Black Orbit — unlocked'
          : 'Campaign clear. Nyx is quiet… for now.';

    const title = this.add
      .text(GAME_WIDTH / 2, 80, actTitle, {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '40px',
        color: '#7dffb3',
      })
      .setOrigin(0.5);
    revealText(this, title, 100, 16);

    const body = this.add
      .text(
        GAME_WIDTH / 2,
        155,
        [
          zone,
          endless ? `Last stand: ${eliteName}` : `Chapter Elite defeated: ${eliteName}`,
          `Salvage banked: ${runState.salvage}`,
          challenge ? `Challenge: ${challenge.name} (×${challenge.marksMult})` : 'Challenge: none',
          `Orbit Marks earned: +${marks}  (total ${metaState.orbitMarks})`,
          '',
          next,
        ].join('\n'),
        {
          fontFamily: '"Share Tech Mono", monospace',
          fontSize: '17px',
          color: '#e8f0f7',
          align: 'center',
          lineSpacing: 7,
        },
      )
      .setOrigin(0.5, 0);
    revealText(this, body, 320, 12);

    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT - 70,
      w: Math.min(420, GAME_WIDTH - 80),
      h: 52,
      label: 'RETURN TO MENU',
      stroke: Colors.warning,
      onTap: () => this.finish(),
    });

    this.inputMap = new InputMap(this);
    this.inputMap.setTouchUiActive(true);
    this.dialogue = new DialogueBox(this);
    this.done = false;

    if (!endless) {
      const beat = storyDirector.getBeat(storyDirector.clearForAct(act));
      if (beat) this.dialogue.play(beat);
    }
  }

  update(): void {
    if (this.dialogue.isOpen()) {
      if (this.inputMap.justConfirmed()) this.dialogue.tryAdvance();
      return;
    }
    if (this.done) return;
    if (this.inputMap.justConfirmed()) this.finish();
  }

  private finish(): void {
    if (this.done) return;
    if (this.dialogue.isOpen()) {
      this.dialogue.tryAdvance();
      return;
    }
    this.done = true;
    resetRun();
    this.dialogue.destroy();
    this.scene.start('Menu');
  }
}
