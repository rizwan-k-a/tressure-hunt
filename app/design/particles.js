'use client';
// Particle text: the title drawn as a grid of dots in a green-blue-pink-purple sweep (dark), or with the
// word and the number in two solid colours (light, --title-word and --title-num).
// Dots fly in on load and scatter away from the pointer, then spring back. Plain canvas, no dependencies.
import { useEffect, useRef } from 'react';

export function ParticleText({ text, className = '' }) {
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let dots = [];
    let frame = 0;
    let pointer = { x: -1e4, y: -1e4 };
    let alive = true;

    function build() {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      const width = el.clientWidth;
      const height = el.clientHeight;
      el.width = Math.round(width * ratio);
      el.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const style = getComputedStyle(el);
      const family = style.getPropertyValue('--particle-font').trim() || 'sans-serif';
      const stops = ['--title-dot-1', '--title-dot-2', '--title-dot-3', '--title-dot-4'].map(name => style.getPropertyValue(name).trim() || '#888');
      // Light sky: deeper colours, fuller dots and a 1px shadow so the title reads; dark sky keeps the bright, airy dots.
      const shadow = style.getPropertyValue('--title-dot-shadow').trim();
      const fill = parseFloat(style.getPropertyValue('--title-dot-fill')) || .62;
      // Light sky: two solid colours instead of the sweep, the word in one and the number in the other.
      const word = style.getPropertyValue('--title-word').trim();
      const number = style.getPropertyValue('--title-num').trim();
      const split = word && number ? text.lastIndexOf(' ') + 1 : 0;
      // Fit the text to the canvas, then sample it on a grid.
      const probe = document.createElement('canvas').getContext('2d');
      let size = height * .92;
      probe.font = `700 ${size}px ${family}`;
      const measured = probe.measureText(text).width;
      if (measured > width * .98) size *= (width * .98) / measured;
      const off = document.createElement('canvas');
      off.width = Math.ceil(width);
      off.height = Math.ceil(height);
      const o = off.getContext('2d', { willReadFrequently: true });
      o.font = `700 ${size}px ${family}`;
      o.textBaseline = 'middle';
      o.fillStyle = '#000';
      o.fillText(text, 0, height / 2);
      const pixels = o.getImageData(0, 0, off.width, off.height).data;
      const step = Math.max(4, Math.round(size / 26));
      const textWidth = Math.min(width, o.measureText(text).width);
      // The colour sweep flows slowly across the title: a strip twice the text wide (green to purple and
      // back), repeated twice so it can slide by one strip and loop without a seam.
      const strip = Math.max(1, textWidth) * 2;
      const cycle = [...stops, ...stops.slice(1, -1).reverse()];
      const sweep = offset => {
        const g = ctx.createLinearGradient(-offset, 0, -offset + strip * 2, 0);
        const n = cycle.length * 2;
        for (let i = 0; i <= n; i++) g.addColorStop(i / n, cycle[i % cycle.length]);
        return g;
      };
      const gradient = sweep(0);
      const splitX = split ? o.measureText(text.slice(0, split)).width - step : 0;
      dots = [];
      for (let y = 0; y < off.height; y += step) {
        for (let x = 0; x < off.width; x += step) {
          if (pixels[(y * off.width + x) * 4 + 3] > 128) {
            dots.push({ tone: split && x >= splitX ? number : word, hx: x, hy: y, x: still ? x : Math.random() * width, y: still ? y : Math.random() * height, vx: 0, vy: 0 });
          }
        }
      }
      return { width, height, step, gradient, sweep, strip, solid: !!split, shadow: shadow && shadow !== 'transparent' ? shadow : '', fill };
    }

    let view = null;
    const began = performance.now();
    let last = 0;
    function draw(now = performance.now()) {
      if (!alive) return;
      frame = 0;
      const { width, height, step, sweep, strip, solid, shadow, fill } = view;
      // About 30 fps for the colour flow alone; full rate while dots are flying.
      const settled = dots.every(d => d.settled);
      if (!still && settled && now - last < 32) { frame = requestAnimationFrame(draw); return; }
      // Solid colours have nothing left to animate once the dots are home: stop until the pointer moves.
      const idle = solid && settled && view.drawn;
      last = now;
      if (idle) { frame = 0; return; }
      const gradient = still || solid ? view.gradient : sweep(((now - began) / 9000 % 1) * strip);
      const size = step * fill;
      ctx.clearRect(0, 0, width, height);
      if (shadow) {
        ctx.fillStyle = shadow;
        for (const d of dots) ctx.fillRect(d.x + 1, d.y + 1, size, size);
      }
      ctx.fillStyle = gradient;
      const radius = step * 7;
      for (const d of dots) {
        const dx = d.x - pointer.x;
        const dy = d.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist < radius && dist > 0) {
          const push = (1 - dist / radius) * 2.4;
          d.vx += (dx / dist) * push;
          d.vy += (dy / dist) * push;
        }
        d.vx = (d.vx + (d.hx - d.x) * .06) * .82;
        d.vy = (d.vy + (d.hy - d.y) * .06) * .82;
        d.x += d.vx;
        d.y += d.vy;
        d.settled = !(Math.abs(d.vx) + Math.abs(d.vy) > .02 || Math.abs(d.hx - d.x) > .3);
        if (solid) ctx.fillStyle = d.tone;
        ctx.fillRect(d.x, d.y, size, size);
      }
      view.drawn = settled;
      // The colours keep flowing (one slow loop every 9 s); reduced motion gets one still frame.
      if (!still) frame = requestAnimationFrame(draw);
    }
    const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };
    const move = event => {
      const box = el.getBoundingClientRect();
      pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      if (!still) wake();
    };
    const leave = () => { pointer = { x: -1e4, y: -1e4 }; wake(); };
    const start = () => { view = build(); wake(); };
    (document.fonts?.ready ?? Promise.resolve()).then(() => alive && start());
    const resize = new ResizeObserver(() => { if (view && Math.abs(el.clientWidth - view.width) > 2) start(); });
    resize.observe(el);
    // A theme switch recolours the dots where they are, without the fly-in.
    const theme = new MutationObserver(() => {
      if (!view) return;
      const keep = dots;
      view = build();
      dots = dots.map((d, i) => keep[i] ? { ...d, x: keep[i].x, y: keep[i].y, vx: keep[i].vx, vy: keep[i].vy } : d);
      wake();
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { alive = false; cancelAnimationFrame(frame); resize.disconnect(); theme.disconnect(); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [text]);
  return <canvas ref={canvas} className={`particle-text ${className}`} aria-hidden="true" />;
}
