import Phaser from 'phaser';
import { InputMap } from '../input/InputMap';
import { runState } from '../state/RunState';
import { saveService } from '../state/SaveService';
import { storyDirector } from '../story/StoryDirector';
import { DialogueBox } from '../story/DialogueBox';
import { Colors, GAME_HEIGHT, GAME_WIDTH } from '../theme';
import { Atmosphere } from '../fx/Atmosphere';
import { makeTouchButton } from '../ui/TouchButton';

const HEAL_COST = 20;
const CORE_REPAIR_COST = 25;
const NEST_COST = 45;

export class RestScene extends Phaser.Scene {
  private inputMap!: InputMap;
  private dialogue!: DialogueBox;
  private status!: Phaser.GameObjects.Text;
  private placing = false;
  private marker!: Phaser.GameObjects.Arc;
  private readyForCombat = false;
  private clearedWave = 0;

  constructor() {
    super('Rest');
  }

  create(): void {
    this.clearedWave = runState.wave;
    this.cameras.main.setBackgroundColor(Colors.voidNavy);
    new Atmosphere(this, { mode: 'overlay', dust: true, coreGlow: false });
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0f1826, 0.55).setOrigin(0);
    this.cameras.main.fadeIn(350, 7, 11, 18);

    const title =
      runState.act === 4 || runState.runMode === 'endless'
        ? 'REST — ENDLESS VOID'
        : runState.act === 3
          ? 'REST — BLACK ORBIT'
          : runState.act === 2
            ? 'REST — COLD STORAGE'
            : 'REST — DOCKYARD BAY';

    this.add
      .text(GAME_WIDTH / 2, 40, title, {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '24px',
        color: '#e8f0f7',
      })
      .setOrigin(0.5);

