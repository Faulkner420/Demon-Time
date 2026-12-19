import { useEffect, useRef } from 'react';
import { Flame, Droplets, Leaf, Wind, Zap, Mountain, Snowflake, Sun, Moon, Sparkles, Skull, Shield } from 'lucide-react';
import { getCreatureById, ELEMENT_META } from '../game/data';
import { drawCreature } from '../game/sprites';
import type { ElementType } from '../game/types';

export function ElementIcon({ element, className = 'w-4 h-4' }: { element: ElementType; className?: string }) {
  const color = ELEMENT_META[element].color;
  const props = { className, style: { color } };
  switch (element) {
    case 'fire':
      return <Flame {...props} />;
    case 'water':
      return <Droplets {...props} />;
    case 'nature':
      return <Leaf {...props} />;
    case 'wind':
      return <Wind {...props} />;
    case 'thunder':
      return <Zap {...props} />;
    case 'earth':
      return <Mountain {...props} />;
    case 'ice':
      return <Snowflake {...props} />;
    case 'light':
      return <Sun {...props} />;
    case 'shadow':
      return <Moon {...props} />;
    case 'arcane':
      return <Sparkles {...props} />;
    case 'poison':
      return <Skull {...props} />;
    case 'steel':
      return <Shield {...props} />;
  }
}

export function CreatureCanvasIcon({
  creatureId,
  shiny = false,
  size = 52,
  className = '',
}: {
  creatureId: string;
  shiny?: boolean;
  size?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const def = getCreatureById(creatureId);
    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, size, size);
      drawCreature(ctx, def, size / 2, size / 2 + 2, t, shiny, size / 38, 1);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [creatureId, shiny, size]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size }}
      className={className}
      aria-hidden="true"
    />
  );
}
