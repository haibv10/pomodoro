import { app } from '../core/store.js';

const BLINK_INTERVAL = 800;

let blinkTimer = 0;

export const isBlinking = () => blinkTimer !== 0;

export function stopBlink() {
  clearInterval(blinkTimer);
  blinkTimer = 0;
}

function notify(message) {
  try {
    if (app.settings.notif && window.Notification?.permission === 'granted') {
      new Notification(message, { icon: 'assets/icons/icon-192.png' });
    }
  } catch {}
}

export function alertAway(message) {
  if (!document.hidden) return;
  stopBlink();
  let visible = false;
  blinkTimer = setInterval(() => {
    visible = !visible;
    document.title = visible ? `⏰ ${message}` : 'Pomodoro';
  }, BLINK_INTERVAL);
  notify(message);
}
