// ==UserScript==
// @name         Tweet Embed Link
// @namespace    https://github.com/noman1000/tweet-embed-link
// @version      0.1.3
// @author       noman1000
// @license      MIT
// @homepageURL  https://github.com/noman1000/tweet-embed-link
// @supportURL   https://github.com/noman1000/tweet-embed-link/issues
// @updateURL    https://raw.githubusercontent.com/noman1000/tweet-embed-link/main/tweet-embed-link.user.js
// @downloadURL  https://raw.githubusercontent.com/noman1000/tweet-embed-link/main/tweet-embed-link.user.js
// @description  Adds a button to X/Twitter posts that copies a Discord-friendly embed link (fxtwitter, fixupx, vxtwitter…), with optional translation.
// @match        https://x.com/*
// @match        https://twitter.com/*
// @match        https://mobile.x.com/*
// @match        https://mobile.twitter.com/*
// @grant        GM_setClipboard
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @run-at       document-idle
// @noframes
// ==/UserScript==

(() => {
  'use strict';

  // ---------------------------------------------------------------- settings

  // `translate`: whether the service understands a trailing /<lang> path segment.
  const DOMAINS = [
    { host: 'fxtwitter.com', translate: true },
    { host: 'fixupx.com', translate: true },
    { host: 'vxtwitter.com', translate: false },
    { host: 'fixvx.com', translate: false },
  ];
  const TRANSLATE_FALLBACK = 'fxtwitter.com';

  const defaultLang = (navigator.language || 'en').split('-')[0].toLowerCase();

  const settings = {
    get domain() { return GM_getValue('domain', 'fxtwitter.com'); },
    set domain(v) { GM_setValue('domain', v); },
    get lang() { return GM_getValue('lang', defaultLang); },
    set lang(v) { GM_setValue('lang', v); },
    get translateByDefault() { return GM_getValue('translateByDefault', false); },
    set translateByDefault(v) { GM_setValue('translateByDefault', v); },
  };

  // ------------------------------------------------------------- menu items

  let menuIds = [];
  function registerMenu() {
    if (typeof GM_unregisterMenuCommand === 'function') {
      menuIds.forEach((id) => GM_unregisterMenuCommand(id));
    }
    menuIds = [
      GM_registerMenuCommand(`Embed domain: ${settings.domain}`, chooseDomain),
      GM_registerMenuCommand(`Translate by default: ${settings.translateByDefault ? 'ON' : 'off'}`, () => {
        settings.translateByDefault = !settings.translateByDefault;
        toast(`Translate by default: ${settings.translateByDefault ? 'ON' : 'off'}`);
        registerMenu();
      }),
      GM_registerMenuCommand(`Translation language: ${settings.lang}`, chooseLang),
    ];
  }

  function chooseDomain() {
    const list = DOMAINS.map((d, i) => `${i + 1}. ${d.host}${d.translate ? '' : ' (no translation)'}`).join('\n');
    const input = prompt(
      `Embed domain — pick a number or type a custom host:\n\n${list}\n\nCurrent: ${settings.domain}`,
      settings.domain,
    );
    if (input == null) return;
    const trimmed = input.trim();
    const n = Number(trimmed);
    const host = Number.isInteger(n) && DOMAINS[n - 1]
      ? DOMAINS[n - 1].host
      : trimmed.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) {
      toast(`Invalid host: ${trimmed}`);
      return;
    }
    settings.domain = host;
    toast(`Embed domain: ${host}`);
    registerMenu();
  }

  function chooseLang() {
    const input = prompt('Translation language (ISO code, e.g. en, es, ja, pt-br):', settings.lang);
    if (input == null) return;
    const lang = input.trim().toLowerCase();
    if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(lang)) {
      toast(`Invalid language code: ${input}`);
      return;
    }
    settings.lang = lang;
    toast(`Translation language: ${lang}`);
    registerMenu();
  }

  // ----------------------------------------------------------------- styles

  const CSS = `
    /* Negative margin keeps the 34px hit area from making a short bar taller. */
    .tel-wrap { display: flex; align-items: center; justify-content: flex-start; margin: -7px 0; }
    .tel-btn {
      display: inline-flex; align-items: center; justify-content: center;
      width: 34px; height: 34px; margin: 0; padding: 0;
      border: 0; border-radius: 9999px; background: transparent;
      color: rgb(113, 118, 123); cursor: pointer;
      transition: background-color .15s, color .15s;
    }
    .tel-btn:hover, .tel-btn:focus-visible {
      color: rgb(29, 155, 240); background-color: rgba(29, 155, 240, .1); outline: none;
    }
    .tel-btn.tel-ok { color: rgb(0, 186, 124); }
    .tel-btn.tel-err { color: rgb(244, 33, 46); }
    .tel-btn svg { width: 18.75px; height: 18.75px; fill: currentColor; pointer-events: none; }
    .tel-toast {
      position: fixed; left: 50%; bottom: 32px; transform: translateX(-50%);
      z-index: 2147483647; max-width: 90vw; padding: 10px 16px; border-radius: 6px;
      background: rgb(29, 155, 240); color: #fff; font: 15px/1.3 system-ui, sans-serif;
      box-shadow: 0 2px 12px rgba(0,0,0,.3); pointer-events: none;
      opacity: 0; transition: opacity .15s; word-break: break-all;
    }
    .tel-toast.tel-show { opacity: 1; }
  `;
  if (typeof GM_addStyle === 'function') {
    GM_addStyle(CSS);
  } else {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  // ------------------------------------------------------------------ icons

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ICONS = {
    // chain link
    link: 'M11.96 14.945c-.067 0-.136-.01-.203-.027-1.13-.318-2.097-.986-2.795-1.932-.832-1.125-1.176-2.508-.968-3.893s.942-2.605 2.068-3.438l3.53-2.608c2.322-1.716 5.61-1.224 7.33 1.1.83 1.127 1.175 2.51.967 3.895s-.943 2.605-2.07 3.438l-1.48 1.094c-.333.246-.804.175-1.05-.158-.246-.334-.176-.804.158-1.05l1.48-1.095c.803-.592 1.327-1.463 1.476-2.45.148-.988-.098-1.975-.69-2.778-1.225-1.656-3.572-2.01-5.23-.784l-3.53 2.608c-.802.593-1.326 1.464-1.475 2.45-.15.99.097 1.975.69 2.778.498.675 1.187 1.15 1.992 1.377.4.114.633.528.52.928-.092.33-.394.547-.722.547z M7.27 22.054c-1.61 0-3.197-.735-4.225-2.125-.832-1.127-1.176-2.51-.968-3.894s.943-2.605 2.07-3.438l1.478-1.094c.334-.245.805-.175 1.05.158s.177.804-.157 1.05l-1.48 1.095c-.803.593-1.326 1.464-1.475 2.45-.148.99.097 1.975.69 2.778 1.225 1.657 3.57 2.01 5.23.785l3.528-2.608c1.658-1.225 2.01-3.57.785-5.23-.498-.674-1.187-1.15-1.992-1.376-.4-.113-.633-.527-.52-.927.112-.4.528-.63.926-.522 1.13.318 2.096.986 2.794 1.932 1.717 2.324 1.224 5.612-1.1 7.33l-3.53 2.608c-.933.693-2.023 1.026-3.105 1.026z',
    // check mark
    ok: 'M9 20c-.264 0-.52-.104-.707-.293l-4.785-4.785c-.39-.39-.39-1.023 0-1.414s1.023-.39 1.414 0l3.946 3.945L18.075 4.41c.32-.45.94-.558 1.395-.24.45.318.56.942.24 1.394L9.817 19.577c-.17.24-.438.395-.732.42-.028.002-.057.003-.085.003z',
    // x mark
    err: 'M10.59 12L4.54 5.96l1.42-1.42L12 10.59l6.04-6.05 1.42 1.42L13.41 12l6.05 6.04-1.42 1.42L12 13.41l-6.04 6.05-1.42-1.42L10.59 12z',
  };

  function makeIcon(name) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.appendChild(path);
    return svg;
  }

  function setIcon(btn, name) {
    btn.replaceChildren(makeIcon(name));
  }

  // ------------------------------------------------------------------ toast

  let toastEl;
  let toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'tel-toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('tel-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('tel-show'), 2200);
  }

  // -------------------------------------------------------------- link logic

  const STATUS_RE = /^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)/;

  // The post's own permalink is its timestamp link: an <a> wrapping a <time>
  // (older layout) or an <a id="…-time"> (newer layout). The post's header
  // comes before any quoted post in the DOM, so the first match is its own.
  // Quoted posts in the older layout render inside a div[role="link"].
  function isTimeLink(a) {
    return !!a.querySelector('time') || /-time$/.test(a.id);
  }

  function getStatus(article) {
    for (const a of article.querySelectorAll('a[href*="/status/"]')) {
      if (a.closest('article') !== article) continue;
      if (!isTimeLink(a)) continue;
      if (a.closest('div[role="link"]')) continue;
      const m = (a.getAttribute('href') || '').match(STATUS_RE);
      if (m) return { user: m[1], id: m[2] };
    }
    // The focused post on its own page may not link its timestamp; every other
    // post there (parents, replies) does, so a post with none is the focused one.
    const m = location.pathname.match(STATUS_RE);
    if (m) return { user: m[1], id: m[2] };
    return null;
  }

  function buildLink({ user, id }, translate) {
    let host = settings.domain;
    let fellBack = false;
    if (translate) {
      const known = DOMAINS.find((d) => d.host === host);
      if (known && !known.translate) {
        host = TRANSLATE_FALLBACK;
        fellBack = true;
      }
    }
    let url = `https://${host}/${user}/status/${id}`;
    if (translate) url += `/${settings.lang}`;
    return { url, fellBack };
  }

  async function copy(text) {
    if (typeof GM_setClipboard === 'function') {
      GM_setClipboard(text, 'text');
      return;
    }
    await navigator.clipboard.writeText(text);
  }

  // --------------------------------------------------------------- injection

  function tooltip() {
    const t = settings.translateByDefault;
    return t
      ? `Copy translated embed link (${settings.lang}) — Shift+click: original`
      : `Copy embed link — Shift+click: translate to ${settings.lang}`;
  }

  function flash(btn, cls) {
    clearTimeout(btn._telTimer);
    btn.classList.remove('tel-ok', 'tel-err');
    btn.classList.add(cls);
    setIcon(btn, cls === 'tel-ok' ? 'ok' : 'err');
    btn._telTimer = setTimeout(() => {
      btn.classList.remove(cls);
      setIcon(btn, 'link');
    }, 1500);
  }

  async function onClick(e) {
    // Don't let the click open the post.
    e.preventDefault();
    e.stopPropagation();
    const btn = e.currentTarget;
    const article = btn.closest('article');
    const status = article && getStatus(article);
    if (!status) {
      flash(btn, 'tel-err');
      toast('Could not find this post’s link');
      return;
    }
    const translate = settings.translateByDefault !== e.shiftKey;
    const { url, fellBack } = buildLink(status, translate);
    try {
      await copy(url);
      flash(btn, 'tel-ok');
      toast(fellBack ? `Copied (using ${TRANSLATE_FALLBACK} for translation): ${url}` : `Copied: ${url}`);
    } catch (err) {
      console.error('[tweet-embed-link]', err);
      flash(btn, 'tel-err');
      toast('Copy failed — see console');
    }
  }

  function makeButton() {
    const wrap = document.createElement('div');
    wrap.className = 'tel-wrap';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tel-btn';
    btn.setAttribute('aria-label', 'Copy embed link');
    setIcon(btn, 'link');
    btn.addEventListener('click', onClick);
    // Refresh tooltip on hover so it reflects current settings.
    btn.addEventListener('mouseenter', () => { btn.title = tooltip(); });
    wrap.appendChild(btn);
    return wrap;
  }

  // X's action buttons (reply / repost / like / bookmark / share), in the older
  // data-testid markup and the newer data-engagement-action markup. These have
  // been stabler than the surrounding layout. ("media" also uses
  // data-engagement-action but is the photo link, not part of the bar.)
  const ACTION_SEL = [
    '[data-testid="reply"]', '[data-testid="retweet"]', '[data-testid="unretweet"]',
    '[data-testid="like"]', '[data-testid="unlike"]', '[data-testid="bookmark"]',
    '[data-testid="removeBookmark"]',
    '[data-engagement-action="reply"]', '[data-engagement-action="retweet"]',
    '[data-engagement-action="like"]', '[data-engagement-action="share"]',
  ].join(',');

  function ownActions(article) {
    return [...article.querySelectorAll(ACTION_SEL)].filter((el) => el.closest('article') === article);
  }

  function actionBar(article) {
    // Preferred: the role="group" bar that holds this post's own buttons.
    const groups = article.querySelectorAll('[role="group"]');
    for (let i = groups.length - 1; i >= 0; i--) {
      const g = groups[i];
      if (g.closest('article') === article && g.querySelector(ACTION_SEL)) return g;
    }
    // Fallback: the lowest common ancestor of the post's action buttons.
    const btns = ownActions(article);
    if (btns.length < 2) return null;
    let node = btns[0].parentElement;
    while (node && node !== article && !btns.every((b) => node.contains(b))) node = node.parentElement;
    return node && node !== article ? node : null;
  }

  function articles() {
    const set = new Set(document.querySelectorAll('article[data-testid="tweet"]'));
    // In case X drops/renames the data-testid: any article with action buttons.
    for (const btn of document.querySelectorAll(ACTION_SEL)) {
      const a = btn.closest('article');
      if (a) set.add(a);
    }
    return set;
  }

  let warned = false;
  function scan() {
    for (const article of articles()) {
      const bar = actionBar(article);
      if (bar) {
        if (!bar.querySelector(':scope > .tel-wrap')) bar.appendChild(makeButton());
        continue;
      }
      // Only a real miss: X's action buttons are present but no bar was found.
      // Articles that are still loading, or emptied by other extensions, have no
      // buttons and are skipped silently.
      if (!warned && ownActions(article).length >= 2) {
        warned = true;
        console.warn('[tweet-embed-link] post has action buttons but no bar matched — X markup may have changed', article);
      }
    }
  }

  let queued = false;
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan();
    });
  });

  console.info('[tweet-embed-link] loaded v0.1.3');
  registerMenu();
  scan();
  observer.observe(document.body, { childList: true, subtree: true });
})();
