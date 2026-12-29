import Phaser from 'phaser';
import { rollWaveMod } from '../content/waveMods';
import { getCurrentWaveDef } from '../content/waves';
import { InputMap } from '../input/InputMap';
import { prefersTouchControls, TouchControls } from '../input/TouchControls';
import { metaState, runState } from '../state/RunState';
import { saveService } from '../state/SaveService';
import { settingsState } from '../state/SettingsState';
import { achievementService } from '../meta/Achievements';
import { audioBus } from '../audio/AudioBus';
import { isDevBuild } from '../platform/BuildFlags';
import { setRichPresence } from '../platform/DesktopBridge';
import { Colors, GAME_HEIGHT, GAME_WIDTH } from '../theme';
import { Bullet, BulletGroup } from '../combat/Bullet';
import { Enemy, EnemyGroup, EnemyProjectile } from '../combat/Enemy';
import { EnemyDirector } from '../combat/EnemyDirector';
import { GoreFX } from '../combat/GoreFX';
import { AutogunNest } from '../combat/Hardpoint';
import { OutpostCore } from '../combat/OutpostCore';
import { Player } from '../combat/Player';
import { DialogueBox } from '../story/DialogueBox';
import { Hud } from '../ui/Hud';
import { Atmosphere } from '../fx/Atmosphere';

export class CombatScene extends Phaser.Scene {
  private inputMap!: InputMap;
  private player!: Player;
  private core!: OutpostCore;
  private bullets!: BulletGroup;
  private enemies!: EnemyGroup;
  private spit!: Phaser.Physics.Arcade.Group;
  private director!: EnemyDirector;
  private gore!: GoreFX;
  private hud!: Hud;
  private dialogue!: DialogueBox;
  private touch!: TouchControls;
  private atmosphere!: Atmosphere;
  private nest: AutogunNest | null = null;
  private waveClearing = false;
  private failed = false;
  private eliteAnnounced = false;

