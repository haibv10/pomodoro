const svg = (body) => `<svg class="i" viewBox="0 0 24 24">${body}</svg>`;

export const ICONS = {
  play: svg('<path d="m6 4 14 8-14 8z"/>'),
  pause: svg('<path d="M7 4h3v16H7zM14 4h3v16h-3z"/>'),
  playSolid: svg('<path d="m7 4 13 8-13 8z" fill="currentColor"/>'),
  pauseSolid: svg('<path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z" fill="currentColor" stroke="none"/>'),
  close: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  add: svg('<path d="M12 5v14M5 12h14"/>'),
  back: svg('<path d="m15 18-6-6 6-6"/>'),
  shuffle: svg('<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'),
  trash: svg('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'),
};
