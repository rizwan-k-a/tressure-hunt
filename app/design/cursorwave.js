'use client';
// Cursor wave: a grid of tiny coloured shapes (dots, squares, diamonds, triangles) that swell into a ripple
// around the pointer. Draws only while something moves; idle, it is one static frame. Plain canvas.
// The resting grid is drawn once to an offscreen layer; a moving frame copies it and redraws only the cells
// near the pointer or still settling, instead of every cell on screen.
import { memo, useEffect, useRef } from 'react';

const SHAPES = ['circle', 'square', 'diamond', 'triangle'];

export const CursorWave = memo(function CursorWave() {
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let ctx = el.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = matchMedia('(pointer: coarse)').matches;
    let cells = [];
    let colours = [];
    let base = null; // the resting grid, drawn once per size or theme
    let gap = 44;
    let ratio = 1;
    let live = new Set(); // cells that are swollen or settling
    let width = 0;
    let height = 0;
    let frame = 0;
    let pointer = { x: -1e4, y: -1e4, at: 0 };
    let energy = 0; // eases towards 1 while the pointer moves, back to 0 when it rests

    function palette() {
      const style = getComputedStyle(document.documentElement);
      colours = ['--px-yellow', '--px-orange', '--px-pink', '--px-mug', '--px-green', '--px-lilac', '--dot-purple']
        .map(name => style.getPropertyValue(name).trim() || '#888');
    }
    function build() {
      ratio = Math.min(devicePixelRatio || 1, 1.5);
      width = innerWidth;
      height = innerHeight;
      el.width = Math.round(width * ratio);
      el.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      gap = width < 700 ? 34 : 44;
      cells = [];
      live = new Set();
      let seed = 7;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let y = gap / 2; y < height; y += gap) {
        for (let x = gap / 2; x < width; x += gap) {
          cells.push({ x, y, shape: SHAPES[Math.floor(rand() * 4)], colour: Math.floor(rand() * 7), turn: rand() * Math.PI, scale: 0 });
        }
      }
    }
    function paintBase() {
      base = document.createElement('canvas');
      base.width = el.width;
      base.height = el.height;
      const real = ctx;
      ctx = base.getContext('2d');
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.globalAlpha = .35;
      for (const c of cells) shape(c, 2.4, 0);
      ctx = real;
    }
    function shape(c, size, scale = c.scale) {
      ctx.fillStyle = colours[c.colour];
      if (c.shape === 'circle') { ctx.beginPath(); ctx.arc(c.x, c.y, size / 2, 0, Math.PI * 2); ctx.fill(); return; }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.shape === 'diamond' ? Math.PI / 4 : c.turn * scale);
      if (c.shape === 'triangle') { ctx.beginPath(); ctx.moveTo(0, -size / 2); ctx.lineTo(size / 2, size / 2); ctx.lineTo(-size / 2, size / 2); ctx.fill(); }
      else ctx.fillRect(-size / 2, -size / 2, size, size);
      ctx.restore();
    }
    function draw(now) {
      frame = 0;
      if (!base) paintBase();
      const resting = now - pointer.at > 140;
      energy += ((resting ? 0 : 1) - energy) * .08;
      const radius = coarse ? 150 : 210;
      let moving = energy > .01;
      // Cells inside the pointer's reach join the live set; settled ones leave it.
      if (energy > .01) {
        for (const c of cells) if (Math.abs(c.x - pointer.x) < radius && Math.abs(c.y - pointer.y) < radius) live.add(c);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, el.width, el.height);
      ctx.drawImage(base, 0, 0);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      for (const c of live) {
        const d = Math.hypot(c.x - pointer.x, c.y - pointer.y);
        const near = d < radius ? (1 - d / radius) : 0;
        // A ring travels outwards from the pointer: the ripple.
        const ring = near > 0 ? Math.max(0, Math.sin(d / 26 - now / 140)) * near : 0;
        const target = near * near * energy + ring * .35 * energy;
        c.scale += (target - c.scale) * .2;
        if (Math.abs(target - c.scale) > .005) moving = true;
        else if (target === 0) { c.scale = 0; live.delete(c); continue; }
        // Cover the resting dot underneath, then draw the swollen shape.
        ctx.clearRect(c.x - 2, c.y - 2, 4, 4);
        ctx.globalAlpha = .35 + c.scale * .65;
        shape(c, 2.4 + c.scale * 22);
      }
      ctx.globalAlpha = 1;
      if (moving && !still) frame = requestAnimationFrame(draw);
    }
    const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };
    const move = event => { pointer = { x: event.clientX, y: event.clientY, at: performance.now() }; if (!still) wake(); };
    const resize = () => { build(); base = null; wake(); };
    palette();
    build();
    wake();
    addEventListener('pointermove', move, { passive: true });
    addEventListener('resize', resize);
    const theme = new MutationObserver(() => { palette(); base = null; wake(); });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => { cancelAnimationFrame(frame); removeEventListener('pointermove', move); removeEventListener('resize', resize); theme.disconnect(); };
  }, []);
  return <canvas ref={canvas} className="cursor-wave" aria-hidden="true" />;
});