  constructor() {
    super('Combat');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(Colors.voidNavy);
    this.drawArena();
    this.atmosphere = new Atmosphere(this, {
      mode: 'overlay',
      dust: true,
      dense: runState.act >= 3,
      coreGlow: false,
    });
    this.cameras.main.fadeIn(400, 7, 11, 18);

    this.inputMap = new InputMap(this);
    this.touch = new TouchControls(this);
    const touchOn = settingsState.touchControls || prefersTouchControls();
    this.touch.setEnabled(touchOn);
    this.inputMap.attachTouch(this.touch);
    if (touchOn) {
      settingsState.aimAssist = true;
      settingsState.uiScale = 'large';
    }
    this.gore = new GoreFX(this);
    this.hud = new Hud(this);
    this.dialogue = new DialogueBox(this);

    const pos = OutpostCore.defaultPosition();
    this.core = new OutpostCore(this, pos.x, pos.y);
    this.player = new Player(this, pos.x - 120, pos.y + 80);

    this.bullets = new BulletGroup(this);
    this.enemies = new EnemyGroup(this);
    this.spit = this.physics.add.group({
      classType: EnemyProjectile,
      maxSize: 50,
      runChildUpdate: false,
    });

    this.physics.add.overlap(this.bullets, this.enemies, (b, e) => {
      const bullet = b as Bullet;
      const enemy = e as Enemy;
      if (!bullet?.active || !enemy?.active) return;
      if (typeof bullet.kill !== 'function') return;
      if (bullet.hitIds.has(enemy)) return;
      bullet.hitIds.add(enemy);
      const wasElite = !!enemy.def?.isElite;
      const dead = enemy.takeDamage(bullet.damage, this.gore);
      if (runState.cryo) enemy.applyCryo();
      if (bullet.pierceLeft > 0) bullet.pierceLeft -= 1;
      else bullet.kill();
      if (dead) {
        const gain = Math.max(
          1,
          Math.round(enemy.def.salvage * (runState.salvageGainMult || 1) * (runState.waveSalvageMult || 1)),
        );
        runState.salvage += gain + (runState.salvagePerKill || 0);
        if (runState.lifeLeech) {
          runState.playerHp = Math.min(runState.playerMaxHp, runState.playerHp + runState.lifeLeech);
        }
        audioBus.hit();
        if (!runState.gotFirstKill) {
          runState.gotFirstKill = true;
          achievementService.unlock('first_blood');
          saveService.saveMetaOnly();
        }
        if (wasElite) {
          this.director.notifyEliteDied();
          this.hud.flash('CHAPTER ELITE DOWN', this, '#c9a0ff');
          if (settingsState.screenShake) this.cameras.main.shake(200, 0.01);
          if (enemy.def.id === 'dockmaster') achievementService.unlock('dockmaster_down');
          if (enemy.def.id === 'coldvault') achievementService.unlock('cold_vault_down');
          if (enemy.def.id === 'orbitwaker') achievementService.unlock('orbit_waker_down');
          saveService.saveMetaOnly();
        }
      }
    });

    this.physics.add.overlap(this.spit, this.core, (a, b) => {
      const proj = this.asSpit(a, b);
      if (!proj) return;
      this.core.damage(proj.damage);
      this.gore.burst(this.core.x, this.core.y, Colors.biolume, 6);
      proj.kill();
    });

    this.physics.add.overlap(this.spit, this.player, (a, b) => {
      const proj = this.asSpit(a, b);
      if (!proj) return;
      this.player.damage(proj.damage);
      proj.kill();
    });

    if (runState.hasAutogunNest && runState.autogunNestPos) {
      this.nest = new AutogunNest(
        this,
        runState.autogunNestPos.x,
        runState.autogunNestPos.y,
      );
    }

    this.director = new EnemyDirector();
    const wave = getCurrentWaveDef(runState.act, runState.wave, runState.runMode);
    if (!wave) {
      this.scene.start('Menu');
      return;
    }
    const mod = rollWaveMod(runState.wave, runState.runSeed);
    runState.waveModId = mod.id;
    runState.waveHpMult = mod.hpMult ?? 1;
    runState.waveSpeedMult = mod.speedMult ?? 1;
    runState.waveSpawnMult = mod.spawnMult ?? 1;
    runState.waveSalvageMult = mod.salvageMult ?? 1;
    this.director.begin(wave);
    audioBus.startAmbient(wave.elite ? 'elite' : 'combat');
    this.hud.flash(
      mod.id === 'none' ? wave.label : `${wave.label} · ${mod.name}`,
      this,
      wave.elite ? '#c9a0ff' : '#e8b84a',
    );
    setRichPresence(`Act ${runState.act} · Wave ${runState.wave}`);
    this.waveClearing = false;
    this.failed = false;
    this.eliteAnnounced = false;
    saveService.saveRun();

    if (isDevBuild()) {
      this.input.keyboard?.on('keydown-K', () => this.devClearHostiles());
      this.input.keyboard?.on('keydown-N', () => this.devSkipWave());
    }
  }

  private asSpit(a: unknown, b: unknown): EnemyProjectile | null {
    for (const c of [a, b]) {
      const p = c as EnemyProjectile;
      if (p && typeof p.kill === 'function' && p.active) return p;
    }
    return null;
  }

  /** Dev: wipe living enemies (does not auto-complete until spawns finish) */
  private devClearHostiles(): void {
    for (const child of this.enemies.getChildren()) {
      const e = child as Enemy;
      if (!e.active) continue;
      const wasElite = !!e.def?.isElite;
      e.kill();
      if (wasElite) this.director.notifyEliteDied();
    }
    this.hud.flash('DEV CLEAR', this);
  }

  /** Dev: force wave clear */
  private devSkipWave(): void {
    if (this.waveClearing || this.failed) return;
    this.devClearHostiles();
    this.director.forceFinish();
    this.waveClearing = true;
    this.hud.flash('DEV SKIP WAVE', this);
    this.time.delayedCall(200, () => this.onWaveCleared());
  }

