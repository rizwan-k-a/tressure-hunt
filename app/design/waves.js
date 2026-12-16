'use client';
// Chroma waves: flowing, grainy colour bands behind every page. A small WebGL shader, no dependencies.
// The four colours come from palette.css (--wave-1 to --wave-4), so the waves change with Light/Dark.
import { memo, useEffect, useRef } from 'react';
import { whenIdle } from './idle';

const vertex = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
const fragment = `
precision mediump float;
uniform vec2 r; uniform float t; uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 uv = gl_FragCoord.xy / r;
  vec2 p = uv * vec2(r.x / r.y, 1.0);
  float w = p.y + 0.18 * sin(p.x * 2.2 + t * 0.25) + 0.12 * sin(p.x * 3.7 - t * 0.18 + p.y * 2.0) + 0.07 * sin(p.x * 6.1 + t * 0.31);
  float v = 0.5 + 0.5 * sin(w * 5.5 + 0.6 * sin(p.x * 1.3 - t * 0.2));
  float v2 = 0.5 + 0.5 * sin(w * 2.3 - t * 0.15 + p.x * 0.8);
  float m = clamp(v * 0.65 + v2 * 0.35, 0.0, 1.0);
  vec3 col = m < 0.33 ? mix(c0, c1, m / 0.33) : m < 0.66 ? mix(c1, c2, (m - 0.33) / 0.33) : mix(c2, c3, (m - 0.66) / 0.34);
  col += (h(gl_FragCoord.xy + fract(t)) - 0.5) * 0.035;
  gl_FragColor = vec4(col, 1.0);
}`;

const rgb = value => {
  const hex = value.trim().replace('#', '');
  const full = hex.length === 3 ? [...hex].map(c => c + c).join('') : hex;
  const n = parseInt(full || '000000', 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
};

// Set up the shader on an idle moment after load; returns the cleanup.
function start(el) {
  const gl = el?.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) return;
  const shader = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); return s; };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = name => gl.getUniformLocation(program, name);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function colours() {
    const style = getComputedStyle(document.documentElement);
    ['c0', 'c1', 'c2', 'c3'].forEach((name, i) => gl.uniform3fv(u(name), rgb(style.getPropertyValue(`--wave-${i + 1}`) || '#000')));
  }
  function size() {
    const scale = .5; // half resolution: the grain and blur hide it, and it keeps laptops cool
    el.width = Math.max(1, Math.round(innerWidth * scale));
    el.height = Math.max(1, Math.round(innerHeight * scale));
    gl.viewport(0, 0, el.width, el.height);
    gl.uniform2f(u('r'), el.width, el.height);
  }
  let frame = 0;
  let last = 0;
  // Slower on small or modest machines: the waves move slowly, so 15 fps still looks smooth.
  const interval = 1000 / ((navigator.hardwareConcurrency || 4) <= 4 || innerWidth < 760 ? 15 : 24);
  const began = performance.now();
  function draw(now) {
    if (now - last >= interval) {
      last = now;
      gl.uniform1f(u('t'), (now - began) / 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (!still) frame = requestAnimationFrame(draw);
  }
  colours();
  size();
  frame = requestAnimationFrame(now => { draw(now); el.classList.add('on'); });
  const onResize = () => { size(); if (still) requestAnimationFrame(draw); };
  addEventListener('resize', onResize);
  const theme = new MutationObserver(() => { colours(); if (still) { last = 0; requestAnimationFrame(draw); } });
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  const pause = () => { cancelAnimationFrame(frame); frame = 0; if (!document.hidden && !still) frame = requestAnimationFrame(draw); };
  document.addEventListener('visibilitychange', pause);
  return () => { cancelAnimationFrame(frame); removeEventListener('resize', onResize); theme.disconnect(); document.removeEventListener('visibilitychange', pause); };
}

export const ChromaWaves = memo(function ChromaWaves() {
  const canvas = useRef(null);
  useEffect(() => {
    let stop = null;
    const cancel = whenIdle(() => { stop = canvas.current ? start(canvas.current) : null; });
    return () => { cancel(); stop?.(); };
  }, []);
  return <canvas ref={canvas} className="chroma-waves" aria-hidden="true" />;
});
