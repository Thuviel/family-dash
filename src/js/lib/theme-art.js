const SVG_NS = 'http://www.w3.org/2000/svg';

const createSvgEl = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
};

// Render a crisp multi-color illustrated SVG sticker for a themed panel header or card.
const buildSticker = (shapes, { size = 26, viewBox = '0 0 32 32', className = 'theme-sticker' } = {}) => {
  const svg = createSvgEl('svg', {
    viewBox,
    width: size,
    height: size,
    class: className,
    'aria-hidden': 'true',
  });
  for (const [tag, attrs] of shapes) {
    svg.appendChild(createSvgEl(tag, attrs));
  }
  return svg;
};

const POKEMON_STICKERS = {
  // Classic glossy red-and-white Pokéball.
  calendar: [
    ['circle', { cx: 16, cy: 16, r: 13.5, fill: '#ffffff', stroke: '#1e293b', 'stroke-width': 2.2 }],
    ['path', { d: 'M2.5 16a13.5 13.5 0 0 1 27 0Z', fill: '#dc2626', stroke: '#1e293b', 'stroke-width': 2.2 }],
    ['rect', { x: 2.5, y: 14.3, width: 27, height: 3.4, fill: '#1e293b' }],
    ['circle', { cx: 16, cy: 16, r: 4.5, fill: '#ffffff', stroke: '#1e293b', 'stroke-width': 2.2 }],
    ['circle', { cx: 16, cy: 16, r: 1.8, fill: '#e2e8f0' }],
    ['ellipse', { cx: 11, cy: 9.5, rx: 3.2, ry: 1.7, fill: '#ffffff', opacity: '0.55', transform: 'rotate(-22 11 9.5)' }],
  ],
  // Electric yellow lightning bolt.
  chores: [
    ['path', { d: 'M18.5 2.5 6.5 17.5h8.2L12.5 29.5l13-15.5h-8.2Z', fill: '#facc15', stroke: '#1e293b', 'stroke-width': 2.1, 'stroke-linejoin': 'round' }],
    ['path', { d: 'M16.8 6.5 10.6 15h4.2', fill: 'none', stroke: '#fef9c3', 'stroke-width': 1.8, 'stroke-linecap': 'round' }],
  ],
  // Blue-and-red Great Ball.
  shopping: [
    ['circle', { cx: 16, cy: 16, r: 13.5, fill: '#ffffff', stroke: '#1e293b', 'stroke-width': 2.2 }],
    ['path', { d: 'M2.5 16a13.5 13.5 0 0 1 27 0Z', fill: '#2563eb', stroke: '#1e293b', 'stroke-width': 2.2 }],
    ['path', { d: 'M6 9.5 11.5 13l-2 2.5L4.5 12Z', fill: '#ef4444' }],
    ['path', { d: 'M26 9.5 20.5 13l2 2.5 5-3.5Z', fill: '#ef4444' }],
    ['rect', { x: 2.5, y: 14.3, width: 27, height: 3.4, fill: '#1e293b' }],
    ['circle', { cx: 16, cy: 16, r: 4.5, fill: '#ffffff', stroke: '#1e293b', 'stroke-width': 2.2 }],
  ],
  // Plump blue Poké-berry with green leaves.
  meals: [
    ['path', { d: 'M16 10c-2-4.5-6.5-5.5-8.5-4.5 1 3 3.5 5.5 8.5 5.5Z', fill: '#22c55e', stroke: '#1e293b', 'stroke-width': 1.8, 'stroke-linejoin': 'round' }],
    ['path', { d: 'M16 10c2-4.5 6.5-5.5 8.5-4.5-1 3-3.5 5.5-8.5 5.5Z', fill: '#16a34a', stroke: '#1e293b', 'stroke-width': 1.8, 'stroke-linejoin': 'round' }],
    ['circle', { cx: 16, cy: 19.5, r: 9.8, fill: '#3b82f6', stroke: '#1e293b', 'stroke-width': 2.1 }],
    ['ellipse', { cx: 12.5, cy: 16, rx: 2.8, ry: 1.8, fill: '#bfdbfe', opacity: '0.85', transform: 'rotate(-28 12.5 16)' }],
  ],
  // Sparkling golden Gym Badge.
  notes: [
    ['path', { d: 'M16 3 26.5 9.2v13.6L16 29 5.5 22.8V9.2Z', fill: '#facc15', stroke: '#1e293b', 'stroke-width': 2.1, 'stroke-linejoin': 'round' }],
    ['path', { d: 'M16 7.5 22.8 11.5v9L16 24.5 9.2 20.5v-9Z', fill: '#fde047', stroke: '#ca8a04', 'stroke-width': 1.4 }],
    ['path', { d: 'M16 11l1.5 3.3 3.5.5-2.5 2.4.6 3.5-3.1-1.7-3.1 1.7.6-3.5-2.5-2.4 3.5-.5Z', fill: '#ffffff' }],
  ],
  // Festive purple-and-pink Master-style celebration ball.
  dates: [
    ['circle', { cx: 16, cy: 16, r: 13.5, fill: '#ffffff', stroke: '#1e293b', 'stroke-width': 2.2 }],
    ['path', { d: 'M2.5 16a13.5 13.5 0 0 1 27 0Z', fill: '#7c3aed', stroke: '#1e293b', 'stroke-width': 2.2 }],
    ['circle', { cx: 9.5, cy: 9.8, r: 3.2, fill: '#ec4899' }],
    ['circle', { cx: 22.5, cy: 9.8, r: 3.2, fill: '#ec4899' }],
    ['rect', { x: 2.5, y: 14.3, width: 27, height: 3.4, fill: '#1e293b' }],
    ['circle', { cx: 16, cy: 16, r: 4.5, fill: '#ffffff', stroke: '#1e293b', 'stroke-width': 2.2 }],
  ],
};