  update(_time: number, delta: number): void {
    if (this.failed) return;
    this.atmosphere?.update(_time);

    if (this.dialogue.isOpen()) {
      if (this.inputMap.justConfirmed()) this.dialogue.tryAdvance();
      this.player.updatePlayer(delta, this.inputMap, this.bullets, true);
      return;
    }

    this.director.update(this.enemies);
    this.bullets.tick(delta);

    let nearest: { x: number; y: number } | null = null;
    let best = 9999;
    for (const child of this.enemies.getChildren()) {
      const e = child as Enemy;
      if (!e.active) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y);
      if (d < best) {
        best = d;
        nearest = { x: e.x, y: e.y };
      }
    }

    this.player.updatePlayer(delta, this.inputMap, this.bullets, false, nearest);
    this.core.updateVisual(delta);

    for (const child of this.enemies.getChildren()) {
      const e = child as Enemy;
      if (!e.active) continue;
      e.setSummonHandler((type, x, y) => {
        this.enemies.spawnAt(type, x, y);
      });
      e.updateEnemy(delta, this.core, this.player, this.spit);
    }

    if (this.nest) {
      this.nest.updateNest(delta, this.enemies, (x, y, angle) => {
        this.bullets.spawn(x, y, angle, 700, this.nest!.getDamage(), Colors.warning);
      });
    }

    const elite = this.enemies.getElite();
    if (elite && !this.eliteAnnounced) {
      this.eliteAnnounced = true;
      this.hud.flash('CHAPTER ELITE INBOUND', this, '#c9a0ff');
      audioBus.eliteStinger();
      audioBus.setAmbientIntensity('elite');
      this.cameras.main.flash(250, 80, 40, 120);
      if (settingsState.screenShake) this.cameras.main.shake(280, 0.012);
    }

    this.hud.update(
      this.player,
      this.director.getLabel(),
      this.enemies.countActiveLiving(),
      this.director.remainingToSpawn(),
      elite,
    );

    if (this.core.isDead() || runState.playerHp <= 0) {
      this.failRun();
      return;
    }

    const eliteCleared =
      !this.director.isEliteWave() ||
      (this.director.wasEliteSpawned() && !this.director.isEliteAlive() && !elite);

