// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. Every character and
// prop is drawn from flat shapes — an original autumn farm, barn, kitchen and
// woods — with canvas text for the HUD and the panels.

import { ESCAPE_M, FIELD, FONT, LIVES, PALETTE, PX_PER_M, STAGES } from './config.js';
import {
  KIND_BALE, KIND_CORN, KIND_FEATHER, KIND_FENCE, KIND_HAYSTACK, KIND_KNIFE,
  KIND_MUD, KIND_OVEN, KIND_PIE, KIND_PITCHFORK, KIND_PUMPKIN,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CAUGHT = 'caught';
export const SCREEN_ESCAPED = 'escaped';

const PANEL = { width: 660, top: 120, line: 36, bottom: 76 };
const HEART_SIZE = 22;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const distanceLabel = cachedLabel('DISTANCE ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const stageLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  window.addEventListener('resize', resize);
  resize();

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', weight = '700') {
    if (!fonts.has(size + weight)) fonts.set(size + weight, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(size + weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function ellipse(x, y, rx, ry, color, rotation = 0) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
    context.fill();
  }

  function rect(x, y, width, height, color) {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  }

  // --- The turkey ---------------------------------------------------------
  function drawTurkey(player, time, hidden) {
    const x = player.x + player.width / 2;
    const feetY = player.y;
    const runPhase = player.onGround ? time * 14 : 0;
    const legSwing = player.onGround ? Math.sin(runPhase) * 10 : 8;
    const bob = player.onGround ? Math.abs(Math.sin(runPhase)) * 3 : 0;
    const bodyY = feetY - 34 - bob;
    const flash = player.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;

    if (hidden) return; // tucked inside the haystack: only a tail feather shows.
    context.save();
    if (flash) context.globalAlpha = 0.45;

    // Tail fan: five autumn feathers fanned behind the body.
    for (let i = 0; i < 5; i += 1) {
      const angle = -Math.PI / 2 + (i - 2) * 0.42;
      const tx = x - 26 + Math.cos(angle) * 34;
      const ty = bodyY - 6 + Math.sin(angle) * 34;
      context.strokeStyle = PALETTE.turkeyTail[i % PALETTE.turkeyTail.length];
      context.lineWidth = 11;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(x - 22, bodyY - 4);
      context.lineTo(tx, ty);
      context.stroke();
    }
    // Legs, scissoring as it runs.
    context.strokeStyle = '#e8a33c';
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x - 6, bodyY + 22);
    context.lineTo(x - 6 + legSwing, feetY);
    context.moveTo(x + 8, bodyY + 22);
    context.lineTo(x + 8 - legSwing, feetY);
    context.stroke();
    // Body.
    ellipse(x, bodyY, 30, 26, PALETTE.turkeyBody);
    ellipse(x - 4, bodyY + 8, 22, 16, '#a06a42');
    // Wing.
    ellipse(x - 2, bodyY + 2, 16, 11, '#6e3f22', -0.4);
    // Head and neck.
    ellipse(x + 22, bodyY - 26, 7, 16, PALETTE.turkeyBody, 0.25);
    circle(x + 26, bodyY - 40, 13, PALETTE.turkeyHead);
    // Beak and wattle.
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(x + 36, bodyY - 42);
    context.lineTo(x + 50, bodyY - 37);
    context.lineTo(x + 36, bodyY - 33);
    context.closePath();
    context.fill();
    ellipse(x + 33, bodyY - 30, 4, 8, PALETTE.wattle, 0.2);
    // Eye, wide with panic.
    circle(x + 29, bodyY - 44, 3.4, '#1c1410');
    circle(x + 30, bodyY - 45, 1.2, '#ffffff');
    context.restore();
  }

  // --- The farmer ---------------------------------------------------------
  function drawFarmer(state, time) {
    const player = state.player;
    const x = player.x - state.gap + 30;
    if (x < -90) return; // still out of sight, somewhere back down the lane.
    const feetY = FIELD.groundY;
    const runPhase = time * 12;
    const legSwing = Math.sin(runPhase) * 12;
    const bodyY = feetY - 52;
    const throwing = state.farmerThrow > 0;
    const searching = state.farmerSearching;

    context.save();
    // Legs in overalls.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 9;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x - 8, bodyY + 26);
    context.lineTo(x - 8 + legSwing, feetY);
    context.moveTo(x + 8, bodyY + 26);
    context.lineTo(x + 8 - legSwing, feetY);
    context.stroke();
    // Torso: checked shirt and overalls.
    rect(x - 18, bodyY - 8, 36, 34, PALETTE.farmerShirt);
    rect(x - 16, bodyY + 6, 32, 22, PALETTE.farmerOveralls);
    rect(x - 14, bodyY - 8, 6, 18, PALETTE.farmerOveralls);
    rect(x + 8, bodyY - 8, 6, 18, PALETTE.farmerOveralls);
    // Arms: one raised with a knife when throwing, else pumping.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 8;
    context.beginPath();
    if (throwing) {
      context.moveTo(x + 16, bodyY + 2);
      context.lineTo(x + 44, bodyY - 34);
    } else {
      context.moveTo(x + 16, bodyY + 2);
      context.lineTo(x + 30, bodyY + 14 + Math.sin(runPhase) * 6);
    }
    context.moveTo(x - 16, bodyY + 2);
    context.lineTo(x - 30, bodyY + 14 - Math.sin(runPhase) * 6);
    context.stroke();
    if (throwing) drawSmallKnife(x + 44, bodyY - 40, -0.6);
    // Head: red-faced, moustached, straw hat.
    circle(x, bodyY - 22, 15, PALETTE.farmerSkin);
    ellipse(x - 4, bodyY - 12, 10, 4, '#8a5a30');
    ellipse(x + 12, bodyY - 34, 20, 6, PALETTE.farmerHat, -0.08);
    rect(x - 12, bodyY - 52, 24, 16, PALETTE.farmerHat);
    // Angry brows and eyes.
    context.strokeStyle = '#1c1410';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(x - 9, bodyY - 28);
    context.lineTo(x - 2, bodyY - 25);
    context.moveTo(x + 9, bodyY - 28);
    context.lineTo(x + 2, bodyY - 25);
    context.stroke();
    circle(x - 5, bodyY - 22, 1.8, '#1c1410');
    circle(x + 5, bodyY - 22, 1.8, '#1c1410');
    context.restore();

    // "!" when he is closing in, "?" while he searches the haystacks.
    if (searching) {
      text('?', x, bodyY - 66, 34, '#fff7e8', 'center');
    } else if (state.gap < 170) {
      text('!', x, bodyY - 66, 34, PALETTE.danger, 'center');
    }
  }

  function drawSmallKnife(x, y, rotation) {
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    rect(-4, -16, 8, 16, PALETTE.knifeHandle);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-6, 0);
    context.lineTo(6, 0);
    context.lineTo(0, 22);
    context.closePath();
    context.fill();
    context.restore();
  }

  // --- Props ---------------------------------------------------------------
  function drawFence(item) {
    context.strokeStyle = '#8a5a30';
    context.lineWidth = 6;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(item.x + 4, item.y + 8);
    context.lineTo(item.x + item.width - 4, item.y + 8);
    context.moveTo(item.x + 4, item.y + 30);
    context.lineTo(item.x + item.width - 4, item.y + 30);
    context.stroke();
    rect(item.x + 6, item.y, 7, item.height, '#a9713a');
    rect(item.x + item.width - 13, item.y, 7, item.height, '#a9713a');
  }

  function drawBale(item) {
    ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2, '#d9a94f');
    context.strokeStyle = '#b8892f';
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2 - 8, item.height / 2 - 8, 0, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 4, item.height / 4, 0, 0, Math.PI * 2);
    context.stroke();
  }

  function drawPumpkin(item, time) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    ellipse(cx, cy, item.width / 2, item.height / 2 - 2, PALETTE.pumpkin);
    context.strokeStyle = '#c85a10';
    context.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.ellipse(cx, cy, Math.abs(i) * 12 + 6, item.height / 2 - 4, 0, 0, Math.PI * 2);
      context.stroke();
    }
    rect(cx - 3, item.y - 6, 7, 10, '#3d5a34');
    // A grinning face, rolling along.
    circle(cx - 10, cy - 6, 3, '#2b1a12');
    circle(cx + 10, cy - 6, 3, '#2b1a12');
    context.strokeStyle = '#2b1a12';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy + 4, 12, 0.15 * Math.PI, 0.85 * Math.PI);
    context.stroke();
    void time;
  }

  function drawMud(item) {
    ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2 + 4, '#5d3a1e');
    ellipse(item.x + item.width / 2 - 20, item.y + item.height / 2, 18, 5, '#7a4f2a');
    ellipse(item.x + item.width / 2 + 26, item.y + item.height / 2, 14, 4, '#7a4f2a');
  }

  function drawPitchfork(item) {
    context.strokeStyle = '#8a8f98';
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(item.x + item.width / 2, item.y + 18);
    context.lineTo(item.x + item.width / 2, item.y + item.height);
    context.stroke();
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.moveTo(item.x + item.width / 2 + i * 11, item.y + 18);
      context.lineTo(item.x + item.width / 2 + i * 11, item.y);
      context.stroke();
    }
    rect(item.x + item.width / 2 - 3, item.y + item.height - 16, 6, 16, '#6b4423');
  }

  function drawOven(item, time) {
    // A big kitchen oven, door glowing, with a flame jet on top when it is on.
    rect(item.x, item.y, item.width, item.height, PALETTE.ovenBody);
    rect(item.x + 6, item.y + 6, item.width - 12, 22, '#3a3f4b');
    rect(item.x + 14, item.y + 36, item.width - 28, item.height - 48, PALETTE.ovenDoor);
    ellipse(item.x + item.width / 2, item.y + 64, 26, 18, '#ff9933');
    ellipse(item.x + item.width / 2, item.y + 64, 14, 9, '#ffdd55');
    context.strokeStyle = '#dfe5ec';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(item.x + 18, item.y + 16);
    context.lineTo(item.x + item.width - 18, item.y + 16);
    context.stroke();
    if (item.flameOn) {
      const flicker = Math.sin(time * 28) * 6;
      for (let i = 0; i < 3; i += 1) {
        const fx = item.x + 22 + i * 34;
        context.fillStyle = PALETTE.flame[i % 3];
        context.beginPath();
        context.moveTo(fx - 12, item.y);
        context.quadraticCurveTo(fx - 4, item.y - 52 - flicker, fx, item.y - 78 - flicker);
        context.quadraticCurveTo(fx + 4, item.y - 52 - flicker, fx + 12, item.y);
        context.closePath();
        context.fill();
      }
    }
  }

  function drawHaystack(item) {
    // A golden haystack: shelter the turkey can hide in (press DOWN beside it).
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.moveTo(item.x, item.y + item.height);
    context.quadraticCurveTo(item.x + item.width / 2, item.y - 26, item.x + item.width, item.y + item.height);
    context.closePath();
    context.fill();
    context.strokeStyle = '#c9a13a';
    context.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const hx = item.x + 14 + i * 16;
      context.beginPath();
      context.moveTo(hx, item.y + item.height - 8);
      context.lineTo(hx + 6, item.y + 22);
      context.stroke();
    }
  }

  function drawKnife(item) {
    context.save();
    context.translate(item.x + item.width / 2, item.y + item.height / 2);
    context.rotate(0.5);
    rect(-item.width / 2, -5, 20, 10, PALETTE.knifeHandle);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-item.width / 2 + 20, -7);
    context.lineTo(item.width / 2, 0);
    context.lineTo(-item.width / 2 + 20, 7);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawCorn(item, time) {
    const bob = Math.sin(time * 5 + item.x * 0.01) * 3;
    ellipse(item.x + 17, item.y + 17 + bob, 13, 17, PALETTE.corn);
    context.strokeStyle = '#c9a13a';
    context.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.moveTo(item.x + 17 + i * 7, item.y + 4 + bob);
      context.lineTo(item.x + 17 + i * 7, item.y + 30 + bob);
      context.stroke();
    }
    ellipse(item.x + 17, item.y + 34 + bob, 10, 5, '#7a9a4d');
  }

  function drawFeather(item, time) {
    const bob = Math.sin(time * 6 + item.x * 0.01) * 4;
    context.save();
    context.translate(item.x + 15, item.y + 15 + bob);
    context.rotate(Math.sin(time * 3) * 0.3);
    ellipse(0, 0, 7, 16, PALETTE.gold);
    ellipse(0, -4, 4, 10, '#fff3c4');
    context.strokeStyle = '#c9a13a';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, -14);
    context.lineTo(0, 18);
    context.stroke();
    context.restore();
  }

  function drawPie(item, time) {
    const bob = Math.sin(time * 5 + item.x * 0.01) * 3;
    context.fillStyle = '#e8a33c';
    context.beginPath();
    context.moveTo(item.x + 2, item.y + 22 + bob);
    context.lineTo(item.x + 18, item.y + 2 + bob);
    context.lineTo(item.x + 34, item.y + 22 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = '#c96a2e';
    context.beginPath();
    context.moveTo(item.x + 2, item.y + 22 + bob);
    context.lineTo(item.x + 34, item.y + 22 + bob);
    context.lineTo(item.x + 34, item.y + 28 + bob);
    context.lineTo(item.x + 2, item.y + 28 + bob);
    context.closePath();
    context.fill();
  }

  function drawItem(item, time) {
    switch (item.kind) {
      case KIND_FENCE: drawFence(item); break;
      case KIND_BALE: drawBale(item); break;
      case KIND_PUMPKIN: drawPumpkin(item, time); break;
      case KIND_MUD: drawMud(item); break;
      case KIND_PITCHFORK: drawPitchfork(item); break;
      case KIND_OVEN: drawOven(item, time); break;
      case KIND_HAYSTACK: drawHaystack(item); break;
      case KIND_KNIFE: drawKnife(item); break;
      case KIND_CORN: drawCorn(item, time); break;
      case KIND_FEATHER: drawFeather(item, time); break;
      case KIND_PIE: drawPie(item, time); break;
      default: break;
    }
  }

  // --- Scenery -------------------------------------------------------------
  function drawSky(stage, time) {
    const gradients = [
      PALETTE.skyFarm, PALETTE.skyBarn, PALETTE.skyKitchen, PALETTE.skyWoods,
    ];
    const [top, bottom] = gradients[stage];
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    if (stage === 0) {
      circle(1120, 190, 52, '#fff3c4');
      circle(1120, 190, 40, '#ffdf6b');
      for (let i = 0; i < 3; i += 1) {
        const cx = ((time * 12 + i * 430) % 1500) - 100;
        ellipse(cx, 90 + i * 46, 58, 18, 'rgba(255, 247, 232, 0.85)');
        ellipse(cx + 34, 96 + i * 46, 40, 14, 'rgba(255, 247, 232, 0.85)');
      }
      // Distant barn and hills.
      ellipse(240, FIELD.groundY, 320, 90, PALETTE.hillFarm);
      ellipse(980, FIELD.groundY, 380, 110, PALETTE.hillFarm);
      rect(120, FIELD.groundY - 150, 150, 150, '#8a3b22');
      context.fillStyle = '#6e2c18';
      context.beginPath();
      context.moveTo(104, FIELD.groundY - 150);
      context.lineTo(195, FIELD.groundY - 205);
      context.lineTo(286, FIELD.groundY - 150);
      context.closePath();
      context.fill();
      rect(168, FIELD.groundY - 78, 54, 78, '#5d2413');
    } else if (stage === 1) {
      // Barn interior: timber beams and a hayloft window.
      rect(0, 0, FIELD.width, 26, '#4a2c17');
      for (let i = 0; i < 6; i += 1) rect(90 + i * 220, 0, 22, FIELD.groundY, 'rgba(74, 44, 23, 0.55)');
      ellipse(640, 150, 90, 70, '#f7d774');
      ellipse(640, 150, 70, 52, '#fff3c4');
      rect(560, 110, 160, 8, '#4a2c17');
      rect(560, 182, 160, 8, '#4a2c17');
      rect(636, 84, 8, 106, '#4a2c17');
    } else if (stage === 2) {
      // Kitchen: checkered tiles, hanging pots, a window over the sink.
      for (let y = 0; y < 5; y += 1) {
        for (let x = 0; x < 11; x += 1) {
          if ((x + y) % 2 === 0) rect(x * 120, y * 110, 120, 110, 'rgba(255, 255, 255, 0.25)');
        }
      }
      rect(980, 130, 200, 150, '#bcd8e8');
      rect(980, 130, 200, 150, 'rgba(255,255,255,0.25)');
      rect(970, 120, 220, 12, '#8a5a30');
      for (let i = 0; i < 3; i += 1) {
        circle(180 + i * 130, 195, 34, '#3a3f4b');
        rect(176 + i * 130, 152, 8, 30, '#3a3f4b');
      }
      rect(0, 300, FIELD.width, 10, '#8a5a30');
    } else {
      // Woods at dusk: pine silhouettes and fireflies.
      for (let i = 0; i < 9; i += 1) {
        const tx = 40 + i * 150;
        context.fillStyle = i % 2 ? '#1d4028' : '#244d30';
        context.beginPath();
        context.moveTo(tx - 55, FIELD.groundY);
        context.lineTo(tx, FIELD.groundY - 260 - (i % 3) * 40);
        context.lineTo(tx + 55, FIELD.groundY);
        context.closePath();
        context.fill();
      }
      for (let i = 0; i < 12; i += 1) {
        const fx = (i * 137 + 60) % FIELD.width;
        const fy = 420 + ((i * 89) % 180);
        const glow = 0.4 + 0.4 * Math.sin(time * 3 + i);
        circle(fx, fy, 3, `rgba(255, 221, 85, ${glow})`);
      }
      circle(1130, 210, 44, '#f4ede1');
      circle(1118, 202, 10, '#d8cdb8');
      circle(1142, 222, 7, '#d8cdb8');
    }
  }

  function drawGround(stage, time) {
    const groundColors = [
      PALETTE.groundFarm, PALETTE.groundBarn, PALETTE.groundKitchen, PALETTE.groundWoods,
    ];
    rect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY, groundColors[stage]);
    if (stage === 0) {
      rect(0, FIELD.groundY, FIELD.width, 10, PALETTE.grassFarm);
      for (let i = 0; i < 24; i += 1) {
        const gx = ((i * 173 + Math.floor(time * 0)) % FIELD.width);
        context.strokeStyle = '#6e8a3a';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(gx, FIELD.groundY + 2);
        context.lineTo(gx + 4, FIELD.groundY - 8);
        context.stroke();
      }
    } else if (stage === 2) {
      for (let x = 0; x < 11; x += 1) rect(x * 120, FIELD.groundY, 60, FIELD.height - FIELD.groundY, 'rgba(255,255,255,0.18)');
    } else if (stage === 3) {
      for (let i = 0; i < 14; i += 1) {
        const gx = (i * 97 + 30) % FIELD.width;
        ellipse(gx, FIELD.groundY + 40, 26, 8, '#2c4a26');
      }
    }
  }

  function drawHearts(lives) {
    for (let i = 0; i < LIVES; i += 1) {
      const x = 24 + i * (HEART_SIZE + 8);
      const y = 66;
      const color = i < lives ? PALETTE.wattle : 'rgba(255, 247, 232, 0.25)';
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(x + HEART_SIZE / 2, y + HEART_SIZE * 0.72);
      context.bezierCurveTo(x, y + HEART_SIZE * 0.3, x + HEART_SIZE * 0.18, y, x + HEART_SIZE / 2, y + HEART_SIZE * 0.22);
      context.bezierCurveTo(x + HEART_SIZE * 0.82, y, x + HEART_SIZE, y + HEART_SIZE * 0.3, x + HEART_SIZE / 2, y + HEART_SIZE * 0.72);
      context.fill();
    }
  }

  function drawHud(state, best) {
    const stage = STAGES[state.stage];
    rect(0, 0, FIELD.width, 96, PALETTE.hudBg);
    text(scoreLabel(Math.floor(state.score)), 20, 44, 30, PALETTE.text);
    text(distanceLabel(`${Math.floor(state.distanceM)} m`), 330, 44, 30, PALETTE.text);
    text(stageLabel(stage.name), 620, 44, 30, PALETTE.gold, 'left');
    text(bestLabel(best), 1080, 44, 24, PALETTE.muted, 'left');
    drawHearts(state.lives);
    // Farmer proximity: how close the farmer is, in metres.
    const metres = Math.max(0, state.gap / PX_PER_M);
    const barX = 20;
    const barY = 100;
    const barW = 220;
    rect(barX, barY, barW, 12, 'rgba(0,0,0,0.45)');
    const fillW = Math.max(0, Math.min(1, 1 - state.gap / 420)) * barW;
    rect(barX, barY, fillW, 12, state.gap < 170 ? PALETTE.danger : PALETTE.gold);
    text(state.gap < 170 ? 'FARMER RIGHT BEHIND YOU!' : `FARMER ${metres.toFixed(0)} m BACK`, barX, barY + 34, 15, state.gap < 170 ? PALETTE.danger : PALETTE.muted);
    // Dash readiness.
    if (state.player.dashCooldown <= 0) {
      text('DASH READY  [SHIFT]', 1080, 78, 15, PALETTE.gold, 'left');
    }
  }

  function drawPanel(lines, title, titleColor) {
    const height = PANEL.top + PANEL.bottom + lines.length * PANEL.line;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, FIELD.width / 2, y + 58, 44, titleColor, 'center');
    lines.forEach((line, index) => {
      text(line.text, FIELD.width / 2, y + 108 + index * PANEL.line, line.size || 22, line.color || PALETTE.text, 'center', line.weight || '400');
    });
    return y + height;
  }

  function drawTitleScreen(state, best) {
    drawSky(0, state.elapsed);
    drawGround(0, state.elapsed);
    // The turkey and the farmer face off on the title screen, clear of the panel.
    const turkey = { ...state.player, x: 1050, y: FIELD.groundY, onGround: true, invulnerable: 0 };
    drawTurkey(turkey, state.elapsed, false);
    const farmerState = { ...state, gap: 120, farmerThrow: 0, farmerSearching: false };
    drawFarmer(farmerState, state.elapsed);
    const bottom = drawPanel([
      { text: 'Thanksgiving is coming — and YOU are the main course.', size: 22 },
      { text: 'Outrun the farmer from the farmyard, through the barn', size: 20 },
      { text: 'and the kitchen, all the way to the wild woods. 1,500 m to freedom!', size: 20 },
      { text: '', size: 20 },
      { text: 'SPACE / CLICK — jump      SHIFT — dash through danger', size: 20, color: PALETTE.gold },
      { text: 'DOWN by a haystack — hide      P — pause      M — mute', size: 20, color: PALETTE.gold },
      { text: 'Grab corn to pull ahead. Dodge the knives. Mind the oven!', size: 20 },
    ], 'GOBBLE RUN', PALETTE.gold);
    text('THE GREAT TURKEY ESCAPE', FIELD.width / 2, bottom - PANEL.bottom + 34, 20, PALETTE.muted, 'center');
    text('Press SPACE or click to run!', FIELD.width / 2, bottom + 46, 26, PALETTE.text, 'center');
    if (best > 0) text(bestLabel(best), FIELD.width / 2, bottom + 82, 20, PALETTE.muted, 'center');
  }

  function drawPausedScreen() {
    context.fillStyle = 'rgba(20, 12, 8, 0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel([
      { text: 'The farmer is catching his breath too.', size: 22 },
      { text: 'Press P or SPACE to keep running.', size: 20, color: PALETTE.gold },
    ], 'PAUSED', PALETTE.text);
  }

  function drawCaughtScreen(state, best) {
    drawSky(state.stage, state.elapsed);
    drawGround(state.stage, state.elapsed);
    const bottom = drawPanel([
      { text: 'The farmer caught you at ' + Math.floor(state.distanceM) + ' m.', size: 22 },
      { text: 'Thanksgiving dinner is served... and it is you.', size: 20 },
      { text: finalLabel(Math.floor(state.score)), size: 26, color: PALETTE.gold },
      { text: bestLabel(best), size: 20, color: PALETTE.muted },
      { text: '', size: 20 },
      { text: 'Press SPACE or click to run again!', size: 22, color: PALETTE.gold },
    ], 'CAUGHT!', PALETTE.danger);
    void bottom;
  }

  function drawEscapedScreen(state, best) {
    drawSky(3, state.elapsed);
    drawGround(3, state.elapsed);
    const turkey = { ...state.player, x: 1050, y: FIELD.groundY, onGround: true, invulnerable: 0 };
    drawTurkey(turkey, state.elapsed, false);
    const bottom = drawPanel([
      { text: '1,500 m — you made it to the wild woods!', size: 22 },
      { text: 'The farmer is still back at the farm, holding an empty plate.', size: 20 },
      { text: finalLabel(Math.floor(state.score)), size: 26, color: PALETTE.gold },
      { text: bestLabel(best), size: 20, color: PALETTE.muted },
      { text: '', size: 20 },
      { text: 'Press SPACE or click to run again!', size: 22, color: PALETTE.gold },
    ], 'ESCAPED!', PALETTE.gold);
    void bottom;
  }

  function drawPlay(state, best) {
    const time = state.elapsed;
    drawSky(state.stage, time);
    drawGround(state.stage, time);
    for (const item of state.items) {
      if (item.active) drawItem(item, time);
    }
    // The turkey hides inside the haystack: draw a feather poking out.
    if (state.player.hidden) {
      for (const item of state.items) {
        if (item.active && item.kind === KIND_HAYSTACK
          && Math.abs(item.x + item.width / 2 - (state.player.x + state.player.width / 2)) < 110) {
          context.strokeStyle = PALETTE.turkeyTail[1];
          context.lineWidth = 9;
          context.lineCap = 'round';
          context.beginPath();
          context.moveTo(item.x + item.width / 2, item.y + 8);
          context.lineTo(item.x + item.width / 2 + 8, item.y - 22);
          context.stroke();
          text('HIDING…', item.x + item.width / 2, item.y - 30, 18, PALETTE.text, 'center');
        }
      }
    } else {
      drawTurkey(state.player, time, false);
    }
    drawFarmer(state, time);
    drawHud(state, best);
    // A red flash at the edges while the farmer is right behind the turkey.
    if (state.gap < 170) {
      const pulse = 0.10 + 0.08 * Math.sin(time * 8);
      context.fillStyle = `rgba(229, 83, 75, ${pulse})`;
      context.fillRect(0, 0, 14, FIELD.height);
      context.fillRect(FIELD.width - 14, 0, 14, FIELD.height);
    }
  }

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) drawTitleScreen(state, best);
    else if (screen === SCREEN_PAUSED) { drawPlay(state, best); drawPausedScreen(); }
    else if (screen === SCREEN_CAUGHT) drawCaughtScreen(state, best);
    else if (screen === SCREEN_ESCAPED) drawEscapedScreen(state, best);
    else drawPlay(state, best);
  }

  return { draw, resize };
}