const MARIO_STICKERS = {
  // Cheerful red-and-white Super Mushroom.
  calendar: [
    ['path', { d: 'M9.5 18.5h13v7a3.5 3.5 0 0 1-3.5 3.5h-6a3.5 3.5 0 0 1-3.5-3.5Z', fill: '#fde6c4', stroke: '#1e293b', 'stroke-width': 2.1 }],
    ['path', { d: 'M3.5 18.5C3.5 9.5 8.8 3.5 16 3.5s12.5 6 12.5 15c0 1.4-1.1 2.2-2.5 2.2H6c-1.4 0-2.5-.8-2.5-2.2Z', fill: '#e11d1d', stroke: '#1e293b', 'stroke-width': 2.1 }],
    ['circle', { cx: 16, cy: 10.5, r: 3.8, fill: '#ffffff' }],
    ['circle', { cx: 8, cy: 15, r: 2.4, fill: '#ffffff' }],
    ['circle', { cx: 24, cy: 15, r: 2.4, fill: '#ffffff' }],
    ['rect', { x: 12.5, y: 21.8, width: 2, height: 4, rx: 1, fill: '#1e293b' }],
    ['rect', { x: 17.5, y: 21.8, width: 2, height: 4, rx: 1, fill: '#1e293b' }],
  ],
  // Gleaming golden Super Star with cute eyes.
  chores: [
    ['path', { d: 'M16 2.8 20.1 11l9 1.3-6.5 6.4 1.5 9L16 23.4 7.9 27.7l1.5-9-6.5-6.4 9-1.3Z', fill: '#facc15', stroke: '#1e293b', 'stroke-width': 2.1, 'stroke-linejoin': 'round' }],
    ['rect', { x: 12.8, y: 12.5, width: 2, height: 5.2, rx: 1, fill: '#1e293b' }],
    ['rect', { x: 17.2, y: 12.5, width: 2, height: 5.2, rx: 1, fill: '#1e293b' }],
  ],
  // Chunky Gold Coin.
  shopping: [
    ['ellipse', { cx: 16, cy: 16, rx: 10.5, ry: 13, fill: '#facc15', stroke: '#1e293b', 'stroke-width': 2.2 }],
    ['ellipse', { cx: 16, cy: 16, rx: 7.2, ry: 9.5, fill: '#fde047', stroke: '#b45309', 'stroke-width': 1.5 }],
    ['rect', { x: 14.4, y: 10.2, width: 3.2, height: 11.6, rx: 1.5, fill: '#f59e0b', stroke: '#92400e', 'stroke-width': 1.1 }],
  ],
  // Bright Fire Flower.
  meals: [
    ['path', { d: 'M16 19v10', stroke: '#16a34a', 'stroke-width': 3.2, 'stroke-linecap': 'round' }],
    ['path', { d: 'M16 26c-4.5 0-7.5-1.5-8.5-4.5 3.5-.5 6.5 1 8.5 4.5Z', fill: '#22c55e', stroke: '#1e293b', 'stroke-width': 1.7, 'stroke-linejoin': 'round' }],
    ['path', { d: 'M16 26c4.5 0 7.5-1.5 8.5-4.5-3.5-.5-6.5 1-8.5 4.5Z', fill: '#22c55e', stroke: '#1e293b', 'stroke-width': 1.7, 'stroke-linejoin': 'round' }],
    ['ellipse', { cx: 16, cy: 12, rx: 11.5, ry: 8.5, fill: '#ef4444', stroke: '#1e293b', 'stroke-width': 2.1 }],
    ['ellipse', { cx: 16, cy: 12, rx: 8.2, ry: 5.8, fill: '#facc15' }],
    ['ellipse', { cx: 16, cy: 12, rx: 4.8, ry: 3.5, fill: '#ffffff' }],
    ['rect', { x: 13.7, y: 10.2, width: 1.5, height: 3.4, rx: 0.7, fill: '#1e293b' }],
    ['rect', { x: 16.8, y: 10.2, width: 1.5, height: 3.4, rx: 0.7, fill: '#1e293b' }],
  ],
  // Iconic golden Question Block with rivets.
  notes: [
    ['rect', { x: 3.5, y: 3.5, width: 25, height: 25, rx: 4, fill: '#f59e0b', stroke: '#1e293b', 'stroke-width': 2.2 }],
    ['rect', { x: 5.5, y: 5.5, width: 21, height: 21, rx: 2.5, fill: '#facc15' }],
    ['circle', { cx: 7.6, cy: 7.6, r: 1.2, fill: '#92400e' }],
    ['circle', { cx: 24.4, cy: 7.6, r: 1.2, fill: '#92400e' }],
    ['circle', { cx: 7.6, cy: 24.4, r: 1.2, fill: '#92400e' }],
    ['circle', { cx: 24.4, cy: 24.4, r: 1.2, fill: '#92400e' }],
    ['path', { d: 'M12.5 12.2a3.6 3.6 0 1 1 5.6 3c-1.2.8-2.1 1.4-2.1 2.8v.6', fill: 'none', stroke: '#ffffff', 'stroke-width': 3, 'stroke-linecap': 'round' }],
    ['circle', { cx: 16, cy: 22.8, r: 1.7, fill: '#ffffff' }],
  ],
  // Festive emerald 1-UP Mushroom for birthdays and countdowns.
  dates: [
    ['path', { d: 'M9.5 18.5h13v7a3.5 3.5 0 0 1-3.5 3.5h-6a3.5 3.5 0 0 1-3.5-3.5Z', fill: '#fde6c4', stroke: '#1e293b', 'stroke-width': 2.1 }],
    ['path', { d: 'M3.5 18.5C3.5 9.5 8.8 3.5 16 3.5s12.5 6 12.5 15c0 1.4-1.1 2.2-2.5 2.2H6c-1.4 0-2.5-.8-2.5-2.2Z', fill: '#16a34a', stroke: '#1e293b', 'stroke-width': 2.1 }],
    ['circle', { cx: 16, cy: 10.5, r: 3.8, fill: '#ffffff' }],
    ['circle', { cx: 8, cy: 15, r: 2.4, fill: '#ffffff' }],
    ['circle', { cx: 24, cy: 15, r: 2.4, fill: '#ffffff' }],
    ['rect', { x: 12.5, y: 21.8, width: 2, height: 4, rx: 1, fill: '#1e293b' }],
    ['rect', { x: 17.5, y: 21.8, width: 2, height: 4, rx: 1, fill: '#1e293b' }],
  ],
};

