import { ELEMENT_META } from './data';
import type { CreatureDefinition, ElementType, EnemyArchetype, HeroDefinition } from './types';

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

export function drawHoodedHero(
  ctx: CanvasRenderingContext2D,
  hero: HeroDefinition,
  x: number,
  y: number,
  facingAngle: number,
  speedRatio: number,
  time: number,
  forgeLevel: number,
  forgeElement: ElementType,
  hurtFlash: number,
  alpha = 1
) {
  ctx.save();
  ctx.globalAlpha = alpha;

  const moving = speedRatio > 0.14;
  const stride = Math.sin(time * (moving ? 14.5 : 3.5));
  const bob = Math.abs(stride) * (moving ? -3.2 : -1.0);
  const flip = Math.cos(facingAngle) < -0.15 ? -1 : 1;

  if (alpha > 0.5) {
    drawShadow(ctx, x, y + 22, 20.5, 8.8, 0.6);
  }

  if (forgeLevel > 0 && alpha > 0.5) {
    const auraColor = ELEMENT_META[forgeElement].color;
    const pulse = 1 + Math.sin(time * 3.8) * 0.07;
    ctx.save();
    ctx.translate(x, y + 19);
    const sigilR = 27.5 * pulse;
    ctx.strokeStyle = auraColor;
    ctx.globalAlpha = Math.min(0.78, 0.24 + forgeLevel * 0.052);
    ctx.lineWidth = forgeLevel >= 7 ? 3.0 : 2.0;
    ctx.beginPath();
    ctx.ellipse(0, 0, sigilR, sigilR * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (forgeLevel >= 3) {
      ctx.save();
      ctx.scale(1, 0.42);
      ctx.rotate(time * 0.8);
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = Math.min(0.55, 0.18 + forgeLevel * 0.035);
      ctx.beginPath();
      ctx.arc(0, 0, sigilR * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (forgeLevel >= 5) {
      const auraGrad = ctx.createRadialGradient(0, 0, 3, 0, 0, sigilR);
      auraGrad.addColorStop(0, auraColor);
      auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.min(0.32, 0.1 + (forgeLevel - 4) * 0.03);
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, sigilR, sigilR * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.translate(x, y + bob);
  ctx.scale(flip, 1);

  const cloakBase = hurtFlash > 0 ? '#ffe7d9' : hero.cloakColor;
  const cloakLight = hurtFlash > 0 ? '#ffffff' : shiftColor(hero.cloakColor, 58);
  const cloakDark = hurtFlash > 0 ? '#ffd0bf' : shiftColor(hero.cloakColor, -44);
  const trimLight = shiftColor(hero.cloakTrim, 62);
  const trimDark = shiftColor(hero.cloakTrim, -50);
  const sway = Math.sin(time * 9.5) * (2.2 + speedRatio * 5.6) + speedRatio * 6.0;

  for (let side = -1; side <= 1; side += 2) {
    const legSwing = moving ? stride * side * 5.0 : 0;
    const lx = side * 5.0 + legSwing * 0.45;
    const ly = 11 - Math.max(0, legSwing * 0.28);
    const bootGrad = ctx.createLinearGradient(lx - 4, ly, lx + 4, ly + 10);
    bootGrad.addColorStop(0, '#78573d');
    bootGrad.addColorStop(0.5, '#473222');
    bootGrad.addColorStop(1, '#170f09');
    ctx.fillStyle = bootGrad;
    ctx.strokeStyle = '#090e0b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(lx - 3.8, ly, 7.6, 10.2, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = trimLight;
    ctx.globalAlpha = alpha * 0.55;
    ctx.fillRect(lx - 2.2, ly + 1.2, 4.4, 2.2);
    ctx.globalAlpha = alpha;
  }

  const capeGrad = ctx.createLinearGradient(-18, -9, 13, 21);
  capeGrad.addColorStop(0, cloakLight);
  capeGrad.addColorStop(0.32, cloakBase);
  capeGrad.addColorStop(0.75, cloakDark);
  capeGrad.addColorStop(1, '#070d0a');
  ctx.fillStyle = capeGrad;
  ctx.strokeStyle = '#070c09';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-8.5, -8.5);
  ctx.quadraticCurveTo(-22 - sway * 0.8, 4.5, -19 - sway, 19.5);
  ctx.quadraticCurveTo(-5 - sway * 0.35, 23, 14, 18.5);
  ctx.quadraticCurveTo(15.5, 4, 9.5, -8.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = cloakLight;
  ctx.globalAlpha = alpha * 0.38;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-7, -6);
  ctx.quadraticCurveTo(-15 - sway * 0.48, 6, -13 - sway * 0.7, 18);
  ctx.moveTo(0, -6);
  ctx.quadraticCurveTo(-3 - sway * 0.22, 7, -2 - sway * 0.35, 19);
  ctx.stroke();
  ctx.globalAlpha = alpha;

  const trimGrad = ctx.createLinearGradient(-16, 15, 13, 15);
  trimGrad.addColorStop(0, trimDark);
  trimGrad.addColorStop(0.5, trimLight);
  trimGrad.addColorStop(1, trimDark);
  ctx.strokeStyle = trimGrad;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-17 - sway * 0.85, 16.2);
  ctx.quadraticCurveTo(-2 - sway * 0.3, 19.8, 12.5, 15.8);
  ctx.stroke();

  const torsoGrad = ctx.createLinearGradient(-9.5, -6, 10.5, 13);
  torsoGrad.addColorStop(0, '#4d5c54');
  torsoGrad.addColorStop(0.32, '#2b3831');
  torsoGrad.addColorStop(0.75, '#19211d');
  torsoGrad.addColorStop(1, '#0b100e');
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = '#070b09';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.roundRect(-9, -5.5, 18, 18, 5);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#7c5838';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-7.5, -3.5);
  ctx.lineTo(7.5, 7.5);
  ctx.moveTo(7.5, -3.5);
  ctx.lineTo(-7.5, 7.5);
  ctx.stroke();

  ctx.fillStyle = '#332215';
  ctx.fillRect(-9, 6.8, 18, 4.0);
  const buckleGrad = ctx.createLinearGradient(-3.6, 6, 3.6, 11.4);
  buckleGrad.addColorStop(0, trimLight);
  buckleGrad.addColorStop(0.5, hero.cloakTrim);
  buckleGrad.addColorStop(1, trimDark);
  ctx.fillStyle = buckleGrad;
  ctx.strokeStyle = '#171005';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(-4.0, 6.1, 8.0, 5.4, 1.4);
  ctx.fill();
  ctx.stroke();

  const mantleGrad = ctx.createLinearGradient(-13, -10.5, 13, 3);
  mantleGrad.addColorStop(0, cloakLight);
  mantleGrad.addColorStop(0.42, cloakBase);
  mantleGrad.addColorStop(1, cloakDark);
  ctx.fillStyle = mantleGrad;
  ctx.strokeStyle = '#080c0a';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-13.5, -4);
  ctx.quadraticCurveTo(0, -11, 13.5, -4);
  ctx.quadraticCurveTo(11, 4, 0, 5.8);
  ctx.quadraticCurveTo(-11, 4, -13.5, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (const side of [-1, 1]) {
    const pGrad = makeSphereGrad(ctx, side * 9, -3.5, 7.5, trimLight, hero.cloakTrim, trimDark);
    ctx.fillStyle = pGrad;
    ctx.strokeStyle = '#120d06';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(side * 9.2, -3.0, 5.6, 4.1, side * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff5d4';
    ctx.beginPath();
    ctx.arc(side * 8.6, -4.4, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  const broochGrad = makeSphereGrad(ctx, 1.2, -1.5, 4.8, trimLight, hero.cloakTrim, trimDark);
  ctx.fillStyle = broochGrad;
  ctx.beginPath();
  ctx.arc(1.5, -0.8, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hero.eyeColor;
  ctx.beginPath();
  ctx.arc(1.5, -0.8, 1.5, 0, Math.PI * 2);
  ctx.fill();

  const hoodGrad = makeSphereGrad(ctx, -2, -15, 17, cloakLight, cloakBase, cloakDark);
  ctx.fillStyle = hoodGrad;
  ctx.strokeStyle = '#070b09';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-13.5, -3);
  ctx.quadraticCurveTo(-15.5, -21.5, -2.5, -26);
  ctx.quadraticCurveTo(13, -24.5, 12.5, -4);
  ctx.quadraticCurveTo(5.5, 1.5, -2.5, 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-10.5, -16.5);
  ctx.quadraticCurveTo(-20 - sway * 0.4, -17.5, -18 - sway * 0.56, -7);
  ctx.lineTo(-9.5, -7.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = trimGrad;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(2.5, -10.5, 9.4, -1.3, 1.1);
  ctx.stroke();

  const cavGrad = makeSphereGrad(ctx, 4.2, -10, 8.2, '#171614', '#080a09', '#010202');
  ctx.fillStyle = cavGrad;
  ctx.beginPath();
  ctx.ellipse(3.0, -10.5, 7.0, 7.6, 0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = hero.eyeColor;
  ctx.shadowBlur = 11;
  ctx.fillStyle = hero.eyeColor;
  ctx.beginPath();
  ctx.ellipse(1.1, -10.8, 2.2, 1.45, 0.14, 0, Math.PI * 2);
  ctx.ellipse(6.7, -10.8, 2.2, 1.45, -0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(1.5, -11.2, 0.85, 0, Math.PI * 2);
  ctx.arc(6.8, -11.2, 0.85, 0, Math.PI * 2);
  ctx.fill();

  const weapGlow = forgeLevel > 0 ? ELEMENT_META[forgeElement].color : hero.cloakTrim;
  ctx.save();
  ctx.translate(11, 3);
  if (forgeLevel > 0) {
    ctx.shadowColor = weapGlow;
    ctx.shadowBlur = 8 + forgeLevel * 1.4;
  }

  if (hero.weaponType === 'shield') {
    const shGrad = ctx.createLinearGradient(-7, -13, 13, 14);
    shGrad.addColorStop(0, '#adc0b4');
    shGrad.addColorStop(0.45, '#4c5e54');
    shGrad.addColorStop(1, '#18211c');
    ctx.fillStyle = shGrad;
    ctx.strokeStyle = trimGrad;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -12.5);
    ctx.lineTo(12.2, -8);
    ctx.lineTo(9.5, 7.5);
    ctx.lineTo(0, 14.5);
    ctx.lineTo(-6.5, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(-5, 5.5);
    ctx.lineTo(0, 13);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = weapGlow;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(2.5, -5.5);
    ctx.lineTo(2.5, 6.5);
    ctx.moveTo(-1.5, -0.5);
    ctx.lineTo(6.5, -0.5);
    ctx.stroke();
  } else if (hero.weaponType === 'staff' || hero.weaponType === 'lotus') {
    ctx.rotate(-0.25);
    const woodGrad = ctx.createLinearGradient(-2.5, 0, 2.5, 0);
    woodGrad.addColorStop(0, '#c29361');
    woodGrad.addColorStop(0.5, '#6b4928');
    woodGrad.addColorStop(1, '#26170b');
    ctx.strokeStyle = woodGrad;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.quadraticCurveTo(2.5, -3, -1, -18.5);
    ctx.stroke();
    ctx.strokeStyle = trimGrad;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-1, -21, 7.0, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.save();
    ctx.translate(-1, -21);
    ctx.rotate(time * 2.8);
    ctx.fillStyle = weapGlow;
    ctx.beginPath();
    ctx.arc(8.5, 0, 1.7, 0, Math.PI * 2);
    ctx.arc(-8.5, 0, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = makeSphereGrad(ctx, -1, -21, 6.2, '#ffffff', weapGlow, shiftColor(weapGlow, -85));
    ctx.beginPath();
    ctx.arc(-1, -21, hero.weaponType === 'lotus' ? 6.0 : 5.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (hero.weaponType === 'bow') {
    const bowGrad = ctx.createLinearGradient(-9, -15, 5, 15);
    bowGrad.addColorStop(0, '#c7935c');
    bowGrad.addColorStop(0.5, '#694424');
    bowGrad.addColorStop(1, '#241509');
    ctx.strokeStyle = bowGrad;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(-4.5, -1, 14.5, -1.18, 1.18);
    ctx.stroke();
    ctx.strokeStyle = weapGlow;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, -14);
    ctx.lineTo(2, 12);
    ctx.stroke();
    ctx.strokeStyle = '#e8dac0';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-2, -1);
    ctx.lineTo(13, -1);
    ctx.stroke();
    ctx.fillStyle = weapGlow;
    ctx.beginPath();
    ctx.moveTo(16.5, -1);
    ctx.lineTo(10.5, -4);
    ctx.lineTo(10.5, 2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.rotate(-0.62);
    const bladeGrad = ctx.createLinearGradient(-3.5, -24, 3.5, 6);
    bladeGrad.addColorStop(0, '#ffffff');
    bladeGrad.addColorStop(0.35, '#d8c7ff');
    bladeGrad.addColorStop(0.7, '#7256b8');
    bladeGrad.addColorStop(1, '#2f254f');
    ctx.fillStyle = bladeGrad;
    ctx.strokeStyle = weapGlow;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(-3.4, -15);
    ctx.lineTo(0, -25);
    ctx.lineTo(3.4, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(0, -21);
    ctx.stroke();
    ctx.fillStyle = trimGrad;
    ctx.fillRect(-6, 4.2, 12, 3.2);
    ctx.fillStyle = weapGlow;
    ctx.beginPath();
    ctx.arc(0, 5.8, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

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

export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  arch: EnemyArchetype,
  x: number,
  y: number,
  time: number,
  seed: number,
  hpRatio: number,
  hitFlash: number,
  statusFlags: { burn: number; chill: number; poison: number; shock: number },
  isElite: boolean,
  isBoss: boolean,
  bossElement?: ElementType
) {
  const r = arch.radius;
  const pulse = Math.sin(time * (isBoss ? 3.5 : 7.5) + seed);
  const flap = Math.sin(time * (isBoss ? 6.5 : 15) + seed);
  const rawBase = isBoss && bossElement ? ELEMENT_META[bossElement].color : arch.color;
  const bodyBase = hitFlash > 0 ? '#fff6eb' : rawBase;
  const bodyLight = hitFlash > 0 ? '#ffffff' : shiftColor(rawBase, 68);
  const bodyDark = hitFlash > 0 ? '#ffdfd1' : shiftColor(rawBase, -58);
  const accentColor = isBoss ? '#ffd966' : arch.accent;

  ctx.save();
  const hoverOffset = arch.winged ? -6 + pulse * 4 : pulse * (isBoss ? 3.2 : 1.8);
  drawShadow(ctx, x, y + r * (arch.winged ? 1.15 : 0.94), r * (arch.winged ? 0.92 : 1.08), r * 0.4, isBoss ? 0.72 : 0.48);

  if (isElite && !isBoss) {
    ctx.strokeStyle = 'rgba(255, 196, 82, 0.9)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.86, r * 1.24, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.translate(x, y + hoverOffset);
  ctx.strokeStyle = '#070a09';
  ctx.lineWidth = isBoss ? 3.0 : 1.7;

  if (isBoss) {
    // Rotating hellish rune halo behind Boss
    ctx.save();
    ctx.rotate(time * 0.55);
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.68;
    ctx.lineWidth = 3.0;
    ctx.setLineDash([16, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Giant flapping Demon Lord Wings!
    drawBatWing(ctx, -1, r * 1.95, flap, '#0b080a', shiftColor(rawBase, -55), accentColor);
    drawBatWing(ctx, 1, r * 1.95, flap, '#0b080a', shiftColor(rawBase, -55), accentColor);

    // Tattered flowing dark demon cloak behind torso
    ctx.fillStyle = '#140c16';
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, -r * 0.1);
    ctx.lineTo(-r * 1.05, r * 0.92);
    ctx.lineTo(-r * 0.35, r * 0.75);
    ctx.lineTo(0, r * 1.1);
    ctx.lineTo(r * 0.35, r * 0.75);
    ctx.lineTo(r * 1.05, r * 0.92);
    ctx.lineTo(r * 0.72, -r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Spiked armored pauldrons
    for (const side of [-1, 1]) {
      ctx.fillStyle = makeSphereGrad(ctx, side * r * 0.8, -r * 0.28, r * 0.62, '#697278', '#2a2e33', '#0b0d0f');
      ctx.beginPath();
      ctx.ellipse(side * r * 0.9, -r * 0.15, r * 0.44, r * 0.52, side * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f5e2ba';
      ctx.beginPath();
      ctx.moveTo(side * r * 0.95, -r * 0.55);
      ctx.lineTo(side * r * 1.32, -r * 0.92);
      ctx.lineTo(side * r * 1.15, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Colossal armored demonic torso
    ctx.fillStyle = makeSphereGrad(ctx, -r * 0.28, -r * 0.45, r * 1.25, bodyLight, bodyBase, bodyDark);
    ctx.beginPath();
    ctx.moveTo(-r * 0.84, r * 0.66);
    ctx.quadraticCurveTo(-r * 1.12, -r * 0.2, -r * 0.7, -r * 0.84);
    ctx.quadraticCurveTo(0, -r * 1.12, r * 0.7, -r * 0.84);
    ctx.quadraticCurveTo(r * 1.12, -r * 0.2, r * 0.84, r * 0.66);
    ctx.quadraticCurveTo(0, r * 1.0, -r * 0.84, r * 0.66);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Jagged Gilded Obsidian Crown
    ctx.fillStyle = '#f5c747';
    ctx.beginPath();
    ctx.moveTo(-r * 0.46, -r * 0.84);
    ctx.lineTo(-r * 0.36, -r * 1.22);
    ctx.lineTo(-r * 0.14, -r * 0.95);
    ctx.lineTo(0, -r * 1.35);
    ctx.lineTo(r * 0.14, -r * 0.95);
    ctx.lineTo(r * 0.36, -r * 1.22);
    ctx.lineTo(r * 0.46, -r * 0.84);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Curved massive ivory horns
    for (const side of [-1, 1]) {
      const hornGrad = ctx.createLinearGradient(side * r * 0.4, -r * 0.8, side * r * 1.18, -r * 1.5);
      hornGrad.addColorStop(0, '#3a2b1d');
      hornGrad.addColorStop(0.55, '#d4bc94');
      hornGrad.addColorStop(1, '#fff9e6');
      ctx.fillStyle = hornGrad;
      ctx.beginPath();
      ctx.moveTo(side * r * 0.42, -r * 0.8);
      ctx.quadraticCurveTo(side * r * 0.95, -r * 1.18, side * r * 1.22, -r * 1.56);
      ctx.quadraticCurveTo(side * r * 1.02, -r * 0.88, side * r * 0.72, -r * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Blazing jagged maw
    ctx.fillStyle = '#1f0406';
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, r * 0.34);
    ctx.quadraticCurveTo(0, r * 0.62, r * 0.42, r * 0.34);
    ctx.quadraticCurveTo(0, r * 0.24, -r * 0.42, r * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff5d1';
    for (let t = -2; t <= 2; t++) {
      ctx.beginPath();
      ctx.moveTo(t * r * 0.13 - 3, r * 0.31);
      ctx.lineTo(t * r * 0.13, r * 0.44);
      ctx.lineTo(t * r * 0.13 + 3, r * 0.31);
      ctx.fill();
    }

    // Reactor core heart
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 22;
    ctx.fillStyle = makeSphereGrad(ctx, 0, r * 0.04, r * 0.28, '#ffffff', accentColor, '#8f1b0d');
    ctx.beginPath();
    ctx.arc(0, r * 0.04, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Menacing slanted flaming eyes
    ctx.fillStyle = '#fff6b5';
    ctx.shadowColor = '#ff5733';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.38);
    ctx.lineTo(-r * 0.12, -r * 0.18);
    ctx.lineTo(-r * 0.42, -r * 0.08);
    ctx.closePath();
    ctx.moveTo(r * 0.5, -r * 0.38);
    ctx.lineTo(r * 0.12, -r * 0.18);
    ctx.lineTo(r * 0.42, -r * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
  } else {
    const sphGrad = makeSphereGrad(ctx, 0, 0, r * 1.15, bodyLight, bodyBase, bodyDark);

    switch (arch.shape) {
      case 'imp': {
        // Winged flying devil with forked tail & horns
        drawBatWing(ctx, -1, r * 1.45, flap, '#1c0606', '#5e1414', '#ff9944');
        drawBatWing(ctx, 1, r * 1.45, flap, '#1c0606', '#5e1414', '#ff9944');
        ctx.strokeStyle = '#6b1616';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.6);
        ctx.quadraticCurveTo(r * 0.8, r * 1.1, r * 0.9, r * 0.35);
        ctx.stroke();
        ctx.strokeStyle = '#070a09';
        ctx.lineWidth = 1.6;
        ctx.fillStyle = sphGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.86, r * 0.92, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Curved horns
        ctx.fillStyle = '#e8d7b2';
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(s * 4, -r * 0.72);
          ctx.lineTo(s * 12, -r * 1.38);
          ctx.lineTo(s * 9, -r * 0.45);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        drawSlantedEvilEyes(ctx, r * 0.34, -2, accentColor);
        break;
      }
      case 'bat': {
        // Wide vampiric flying bat with fanged grin
        drawBatWing(ctx, -1, r * 1.85, flap, '#0e0712', bodyBase, '#ff5978');
        drawBatWing(ctx, 1, r * 1.85, flap, '#0e0712', bodyBase, '#ff5978');
        ctx.fillStyle = sphGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.68, r * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Pointed bat ears
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(s * 2, -r * 0.55);
          ctx.lineTo(s * 8, -r * 1.25);
          ctx.lineTo(s * 7, -r * 0.35);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        drawSlantedEvilEyes(ctx, r * 0.28, -2, accentColor);
        // White fangs
        ctx.fillStyle = '#fff8ee';
        ctx.beginPath();
        ctx.moveTo(-4, 4);
        ctx.lineTo(-2, 8.5);
        ctx.lineTo(-0.5, 4);
        ctx.moveTo(0.5, 4);
        ctx.lineTo(2, 8.5);
        ctx.lineTo(4, 4);
        ctx.fill();
        break;
      }
      case 'knight': {
        // Dread Knight wearing horned steel helm, crimson cape, shield & broadsword!
        ctx.fillStyle = '#6e161d';
        ctx.beginPath();
        ctx.moveTo(-r * 0.7, -r * 0.4);
        ctx.lineTo(-r * 1.0, r * 0.96);
        ctx.lineTo(r * 0.85, r * 0.96);
        ctx.lineTo(r * 0.7, -r * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Armored torso + pauldrons
        ctx.fillStyle = makeSphereGrad(ctx, 0, 2, r, '#8896a3', bodyBase, '#1a2026');
        ctx.beginPath();
        ctx.roundRect(-r * 0.72, -r * 0.35, r * 1.44, r * 1.25, 4);
        ctx.fill();
        ctx.stroke();
        // Horned Great Helm
        ctx.fillStyle = '#616d78';
        ctx.beginPath();
        ctx.roundRect(-r * 0.56, -r * 1.05, r * 1.12, r * 0.82, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#d6c5a3';
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(s * r * 0.46, -r * 0.85);
          ctx.lineTo(s * r * 0.98, -r * 1.38);
          ctx.lineTo(s * r * 0.56, -r * 0.55);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        // Visor slit with blazing red eyes
        ctx.fillStyle = '#09090b';
        ctx.fillRect(-r * 0.42, -r * 0.72, r * 0.84, 5);
        drawSlantedEvilEyes(ctx, r * 0.24, -r * 0.65, accentColor);
        // Broadsword on right side
        ctx.fillStyle = '#cbd6df';
        ctx.beginPath();
        ctx.moveTo(r * 0.85, r * 0.4);
        ctx.lineTo(r * 1.15, -r * 0.95);
        ctx.lineTo(r * 1.0, -r * 1.15);
        ctx.lineTo(r * 0.72, r * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'cultist': {
        // Pointed dark robe, gilded skull mask & floating arcane orb!
        ctx.fillStyle = sphGrad;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.38);
        ctx.quadraticCurveTo(r * 0.95, -r * 0.1, r * 0.92, r * 0.95);
        ctx.lineTo(-r * 0.92, r * 0.95);
        ctx.quadraticCurveTo(-r * 0.95, -r * 0.1, 0, -r * 1.38);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Gold occult stole trim
        ctx.strokeStyle = '#f2c45a';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.4);
        ctx.lineTo(-r * 0.25, r * 0.9);
        ctx.moveTo(0, -r * 0.4);
        ctx.lineTo(r * 0.25, r * 0.9);
        ctx.stroke();
        ctx.strokeStyle = '#070a09';
        ctx.lineWidth = 1.6;
        // Ivory skull mask inside hood
        ctx.fillStyle = '#ebe1cc';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.32, r * 0.42, r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawSlantedEvilEyes(ctx, r * 0.18, -r * 0.34, accentColor);
        // Hovering arcane orb
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 10;
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(r * 0.92, -r * 0.1 + pulse * 3, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        break;
      }
      case 'reaper': {
        // Hooded Grim Reaper cloak with gleaming curved scythe!
        ctx.fillStyle = '#140c1f';
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.2);
        ctx.quadraticCurveTo(r * 0.9, -r * 0.2, r * 0.85, r * 0.95);
        ctx.lineTo(r * 0.28, r * 0.72);
        ctx.lineTo(0, r * 1.05);
        ctx.lineTo(-r * 0.28, r * 0.72);
        ctx.lineTo(-r * 0.85, r * 0.95);
        ctx.quadraticCurveTo(-r * 0.9, -r * 0.2, 0, -r * 1.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Dark hollow hood + glowing violet eyes
        ctx.fillStyle = '#040308';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.32, r * 0.44, r * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        drawSlantedEvilEyes(ctx, r * 0.2, -r * 0.34, accentColor);
        // Huge curved glowing scythe!
        ctx.strokeStyle = '#5c422c';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-r * 0.85, r * 0.85);
        ctx.lineTo(r * 0.75, -r * 1.05);
        ctx.stroke();
        ctx.fillStyle = '#d8e8f5';
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(r * 0.75, -r * 1.05);
        ctx.quadraticCurveTo(-r * 0.2, -r * 1.4, -r * 0.78, -r * 0.65);
        ctx.quadraticCurveTo(r * 0.05, -r * 0.95, r * 0.52, -r * 0.82);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'seraph': {
        // Fallen winged angel with broken halo, dark feathered wings & blazing spear!
        drawBatWing(ctx, -1, r * 1.75, flap, '#0e0a1a', '#2c2247', accentColor);
        drawBatWing(ctx, 1, r * 1.75, flap, '#0e0a1a', '#2c2247', accentColor);
        // Broken golden halo
        ctx.strokeStyle = '#ffd966';
        ctx.shadowColor = '#ffd966';
        ctx.shadowBlur = 9;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, -r * 1.25, r * 0.55, r * 0.2, 0, 0.4, Math.PI * 1.85);
        ctx.stroke();
        ctx.shadowBlur = 0;
        // Armored seraph robe
        ctx.fillStyle = makeSphereGrad(ctx, 0, 0, r * 1.05, '#6a5b94', bodyBase, '#140f24');
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.95);
        ctx.lineTo(r * 0.72, r * 0.92);
        ctx.lineTo(0, r * 0.62);
        ctx.lineTo(-r * 0.72, r * 0.92);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        drawSlantedEvilEyes(ctx, r * 0.24, -r * 0.35, accentColor);
        // Glowing golden spear
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(r * 0.88, r * 0.85);
        ctx.lineTo(r * 0.88, -r * 1.15);
        ctx.stroke();
        break;
      }
      case 'spider': {
        // 8 articulated chitin legs + hourglass glowing abdomen
        const legBob = Math.sin(time * 18 + seed) * 3.2;
        ctx.strokeStyle = '#120d14';
        ctx.lineWidth = 2.2;
        for (const s of [-1, 1]) {
          for (let l = 0; l < 4; l++) {
            const oy = -6 + l * 4.5;
            const swing = (l % 2 === 0 ? 1 : -1) * legBob;
            ctx.beginPath();
            ctx.moveTo(s * r * 0.4, oy);
            ctx.lineTo(s * r * 1.15, oy - 7 + swing);
            ctx.lineTo(s * r * 1.38, oy + 5 + swing);
            ctx.stroke();
          }
        }
        ctx.strokeStyle = '#070a09';
        ctx.lineWidth = 1.6;
        ctx.fillStyle = sphGrad;
        ctx.beginPath();
        ctx.ellipse(0, 2, r * 0.82, r * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Glowing crimson hourglass mark
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.moveTo(-4, -3);
        ctx.lineTo(4, -3);
        ctx.lineTo(0, 3);
        ctx.lineTo(4, 9);
        ctx.lineTo(-4, 9);
        ctx.lineTo(0, 3);
        ctx.closePath();
        ctx.fill();
        // Cluster of glowing red eyes
        for (const ox of [-5, -2, 2, 5]) {
          ctx.fillStyle = '#ff4d6d';
          ctx.beginPath();
          ctx.arc(ox, -r * 0.45, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'beholder': {
        // Floating demonic eye-orb with writhing tentacle eye-stalks & toothed maw
        for (let i = 0; i < 6; i++) {
          const a = Math.PI + ((i + 0.5) / 6) * Math.PI + Math.sin(time * 4 + i) * 0.14;
          const tx = Math.cos(a) * (r * 1.38);
          const ty = Math.sin(a) * (r * 1.35);
          ctx.strokeStyle = bodyDark;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
          ctx.quadraticCurveTo(tx * 0.75, ty * 1.1, tx, ty);
          ctx.stroke();
          ctx.fillStyle = accentColor;
          ctx.beginPath();
          ctx.arc(tx, ty, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = '#070a09';
        ctx.lineWidth = 1.8;
        ctx.fillStyle = sphGrad;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Giant central demonic iris eye
        ctx.fillStyle = '#fff5d9';
        ctx.beginPath();
        ctx.ellipse(0, -2, r * 0.52, r * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(0, -2, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#09030a';
        ctx.beginPath();
        ctx.ellipse(0, -2, r * 0.1, r * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
        // Sharp grinning maw underneath
        ctx.fillStyle = '#170408';
        ctx.beginPath();
        ctx.arc(0, r * 0.42, r * 0.42, 0.15, Math.PI - 0.15);
        ctx.fill();
        ctx.fillStyle = '#fff5e0';
        for (let t = -2; t <= 2; t++) {
          ctx.beginPath();
          ctx.moveTo(t * 3.5 - 1.5, r * 0.42);
          ctx.lineTo(t * 3.5, r * 0.62);
          ctx.lineTo(t * 3.5 + 1.5, r * 0.42);
          ctx.fill();
        }
        break;
      }
      case 'drake': {
        // Soaring armored Ash Wyvern with huge dragon wings & burning throat!
        drawBatWing(ctx, -1, r * 1.9, flap, '#1c0606', '#541512', '#ff8c2e');
        drawBatWing(ctx, 1, r * 1.9, flap, '#1c0606', '#541512', '#ff8c2e');
        ctx.fillStyle = sphGrad;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.12);
        ctx.lineTo(r * 0.72, -r * 0.2);
        ctx.lineTo(r * 0.52, r * 0.92);
        ctx.lineTo(0, r * 0.62);
        ctx.lineTo(-r * 0.52, r * 0.92);
        ctx.lineTo(-r * 0.72, -r * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Swept dragon horns
        ctx.fillStyle = '#e6d3ad';
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(s * 5, -r * 0.75);
          ctx.lineTo(s * 14, -r * 1.48);
          ctx.lineTo(s * 10, -r * 0.42);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        // Glowing ember throat vent
        ctx.fillStyle = accentColor;
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.22, r * 0.26, r * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        drawSlantedEvilEyes(ctx, r * 0.3, -r * 0.38, '#fff299');
        break;
      }
      case 'slime': {
        const squash = 1 + pulse * 0.08;
        ctx.fillStyle = sphGrad;
        ctx.beginPath();
        ctx.ellipse(0, 2, r * squash, r * (2 - squash) * 0.86, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(220, 255, 198, 0.32)';
        ctx.beginPath();
        ctx.arc(r * 0.22, r * 0.12, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.35, -r * 0.32, r * 0.3, r * 0.14, -0.45, 0, Math.PI * 2);
        ctx.fill();
        drawSlantedEvilEyes(ctx, r * 0.3, -2, accentColor);
        // Toothed toxic mouth
        ctx.fillStyle = '#0e1a0c';
        ctx.beginPath();
        ctx.arc(0, 5, 5.5, 0, Math.PI);
        ctx.fill();
        break;
      }
      case 'mushroom': {
        const stalkGrad = ctx.createLinearGradient(-r * 0.38, 0, r * 0.38, 0);
        stalkGrad.addColorStop(0, '#f0e2c6');
        stalkGrad.addColorStop(0.55, '#b8a684');
        stalkGrad.addColorStop(1, '#4f4232');
        ctx.fillStyle = stalkGrad;
        ctx.beginPath();
        ctx.roundRect(-r * 0.4, -2, r * 0.8, r * 0.88, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#261224';
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.94, r * 0.25, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = sphGrad;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.98, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = accentColor;
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(-r * 0.4, -r * 0.34, 3.4, 0, Math.PI * 2);
        ctx.arc(r * 0.28, -r * 0.56, 4.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        drawSlantedEvilEyes(ctx, r * 0.26, 5, accentColor);
        break;
      }
      case 'golem': {
        for (const side of [-1, 1]) {
          ctx.fillStyle = makeSphereGrad(ctx, side * r * 0.85, 0, r * 0.45, bodyLight, bodyBase, bodyDark);
          ctx.beginPath();
          ctx.roundRect(side * r * 0.78 - 6.5, -r * 0.48, 13, r * 1.0, 4.5);
          ctx.fill();
          ctx.stroke();
          // Iron pauldron spike
          ctx.fillStyle = '#d9c6a3';
          ctx.beginPath();
          ctx.moveTo(side * r * 0.78, -r * 0.48);
          ctx.lineTo(side * r * 1.05, -r * 0.9);
          ctx.lineTo(side * r * 0.58, -r * 0.48);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = sphGrad;
        ctx.beginPath();
        ctx.roundRect(-r * 0.88, -r * 0.86, r * 1.76, r * 1.68, 7.5);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.14);
        ctx.lineTo(-r * 0.62, r * 0.48);
        ctx.moveTo(0, r * 0.14);
        ctx.lineTo(r * 0.62, r * 0.46);
        ctx.stroke();
        ctx.fillStyle = accentColor;
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, r * 0.14, r * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        drawSlantedEvilEyes(ctx, r * 0.34, -r * 0.35, accentColor);
        break;
      }
      case 'wisp': {
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 14;
        ctx.fillStyle = sphGrad;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.18);
        ctx.quadraticCurveTo(r * 1.0, -r * 0.18, r * 0.65, r * 0.72);
        ctx.lineTo(r * 0.18, r * 0.56);
        ctx.lineTo(0, r * 1.08);
        ctx.lineTo(-r * 0.18, r * 0.54);
        ctx.lineTo(-r * 0.65, r * 0.72);
        ctx.quadraticCurveTo(-r * 1.0, -r * 0.18, 0, -r * 1.18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        drawSlantedEvilEyes(ctx, r * 0.26, -2, accentColor);
        break;
      }
      default: {
        // Spiky Hell Beetle
        const legBob = Math.sin(time * 16 + seed) * 2.5;
        ctx.strokeStyle = '#101512';
        ctx.lineWidth = 1.8;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * r * 0.6, -2);
          ctx.lineTo(side * r * 1.2, -5 + legBob * side);
          ctx.moveTo(side * r * 0.6, 3);
          ctx.lineTo(side * r * 1.22, 6 - legBob * side);
          ctx.stroke();
        }
        ctx.fillStyle = sphGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.0, r * 0.84, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Fiery pincers
        ctx.fillStyle = accentColor;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(s * 4, -r * 0.65);
          ctx.lineTo(s * 10, -r * 1.25);
          ctx.lineTo(s * 8, -r * 0.55);
          ctx.closePath();
          ctx.fill();
        }
        drawSlantedEvilEyes(ctx, r * 0.32, -2, accentColor);
        break;
      }
    }
  }

  if (statusFlags.chill > 0) {
    ctx.strokeStyle = 'rgba(130, 224, 255, 0.92)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3.8, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (statusFlags.burn > 0) {
    ctx.fillStyle = 'rgba(255, 130, 50, 0.92)';
    ctx.beginPath();
    ctx.arc(Math.sin(time * 18 + seed) * r * 0.5, -r - 2.5, 3.3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (statusFlags.poison > 0) {
    ctx.fillStyle = 'rgba(176, 240, 80, 0.92)';
    ctx.beginPath();
    ctx.arc(Math.cos(time * 12 + seed) * r * 0.45, -r - 1.5, 2.9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  if (!isBoss && (isElite || hpRatio < 0.99) && hpRatio > 0) {
    const bw = isElite ? r * 2.0 : r * 1.48;
    const bh = isElite ? 4.8 : 3.4;
    const bx = x - bw / 2;
    const by = y + hoverOffset - r - 13;
    ctx.fillStyle = 'rgba(8, 12, 10, 0.82)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = isElite ? '#f2c14e' : '#e05b4d';
    ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, hpRatio)), bh);
  }
}

function drawSlantedEvilEyes(ctx: CanvasRenderingContext2D, spread: number, y: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.moveTo(-spread - 3, y - 2.2);
  ctx.lineTo(-spread + 2.6, y + 0.4);
  ctx.lineTo(-spread - 1.8, y + 1.8);
  ctx.closePath();
  ctx.moveTo(spread + 3, y - 2.2);
  ctx.lineTo(spread - 2.6, y + 0.4);
  ctx.lineTo(spread + 1.8, y + 1.8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawLandmarkProp(
  ctx: CanvasRenderingContext2D,
  kind: 'lantern' | 'shrine' | 'fern' | 'crystal',
  x: number,
  y: number,
  time: number,
  accentColor: string
) {
  ctx.save();
  ctx.translate(x, y);

  if (kind === 'fern') {
    const sway = Math.sin(time * 1.8 + x * 0.02) * 0.075;
    ctx.rotate(sway);
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 6);
      const fGrad = ctx.createLinearGradient(0, 0, 0, -25);
      fGrad.addColorStop(0, 'rgba(14, 38, 25, 0.8)');
      fGrad.addColorStop(0.65, 'rgba(42, 114, 68, 0.78)');
      fGrad.addColorStop(1, 'rgba(98, 186, 110, 0.74)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.ellipse(0, -12.5, 5.0, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(170, 232, 168, 0.25)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(0, -22);
      ctx.stroke();
      ctx.restore();
    }
  } else if (kind === 'lantern') {
    drawShadow(ctx, 0, 15, 14, 6, 0.52);
    const glow = ctx.createRadialGradient(0, -6, 3, 0, -6, 68);
    glow.addColorStop(0, 'rgba(255, 224, 126, 0.32)');
    glow.addColorStop(0.55, 'rgba(255, 196, 92, 0.09)');
    glow.addColorStop(1, 'rgba(255, 212, 110, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -6, 68, 0, Math.PI * 2);
    ctx.fill();

    const stoneGrad = ctx.createLinearGradient(-8, 0, 8, 0);
    stoneGrad.addColorStop(0, '#8d9e94');
    stoneGrad.addColorStop(0.5, '#4d5952');
    stoneGrad.addColorStop(1, '#202622');
    ctx.fillStyle = stoneGrad;
    ctx.strokeStyle = '#0e1411';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-8.5, 8, 17, 6.5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-6.2, -1, 12.4, 10.5, 2.5);
    ctx.fill();
    ctx.stroke();

    const coreGrad = makeSphereGrad(ctx, -1, -6, 6.5, '#ffffff', '#ffd45e', '#d9781a');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.roundRect(-5, -10.5, 10, 10.2, 2);
    ctx.fill();

    ctx.fillStyle = stoneGrad;
    ctx.beginPath();
    ctx.moveTo(-13.5, -8.5);
    ctx.quadraticCurveTo(0, -23, 13.5, -8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'crystal') {
    drawShadow(ctx, 0, 13, 16, 6.5, 0.48);
    const shards = [
      { ox: -7, oy: 2, w: 5.5, h: 16, rot: -0.32 },
      { ox: 7, oy: 3, w: 5.0, h: 14, rot: 0.34 },
      { ox: 0, oy: 0, w: 8.2, h: 24, rot: 0.04 },
    ];
    for (const sh of shards) {
      ctx.save();
      ctx.translate(sh.ox, sh.oy);
      ctx.rotate(sh.rot);
      const cGrad = ctx.createLinearGradient(-sh.w, -sh.h, sh.w, 10);
      cGrad.addColorStop(0, shiftColor(accentColor, 82));
      cGrad.addColorStop(0.45, accentColor);
      cGrad.addColorStop(1, shiftColor(accentColor, -65));
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.moveTo(0, -sh.h);
      ctx.lineTo(sh.w, -sh.h * 0.15);
      ctx.lineTo(sh.w * 0.6, 10);
      ctx.lineTo(-sh.w * 0.6, 10);
      ctx.lineTo(-sh.w, -sh.h * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.moveTo(0, -sh.h);
      ctx.lineTo(-sh.w, -sh.h * 0.2);
      ctx.lineTo(0, 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else {
    drawShadow(ctx, 0, 20, 32, 11.5, 0.56);
    const monoGrad = ctx.createLinearGradient(-20, -40, 20, 18);
    monoGrad.addColorStop(0, '#8e9e94');
    monoGrad.addColorStop(0.45, '#4c5750');
    monoGrad.addColorStop(1, '#1a211d');

    ctx.fillStyle = monoGrad;
    ctx.strokeStyle = '#0e1411';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.roundRect(-24, 12, 48, 8.5, 3);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-19, 14);
    ctx.lineTo(-15.5, -26);
    ctx.lineTo(0, -42);
    ctx.lineTo(15.5, -26);
    ctx.lineTo(19, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 250, 230, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, -42);
    ctx.lineTo(-15.5, -26);
    ctx.lineTo(-19, 14);
    ctx.lineTo(0, 14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#48a866';
    ctx.beginPath();
    ctx.ellipse(-6, -24, 7, 3.2, -0.45, 0, Math.PI * 2);
    ctx.fill();

    const glow = 0.8 + Math.sin(time * 2.5 + x * 0.01) * 0.2;
    ctx.strokeStyle = '#ffd96e';
    ctx.shadowColor = '#f2bf57';
    ctx.shadowBlur = 14 * glow;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, -27);
    ctx.lineTo(8, -11);
    ctx.lineTo(0, 5);
    ctx.lineTo(-8, -11);
    ctx.closePath();
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}