    if (
      !this.waveClearing &&
      this.director.isFinishedSpawning() &&
      this.enemies.countActiveLiving() === 0 &&
      eliteCleared
    ) {
      this.waveClearing = true;
      this.time.delayedCall(600, () => this.onWaveCleared());
    }
  }

  private onWaveCleared(): void {
    if (this.failed) return;
    audioBus.waveClear();
    runState.salvage += Math.round((20 + runState.wave * 6) * (runState.salvageGainMult || 1));
    this.trackBestWave();
    saveService.saveRun();

    if (runState.runMode !== 'endless' && runState.wave >= runState.maxWave) {
      this.cleanup();
      this.scene.start('Results');
      return;
    }

    this.cleanup();
    this.scene.start('Draft');
  }

  private failRun(): void {
    this.failed = true;
    this.trackBestWave();
    if (runState.runMode === 'endless') {
      metaState.orbitMarks += Math.max(4, runState.wave * 3);
    }
    saveService.clearRun();
    saveService.saveMetaOnly();
    this.hud.flash('OUTPOST LOST', this, '#ff3b5c');
    this.time.delayedCall(1600, () => {
      this.cleanup();
      this.scene.start('Menu');
    });
  }

  private trackBestWave(): void {
    if (runState.act >= 3) {
      metaState.bestAct3Wave = Math.max(metaState.bestAct3Wave, runState.wave);
    } else if (runState.act === 2) {
      metaState.bestAct2Wave = Math.max(metaState.bestAct2Wave, runState.wave);
    } else {
      metaState.bestAct1Wave = Math.max(metaState.bestAct1Wave, runState.wave);
    }
  }

  private cleanup(): void {
    this.player.destroyVisuals();
    this.nest?.destroyNest();
    this.touch.destroy();
    this.inputMap.attachTouch(null);
    this.dialogue.destroy();
    this.atmosphere?.destroy();
  }

  private drawArena(): void {
    const g = this.add.graphics();
    if (runState.act >= 3) {
      g.fillStyle(0x05060c, 1);
      g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      for (let i = 0; i < 120; i++) {
        g.fillStyle(0xffffff, 0.06 + Math.random() * 0.18);
        g.fillCircle(Math.random() * GAME_WIDTH, Math.random() * GAME_HEIGHT, 0.8 + Math.random());
      }
      g.fillStyle(0xff3b5c, 0.04);
      g.fillCircle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 280);
      g.lineStyle(2, 0x502038, 0.85);
      g.strokeRect(16, 16, GAME_WIDTH - 32, GAME_HEIGHT - 32);
      g.fillStyle(0x120818, 1);
      g.fillTriangle(100, 80, 180, 200, 40, 200);
      g.fillTriangle(GAME_WIDTH - 80, 100, GAME_WIDTH - 40, 260, GAME_WIDTH - 160, 240);
      g.lineStyle(1, 0xff3b5c, 0.2);
      g.strokeCircle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 200);
      g.strokeCircle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 260);
    } else if (runState.act === 2) {
      g.fillStyle(0x081018, 1);
      g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      g.lineStyle(1, 0x1a3048, 0.45);
      for (let x = 0; x < GAME_WIDTH; x += 64) g.lineBetween(x, 0, x, GAME_HEIGHT);
      for (let y = 0; y < GAME_HEIGHT; y += 64) g.lineBetween(0, y, GAME_WIDTH, y);
      g.fillStyle(0x7eb6ff, 0.06);
      g.fillCircle(GAME_WIDTH / 2, 100, 220);
      g.lineStyle(2, 0x3a6080, 0.75);
      g.strokeRect(16, 16, GAME_WIDTH - 32, GAME_HEIGHT - 32);
      g.fillStyle(0x102030, 1);
      g.fillRect(60, 100, 40, 220);
      g.fillRect(120, 100, 40, 220);
      g.fillRect(GAME_WIDTH - 160, 80, 50, 280);
      g.fillRect(GAME_WIDTH - 100, 80, 50, 280);
      g.fillStyle(0xb0d4ff, 0.08);
      for (let i = 0; i < 12; i++) {
        g.fillCircle(80 + i * 90, 60 + (i % 3) * 20, 3);
      }
    } else {
      g.fillStyle(0x0a101a, 1);
      g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      g.lineStyle(1, 0x1a2838, 0.55);
      for (let x = 0; x < GAME_WIDTH; x += 64) g.lineBetween(x, 0, x, GAME_HEIGHT);
      for (let y = 0; y < GAME_HEIGHT; y += 64) g.lineBetween(0, y, GAME_WIDTH, y);
      g.fillStyle(0x7dffb3, 0.03);
      g.fillCircle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 240);
      g.lineStyle(2, Colors.steelDark, 0.85);
      g.strokeRect(16, 16, GAME_WIDTH - 32, GAME_HEIGHT - 32);
      g.fillStyle(0x121c2a, 1);
      g.fillRect(80, 80, 120, 40);
      g.fillRect(GAME_WIDTH - 220, GAME_HEIGHT - 140, 140, 60);
      g.fillRect(GAME_WIDTH - 160, 90, 60, 160);
      g.fillStyle(0x152030, 1);
      g.fillRect(200, 40, 16, 160);
      g.fillRect(200, 40, 90, 12);
      g.fillStyle(0xe8b84a, 0.12);
      g.fillRect(210, 55, 8, 8);
      g.fillRect(230, 55, 8, 8);
    }
  }
}