// Warm minimalist editorial thumbnail for the Standaard theme card in Settings.
export const renderDefaultThemePreview = (resolvedMode = 'light') => {
  const isDark = resolvedMode === 'dark';
  const sky = isDark ? '#1e1c1a' : '#f4f0e8';
  const orb = isDark ? '#f0ca80' : '#efb868';
  const hillBack = isDark ? '#2a2623' : '#e6ddd0';
  const hillFront = isDark ? '#322d29' : '#dbd0c0';
  const wall = isDark ? '#2d2926' : '#fffdf9';
  const roof = isDark ? '#e07a5f' : '#c2593f';
  const door = isDark ? '#5a9484' : '#4d7c6f';
  const tree = isDark ? '#5a9484' : '#4d7c6f';
  const windowGlow = isDark ? '#f6d379' : '#d9e6ee';

  const shapes = [
    ['rect', { x: 0, y: 0, width: 180, height: 101, fill: sky }],
    ['circle', { cx: 142, cy: 27, r: 14, fill: orb, opacity: isDark ? '0.9' : '0.88' }],
  ];
  if (isDark) {
    shapes.push(
      ['circle', { cx: 148, cy: 24, r: 12, fill: sky }],
      ['circle', { cx: 28, cy: 20, r: 1.5, fill: '#f3ede3', opacity: '0.75' }],
      ['circle', { cx: 56, cy: 14, r: 1.2, fill: '#f3ede3', opacity: '0.6' }],
      ['circle', { cx: 108, cy: 18, r: 1.4, fill: '#f3ede3', opacity: '0.7' }],
    );
  }
  shapes.push(
    ['path', { d: 'M0 74 Q48 58 98 71 T180 67 L180 101 L0 101 Z', fill: hillBack }],
    ['path', { d: 'M0 84 Q60 74 122 84 T180 80 L180 101 L0 101 Z', fill: hillFront }],
    ['path', { d: 'M56 46 L90 22 L124 46 L124 82 L56 82 Z', fill: wall, stroke: roof, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }],
    ['path', { d: 'M49 48 L90 19 L131 48', fill: 'none', stroke: roof, 'stroke-width': 4.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }],
    ['rect', { x: 83, y: 58, width: 14, height: 24, rx: 2.5, fill: door }],
    ['rect', { x: 64, y: 55, width: 11, height: 11, rx: 2, fill: windowGlow, stroke: roof, 'stroke-width': 1.4 }],
    ['rect', { x: 105, y: 55, width: 11, height: 11, rx: 2, fill: windowGlow, stroke: roof, 'stroke-width': 1.4 }],
    ['circle', { cx: 30, cy: 66, r: 12, fill: tree, opacity: '0.92' }],
    ['rect', { x: 28.5, y: 74, width: 3, height: 12, fill: '#7d5642' }],
    ['circle', { cx: 152, cy: 70, r: 9.5, fill: tree, opacity: '0.82' }],
    ['rect', { x: 150.8, y: 76, width: 2.6, height: 10, fill: '#7d5642' }],
  );

  const svg = buildSticker(shapes, {
    size: 180,
    viewBox: '0 0 180 101',
    className: 'theme-card-art-svg',
  });
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  return svg;
};

export const renderPanelSticker = (styleTheme, panelKey, { size = 28 } = {}) => {
  if (styleTheme === 'pokemon' && Object.hasOwn(POKEMON_STICKERS, panelKey)) {
    return buildSticker(POKEMON_STICKERS[panelKey], { size });
  }
  if (styleTheme === 'mario' && Object.hasOwn(MARIO_STICKERS, panelKey)) {
    return buildSticker(MARIO_STICKERS[panelKey], { size });
  }
  return null;
};
