import type { CreatureDefinition } from './types';

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

/** Shifts a #rrggbb hex color lighter (+) or darker (-) for crisp volumetric 3D shading. */
function shiftColor(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = clampByte(parseInt(clean.slice(0, 2), 16) + amount);
  const g = clampByte(parseInt(clean.slice(2, 4), 16) + amount);
  const b = clampByte(parseInt(clean.slice(4, 6), 16) + amount);
  return `rgb(${r}, ${g}, ${b})`;
}

function makeSphereGrad(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  light: string,
  mid: string,
  dark: string
): CanvasGradient {
  const g = ctx.createRadialGradient(cx - r * 0.36, cy - r * 0.4, r * 0.06, cx, cy, r);
  g.addColorStop(0, light);
  g.addColorStop(0.5, mid);
  g.addColorStop(1, dark);
  return g;
}

/** Dual-layer ambient occlusion contact shadow + directional cast shadow for rich 3D grounding. */
function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha = 0.48) {
  ctx.save();
  const dir = ctx.createRadialGradient(x + rx * 0.2, y + ry * 0.14, rx * 0.08, x + rx * 0.2, y + ry * 0.14, rx * 1.25);
  dir.addColorStop(0, `rgba(2, 6, 5, ${alpha * 0.92})`);
  dir.addColorStop(0.55, `rgba(2, 6, 5, ${alpha * 0.46})`);
  dir.addColorStop(1, 'rgba(2, 6, 5, 0)');
  ctx.fillStyle = dir;
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.2, y + ry * 0.14, rx * 1.28, ry * 1.22, 0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `rgba(1, 4, 3, ${alpha * 0.65})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 0.68, ry * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Reusable scalloped demon / bat wing with glowing membrane veins. */
function drawBatWing(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  span: number,
  flap: number,
  outerColor: string,
  membraneColor: string,
  rimColor: string
) {
  ctx.save();
  ctx.scale(side, 1);
  ctx.rotate(-0.22 + flap * 0.14);
  ctx.fillStyle = membraneColor;
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(span * 0.48, -span * 0.62, span * 1.05, -span * 0.32);
  ctx.quadraticCurveTo(span * 0.85, span * 0.04, span * 0.92, span * 0.36);
  ctx.quadraticCurveTo(span * 0.56, span * 0.1, span * 0.5, span * 0.48);
  ctx.quadraticCurveTo(span * 0.24, span * 0.18, 0, span * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bone spar ridges
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(span * 0.82, -span * 0.26);
  ctx.moveTo(span * 0.45, -span * 0.14);
  ctx.lineTo(span * 0.88, span * 0.32);
  ctx.moveTo(span * 0.36, -span * 0.1);
  ctx.lineTo(span * 0.48, span * 0.44);
  ctx.stroke();
  ctx.restore();
}

export function drawCreature(
  ctx: CanvasRenderingContext2D,
  creature: CreatureDefinition,
  x: number,
  y: number,
  time: number,
  shiny: boolean,
  scale = 1,
  facing = 1
) {
  const baseBody = shiny ? creature.shinyBodyColor : creature.bodyColor;
  const baseAccent = shiny ? creature.shinyAccentColor : creature.accentColor;
  const bodyLight = shiftColor(baseBody, 66);
  const bodyDark = shiftColor(baseBody, -52);
  const accentLight = shiftColor(baseAccent, 60);
  const accentDark = shiftColor(baseAccent, -48);
  const isFierce = ['fire', 'shadow', 'thunder', 'poison', 'arcane'].includes(creature.element);

  const bob = Math.sin(time * 6.5 + x * 0.03) * 2.8;
  const flap = Math.sin(time * 16.5);

  ctx.save();
  drawShadow(ctx, x, y + 13.5 * scale, 12.2 * scale, 5.2 * scale, 0.45);

  if (shiny) {
    ctx.save();
    ctx.translate(x, y + bob);
    const shimmer = 0.5 + Math.sin(time * 7.2) * 0.3;
    const hGrad = ctx.createRadialGradient(0, 0, 5 * scale, 0, 0, 21 * scale);
    hGrad.addColorStop(0, `rgba(255, 244, 160, ${shimmer * 0.46})`);
    hGrad.addColorStop(1, 'rgba(255, 244, 160, 0)');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 21 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 238, 140, ${shimmer})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 16.2 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.translate(x, y + bob);
  ctx.scale(scale * (facing < 0 ? -1 : 1), scale);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#0c120f';

  // Fierce elemental pets get miniature flapping demon wings!
  if (isFierce && creature.shape !== 'morpho' && creature.shape !== 'moth' && creature.shape !== 'spirit') {
    drawBatWing(ctx, -1, 13, flap, '#0d090c', bodyDark, accentLight);
    drawBatWing(ctx, 1, 13, flap, '#0d090c', bodyDark, accentLight);
  }

  switch (creature.shape) {
    case 'morpho':
    case 'moth': {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 3, -1);
        ctx.rotate(side * (0.28 + flap * 0.25));
        const wGrad = makeSphereGrad(ctx, side * 6.5, -2, 11.5, bodyLight, baseBody, bodyDark);
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.ellipse(side * 7.2, -1.6, 10, 7.2, side * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = makeSphereGrad(ctx, side * 7.6, -2.2, 4.2, '#ffffff', accentLight, accentDark);
        ctx.beginPath();
        ctx.arc(side * 7.6, -2.2, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = bodyDark;
        ctx.beginPath();
        ctx.ellipse(side * 4.8, 5.2, 5.4, 4.0, side * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = makeSphereGrad(ctx, 0, 0, 7.5, '#5e7068', '#222b26', '#0a0e0c');
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.8, 7.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = accentLight;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-1, -6.5);
      ctx.quadraticCurveTo(-5, -13.5, -7.5, -11.5);
      ctx.moveTo(1, -6.5);
      ctx.quadraticCurveTo(5, -13.5, 7.5, -11.5);
      ctx.stroke();
      break;
    }
    case 'toucan':
    case 'macaw':
    case 'owl': {
      ctx.fillStyle = bodyDark;
      ctx.beginPath();
      ctx.moveTo(-5, 6);
      ctx.lineTo(-14.5, 11.5);
      ctx.lineTo(-9, 14.5);
      ctx.lineTo(-1, 8.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = makeSphereGrad(ctx, -1, -1, 13, bodyLight, baseBody, bodyDark);
      ctx.beginPath();
      ctx.ellipse(0, 1, 9.8, 10.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = accentLight;
      ctx.beginPath();
      ctx.moveTo(-2, -8.5);
      ctx.lineTo(0, -14.5);
      ctx.lineTo(3, -8.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const wingGrad = ctx.createLinearGradient(-13, -3, -3, 9);
      wingGrad.addColorStop(0, bodyLight);
      wingGrad.addColorStop(0.55, baseBody);
      wingGrad.addColorStop(1, bodyDark);
      ctx.fillStyle = wingGrad;
      ctx.beginPath();
      ctx.ellipse(-7.8, 1 + flap * 2.2, 5.5, 7.2, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const beakGrad = ctx.createLinearGradient(5, -5.5, 17, 4);
      beakGrad.addColorStop(0, accentLight);
      beakGrad.addColorStop(0.55, baseAccent);
      beakGrad.addColorStop(1, accentDark);
      ctx.fillStyle = beakGrad;
      ctx.beginPath();
      if (creature.shape === 'toucan') {
        ctx.moveTo(6, -4.8);
        ctx.quadraticCurveTo(19.5, -4.8, 16.5, 2.8);
        ctx.lineTo(6, 2.4);
      } else {
        ctx.moveTo(5.5, -3.8);
        ctx.quadraticCurveTo(13.5, -2, 11, 2.8);
        ctx.lineTo(5.5, 2.4);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sharp fierce glowing bird eye
      ctx.fillStyle = isFierce ? accentLight : '#fff9e6';
      ctx.shadowColor = isFierce ? baseAccent : 'transparent';
      ctx.shadowBlur = isFierce ? 7 : 0;
      ctx.beginPath();
      ctx.ellipse(3.8, -3.2, 2.4, 1.9, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0c110f';
      ctx.beginPath();
      ctx.arc(4.4, -3.2, 1.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'spirit': {
      ctx.shadowColor = baseAccent;
      ctx.shadowBlur = 16;
      ctx.fillStyle = makeSphereGrad(ctx, 0, -1, 13, bodyLight, baseBody, bodyDark);
      ctx.beginPath();
      ctx.arc(0, -1, 10.6, 0, Math.PI * 2);
      ctx.fill();
      // Wicked glowing spirit cowl horns
      ctx.fillStyle = bodyDark;
      ctx.beginPath();
      ctx.moveTo(-7, -7);
      ctx.lineTo(-10, -16);
      ctx.lineTo(-2, -9);
      ctx.moveTo(7, -7);
      ctx.lineTo(10, -16);
      ctx.lineTo(2, -9);
      ctx.fill();
      ctx.fillStyle = makeSphereGrad(ctx, -1.5, -2.5, 6.6, '#ffffff', accentLight, baseAccent);
      ctx.beginPath();
      ctx.arc(0, -1, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      for (let i = 0; i < 4; i++) {
        const a = time * 4.4 + (i * Math.PI * 2) / 4;
        const ox = Math.cos(a) * 15.2;
        const oy = Math.sin(a) * 8.8;
        ctx.fillStyle = makeSphereGrad(ctx, ox, oy, 3.2, '#ffffff', accentLight, accentDark);
        ctx.beginPath();
        ctx.arc(ox, oy, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    default: {
      const pawStep = Math.sin(time * 10 + x * 0.1) * 1.5;
      ctx.fillStyle = bodyDark;
      ctx.beginPath();
      ctx.ellipse(-6.2, 9.2 + pawStep, 3.2, 2.8, 0, 0, Math.PI * 2);
      ctx.ellipse(5.2, 9.2 - pawStep, 3.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = makeSphereGrad(ctx, -2.2, -1.2, 14.5, bodyLight, baseBody, bodyDark);
      ctx.beginPath();
      ctx.ellipse(0, 2, 11.6, 9.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tiny sculpted devil horns on fierce elemental pets
      if (isFierce) {
        ctx.fillStyle = '#e8d7b5';
        ctx.beginPath();
        ctx.moveTo(-5, -5.5);
        ctx.lineTo(-9, -13);
        ctx.lineTo(-1.5, -6.5);
        ctx.moveTo(4, -5.5);
        ctx.lineTo(8.5, -13);
        ctx.lineTo(8, -5.5);
        ctx.fill();
        ctx.stroke();
      } else if (creature.shape === 'fox' || creature.shape === 'jaguar') {
        ctx.fillStyle = makeSphereGrad(ctx, 0, -8, 11, bodyLight, baseBody, bodyDark);
        ctx.beginPath();
        ctx.moveTo(-6, -4);
        ctx.lineTo(-9.8, -14);
        ctx.lineTo(-1.8, -6.5);
        ctx.moveTo(2, -6.5);
        ctx.lineTo(7.8, -14);
        ctx.lineTo(8.8, -4);
        ctx.fill();
        ctx.stroke();
      } else if (creature.shape === 'capy' || creature.shape === 'tapir' || creature.shape === 'sloth') {
        ctx.fillStyle = makeSphereGrad(ctx, 0, -9, 6, accentLight, baseAccent, accentDark);
        ctx.beginPath();
        ctx.ellipse(0.5, -8.8, 5.5, 3.0, -0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Expressive fierce glowing eyes
      ctx.shadowColor = isFierce ? baseAccent : 'transparent';
      ctx.shadowBlur = isFierce ? 8 : 0;
      ctx.fillStyle = isFierce ? accentLight : '#0a0f0d';
      ctx.beginPath();
      if (isFierce) {
        ctx.moveTo(1.8, -2.5);
        ctx.lineTo(6.8, -0.8);
        ctx.lineTo(2.4, 0.5);
        ctx.closePath();
        ctx.moveTo(-4.8, -2.2);
        ctx.lineTo(-0.4, -0.8);
        ctx.lineTo(-4.2, 0.4);
        ctx.closePath();
      } else {
        ctx.arc(4.8, -1.3, 2.3, 0, Math.PI * 2);
        ctx.arc(-2.6, -1.3, 1.9, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      break;
    }
  }

  if (shiny) {
    ctx.fillStyle = '#fff9b5';
    ctx.shadowColor = '#ffe066';
    ctx.shadowBlur = 10;
    const sx = 11.5;
    const sy = -12.5 + Math.sin(time * 9) * 1.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 5);
    ctx.lineTo(sx + 1.5, sy - 1.5);
    ctx.lineTo(sx + 5, sy);
    ctx.lineTo(sx + 1.5, sy + 1.5);
    ctx.lineTo(sx, sy + 5);
    ctx.lineTo(sx - 1.5, sy + 1.5);
    ctx.lineTo(sx - 5, sy);
    ctx.lineTo(sx - 1.5, sy - 1.5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}
