import { memo } from 'react';
// Pixel-art backdrop: flowers growing along the bottom, Office desk props (paper clips, staplers, mugs,
// sticky notes, pencils) drifting around the edges. One cell = one pixel; colours come from palette.css.
const ink = {
  Y: 'var(--px-yellow)', O: 'var(--px-orange)', B: 'var(--px-brown)', G: 'var(--px-green)', D: 'var(--px-leaf)',
  P: 'var(--px-pink)', W: 'var(--px-white)', S: 'var(--px-silver)', R: 'var(--px-red)', M: 'var(--px-mug)',
  C: 'var(--px-coffee)', N: 'var(--px-note)', K: 'var(--px-ink)', L: 'var(--px-lilac)'
};

export const sprites = {
  sunflower: [
    '...YY.YY...',
    '..YYYYYYY..',
    '.YYOBBBOYY.',
    'YYYBBBBBYYY',
    '.YYBBBBBYY.',
    'YYYBBBBBYYY',
    '.YYOBBBOYY.',
    '..YYYYYYY..',
    '...YY.YY...',
    '.....G.....',
    '..DD.G.....',
    '.DDGGG.....',
    '..D..G.DD..',
    '.....GGGD..',
    '.....G.D...',
    '.....G.....'
  ],
  tulip: [
    '.P.P.P.',
    '.PPPPP.',
    '.PPPPP.',
    '.PPPPP.',
    '..PPP..',
    '...G...',
    '.D.G...',
    'DDGG...',
    '.D.G.D.',
    '...GGD.',
    '...GD..',
    '...G...'
  ],
  daisy: [
    '..W.W..',
    '.WWWWW.',
    'WWWYWWW',
    '.WYYYW.',
    'WWWYWWW',
    '.WWWWW.',
    '..W.W..',
    '...G...',
    '..DG...',
    '...GD..',
    '...G...'
  ],
  bell: [
    '..L..',
    '.LLL.',
    '.LLL.',
    'L.L.L',
    '..G..',
    '.DG..',
    '..GD.',
    '..G..'
  ],
  clip: [
    '.SSSS.',
    'S....S',
    'S.SS.S',
    'S.S..S',
    'S.S..S',
    'S.S..S',
    'S.S..S',
    'S.S..S',
    'S....S',
    '.S..S.',
    '..SS..'
  ],
  mug: [
    '..W.W....',
    '...W.W...',
    'MMMMMMM..',
    'MCCCCCMMM',
    'MMMMMMM.M',
    'MWWWMMM.M',
    'MMMMMMMMM',
    'MMMMMMM..',
    '.MMMMM...'
  ],
  stapler: [
    '..RRRRRRRRRRR.',
    '.RRRRRRRRRRRRR',
    'KKKKKKKKKKKKKK',
    '...SSSSSSSSSS.',
    '.KKKKKKKKKKKKK',
    'KKKKKKKKKKKKKK'
  ],
  note: [
    'NNNNNNNN',
    'NNNNNNNN',
    'NKKKKKNN',
    'NNNNNNNN',
    'NKKKKNNN',
    'NNNNNNNN',
    'NNNNNNN.',
    'NNNNNN..'
  ],
  pencil: [
    'P.........',
    'SYYYYYYYOK',
    'P.........'
  ],
  heart: [
    '.RR.RR.',
    'RRRRRRR',
    'RRRRRRR',
    '.RRRRR.',
    '..RRR..',
    '...R...'
  ]
};

export function Sprite({ name, x, y, size = 6, className = '', delay = 0 }) {
  const rows = sprites[name];
  return <g className={`px-sprite px-sprite--${name} ${className}`} transform={`translate(${x} ${y}) scale(${size})`}
    style={{ animationDelay: `${delay}s` }}>
    {rows.flatMap((row, j) => [...row].map((cell, i) => cell === '.' ? null
      : <rect key={`${i}-${j}`} x={i} y={j} width="1.02" height="1.02" fill={ink[cell]} />))}
  </g>;
}

// Positions on a 1600 × 1000 field. Flowers stand on the bottom edge; props float near the sides and top.
const flowers = [
  ['sunflower', 20, 0], ['tulip', 110, 1.2], ['daisy', 170, .4], ['bell', 230, 2], ['sunflower', 300, .8], ['tulip', 390, 1.6],
  ['daisy', 470, .2], ['bell', 540, 1.1], ['tulip', 610, .6], ['sunflower', 700, 1.9], ['daisy', 790, 1.3], ['bell', 860, .3],
  ['tulip', 930, 1.7], ['sunflower', 1010, .5], ['daisy', 1100, 1.5], ['tulip', 1170, .9], ['bell', 1240, 0], ['sunflower', 1300, 1.4],
  ['daisy', 1390, .7], ['tulip', 1450, 1.8], ['sunflower', 1520, .1]
];
const props = [
  ['clip', 40, 140, 5, .2], ['note', 1500, 110, 6, 1.1], ['mug', 1470, 420, 6, .6], ['stapler', 30, 470, 5, 1.6],
  ['pencil', 1380, 260, 6, 2], ['heart', 70, 330, 5, .9], ['clip', 1540, 640, 5, 1.3], ['note', 60, 640, 6, .4],
  ['pencil', 640, 40, 5, 1.5], ['heart', 1050, 60, 5, .1], ['clip', 330, 70, 4, 2.2], ['mug', 1210, 120, 5, 1.8]
];

// Memoised: the page re-renders every second for the clock; the field never needs to.
export const PixelField = memo(function PixelField() {
  return <div className="pixel-field" aria-hidden="true">
    <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" focusable="false">
      <g className="pixel-field__props">{props.map(([name, x, y, size, delay], i) =>
        <Sprite key={i} name={name} x={x} y={y} size={size} delay={delay} className="px-float" />)}</g>
      <rect className="pixel-field__ground" x="0" y="988" width="1600" height="12" />
      <g className="pixel-field__flowers">{flowers.map(([name, x, delay], i) =>
        <Sprite key={i} name={name} x={x} y={988 - sprites[name].length * 6} delay={delay} className="px-sway" />)}</g>
    </svg>
  </div>;
});
