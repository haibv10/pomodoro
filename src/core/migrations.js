const MIGRATIONS = [
  (data) => {
    if (data.cfg?.amb === 'yt') data.cfg.amb = 'none';
  },
  (data) => {
    const { music } = data;
    if (!music || typeof music !== 'object') return;
    if (!music.syncV) Object.assign(music, { sync: true, breakMode: music.breakList ? 'list' : 'pause' });
    delete music.syncV;
  },
];

export const DATA_VERSION = MIGRATIONS.length;

export function migrate(data) {
  const upgraded = structuredClone(data);
  const from = Number.isInteger(upgraded.v) ? Math.min(Math.max(upgraded.v, 0), DATA_VERSION) : 0;
  MIGRATIONS.slice(from).forEach((step) => step(upgraded));
  upgraded.v = DATA_VERSION;
  return upgraded;
}
