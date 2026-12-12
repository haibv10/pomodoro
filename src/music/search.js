import { app } from '../core/store.js';

const VIDEO_ID = /^[\w-]{11}$/;
const RESULT_LIMIT = 24;
const SERVER_LIMIT = 5;
const SUGGEST_LIMIT = 7;
const SUGGEST_TIMEOUT = 2500;
const SHELF_TTL = 864e5;
const INVIDIOUS_DIRECTORY = 'https://api.invidious.io/instances.json?sort_by=type,users';
const PIPED_DIRECTORY = 'https://piped-instances.kavin.rocks/';
const PIPED_FALLBACK = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://api.piped.yt',
  'https://pipedapi.drgns.space',
  'https://piped-api.privacy.com.de',
];

export const isVideoId = (id) => typeof id === 'string' && VIDEO_ID.test(id);

function readLocal(key) {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function writeLocal(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

async function getJSON(url, timeout = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(String(response.status));
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(text) {
  const element = document.createElement('textarea');
  element.innerHTML = text;
  return element.value;
}

export function videoIdFromUrl(text) {
  try {
    const url = new URL(text);
    const host = url.hostname.replace(/^(www|m|music)\./, '');
    if (host !== 'youtube.com' && host !== 'youtu.be') return null;
    const path = url.pathname.match(/\/(shorts|embed|live)\/([\w-]{11})/);
    const id = path ? path[2] : host === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v');
    return isVideoId(id) ? id : null;
  } catch {
    return null;
  }
}

const workingServer = { inv: readLocal('pomo.inv'), pip: readLocal('pomo.pip') };
const serverLists = { inv: null, pip: null };

const uniqueServers = (...lists) => [...new Set(lists.flat().filter(Boolean))].slice(0, SERVER_LIMIT);

async function loadInvidious() {
  let servers = [];
  try {
    const directory = await getJSON(INVIDIOUS_DIRECTORY);
    servers = directory.filter(([, info]) => info.type === 'https' && info.api).map(([, info]) => info.uri);
  } catch {}
  return uniqueServers([workingServer.inv], servers);
}

async function loadPiped() {
  let servers = [];
  try {
    servers = (await getJSON(PIPED_DIRECTORY)).map((info) => info.api_url);
  } catch {}
  return uniqueServers([workingServer.pip], servers, PIPED_FALLBACK);
}

const invidiousServers = () => (serverLists.inv ||= loadInvidious());
const pipedServers = () => (serverLists.pip ||= loadPiped());

function remember(kind, server) {
  workingServer[kind] = server;
  writeLocal(`pomo.${kind}`, server);
}

async function searchYouTubeApi(query) {
  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoEmbeddable: 'true',
    maxResults: '20',
    q: query,
    key: app.music.key,
  });
  const data = await getJSON(`https://www.googleapis.com/youtube/v3/search?${params}`);
  return data.items.map((item) => ({
    id: item.id.videoId,
    title: decodeEntities(item.snippet.title),
    author: decodeEntities(item.snippet.channelTitle),
    live: item.snippet.liveBroadcastContent === 'live',
  }));
}

async function searchInvidious(server, query) {
  const data = await getJSON(`${server}/api/v1/search?q=${encodeURIComponent(query)}&type=video`);
  return data
    .filter((video) => video.type === 'video' && video.videoId)
    .map((video) => ({
      id: video.videoId,
      title: video.title,
      author: video.author,
      len: video.lengthSeconds,
      live: video.liveNow,
    }));
}

async function searchPiped(server, query) {
  const data = await getJSON(`${server}/search?q=${encodeURIComponent(query)}&filter=videos`);
  return (data.items || [])
    .filter((video) => video.url?.includes('watch'))
    .map((video) => ({
      id: new URL(video.url, 'https://x').searchParams.get('v'),
      title: video.title,
      author: video.uploaderName,
      len: video.duration > 0 ? video.duration : 0,
      live: video.duration === -1,
    }));
}

const clean = (results) => results.filter((video) => isVideoId(video.id)).slice(0, RESULT_LIMIT);

function firstAnswer(servers, load) {
  return Promise.any(
    servers.map(async (server) => {
      const list = await load(server);
      if (!list.length) throw new Error('empty');
      return [server, list];
    }),
  );
}

export async function resolveVideo(id) {
  try {
    const url = `https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;
    const data = await getJSON(url, 4000);
    if (data.title) return { id, title: data.title, author: data.author_name || '' };
  } catch {}
  return { id, title: '', author: '' };
}

export async function search(query) {
  const id = videoIdFromUrl(query);
  if (id) return [await resolveVideo(id)];
  if (app.music.key) {
    try {
      return clean(await searchYouTubeApi(query));
    } catch {}
  }
  try {
    const [server, results] = await firstAnswer(await invidiousServers(), async (url) =>
      clean(await searchInvidious(url, query)),
    );
    remember('inv', server);
    return results;
  } catch {}
  try {
    const [server, results] = await firstAnswer(await pipedServers(), async (url) =>
      clean(await searchPiped(url, query)),
    );
    remember('pip', server);
    return results;
  } catch {}
  throw new Error('no-source');
}

const cleanSuggestions = (list) =>
  [
    ...new Set(
      list
        .filter((item) => typeof item === 'string')
        .map((item) => decodeEntities(item).trim())
        .filter(Boolean),
    ),
  ].slice(0, SUGGEST_LIMIT);

async function suggestInvidious(server, query) {
  const data = await getJSON(`${server}/api/v1/search/suggestions?q=${encodeURIComponent(query)}`, SUGGEST_TIMEOUT);
  return cleanSuggestions(data.suggestions || []);
}

async function suggestPiped(server, query) {
  const data = await getJSON(`${server}/suggestions?query=${encodeURIComponent(query)}`, SUGGEST_TIMEOUT);
  return cleanSuggestions(Array.isArray(data) ? data : []);
}

function localSuggestions(query) {
  const needle = query.toLowerCase();
  const { recent, lists } = app.music;
  const titles = [...recent, ...lists.flatMap((list) => list.items)].map((track) => track.title || '');
  return cleanSuggestions(titles.filter((title) => title.toLowerCase().includes(needle)));
}

export async function suggest(query) {
  try {
    return (await firstAnswer(await invidiousServers(), (url) => suggestInvidious(url, query)))[1];
  } catch {}
  try {
    return (await firstAnswer(await pipedServers(), (url) => suggestPiped(url, query)))[1];
  } catch {}
  return localSuggestions(query);
}

export async function shelf(query) {
  const key = `pomo.shelf.${query}`;
  try {
    const cached = JSON.parse(readLocal(key) || 'null');
    if (cached && Date.now() - cached.t < SHELF_TTL && cached.r.length) return cached.r;
  } catch {}
  const results = await search(query);
  writeLocal(key, JSON.stringify({ t: Date.now(), r: results }));
  return results;
}
