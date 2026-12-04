// Everything on screen: the star system, the ship, the HUD (fuel, ore, credits, discoveries,
// hull, mission log) and the title / pause / mission-complete / game-over overlays. The canvas
// is scaled to the window while the game always draws in the fixed 1280x720 logical field.
import { FONT, MISSION, PALETTE, SHIP, STAR, VIEW } from './tuning.js';
import { planetPosition } from './system.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_WON = 3;
export const SCREEN_OVER = 4;

function bar(ctx, x, y, width, height, fraction, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * width, height);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, width, height);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + width + 8, y + height / 2);
}

function drawRock(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rot);
  ctx.beginPath();
  for (let i = 0; i < rock.bumps.length; i += 1) {
    const angle = (i / rock.bumps.length) * Math.PI * 2;
    const r = rock.radius * rock.bumps[i];
    if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
    else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fillStyle = PALETTE.rock;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawPlanet(ctx, planet, position, time) {
  // Faint orbit ring, so the player can read the system's shape at a glance.
  ctx.beginPath();
  ctx.arc(STAR.x, STAR.y, planet.orbit, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.save();
  ctx.translate(position.x, position.y);
  const glow = ctx.createRadialGradient(0, 0, planet.size * 0.4, 0, 0, planet.size * 1.7);
  glow.addColorStop(0, planet.color + '55');
  glow.addColorStop(1, planet.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, planet.size * 1.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, planet.size, 0, Math.PI * 2);
  ctx.fillStyle = planet.color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Surface marks and a lit crescent on the star-facing side.
  ctx.fillStyle = planet.accent + '66';
  for (const mark of planet.marks) {
    ctx.beginPath();
    ctx.arc(mark.dx * planet.size, mark.dy * planet.size, mark.r * planet.size, 0, Math.PI * 2);
    ctx.fill();
  }
  const sunAngle = Math.atan2(STAR.y - position.y, STAR.x - position.x);
  ctx.beginPath();
  ctx.arc(0, 0, planet.size * 0.96, sunAngle - 1.1, sunAngle + 1.1);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Label + charted tick.
  ctx.fillStyle = planet.scanned ? PALETTE.good : PALETTE.text;
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(`${planet.scanned ? '✓ ' : ''}${planet.name}`, position.x, position.y + planet.size + 6);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  ctx.fillText(planet.kind, position.x, position.y + planet.size + 23);
}

function drawShip(ctx, ship, time) {
  const blink = ship.invulnerable > 0 && Math.floor(time * 10) % 2 === 0;
  if (blink) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 14 + Math.random() * 8;
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.lineTo(-10 - flicker, 0);
    ctx.lineTo(-10, -6);
    ctx.closePath();
    ctx.fillStyle = PALETTE.flame;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-11, 10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-11, -10);
  ctx.closePath();
  ctx.fillStyle = PALETTE.ship;
  ctx.fill();
  ctx.strokeStyle = '#7fa8d8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(2, 0, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#4fc3f7';
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, state, best) {
  const ship = state.ship;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, VIEW.width, 52);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 17px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STARLIGHT SURVEY', 16, 27);

  bar(ctx, 210, 18, 130, 14, state.fuel / SHIP.fuelStart,
    state.fuel < 25 ? PALETTE.danger : PALETTE.fuel, `FUEL ${Math.ceil(state.fuel)}`);
  bar(ctx, 470, 18, 130, 14, state.ore / MISSION.oreTarget, PALETTE.ore,
    `ORE ${Math.floor(state.ore)}/${MISSION.oreTarget}`);

  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`⛁ ${state.credits} cr`, 700, 26);
  ctx.fillText(`◆ Charted ${state.scanned}/${MISSION.planetsToChart}`, 830, 26);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText(`Best ${best} cr`, 1010, 26);

  // Hull pips.
  for (let i = 0; i < SHIP.hull; i += 1) {
    ctx.beginPath();
    ctx.arc(1150 + i * 26, 26, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < ship.hull ? PALETTE.danger : 'rgba(255,255,255,0.15)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('HULL', 1105, 26);

  // Mission log, bottom left.
  ctx.fillStyle = PALETTE.panel;
  const logHeight = 22 + state.log.length * 17;
  ctx.fillRect(12, VIEW.height - 12 - logHeight, 430, logHeight);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('SURVEY LOG', 22, VIEW.height - logHeight + 2);
  ctx.font = `12px ${FONT}`;
  state.log.forEach((line, index) => {
    ctx.fillStyle = index === state.log.length - 1 ? PALETTE.text : PALETTE.muted;
    ctx.fillText(line, 22, VIEW.height - logHeight + 20 + index * 17);
  });

  // Controls reminder, bottom right.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('W/↑ thrust · A D steer · S brake · E scan · click = nav waypoint · P pause', VIEW.width - 14, VIEW.height - 16);
}

function drawOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(3, 5, 16, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = accent;
  ctx.font = `700 44px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, VIEW.width / 2, 250);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `16px ${FONT}`;
  lines.forEach((line, index) => {
    ctx.fillText(line, VIEW.width / 2, 310 + index * 28);
  });
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText('Press Space or click to continue', VIEW.width / 2, 310 + lines.length * 28 + 26);
}

export function createPainter(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    const width = Math.floor(VIEW.width * scale);
    const height = Math.floor(VIEW.height * scale);
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }

  function draw(state, screen, best) {
    fit();
    const scale = canvas.width / VIEW.width;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Nebulae and twinkling stars.
    for (const nebula of state.system.nebulae) {
      const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      glow.addColorStop(0, nebula.hue + '44');
      glow.addColorStop(1, nebula.hue + '00');
      ctx.fillStyle = glow;
      ctx.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of state.system.stars) {
      const alpha = 0.35 + 0.65 * star.twinkle * (0.5 + 0.5 * Math.sin(state.time * 1.5 + star.phase));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#cdd8ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // The central star.
    const sunGlow = ctx.createRadialGradient(STAR.x, STAR.y, STAR.radius * 0.5, STAR.x, STAR.y, STAR.radius * 3.2);
    sunGlow.addColorStop(0, '#ffd166aa');
    sunGlow.addColorStop(1, '#ffd16600');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.radius * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.radius, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.star;
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('KEPLER STAR', STAR.x, STAR.y + STAR.radius + 8);

    for (const planet of state.system.planets) {
      drawPlanet(ctx, planet, planetPosition(planet, state.time), state.time);
    }
    for (const rock of state.system.rocks) drawRock(ctx, rock);

    // Ore crystals and fuel cells, bobbing gently.
    for (const crystal of state.system.crystals) {
      if (crystal.taken) continue;
      const y = crystal.y + Math.sin(state.time * 2 + crystal.bob) * 4;
      ctx.save();
      ctx.translate(crystal.x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = PALETTE.ore;
      ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-7, -7, 14, 14);
      ctx.restore();
    }
    for (const cell of state.system.cells) {
      if (cell.taken) continue;
      const y = cell.y + Math.sin(state.time * 2 + cell.bob) * 4;
      ctx.fillStyle = PALETTE.fuel;
      ctx.beginPath();
      ctx.arc(cell.x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#062b16';
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('F', cell.x, y + 0.5);
    }

    // Nav waypoint marker.
    if (state.waypoint) {
      ctx.strokeStyle = PALETTE.waypoint;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.waypoint.x, state.waypoint.y, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(state.waypoint.x - 18, state.waypoint.y);
      ctx.lineTo(state.waypoint.x + 18, state.waypoint.y);
      ctx.moveTo(state.waypoint.x, state.waypoint.y - 18);
      ctx.lineTo(state.waypoint.x, state.waypoint.y + 18);
      ctx.stroke();
    }

    drawShip(ctx, state.ship, state.time);

    // Scan progress ring and mining readout, only while actually playing.
    if ((screen === SCREEN_PLAY || screen === SCREEN_PAUSED) && state.scanning) {
      ctx.beginPath();
      ctx.arc(state.ship.x, state.ship.y, 30, -Math.PI / 2, -Math.PI / 2 + state.scanning.progress * Math.PI * 2);
      ctx.strokeStyle = PALETTE.waypoint;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('SCANNING…', state.ship.x, state.ship.y - 36);
    }
    if ((screen === SCREEN_PLAY || screen === SCREEN_PAUSED) && state.mining) {
      ctx.fillStyle = PALETTE.ore;
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`MINING ${state.mining.name} — ${Math.ceil(state.mining.oreLeft)} ore left`, state.ship.x, state.ship.y - 36);
    }

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(ctx, state, best);

    if (screen === SCREEN_TITLE) {
      drawOverlay(ctx, 'STARLIGHT SURVEY', [
        'Pilot the survey ship SS Wayfarer across the Kepler Reach.',
        `Scan all ${MISSION.planetsToChart} planets and mine ${MISSION.oreTarget} ore before your fuel runs out.`,
        'Dodge the asteroids. Mind the star. Grab fuel cells on the way.',
      ], PALETTE.waypoint);
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay(ctx, 'PAUSED', ['The Wayfarer holds position.', 'Press P or Space to resume.'], PALETTE.text);
    } else if (screen === SCREEN_WON) {
      drawOverlay(ctx, 'MISSION COMPLETE', [
        `All ${MISSION.planetsToChart} planets charted — ${Math.floor(state.ore)} ore in the hold.`,
        `${state.credits} credits earned. The Kepler Reach is yours, Surveyor.`,
      ], PALETTE.good);
    } else if (screen === SCREEN_OVER) {
      const reason = state.finished === 'stranded'
        ? 'Out of fuel — the Wayfarer drifts, stranded among the stars.'
        : 'Hull breached — the Wayfarer is lost.';
      drawOverlay(ctx, 'MISSION FAILED', [
        reason,
        `Charted ${state.scanned}/${MISSION.planetsToChart} planets · ${Math.floor(state.ore)} ore · ${state.credits} credits.`,
      ], PALETTE.danger);
    }
  }

  return { draw };
}
