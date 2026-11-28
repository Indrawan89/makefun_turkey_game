// The game's rules and state, with no drawing and no browser in it: the turkey's
// run, the farmer chasing behind it, the farmyard, barn, kitchen and woods stages,
// obstacles, pickups, hiding, dashing, score, lives and the escape. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns.

import {
  ESCAPE_M, FARMER, FIELD, LIVES, PLAYER, PX_PER_M, RUN, SCORE, SPAWN, STAGES, STEP,
} from './config.js';

export const KIND_FENCE = 0;
export const KIND_BALE = 1;
export const KIND_PUMPKIN = 2;
export const KIND_MUD = 3;
export const KIND_PITCHFORK = 4;
export const KIND_OVEN = 5;
export const KIND_HAYSTACK = 6;
export const KIND_KNIFE = 7;
export const KIND_CORN = 8;
export const KIND_FEATHER = 9;
export const KIND_PIE = 10;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_SMASH = 16;
export const EVENT_SPOTTED = 32;
export const EVENT_HIDE = 64;
export const EVENT_FEATHER = 128;

const POOL_SIZE = 72;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function playerBox(player) {
  return { x: player.x, y: player.y - player.height, width: player.width, height: player.height };
}

export function createWorld(random) {
  const player = {
    x: PLAYER.x, y: FIELD.groundY, vy: 0, width: PLAYER.width, height: PLAYER.height,
    onGround: true, invulnerable: 0, dashTimer: 0, dashCooldown: 0,
    hideTimer: 0, hidden: false, jumps: 0,
  };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({
      active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0,
      speed: 0, vy: 0, phase: 0, flameOn: false, counted: false,
    });
  }
  const state = {
    player, items, score: 0, lives: LIVES, distanceM: 0, stage: 0,
    gap: FARMER.startGap, speed: RUN.baseSpeed, elapsed: 0,
    obstacleTimer: 0, cornTimer: 0, knifeTimer: 0, farmerThrow: 0, farmerSearching: false,
    mudSlow: false, escaped: false, over: false, best: 0,
  };

  function stageOf(distanceM) {
    for (let index = 0; index < STAGES.length; index += 1) {
      if (distanceM < STAGES[index].until) return index;
    }
    return STAGES.length - 1;
  }

  function reset() {
    player.x = PLAYER.x;
    player.y = FIELD.groundY;
    player.vy = 0;
    player.onGround = true;
    player.invulnerable = 0;
    player.dashTimer = 0;
    player.dashCooldown = 0;
    player.hideTimer = 0;
    player.hidden = false;
    player.jumps = 0;
    for (const item of items) item.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.distanceM = 0;
    state.stage = 0;
    state.gap = FARMER.startGap;
    state.speed = RUN.baseSpeed;
    state.elapsed = 0;
    state.obstacleTimer = 0.9;
    state.cornTimer = 0.7;
    state.knifeTimer = SPAWN.knifeInterval;
    state.farmerThrow = 0;
    state.farmerSearching = false;
    state.mudSlow = false;
    state.escaped = false;
    state.over = false;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function spawnObstacle() {
    const item = freeItem();
    if (item === null) return;
    const stage = state.stage;
    const roll = random();
    item.active = true;
    item.phase = random() * 2;
    item.flameOn = false;
    item.counted = false;
    item.vy = 0;
    item.x = FIELD.width + 40;
    if (stage === 0) {
      if (roll < 0.34) { item.kind = KIND_FENCE; item.width = 44; item.height = 58; }
      else if (roll < 0.62) { item.kind = KIND_BALE; item.width = 64; item.height = 62; }
      else if (roll < 0.84) { item.kind = KIND_PUMPKIN; item.width = 56; item.height = 52; item.speed = 90; }
      else { item.kind = KIND_MUD; item.width = 130; item.height = 14; }
    } else if (stage === 1) {
      if (roll < 0.26) { item.kind = KIND_PITCHFORK; item.width = 34; item.height = 74; }
      else if (roll < 0.5) { item.kind = KIND_BALE; item.width = 64; item.height = 62; }
      else if (roll < 0.68) { item.kind = KIND_HAYSTACK; item.width = 96; item.height = 84; }
      else if (roll < 0.86) { item.kind = KIND_PUMPKIN; item.width = 56; item.height = 52; item.speed = 110; }
      else { item.kind = KIND_FENCE; item.width = 44; item.height = 58; }
    } else if (stage === 2) {
      if (roll < 0.4) { item.kind = KIND_OVEN; item.width = 100; item.height = 100; }
      else if (roll < 0.62) { item.kind = KIND_PITCHFORK; item.width = 34; item.height = 74; }
      else if (roll < 0.8) { item.kind = KIND_BALE; item.width = 64; item.height = 62; }
      else { item.kind = KIND_MUD; item.width = 130; item.height = 14; }
    } else {
      if (roll < 0.5) { item.kind = KIND_FENCE; item.width = 44; item.height = 58; }
      else if (roll < 0.8) { item.kind = KIND_BALE; item.width = 64; item.height = 62; }
      else { item.kind = KIND_PUMPKIN; item.width = 56; item.height = 52; item.speed = 130; }
    }
    item.y = FIELD.groundY - item.height;
  }

  function spawnPickup() {
    const item = freeItem();
    if (item === null) return;
    const roll = random();
    item.active = true;
    item.vy = 0;
    item.phase = 0;
    item.flameOn = false;
    item.counted = false;
    item.x = FIELD.width + 40;
    if (roll < 0.78) {
      item.kind = KIND_CORN;
      item.width = 34; item.height = 34;
      // Corn bobs low (easy) or high (needs a jump) — a small choice every time.
      item.y = random() < 0.55 ? FIELD.groundY - 44 : FIELD.groundY - 190;
    } else if (roll < 0.92) {
      item.kind = KIND_FEATHER;
      item.width = 30; item.height = 30;
      item.y = FIELD.groundY - 200;
    } else {
      item.kind = KIND_PIE;
      item.width = 36; item.height = 30;
      item.y = FIELD.groundY - 44;
    }
  }

  function throwKnife() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_KNIFE;
    item.counted = false;
    item.width = 56;
    item.height = 16;
    // The farmer hurls it from behind the turkey, low over the ground: a jump
    // clears it, a dash smashes it, and it never arcs up into a jumping turkey.
    item.x = Math.max(20, player.x - state.gap);
    item.y = FIELD.groundY - 100;
    item.vy = -60;
    item.speed = 0;
    state.farmerThrow = 0.45;
  }

  function obstacleInterval() {
    return Math.max(
      SPAWN.minInterval,
      SPAWN.interval - SPAWN.intervalPerStage * state.stage,
    );
  }

  function knifeInterval() {
    return Math.max(
      SPAWN.minKnifeInterval,
      SPAWN.knifeInterval - SPAWN.knifeIntervalPerStage * (state.stage - 1),
    );
  }

  function nearbyHaystack() {
    for (const item of items) {
      if (item.active && item.kind === KIND_HAYSTACK
        && Math.abs(item.x + item.width / 2 - (player.x + player.width / 2)) < 110) return item;
    }
    return null;
  }

  /**
   * One fixed step. `input` carries { jump, dash, hide } one-shot flags for this
   * step. With `harmless` set (the title screen's backdrop) things move but nothing
   * scores, nothing hurts the turkey and the farmer never catches it.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.stage = stageOf(state.distanceM);

    // --- Player actions -------------------------------------------------
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.dashTimer > 0) player.dashTimer -= dt;
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (state.farmerThrow > 0) state.farmerThrow = Math.max(0, state.farmerThrow - dt);

    if (player.hidden) {
      player.hideTimer -= dt;
      if (player.hideTimer <= 0) {
        player.hidden = false;
        state.farmerSearching = false;
      }
    } else if (input.hide && player.onGround && nearbyHaystack()) {
      player.hidden = true;
      player.hideTimer = RUN.hideSeconds;
      state.farmerSearching = true;
      events |= EVENT_HIDE;
    }

    // A double jump: the turkey can flap once more in the air, which is what
    // clears an oven's flame jet and saves a mistimed first jump.
    if (input.jump && !player.hidden && (player.onGround || player.jumps < 2)) {
      player.vy = -PLAYER.jumpSpeed;
      player.onGround = false;
      player.jumps += 1;
    }
    if (input.dash && player.dashCooldown <= 0 && !player.hidden) {
      player.dashTimer = RUN.dashSeconds;
      player.dashCooldown = RUN.dashCooldown;
    }

    // --- Scroll, distance, score, the farmer ---------------------------
    const dashing = player.dashTimer > 0;
    let speed = RUN.baseSpeed + RUN.speedPerStage * state.stage;
    if (dashing) speed *= RUN.dashMultiplier;
    if (state.mudSlow) speed *= 0.55;
    if (player.hidden) speed = 0;
    state.speed = speed;

    const wasFar = state.gap > 170;
    if (!harmless && !player.hidden) {
      state.gap -= FARMER.gainRate * dt;
      if (dashing) state.gap += FARMER.dashGain * 4 * dt;
      if (state.mudSlow) state.gap -= FARMER.mudLoss * dt;
    }
    if (!harmless && wasFar && state.gap <= 170) events |= EVENT_SPOTTED;

    if (!harmless) {
      const metres = (speed * dt) / PX_PER_M;
      state.distanceM += metres;
      state.score += metres * SCORE.metre;
    }

    // --- Player physics --------------------------------------------------
    player.vy += PLAYER.gravity * dt;
    player.y += player.vy * dt;
    if (player.y >= FIELD.groundY) {
      player.y = FIELD.groundY;
      player.vy = 0;
      player.onGround = true;
      player.jumps = 0;
    } else if (player.y < FIELD.groundY) {
      player.onGround = false;
    }

    // --- Spawning --------------------------------------------------------
    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      spawnObstacle();
      state.obstacleTimer += obstacleInterval() + random() * 0.35;
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnPickup();
      state.cornTimer += SPAWN.cornInterval + random() * 0.9;
    }
    if (state.stage >= 1 && !harmless) {
      state.knifeTimer -= dt;
      if (state.knifeTimer <= 0) {
        throwKnife();
        state.knifeTimer += knifeInterval() + random() * 0.6;
      }
    }

    // --- Items -----------------------------------------------------------
    const box = playerBox(player);
    state.mudSlow = false;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_KNIFE) {
        // A thrown knife flies across the screen, right past the turkey.
        item.x += 520 * dt;
        item.vy += 900 * dt;
        item.y += item.vy * dt;
        if (item.y > FIELD.groundY - item.height) item.y = FIELD.groundY - item.height;
        if (!item.counted && item.x > box.x + box.width) {
          item.counted = true;
          if (!harmless) state.score += SCORE.dodgeKnife;
        }
      } else if (item.kind === KIND_PUMPKIN) {
        item.x -= (speed + item.speed) * dt;
      } else {
        item.x -= speed * dt;
      }
      if (item.kind === KIND_OVEN) {
        item.phase += dt;
        item.flameOn = (item.phase % 2.0) < 0.9;
      }
      if (item.kind === KIND_OVEN && item.flameOn && !harmless && !player.hidden
        && player.invulnerable === 0) {
        // The oven's flame jet reaches above the oven: jumping over it while the
        // jet is on still burns. Checked apart from the body, which the turkey
        // clears by jumping over it.
        const flame = { x: item.x + 8, y: item.y - 78, width: item.width - 16, height: 78 };
        if (overlaps(flame, box)) {
          state.lives -= 1;
          player.invulnerable = PLAYER.invulnerable;
          state.gap -= FARMER.hitLoss;
          events |= EVENT_HIT;
        }
      }
      if (item.x + item.width < -60) {
        item.active = false;
        continue;
      }
      if (harmless || player.hidden) continue;
      if (!overlaps(item, box)) {
        // Standing in mud still slows the turkey even without a "hit".
        if (item.kind === KIND_MUD && box.x + box.width > item.x && box.x < item.x + item.width
          && player.onGround) state.mudSlow = true;
        continue;
      }
      if (item.kind === KIND_CORN) {
        item.active = false;
        state.score += SCORE.corn;
        state.gap = Math.min(420, state.gap + FARMER.cornGain);
        events |= EVENT_CORN;
      } else if (item.kind === KIND_FEATHER) {
        item.active = false;
        state.score += SCORE.feather;
        state.gap = Math.min(420, state.gap + FARMER.featherGain);
        events |= EVENT_FEATHER;
      } else if (item.kind === KIND_PIE) {
        item.active = false;
        state.score += SCORE.pie;
        state.lives = Math.min(LIVES, state.lives + 1);
        events |= EVENT_CORN;
      } else if (item.kind === KIND_HAYSTACK) {
        // A haystack is shelter, never a hazard.
        continue;
      } else if (item.kind === KIND_MUD) {
        state.mudSlow = true;
        continue;
      } else if (item.kind === KIND_OVEN && item.flameOn) {
        // The flame already had its own check above; the body still hurts.
        if (dashing) {
          item.active = false;
          state.score += SCORE.dashSmash;
          events |= EVENT_SMASH;
        } else if (player.invulnerable === 0) {
          state.lives -= 1;
          player.invulnerable = PLAYER.invulnerable;
          state.gap -= FARMER.hitLoss;
          events |= EVENT_HIT;
        }
        continue;
      } else if (dashing) {
        // A dash smashes straight through a hazard (not an oven's flame).
        item.active = false;
        state.score += SCORE.dashSmash;
        events |= EVENT_SMASH;
      } else if (player.invulnerable === 0) {
        if (item.kind !== KIND_OVEN) item.active = false;
        state.lives -= 1;
        player.invulnerable = PLAYER.invulnerable;
        state.gap -= FARMER.hitLoss;
        events |= EVENT_HIT;
      }
    }

    // --- Endings ---------------------------------------------------------
    if (!harmless) {
      if (state.lives <= 0 || state.gap <= FARMER.catchGap) {
        state.over = true;
        events |= EVENT_OVER;
      } else if (state.distanceM >= ESCAPE_M) {
        state.escaped = true;
        state.score += 500;
        events |= EVENT_ESCAPED;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, stageOf };
}
