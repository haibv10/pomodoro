export const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

export const random = (min, max) => min + Math.random() * (max - min);

export const pad2 = (value) => String(value).padStart(2, '0');

export const dayKey = (date) => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

export function clockTime(timestamp) {
  const date = new Date(timestamp);
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatCountdown(ms) {
  const total = Math.ceil(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return `${hours ? `${hours}:${pad2(minutes)}` : pad2(minutes)}:${pad2(total % 60)}`;
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return `${hours ? `${hours}:${pad2(minutes)}` : minutes}:${pad2(total % 60)}`;
}
