const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const $ = (selector, root = document) => root.querySelector(selector);

export const $$ = (selector, root = document) => root.querySelectorAll(selector);

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export function replayClass(element, className) {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}

export function setInert(selector, inert) {
  $$(selector).forEach((element) => {
    element.inert = inert;
  });
}
