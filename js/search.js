// Tìm bài trên YouTube cho trang tĩnh:
// 1) YouTube Data API (nếu có khoá)  2) máy chủ Invidious công cộng  3) máy chủ Piped công cộng
import { app } from './store.js';

const PIPED_FALLBACK = ['https://pipedapi.kavin.rocks', 'https://pipedapi.adminforge.de', 'https://api.piped.yt', 'https://pipedapi.drgns.space', 'https://piped-api.privacy.com.de'];

async function getJSON(url, ms = 5000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

const decode = (s) => { const t = document.createElement('textarea'); t.innerHTML = s; return t.value; };
export const ytId = (u) => {
  try {
    const x = new URL(u), h = x.hostname.replace(/^(www|m|music)\./, '');
    if (h !== 'youtube.com' && h !== 'youtu.be') return null;
    let id = h === 'youtu.be' ? x.pathname.slice(1) : x.searchParams.get('v');
    const m = x.pathname.match(/\/(shorts|embed|live)\/([\w-]{11})/);
    if (m) id = m[2];
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
};

// danh sách máy chủ lấy động, nhớ máy chủ chạy được gần nhất
let invList = null, pipList = null;
const ls = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const good = { inv: ls('pomo.inv'), pip: ls('pomo.pip') };
function invidious() { return (invList ||= loadInv()); }
async function loadInv() {
  let l = [];
  try { l = (await getJSON('https://api.invidious.io/instances.json?sort_by=type,users', 5000)).filter(([, i]) => i.type === 'https' && i.api).map(([, i]) => i.uri); } catch { /* */ }
  return [...new Set([good.inv, ...l].filter(Boolean))].slice(0, 5);
}
function piped() { return (pipList ||= loadPiped()); }
async function loadPiped() {
  let l = [];
  try { l = (await getJSON('https://piped-instances.kavin.rocks/', 5000)).map((i) => i.api_url); } catch { /* */ }
  return [...new Set([good.pip, ...l, ...PIPED_FALLBACK].filter(Boolean))].slice(0, 5);
}
const remember = (k, u) => { good[k] = u; try { localStorage.setItem('pomo.' + k, u); } catch { /* */ } };

const viaKey = async (q) => {
  const j = await getJSON(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=20&q=${encodeURIComponent(q)}&key=${encodeURIComponent(app.music.key)}`);
  return j.items.map((i) => ({ id: i.id.videoId, title: decode(i.snippet.title), author: decode(i.snippet.channelTitle), live: i.snippet.liveBroadcastContent === 'live' }));
};
const viaInv = async (u, q) => {
  const j = await getJSON(`${u}/api/v1/search?q=${encodeURIComponent(q)}&type=video`);
  return j.filter((v) => v.type === 'video' && v.videoId).map((v) => ({ id: v.videoId, title: v.title, author: v.author, len: v.lengthSeconds, live: v.liveNow }));
};
const viaPiped = async (u, q) => {
  const j = await getJSON(`${u}/search?q=${encodeURIComponent(q)}&filter=videos`);
  return (j.items || []).filter((v) => v.url && v.url.includes('watch')).map((v) => ({ id: new URL('https://x' + v.url).searchParams.get('v'), title: v.title, author: v.uploaderName, len: v.duration > 0 ? v.duration : 0, live: v.duration === -1 }));
};

export async function search(q) {
  const id = ytId(q);
  if (id) return [await resolve(id)];
  if (app.music.key) { try { return clean(await viaKey(q)); } catch { /* thử nguồn khác */ } }
  // hỏi song song mọi máy chủ, lấy cái trả lời đầu tiên
  const any = (list, f) => Promise.any(list.map((u) => f(u).then((r) => { r = clean(r); if (!r.length) throw 0; return [u, r]; })));
  try { const [u, r] = await any(await invidious(), (u) => viaInv(u, q)); remember('inv', u); return r; } catch { /* */ }
  try { const [u, r] = await any(await piped(), (u) => viaPiped(u, q)); remember('pip', u); return r; } catch { /* */ }
  throw new Error('no-source');
}
const clean = (r) => r.filter((v) => v.id && /^[\w-]{11}$/.test(v.id)).slice(0, 24);

// tên bài cho link dán vào
export async function resolve(id) {
  try { const j = await getJSON(`https://noembed.com/embed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`, 4000); if (j.title) return { id, title: j.title, author: j.author_name || '' }; } catch { /* */ }
  return { id, title: '', author: '' };
}

// gợi ý khi gõ (JSONP của Google Suggest)
let sn = 0;
export function suggest(q) {
  return new Promise((res) => {
    const cb = '__sg' + ++sn, s = document.createElement('script');
    let done = false;
    const fin = (v) => { if (done) return; done = true; delete window[cb]; s.remove(); res(v); };
    window[cb] = (d) => fin((d[1] || []).map((x) => (Array.isArray(x) ? x[0] : x)).slice(0, 7));
    s.onerror = () => fin([]);
    setTimeout(() => fin([]), 3000);
    s.src = `https://suggestqueries.google.com/complete/search?client=youtube&ds=yt&hl=vi&q=${encodeURIComponent(q)}&callback=${cb}`;
    document.head.appendChild(s);
  });
}

// kệ playlist: lưu kết quả 24 giờ để mở lại nhanh, đỡ tốn lượt gọi
export async function shelf(q) {
  const k = 'pomo.shelf.' + q;
  try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && Date.now() - c.t < 864e5 && c.r.length) return c.r; } catch { /* */ }
  const r = await search(q);
  try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), r })); } catch { /* */ }
  return r;
}
