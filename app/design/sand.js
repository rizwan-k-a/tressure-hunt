'use client';
// Sand chart: each bar is a glass tube that fills with pixel grains of sand poured from above.
// Plain canvas, no dependencies. The value printed over each tube is the number to read.
import { useEffect, useRef } from 'react';

const css = (el, name, fallback) => getComputedStyle(el).getPropertyValue(name).trim() || fallback;

export function SandChart({ bars, caption, unit }) {
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let grains = [];
    let layout = null;
    let start = 0;

    function build() {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      const width = el.clientWidth;
      const height = el.clientHeight;
      el.width = Math.round(width * ratio);
      el.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const max = Math.max(...bars.map(([, value]) => value)) * 1.15;
      const gap = Math.max(10, width * .04);
      const tube = (width - gap * (bars.length + 1)) / bars.length;
      const top = 28;
      const bottom = height - 30;
      const grain = Math.max(3, Math.round(tube / 16));
      const cols = Math.floor((tube - 6) / grain);
      layout = { width, height, gap, tube, top, bottom, grain, cols, max };
      grains = [];
      bars.forEach(([, value], b) => {
        const x0 = gap + b * (tube + gap) + (tube - cols * grain) / 2;
        const rows = Math.round(((bottom - top) * (value / max)) / grain);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            grains.push({
              x: x0 + c * grain, ty: bottom - (r + 1) * grain,
              delay: b * 120 + r * 26 + Math.random() * 260,
              drift: (Math.random() - .5) * tube * .3,
              shade: Math.random()
            });
          }
        }
      });
      start = performance.now();
    }

    // Theme colours are read once (and again when the theme changes), not on every frame.
    let colours = null;
    function readColours() {
      colours = {
        sand: css(el, '--sand', '#E3A646'), sandDark: css(el, '--sand-dark', '#C9653D'), glass: css(el, '--line', '#DEE2DE'),
        text: css(el, '--head', '#2C2C2C'), muted: css(el, '--muted', '#646464'), font: css(el, '--font-pixel', '') || 'monospace'
      };
    }
    readColours();
    function draw(now) {
      const { width, height, gap, tube, top, bottom, grain } = layout;
      const { sand, sandDark, glass, text, muted, font } = colours;
      ctx.clearRect(0, 0, width, height);
      const t = still ? Infinity : now - start;
      let settled = true;
      for (const g of grains) {
        const age = t - g.delay;
        if (age < 0) { settled = false; continue; }
        const fall = Math.min(1, age / 520);
        if (fall < 1) settled = false;
        const eased = fall * fall;
        const y = top - 40 + (g.ty - top + 40) * eased;
        const x = g.x + g.drift * (1 - eased);
        ctx.fillStyle = g.shade > .82 ? sandDark : sand;
        ctx.globalAlpha = g.shade > .82 ? .9 : 1;
        ctx.fillRect(Math.round(x), Math.round(y), grain - .5, grain - .5);
      }
      ctx.globalAlpha = 1;
      // Glass tubes and labels on top of the sand.
      bars.forEach(([label, value], b) => {
        const x = gap + b * (tube + gap);
        ctx.strokeStyle = glass;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x, top, tube, bottom - top, [4, 4, 10, 10]);
        ctx.stroke();
        const level = bottom - ((bottom - top) * value) / layout.max;
        ctx.fillStyle = text;
        ctx.font = `600 ${Math.max(12, Math.min(18, tube / 4))}px ${font}, monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(String(value), x + tube / 2, Math.max(top + 16, level - 8));
        ctx.fillStyle = muted;
        ctx.font = `500 ${Math.max(11, Math.min(14, tube / 5))}px ${font}, monospace`;
        ctx.fillText(label, x + tube / 2, height - 10);
      });
      if (!settled) frame = requestAnimationFrame(draw);
    }

    build();
    frame = requestAnimationFrame(draw);
    const resize = new ResizeObserver(() => {
      if (Math.abs(el.clientWidth - layout.width) < 2 && Math.abs(el.clientHeight - layout.height) < 2) return;
      cancelAnimationFrame(frame); build(); start -= 1e9; frame = requestAnimationFrame(draw);
    });
    resize.observe(el);
    const theme = new MutationObserver(() => { readColours(); cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => { cancelAnimationFrame(frame); resize.disconnect(); theme.disconnect(); };
  }, [JSON.stringify(bars)]); // the game state refreshes every few seconds; pour again only when the data changes

  return <figure className="chart sand-chart">
    <canvas ref={canvas} className="sand-chart__canvas" role="img"
      aria-label={`Sand chart, ${caption ?? unit}: ${bars.map(([label, value]) => `${label} ${value}`).join(', ')}`} />
    <figcaption>{caption ?? `${unit} sold`}</figcaption>
  </figure>;
}
