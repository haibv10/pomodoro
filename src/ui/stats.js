import { $, escapeHtml, replayClass } from '../core/dom.js';
import { app } from '../core/store.js';
import { clockTime, dayKey } from '../core/util.js';

const HEATMAP_WEEKS = 20;
const STREAK_LIMIT = 3650;

let lastPomodoros = null;
let lastHeatmap = '';

const pomodorosOn = (key) => +app.log[key]?.p || 0;

function streak(today) {
  const todayKey = dayKey(today);
  const day = new Date(today);
  let count = 0;
  for (let i = 0; i < STREAK_LIMIT; i++, day.setDate(day.getDate() - 1)) {
    const key = dayKey(day);
    if (pomodorosOn(key)) count++;
    else if (key !== todayKey) break;
  }
  return count;
}

function level(pomodoros, goal) {
  if (!pomodoros) return 0;
  const ratio = pomodoros / goal;
  return ratio < 0.34 ? 1 : ratio < 0.67 ? 2 : ratio < 1 ? 3 : 4;
}

function renderHeatmap(today, todayCount) {
  const { goal } = app.settings;
  const todayKey = dayKey(today);
  const weekday = (today.getDay() + 6) % 7;
  const start = new Date(today);
  start.setDate(today.getDate() - ((HEATMAP_WEEKS - 1) * 7 + weekday));
  let html = '';
  for (let i = 0; i < HEATMAP_WEEKS * 7; i++) {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    const key = dayKey(day);
    const count = pomodorosOn(key);
    const classes = [key === todayKey && 'today', day > today && 'fut'].filter(Boolean).join(' ');
    html += `<i data-l="${level(count, goal)}" class="${classes}" title="${day.getDate()}/${day.getMonth() + 1}: ${count} pomodoro" style="animation-delay:${Math.floor(i / 7) * 12}ms"></i>`;
  }
  const heatmap = $('#heat');
  const studiedDays = Object.values(app.log).filter((entry) => entry?.p > 0).length;
  heatmap.setAttribute(
    'aria-label',
    `Biểu đồ 20 tuần gần đây: ${studiedDays} ngày có học, hôm nay ${todayCount} pomodoro`,
  );
  if (html === lastHeatmap) return;
  lastHeatmap = html;
  heatmap.innerHTML = html;
}

function renderHistory(todayKey) {
  $('#hist').innerHTML = app.history
    .filter((entry) => dayKey(new Date(entry.e)) === todayKey)
    .reverse()
    .map((entry) => {
      const focus = entry.m === 'focus';
      const label = `${focus ? 'Tập trung' : 'Nghỉ'}${entry.t ? ` · ${escapeHtml(entry.t)}` : ''}`;
      return `<li><span class="num">${clockTime(entry.s)}–${clockTime(entry.e)}</span><span class="t"><i class="${focus ? '' : 'b'}"></i>${label}</span></li>`;
    })
    .join('');
}

export function renderStats() {
  const { goal } = app.settings;
  const today = new Date();
  const todayKey = dayKey(today);
  const entry = app.log[todayKey] || { p: 0, m: 0 };
  const pomodoros = +entry.p || 0;
  if (lastPomodoros !== null && pomodoros > lastPomodoros) {
    replayClass($('#sP'), 'bump');
    replayClass($('#sM'), 'bump');
  }
  lastPomodoros = pomodoros;
  $('#sP').textContent = String(pomodoros);
  $('#sG').textContent = `/ ${goal} pomodoro`;
  $('#sM').textContent = String(Math.round(+entry.m || 0));
  $('#sS').textContent = String(streak(today));
  $('#goalBar').style.width = `${Math.min(100, (pomodoros / goal) * 100)}%`;
  renderHeatmap(today, pomodoros);
  renderHistory(todayKey);
}
