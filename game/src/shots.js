// The screenshot scenes behind ?shot=title|play|kitchen|escaped. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (jump the next hazard, dash through a knife, hide when a volley
// comes, chase the lowest corn when that is safe), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { FIELD, PLAYER, STEP } from './config.js';
import {
  EVENT_ESCAPED, EVENT_OVER, KIND_BALE, KIND_CORN, KIND_FEATHER, KIND_FENCE,
  KIND_HAYSTACK, KIND_KNIFE, KIND_MUD, KIND_OVEN, KIND_PIE, KIND_PITCHFORK,
  KIND_PUMPKIN,
} from './world.js';
import {
  SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 24;
const KITCHEN_SECONDS = 10;
const ESCAPED_LIMIT_SECONDS = 300;
const SAMPLE = 1 / 30;

/** Jumpable hazards the autopilot must clear by jumping. */
const JUMPABLE = new Set([
  KIND_FENCE, KIND_BALE, KIND_PUMPKIN, KIND_PITCHFORK, KIND_OVEN, KIND_MUD,
]);

function nearestHazard(state, ahead) {
  const player = state.player;
  const front = player.x + player.width;
  let best = null;
  for (const item of state.items) {
    if (!item.active || !JUMPABLE.has(item.kind)) continue;
    // Still a hazard while any of it is under the turkey, not just while its
    // leading edge is ahead: the second jump has to see it on the way down.
    if (item.x + item.width < player.x || item.x > front + ahead) continue;
    if (best === null || item.x < best.x) best = item;
  }
  return best;
}

/** Seconds until the hazard's leading edge reaches the turkey. */
function timeToHazard(state, hazard) {
  const player = state.player;
  const front = player.x + player.width;
  const approach = state.speed + (hazard.kind === KIND_PUMPKIN ? hazard.speed : 0);
  return (hazard.x - front) / approach;
}

/** Feet above the ground, in pixels. */
function heightAboveGround(player) {
  return FIELD.groundY - player.y;
}

function nearestKnife(state) {
  const player = state.player;
  let best = null;
  for (const item of state.items) {
    if (!item.active || item.kind !== KIND_KNIFE) continue;
    // A threat while it is closing in from behind, until it has passed.
    if (item.x + item.width < player.x - 300 || item.x > player.x + player.width) continue;
    if (best === null || item.x > best.x) best = item;
  }
  return best;
}

function lowestPickup(state) {
  const player = state.player;
  let best = null;
  for (const item of state.items) {
    if (!item.active) continue;
    if (item.kind !== KIND_CORN && item.kind !== KIND_FEATHER && item.kind !== KIND_PIE) continue;
    if (item.x < player.x || item.x > player.x + 500) continue;
    if (best === null || item.y > best.y) best = item;
  }
  return best;
}

function nearbyHaystack(state) {
  const player = state.player;
  for (const item of state.items) {
    if (item.active && item.kind === KIND_HAYSTACK
      && Math.abs(item.x + item.width / 2 - (player.x + player.width / 2)) < 110) return item;
  }
  return null;
}

/**
 * One autopilot decision: jump the hazard ahead, dash through a close knife,
 * hide when knives are coming and a haystack is near, else run on.
 */
export function autopilot(state) {
  const player = state.player;
  if (player.hidden) return { jump: false, dash: false, hide: false };
  const speed = state.speed;
  const jumpLead = Math.max(200, speed * 0.62);
  const hazard = nearestHazard(state, jumpLead);
  const knife = nearestKnife(state);
  const haystack = nearbyHaystack(state);

  // A thrown knife flies low: jump it when on the ground, dash through it
  // when airborne, hide when a haystack is near and the dash is cooling down.
  if (knife && knife.x + knife.width > player.x - 60) {
    if (haystack && player.dashCooldown > 0 && player.onGround) return { jump: false, dash: false, hide: true };
    if (player.onGround) return { jump: true, dash: false, hide: false };
    if (player.dashCooldown <= 0) return { jump: false, dash: true, hide: false };
    return { jump: false, dash: false, hide: false };
  }
  if (hazard) {
    const arrival = timeToHazard(state, hazard);
    // No jump left and a hazard right on the turkey: dash straight through it.
    const blocked = !player.onGround && player.jumps >= 2;
    if (blocked && arrival <= 0.2 && player.dashCooldown <= 0) {
      return { jump: false, dash: true, hide: false };
    }
    if (hazard.kind === KIND_OVEN) {
      // Only jump the oven while its flame jet is off (or about to go off);
      // a double jump clears the jet itself when the timing is tight, and a
      // dash smashes the oven when there is no time to wait.
      const flameOff = !hazard.flameOn || (hazard.phase % 2.0) > 1.6;
      if (!flameOff && arrival > 0.15) {
        if (arrival <= 0.35 && player.dashCooldown <= 0) return { jump: false, dash: true, hide: false };
        return { jump: false, dash: false, hide: false };
      }
    }
    if (player.onGround) {
      // Jump late, so the turkey is near its apex while the hazard passes
      // under it: an early jump lands the turkey right on the hazard.
      return { jump: arrival <= 0.25, dash: false, hide: false };
    }
    // Airborne with the second jump left: spend it only when the turkey is
    // falling and about to land on the hazard.
    const close = hazard.x < player.x + player.width + 80
      && hazard.x + hazard.width > player.x - 20;
    return {
      jump: player.jumps < 2 && player.vy > 0 && close
        && heightAboveGround(player) < hazard.height + 45,
      dash: false, hide: false,
    };
  }
  // Never jump for corn while a hazard is anywhere just ahead: the landing matters.
  const hazardNear = nearestHazard(state, 420);
  const pickup = lowestPickup(state);
  if (pickup && pickup.y < FIELD.groundY - 120 && player.onGround
    && pickup.x - (player.x + player.width) < jumpLead && !hazardNear) {
    return { jump: true, dash: false, hide: false }; // jump up to grab high corn.
  }
  return { jump: false, dash: false, hide: false };
}

/**
 * Set `world` to the named scene (title, play, kitchen or escaped; any other name
 * is title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'kitchen' && name !== 'escaped') {
    for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) {
      world.step(STEP, { jump: false, dash: false, hide: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'kitchen') {
    // Start the run already in the kitchen, so the shot shows the ovens.
    state.distanceM = 920;
    state.stage = world.stageOf(920);
    for (let index = 0; index < KITCHEN_SECONDS / STEP; index += 1) {
      if (world.step(STEP, autopilot(state), false) & (EVENT_OVER | EVENT_ESCAPED)) break;
    }
    const over = state.lives === 0 || state.gap <= 46;
    return { screen: over ? SCREEN_CAUGHT : SCREEN_PLAY, best: Math.floor(state.score) };
  }
  if (name === 'escaped') {
    // Start the final sprint so the shot shows the ESCAPED end screen.
    state.distanceM = 1440;
    state.stage = world.stageOf(1440);
    state.gap = 300;
    for (let index = 0; index < ESCAPED_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, autopilot(state), false) & (EVENT_OVER | EVENT_ESCAPED)) break;
    }
    return {
      screen: state.escaped ? SCREEN_ESCAPED : SCREEN_CAUGHT,
      best: Math.floor(state.score),
    };
  }
  for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
    if (world.step(STEP, autopilot(state), false) & (EVENT_OVER | EVENT_ESCAPED)) break;
  }
  const over = state.lives === 0 || state.gap <= 46;
  return { screen: over ? SCREEN_CAUGHT : SCREEN_PLAY, best: Math.floor(state.score) };
}