    this.status = this.add
      .text(GAME_WIDTH / 2, 78, '', {
        fontFamily: '"Share Tech Mono", monospace',
        fontSize: '14px',
        color: '#7dffb3',
        align: 'center',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 110, `Wave ${this.clearedWave} cleared · Next wave ${this.clearedWave + 1}`, {
        fontFamily: '"Share Tech Mono", monospace',
        fontSize: '14px',
        color: '#8fa3b8',
      })
      .setOrigin(0.5);

    const btnW = Math.min(460, GAME_WIDTH - 70);
    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: 180,
      w: btnW,
      h: 50,
      label: `HEAL SELF  (−${HEAL_COST})`,
      sub: '+35 HP',
      onTap: () => this.tryHeal(),
    });
    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: 244,
      w: btnW,
      h: 50,
      label: `REPAIR CORE  (−${CORE_REPAIR_COST})`,
      sub: '+120 core',
      stroke: Colors.biolume,
      onTap: () => this.tryRepair(),
    });
    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: 308,
      w: btnW,
      h: 50,
      label: `PLACE AUTOGUN NEST  (−${NEST_COST})`,
      sub: 'Then tap the map',
      stroke: Colors.warning,
      onTap: () => this.beginPlaceNest(),
    });
    makeTouchButton(this, {
      x: GAME_WIDTH / 2,
      y: 380,
      w: btnW,
      h: 52,
      label: 'CONTINUE →',
      stroke: Colors.arterialBright,
      onTap: () => this.advance(),
    });
    if (runState.runMode === 'endless') {
      makeTouchButton(this, {
        x: GAME_WIDTH / 2,
        y: 444,
        w: btnW,
        h: 48,
        label: 'BANK RUN',
        sub: 'Cash out Orbit Marks',
        stroke: Colors.warning,
        onTap: () => this.bankRun(),
      });
    }

    this.marker = this.add
      .circle(0, 0, 22, Colors.warning, 0.28)
      .setStrokeStyle(2, Colors.warning)
      .setVisible(false);

    this.inputMap = new InputMap(this);
    this.inputMap.setTouchUiActive(true);
    this.dialogue = new DialogueBox(this);
    this.refreshStatus();
    this.placing = false;
    this.readyForCombat = false;

    const beatId = storyDirector.restBeatForWave(runState.act, this.clearedWave);
    if (beatId) {
      const beat = storyDirector.getBeat(beatId);
      if (beat) this.dialogue.play(beat);
    }

    this.input.keyboard?.on('keydown-ONE', () => this.tryHeal());
    this.input.keyboard?.on('keydown-TWO', () => this.tryRepair());
    this.input.keyboard?.on('keydown-THREE', () => this.beginPlaceNest());

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.dialogue.isOpen()) {
        this.dialogue.tryAdvance();
        return;
      }
      if (!this.placing) return;
      if (p.worldY < 500 && Math.abs(p.worldX - GAME_WIDTH / 2) < 260) return;
      this.placeNest(p.worldX, p.worldY);
    });

    saveService.saveRun();
  }

  update(): void {
    if (this.dialogue.isOpen()) {
      if (this.inputMap.justConfirmed()) this.dialogue.tryAdvance();
      return;
    }
    if (this.placing) {
      const p = this.input.activePointer;
      this.marker.setVisible(true).setPosition(p.worldX, p.worldY);
      return;
    }
    if (this.readyForCombat) return;
  }

  private bankRun(): void {
    if (this.dialogue.isOpen() || this.placing || this.readyForCombat) return;
    this.readyForCombat = true;
    this.dialogue.destroy();
    this.scene.start('Results');
  }

  private advance(): void {
    if (this.dialogue.isOpen() || this.placing || this.readyForCombat) return;
    this.readyForCombat = true;
    runState.wave += 1;
    saveService.saveRun();
    this.dialogue.destroy();
    this.scene.start('Combat');
  }

  private tryHeal(): void {
    if (this.dialogue.isOpen() || this.placing) return;
    if (runState.salvage < HEAL_COST) return this.flash('Not enough salvage');
    runState.salvage -= HEAL_COST;
    runState.playerHp = Math.min(runState.playerMaxHp, runState.playerHp + 35);
    this.refreshStatus();
  }

  private tryRepair(): void {
    if (this.dialogue.isOpen() || this.placing) return;
    if (runState.salvage < CORE_REPAIR_COST) return this.flash('Not enough salvage');
    runState.salvage -= CORE_REPAIR_COST;
    runState.coreHp = Math.min(runState.coreMaxHp, runState.coreHp + 120);
    this.refreshStatus();
  }

  private beginPlaceNest(): void {
    if (this.dialogue.isOpen()) return;
    if (runState.hasAutogunNest) return this.flash('Nest already placed');
    if (runState.hardpointsPlaced >= runState.maxHardpoints) return this.flash('Hardpoint slots full');
    if (runState.salvage < NEST_COST) return this.flash('Not enough salvage');
    this.placing = true;
    this.flash('Tap the map to place nest');
  }

  private placeNest(x: number, y: number): void {
    runState.salvage -= NEST_COST;
    runState.hasAutogunNest = true;
    runState.hardpointsPlaced += 1;
    runState.autogunNestPos = { x, y };
    this.placing = false;
    this.marker.setVisible(false);
    this.refreshStatus();
    this.flash('Autogun Nest armed');
    saveService.saveRun();
  }

  private refreshStatus(): void {
    this.status.setText(
      `Salvage ${runState.salvage}  ·  HP ${runState.playerHp}/${runState.playerMaxHp}  ·  Core ${runState.coreHp}/${runState.coreMaxHp}`,
    );
  }

  private flash(msg: string): void {
    const t = this.add
      .text(GAME_WIDTH / 2, 500, msg, {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '16px',
        color: '#e8b84a',
      })
      .setOrigin(0.5)
      .setAlpha(0);
    this.tweens.add({
      targets: t,
      alpha: 1,
      duration: 150,
      yoyo: true,
      hold: 700,
      onComplete: () => t.destroy(),
    });
  }
}
