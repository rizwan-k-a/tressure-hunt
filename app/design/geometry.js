// Swiss-80s poster pieces. Colours come from ./palette.css, stage shapes from ./stages.css.
import { stageCutout } from './posters';

export const scenes = ['rooftop', 'boardroom', 'floor', 'cooler'];
const stageOf = { floor: 'a', cooler: 'b', rooftop: 'c', boardroom: 'd' };

export function sceneFor(stage) {
  if (stage === 1 || stage === 7) return 'rooftop';
  if (stage === 13) return 'floor';
  if (stage >= 14) return 'cooler';
  return scenes[stage % scenes.length];
}

export function ColorBar({ colors = ['var(--ink)', 'var(--newsprint)', 'var(--cobalt)'] }) {
  return <span className="color-bar" aria-hidden="true">{colors.map((color, i) => <i key={i} style={{ background: color }} />)}</span>;
}

const shapes = {
  a: <span className="stage-a__floor" />,
  b: <><span className="stage-b__circle" /><span className="stage-b__floor" /></>,
  c: <><span className="stage-c__wall" /><span className="stage-c__seam" /><span className="stage-c__seam stage-c__seam--v" /></>,
  d: <><span className="stage-d__blinds">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</span><span className="stage-d__plinth" /></>
};

export function Stage({ stage = 'a', className = '', children }) {
  const key = shapes[stage] ? stage : 'a';
  const cutout = stageCutout(key);
  return <div className={`stage stage-${key} ${className}`} aria-hidden={children ? undefined : 'true'}>
    {shapes[key]}
    {cutout && <img className="stage__cutout" src={cutout.src} alt={cutout.alt} />}
    {children}
  </div>;
}

export function Scene({ variant = 'rooftop', className = '' }) {
  return <Stage stage={stageOf[variant] ?? 'c'} className={className} />;
}

export function Poster({ variant, number, caption }) {
  return <figure className="poster">
    <Scene variant={variant} />
    <figcaption><span>{caption}</span><strong>/{number}</strong></figcaption>
  </figure>;
}
