// ==UserScript==
// @name         Antigravity Auto Compact (反重力缓存水位提醒)
// @namespace    https://gist.github.com/Anyno001/712983709d1c630709f0e0aed0dce505
// @version      1.0.6
// @description  适配 Agy-RP 的网页/手机端缓存水位监测与快捷操作脚本：默认 180K 水位（支持快捷切换、自选输入与全局默认），默认流光提示不弹窗（可随时开启弹窗），自动跟随 oat-cream 皮肤主题与 QR 输入框工具栏，提供「发送存档指令」「复制续档指令」「发送原生大总结」一键快捷操作。
// @author       Antigravity Auto Compact (Agy-RP Edition)
// @updateURL    https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/agy-auto-compact.user.js
// @downloadURL  https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/agy-auto-compact.user.js
// @match        https://antigravity.google/*
// @match        https://*.antigravity.google/*
// @match        https://antigravity.google.com/*
// @match        https://antigravity.static.usercontent.goog/*
// @match        https://*.antigravity.static.usercontent.goog/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_setClipboard
// @grant        GM_addValueChangeListener
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const IS_TOP = window.top === window.self;
  const IS_MCP_APP_FRAME = /\.scf\.usercontent\.goog$/i.test(location.host || '');
  if (IS_MCP_APP_FRAME) return;

  const PAGE_WIN = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;
  const HAS_UNSAFE_WIN = typeof unsafeWindow !== 'undefined' && unsafeWindow !== window;

  const STORAGE_KEY = 'agy_ac_userscript_prefs_v1';
  const POS_KEY = 'agy_ac_userscript_pill_pos_v1';
  const HOST_ID = 'agy-ac-shadow-host';
  const DOCK_ITEM_ID = 'auto-compact';
  const FRAME_ID = IS_TOP ? 'top' : `f_${Math.random().toString(36).slice(2, 7)}`;

  const DEFAULT_THRESHOLD = 180000;
  const MIN_THRESHOLD = 50000;
  const MAX_THRESHOLD = 450000;
  const QUICK_THRESHOLDS = [150000, 180000, 200000, 240000];

  const DEFAULT_SAVE_COMMAND =
    '请先执行存档：派幕后书记官合并结账并完成落盘，无需继续推进正文。如果本轮已完整落盘，直接回复已存档。';

  const LEGACY_SAVE_COMMANDS = new Set([
    '存档',
    '【自动总结提醒】本轮已达阈值，即将先存档并自动执行 /compact，请先执行存档。',
    '【自动总结提醒】本轮已达阈值，即将自动执行 /compact。若本轮刚落盘且无新增剧情请直接回复「存档已完成」，否则请先执行存档。',
    '请先执行存档（本轮存档完成后准备新开对话续档，无需继续推进正文）。',
  ]);

  function clampThreshold(n) {
    const val = Math.round(Number(n) || DEFAULT_THRESHOLD);
    return Math.max(MIN_THRESHOLD, Math.min(MAX_THRESHOLD, val));
  }

  function formatK(n) {
    const val = Number(n) || 0;
    if (val >= 1000) {
      const k = val / 1000;
      return k >= 100 ? `${Math.round(k)}K` : `${k.toFixed(1).replace(/\.0$/, '')}K`;
    }
    return String(val);
  }

  function defaultPrefs() {
    return {
      version: 3,
      defaultThreshold: DEFAULT_THRESHOLD,
      notifyOnThreshold: false,
      saveBeforeCompact: true,
      countdownSec: 5,
      saveCommand: DEFAULT_SAVE_COMMAND,
      compactGuide: '',
      // Per-conversation: { [cid]: { enabled?: boolean, mode?: 'default'|'manual', manualThreshold?: number, snoozeUntilTokens?: number } }
      conversations: {},
    };
  }

  function gmGetJson(key, fallback) {
    let raw;
    try {
      if (typeof GM_getValue === 'function') raw = GM_getValue(key, undefined);
    } catch {}
    if (raw === undefined || raw === null || raw === '') {
      try { raw = localStorage.getItem(key); } catch {}
    }
    if (raw === undefined || raw === null || raw === '') return fallback;
    if (typeof raw === 'string') {
      try { return JSON.parse(raw); } catch { return fallback; }
    }
    return typeof raw === 'object' ? raw : fallback;
  }

  function gmSetJson(key, value) {
    const serialized = JSON.stringify(value);
    try {
      if (typeof GM_setValue === 'function') GM_setValue(key, serialized);
    } catch {}
    try { localStorage.setItem(key, serialized); } catch {}
    return serialized;
  }

  function normalizePrefs(raw) {
    const base = defaultPrefs();
    if (!raw || typeof raw !== 'object') return base;
    const rawVer = Number(raw.version || 0);
    const merged = {
      ...base,
      ...raw,
      version: 3,
      defaultThreshold: clampThreshold(raw.defaultThreshold || DEFAULT_THRESHOLD),
      notifyOnThreshold: rawVer < 3 ? false : Boolean(raw.notifyOnThreshold),
      conversations: raw.conversations && typeof raw.conversations === 'object' ? raw.conversations : {},
    };
    if (!merged.saveCommand || LEGACY_SAVE_COMMANDS.has(merged.saveCommand)) {
      merged.saveCommand = DEFAULT_SAVE_COMMAND;
    }
    return merged;
  }

  function loadPrefs() {
    return normalizePrefs(gmGetJson(STORAGE_KEY, null));
  }

  let prefs = loadPrefs();
  let prefsRevision = 1;
  const knownChatFrames = new Set();
  const frameSyncedRev = new Map();

  function savePrefs(broadcast = true) {
    prefs.version = 3;
    prefsRevision += 1;
    gmSetJson(STORAGE_KEY, prefs);
    if (broadcast) broadcastPrefs();
  }

  function broadcastPrefs() {
    const msg = { type: 'agy-ac-sync-prefs', prefs, rev: prefsRevision };
    if (IS_TOP) {
      const frames = document.querySelectorAll('iframe');
      for (const f of frames) {
        try { f.contentWindow?.postMessage(msg, '*'); } catch {}
      }
      for (const win of Array.from(knownChatFrames)) {
        try {
          if (!win || win.closed) {
            knownChatFrames.delete(win);
            continue;
          }
          win.postMessage(msg, '*');
        } catch {}
      }
    }
    try { window.postMessage(msg, '*'); } catch {}
  }

  function postToTop(msg) {
    try { window.top?.postMessage(msg, '*'); } catch {}
    if (IS_TOP) {
      try { PAGE_WIN.postMessage(msg, '*'); } catch {}
      if (HAS_UNSAFE_WIN) {
        try { window.postMessage(msg, '*'); } catch {}
      }
    }
  }

  function cleanTitleText(raw) {
    let s = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    s = s
      .replace(/\s*[-|–—·]\s*Antigravity.*$/i, '')
      .replace(/^Antigravity\s*[-|–—·]\s*/i, '')
      .trim();
    if (!s || /^antigravity$/i.test(s) || /^new\s+chat$/i.test(s) || /^新对话$/.test(s)) return '';
    return s;
  }

  function readTitleFromDocument() {
    const exactSelectors = [
      '[data-testid="conversation-title"]',
      '[data-testid="chat-title"]',
      'header h1',
      'header h2',
    ];
    const exactCandidates = [];
    for (const sel of exactSelectors) {
      let nodes;
      try { nodes = document.querySelectorAll(sel); } catch { continue; }
      for (const el of nodes) {
        if (!el) continue;
        const txt = (el.innerText || el.textContent || '').trim();
        if (txt) exactCandidates.push(txt);
        const attrTitle = el.getAttribute?.('title');
        if (attrTitle) exactCandidates.push(attrTitle);
      }
    }
    if (document.title) exactCandidates.push(document.title);

    let fallback = '';
    for (const raw of exactCandidates) {
      const cleaned = cleanTitleText(raw);
      if (!cleaned) continue;
      if (/^RP-/i.test(cleaned)) return cleaned;
      const rpMatch = cleaned.match(/RP-\S+/);
      if (rpMatch) return rpMatch[0];
      if (!fallback && cleaned.length <= 80) fallback = cleaned;
    }

    const looseCandidates = [];
    try {
      for (const el of document.querySelectorAll('header [title], header')) {
        const attrTitle = el.getAttribute?.('title');
        if (attrTitle) looseCandidates.push(attrTitle);
        const txt = (el.innerText || el.textContent || '').trim();
        if (txt) {
          for (const line of txt.split(/\r?\n/)) {
            if (line.trim()) looseCandidates.push(line.trim());
          }
        }
      }
    } catch {}

    for (const raw of looseCandidates) {
      const cleaned = cleanTitleText(raw);
      if (!cleaned) continue;
      const rpMatch = cleaned.match(/RP-\S+/);
      if (rpMatch) return rpMatch[0];
      if (!fallback && cleaned.length <= 80) fallback = cleaned;
    }
    return fallback;
  }

  function resolveConfig(cid, maxCtx) {
    const ov = (cid && prefs.conversations[cid]) || {};
    const globalDefault = clampThreshold(prefs.defaultThreshold || DEFAULT_THRESHOLD);
    const isManual = ov.mode === 'manual' && Number(ov.manualThreshold) >= MIN_THRESHOLD;
    let baseThreshold = isManual ? clampThreshold(ov.manualThreshold) : globalDefault;
    const cap = Number(maxCtx) || 0;
    if (cap >= 64000) {
      const capGuard = Math.floor(cap * 0.9);
      if (baseThreshold > capGuard) baseThreshold = capGuard;
    }
    const snooze = Number(ov.snoozeUntilTokens || 0);
    const threshold = snooze > baseThreshold ? snooze : baseThreshold;
    return {
      cid,
      enabled: Boolean(ov.enabled),
      isManual,
      globalDefault,
      baseThreshold,
      threshold,
      snoozed: snooze > baseThreshold,
    };
  }

  // =========================================================
  // PART 1: 聊天工作帧（读取上下文占用、标题并执行指令）
  // =========================================================
  let lastUserTypingAt = 0;
  let lastBusyAt = 0;
  let wasGenerating = false;
  let lastSeenCid = '';
  let pipelineAbort = null;
  let pipelineStage = ''; // '' | 'notify' | 'countdown' | 'saving' | 'compacting'
  let pipelineCid = '';
  let countdownTimer = null;
  let countdownRemain = 0;
  const convoLockMap = new Map();

  function sleep(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
      const t = setTimeout(resolve, ms);
      if (signal) {
        signal.addEventListener('abort', () => {
          clearTimeout(t);
          reject(new DOMException('Aborted', 'AbortError'));
        }, { once: true });
      }
    });
  }

  function getComposerInput() {
    const candidates = [
      ...document.querySelectorAll('[data-testid="agent-input-box"] div[contenteditable="true"][data-lexical-editor="true"]'),
      ...document.querySelectorAll('[data-testid="agent-input-box"] div[contenteditable="true"][role="combobox"]'),
      ...document.querySelectorAll('div[contenteditable="true"][data-lexical-editor="true"]'),
      ...document.querySelectorAll('div[contenteditable="true"][role="combobox"]'),
      ...document.querySelectorAll('textarea'),
    ];
    const visible = candidates.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 20 && r.height > 10 && getComputedStyle(el).visibility !== 'hidden';
    });
    const main = visible.find((el) => !el.closest('[data-testid="side-panel-v2"], [data-aux-pane-open]'));
    return main || visible[0] || null;
  }

  function isComposerEmpty(inputEl) {
    if (!inputEl) return true;
    const txt = (inputEl.innerText || inputEl.value || '').replace(/[\u200B\uFEFF\u00A0]/g, '').trim();
    const hasChip = Boolean(inputEl.querySelector?.('[data-lexical-decorator], [data-chip]'));
    return txt.length === 0 && !hasChip;
  }

  function readLiveAgentState() {
    const probes = [];
    const ib = getComposerInput()?.closest?.('[data-testid="agent-input-box"]');
    if (ib) probes.push(ib);
    const cv = document.querySelector('[data-testid="conversation-view"]');
    if (cv && !probes.includes(cv)) probes.push(cv);

    for (const el of probes) {
      const key = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
      for (let f = key && el[key], depth = 0; f && depth < 90; f = f.return, depth++) {
        for (let d = f.dependencies && f.dependencies.firstContext; d; d = d.next) {
          const v = d.memoizedValue;
          if (!v || typeof v !== 'object') continue;
          const prov = v.cascadeContext?.state?.agentStateProvider || v.agentStateProvider;
          if (prov && typeof prov.getState === 'function') {
            try {
              const st = prov.getState();
              if (st && (st.contextWindowUsage || st.conversationId)) {
                return st;
              }
            } catch {}
          }
        }
      }
    }
    return null;
  }

  function readTokensFromDomFallback() {
    const text = document.body?.innerText || '';
    const m = text.match(/(\d+(?:\.\d+)?)\s*([KkMm])\s*(?:of|\/)\s*(\d+(?:\.\d+)?)\s*([KkMm])\s*tokens?/i);
    if (!m) return null;
    const mult = (u) => (u.toLowerCase() === 'm' ? 1000000 : 1000);
    return {
      used: Math.round(parseFloat(m[1]) * mult(m[2])),
      maxCtx: Math.round(parseFloat(m[3]) * mult(m[4])),
    };
  }

  function readConversationTitle(live) {
    const liveCandidates = [
      live?.conversationTitle,
      live?.title,
      live?.metadata?.title,
      live?.annotations?.title,
      live?.summary?.title,
    ];
    for (const raw of liveCandidates) {
      const cleaned = cleanTitleText(raw);
      if (cleaned) return cleaned;
    }
    return readTitleFromDocument();
  }

  function readTokenSnapshot() {
    const live = readLiveAgentState();
    let used = Number(live?.contextWindowUsage?.estimatedTokensUsed || 0);
    let maxCtx = Number(live?.contextWindowUsage?.maxContextTokens || 0);
    if (used <= 0) {
      const domFallback = readTokensFromDomFallback();
      if (domFallback) {
        used = domFallback.used;
        maxCtx = maxCtx || domFallback.maxCtx;
      }
    }
    if (!maxCtx) maxCtx = 512000;
    const title = readConversationTitle(live);
    const cid =
      live?.conversationId ||
      (location.pathname && location.pathname.length > 1 ? `path:${location.pathname}` : '') ||
      (title ? `title:${title.slice(0, 40)}` : 'default');
    const generating =
      Boolean(document.querySelector('button[data-testid="input-cancel-button"], button[data-testid="cancel-button"]')) ||
      (live ? live.fullyIdle === false : false);
    return { cid, used, maxCtx, generating, title };
  }

  // --- Lexical-native composer fill & send ---
  function findLexCommand(lex, name) {
    if (!lex || !lex._commands) return null;
    for (const k of lex._commands.keys()) {
      if (k && k.type === name) return k;
    }
    return null;
  }

  async function focusLexical(inputEl, signal) {
    const lex = inputEl?.__lexicalEditor;
    try { inputEl.focus(); } catch {}
    if (lex && typeof lex.focus === 'function') {
      await new Promise((resolve) => {
        let done = false;
        const finish = () => { if (!done) { done = true; resolve(); } };
        const t = setTimeout(finish, 180);
        try {
          lex.focus(() => { clearTimeout(t); finish(); });
        } catch {
          clearTimeout(t);
          finish();
        }
      });
    }
    await sleep(60, signal);
  }

  async function clearComposer(inputEl, signal) {
    if (!inputEl) return;
    const lex = inputEl.__lexicalEditor;
    if (lex) {
      try {
        const clearSticky = findLexCommand(lex, 'CLEAR_DISMISSED_STICKY_MENTION_COMMAND');
        if (clearSticky) lex.dispatchCommand(clearSticky, undefined);
      } catch {}
      try {
        lex.update(() => {
          const root = lex._pendingEditorState?._nodeMap?.get?.('root') || lex._editorState?._nodeMap?.get?.('root');
          if (root && typeof root.clear === 'function') {
            root.clear();
            if (typeof root.select === 'function') root.select();
          }
        }, { discrete: true });
      } catch {}
      await sleep(50, signal);
      if (!isComposerEmpty(inputEl)) {
        try {
          const selAll = findLexCommand(lex, 'SELECT_ALL_COMMAND');
          const rem = findLexCommand(lex, 'REMOVE_TEXT_COMMAND');
          if (selAll) lex.dispatchCommand(selAll, null);
          if (rem) lex.dispatchCommand(rem, null);
        } catch {}
        await sleep(50, signal);
      }
    } else if (inputEl.tagName === 'TEXTAREA') {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      if (setter) setter.call(inputEl, '');
      else inputEl.value = '';
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      try {
        inputEl.focus();
        document.execCommand('selectAll', false);
        document.execCommand('delete', false);
      } catch {}
      await sleep(50, signal);
    }
  }

  async function fillPlainText(inputEl, text, signal) {
    if (!inputEl) return false;
    const want = String(text || '');
    if (inputEl.tagName === 'TEXTAREA') {
      inputEl.focus();
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      if (setter) setter.call(inputEl, want);
      else inputEl.value = want;
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }

    await clearComposer(inputEl, signal);
    await focusLexical(inputEl, signal);

    const lex = inputEl.__lexicalEditor;
    if (lex) {
      const insertCmd = findLexCommand(lex, 'CONTROLLED_TEXT_INSERTION_COMMAND');
      if (insertCmd) {
        try { lex.dispatchCommand(insertCmd, want); } catch {}
        await sleep(90, signal);
        if ((inputEl.innerText || '').trim().length > 0) return true;
      }
    }
    try {
      inputEl.focus();
      document.execCommand('insertText', false, want);
    } catch {}
    await sleep(90, signal);
    if ((inputEl.innerText || '').trim().length > 0) return true;

    try {
      inputEl.focus();
      inputEl.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, cancelable: true, data: want, inputType: 'insertText' }));
    } catch {}
    await sleep(90, signal);
    return (inputEl.innerText || '').trim().length > 0;
  }

  function findSendButton() {
    const selectors = [
      'button[data-testid="send-button"]',
      'button[data-testid="input-send-button"]',
      'button[data-tooltip-id*="send"]',
      'button[aria-label="发送"]',
      'button[aria-label="Send"]',
      'button[aria-label*="发送消息"]',
      'button[aria-label*="Send message"]',
    ];
    for (const sel of selectors) {
      const btns = [...document.querySelectorAll(sel)].filter((btn) => {
        const r = btn.getBoundingClientRect();
        return r.width > 6 && r.height > 6 && !btn.disabled && btn.getAttribute('aria-disabled') !== 'true';
      });
      const mainBtn = btns.find((b) => !b.closest('[data-testid="side-panel-v2"], [data-aux-pane-open]'));
      if (mainBtn) return mainBtn;
      if (btns[0]) return btns[0];
    }
    return null;
  }

  async function sendComposer(inputEl, signal) {
    for (let i = 0; i < 12; i++) {
      const btn = findSendButton();
      if (btn) {
        btn.click();
        return true;
      }
      await sleep(90, signal);
    }
    const lex = inputEl?.__lexicalEditor;
    if (lex) {
      const enterCmd = findLexCommand(lex, 'KEY_ENTER_COMMAND');
      if (enterCmd) {
        try {
          lex.dispatchCommand(enterCmd, new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13 }));
          return true;
        } catch {}
      }
    }
    inputEl.focus();
    inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    return true;
  }

  function trySelectCompactSlashMenu() {
    const candidates = Array.from(
      new Set(
        document.querySelectorAll(
          '[data-mention-menu] [role="option"], [role="option"], [role="menuitem"], [role="listbox"] button, [role="listbox"] > div'
        )
      )
    );
    for (const el of candidates) {
      if (!el || !el.isConnected || el.getAttribute('aria-disabled') === 'true') continue;
      const labelEl = el.querySelector?.('[data-testid="menu-option-label"]') || null;
      let isTarget = false;
      if (labelEl) {
        isTarget = (labelEl.innerText || labelEl.textContent || '').replace(/^\/+/, '').trim().toLowerCase() === 'compact';
      } else {
        const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt || txt.length > 220) continue;
        isTarget = /^\/?compact\b/i.test(txt) || /立即压缩当前对话|compact the conversation/i.test(txt);
      }
      if (!isTarget) continue;
      const target =
        (labelEl && labelEl.parentElement && labelEl.parentElement !== el ? labelEl.parentElement : null) ||
        el.querySelector?.('[class*="cursor-pointer"], button, a') ||
        labelEl ||
        el;
      const rect = target.getBoundingClientRect?.();
      if (rect && (rect.height <= 0 || rect.height >= 120)) continue;
      target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      target.click();
      return true;
    }
    return false;
  }

  function hasCompactChip(inputEl) {
    if (!inputEl) return false;
    const lex = inputEl.__lexicalEditor;
    if (lex && typeof lex.getEditorState === 'function') {
      try {
        const json = JSON.stringify(lex.getEditorState().toJSON());
        if (/"type":"(beautifulMention|contextScopeItemMention)"/.test(json) && /compact/i.test(json)) return true;
      } catch {}
    }
    for (const c of inputEl.querySelectorAll('[data-lexical-decorator], [data-chip], bdi')) {
      if (/compact/i.test(c.textContent || '')) return true;
    }
    return false;
  }

  async function sendSlashCompact(guideText, signal) {
    const inputEl = getComposerInput();
    if (!inputEl) throw new Error('未找到聊天输入框');

    const ok = await fillPlainText(inputEl, '/compact', signal);
    if (!ok) throw new Error('填入原生大总结命令失败');

    let selected = false;
    for (let i = 0; i < 12; i++) {
      await sleep(110, signal);
      if (hasCompactChip(inputEl)) { selected = true; break; }
      if (trySelectCompactSlashMenu()) {
        await sleep(150, signal);
        if (hasCompactChip(inputEl)) { selected = true; break; }
      }
    }
    if (!selected && !hasCompactChip(inputEl)) {
      await focusLexical(inputEl, signal);
      const lex = inputEl.__lexicalEditor;
      const enterCmd = lex && findLexCommand(lex, 'KEY_ENTER_COMMAND');
      if (enterCmd) {
        try { lex.dispatchCommand(enterCmd, new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13 })); } catch {}
      }
      await sleep(180, signal);
    }

    const guide = String(guideText || '').trim();
    if (guide) {
      await focusLexical(inputEl, signal);
      const lex = inputEl.__lexicalEditor;
      const insertCmd = lex && findLexCommand(lex, 'CONTROLLED_TEXT_INSERTION_COMMAND');
      if (insertCmd) {
        try { lex.dispatchCommand(insertCmd, ` ${guide}`); } catch {}
      } else {
        try { document.execCommand('insertText', false, ` ${guide}`); } catch {}
      }
      await sleep(120, signal);
    }

    await sendComposer(inputEl, signal);
  }

  function getLatestAgentResponseText() {
    const nodes = document.querySelectorAll('[data-testid="agent-response"], [data-markdown-root], .prose');
    if (!nodes.length) return '';
    return (nodes[nodes.length - 1].innerText || nodes[nodes.length - 1].textContent || '').trim();
  }

  function hasPendingSubagentInView() {
    const bodyTail = (document.body?.innerText || '').slice(-1500);
    const startedSub = /Started\s+.*(幕后书记官|chronicler)|正在.*(后台|异步).*(存档|记账)/i.test(bodyTail);
    const finishedSub = /(已存档|存档已完成|快照.*已保存|结账回执|随时可以执行\s*\/compact|已落盘)/i.test(bodyTail);
    return startedSub && !finishedSub;
  }

  async function waitForTurnComplete(targetCid, signal, maxWaitMs = 300000, waitForArchive = false) {
    const start = Date.now();
    const initialLastResp = getLatestAgentResponseText();
    let sawRunning = false;
    let idleSince = 0;
    while (Date.now() - start < maxWaitMs) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const snap = readTokenSnapshot();
      if (targetCid && snap.cid && snap.cid !== targetCid) {
        throw new Error('已切换对话，中止当前操作');
      }
      if (snap.generating) {
        sawRunning = true;
        idleSince = 0;
      } else if (sawRunning) {
        if (waitForArchive && hasPendingSubagentInView()) {
          idleSince = 0;
          await sleep(600, signal);
          continue;
        }
        const latestResp = getLatestAgentResponseText();
        const archiveConfirmed =
          waitForArchive &&
          latestResp !== initialLastResp &&
          /(已存档|存档已完成|快照.*已保存|结账回执|随时可以执行\s*\/compact|已落盘|存档.*完成)/i.test(latestResp);
        if (!idleSince) idleSince = Date.now();
        const needIdleMs = archiveConfirmed ? 2000 : waitForArchive ? 6000 : 2200;
        if (Date.now() - idleSince >= needIdleMs) return true;
      } else if (Date.now() - start >= 15000) {
        return false;
      }
      await sleep(350, signal);
    }
    return false;
  }

  function clearCountdown() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    countdownRemain = 0;
  }

  function abortPipeline(notice = '') {
    clearCountdown();
    if (pipelineAbort) {
      pipelineAbort.abort();
      pipelineAbort = null;
    }
    pipelineStage = '';
    pipelineCid = '';
    reportStateToTop(notice);
  }

  function assertSameConvoAndIdle(targetCid, checkTyping) {
    const snap = readTokenSnapshot();
    if (targetCid && snap.cid && snap.cid !== targetCid) {
      throw new Error('已切换对话，已自动取消');
    }
    if (checkTyping) {
      const inputEl = getComposerInput();
      if (!inputEl || !isComposerEmpty(inputEl)) throw new Error('输入框有内容，已让路取消');
      if (Date.now() - lastUserTypingAt < 3200) throw new Error('检测到你在打字，已让路取消');
    }
  }

  async function executePipeline({ withSave, compactAfter = true, isAuto = false }) {
    clearCountdown();
    if (pipelineAbort) return;
    const snap = readTokenSnapshot();
    if (!snap.cid) return;
    if (snap.generating) {
      reportStateToTop('AI 正在回复中，请等本轮完成后再操作');
      return;
    }
    const inputEl = getComposerInput();
    if (!inputEl) {
      reportStateToTop('未找到聊天输入框');
      return;
    }
    if (isAuto && (!isComposerEmpty(inputEl) || Date.now() - lastUserTypingAt < 3200)) return;

    const controller = new AbortController();
    pipelineAbort = controller;
    pipelineCid = snap.cid;
    const { signal } = controller;

    convoLockMap.set(snap.cid, { lockedUntil: Date.now() + 90000, armed: false });

    try {
      if (withSave) {
        assertSameConvoAndIdle(snap.cid, isAuto);
        pipelineStage = 'saving';
        reportStateToTop(compactAfter ? '正在发送存档指令，完成后自动触发原生大总结…' : '正在发送存档指令…');

        const cmdText = (prefs.saveCommand || DEFAULT_SAVE_COMMAND).trim() || DEFAULT_SAVE_COMMAND;
        const ok = await fillPlainText(inputEl, cmdText, signal);
        if (!ok) throw new Error('填入存档指令失败');
        await sleep(120, signal);
        assertSameConvoAndIdle(snap.cid, false);
        await sendComposer(inputEl, signal);

        const done = await waitForTurnComplete(snap.cid, signal, 300000, true);
        if (!done) throw new Error(compactAfter ? '等待存档回复超时，已停止自动压缩' : '等待存档回复超时');
        if (!compactAfter) {
          reportStateToTop('存档已完成，可点击「复制续档指令」去新窗口');
          return;
        }
        await sleep(1500, signal);
      }

      if (!compactAfter) return;
      assertSameConvoAndIdle(snap.cid, isAuto);
      pipelineStage = 'compacting';
      reportStateToTop('正在发送原生大总结…');

      await sendSlashCompact(prefs.compactGuide, signal);
      reportStateToTop('已发送原生大总结');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      reportStateToTop(`操作已停止：${err?.message || '未知错误'}`);
    } finally {
      if (pipelineAbort === controller) pipelineAbort = null;
      pipelineStage = '';
      pipelineCid = '';
      reportStateToTop();
    }
  }

  function openWatermarkAlert(snap) {
    if (pipelineStage || pipelineAbort) return;
    pipelineStage = 'notify';
    pipelineCid = snap.cid;
    reportStateToTop();
  }

  function startCountdownBanner(snap) {
    if (pipelineStage || pipelineAbort) return;
    const sec = Math.max(0, Number(prefs.countdownSec ?? 5));
    if (sec === 0) {
      executePipeline({ withSave: prefs.saveBeforeCompact, compactAfter: true, isAuto: true });
      return;
    }
    pipelineStage = 'countdown';
    pipelineCid = snap.cid;
    countdownRemain = sec;
    reportStateToTop();

    countdownTimer = setInterval(() => {
      const cur = readTokenSnapshot();
      if (cur.cid !== pipelineCid || cur.generating || Date.now() - lastUserTypingAt < 3000) {
        abortPipeline('已暂停本次自动处理');
        return;
      }
      countdownRemain -= 1;
      if (countdownRemain <= 0) {
        clearCountdown();
        pipelineStage = '';
        executePipeline({ withSave: prefs.saveBeforeCompact, compactAfter: true, isAuto: true });
      } else {
        reportStateToTop();
      }
    }, 1000);
  }

  function reportStateToTop(toastMsg = '') {
    const hasChat = Boolean(getComposerInput());
    if (!hasChat) return;
    const snap = readTokenSnapshot();
    postToTop({
      type: 'agy-ac-state',
      frameId: FRAME_ID,
      cid: snap.cid,
      title: snap.title,
      used: snap.used,
      maxCtx: snap.maxCtx,
      generating: snap.generating,
      pipelineStage,
      countdownRemain,
      toastMsg,
    });
  }

  function tickChatFrame() {
    const inputEl = getComposerInput();
    if (!inputEl) return;

    const snap = readTokenSnapshot();
    if (!snap.cid) return;

    if (snap.cid !== lastSeenCid) {
      lastSeenCid = snap.cid;
      lastBusyAt = Date.now();
      if (pipelineStage || pipelineAbort) {
        abortPipeline('已切换对话，已取消上一对话操作');
      }
      reportStateToTop();
      return;
    }

    if (snap.generating) {
      wasGenerating = true;
      lastBusyAt = Date.now();
      reportStateToTop();
      return;
    }
    if (wasGenerating && !snap.generating) {
      wasGenerating = false;
      lastBusyAt = Date.now();
    }

    reportStateToTop();

    const cfg = resolveConfig(snap.cid, snap.maxCtx);

    if (pipelineStage === 'notify' && (snap.used < cfg.threshold || !prefs.notifyOnThreshold)) {
      pipelineStage = '';
      pipelineCid = '';
      reportStateToTop();
    }

    if (pipelineStage || pipelineAbort) return;
    if (snap.used <= 0) return;

    const wantAuto = cfg.enabled;
    const wantNotify = Boolean(prefs.notifyOnThreshold);
    if (!wantAuto && !wantNotify) return;

    let st = convoLockMap.get(snap.cid);
    if (!st) {
      st = { lockedUntil: 0, armed: true };
      convoLockMap.set(snap.cid, st);
    }

    if (!st.armed && snap.used < cfg.baseThreshold * 0.78) {
      st.armed = true;
      if (prefs.conversations[snap.cid]?.snoozeUntilTokens) {
        prefs.conversations[snap.cid].snoozeUntilTokens = 0;
        savePrefs(false);
      }
    }

    if (!st.armed || Date.now() < st.lockedUntil) return;
    if (snap.used < cfg.threshold) return;

    if (Date.now() - lastBusyAt < 2500) return;

    if (wantAuto) {
      if (Date.now() - lastUserTypingAt < 3500 || !isComposerEmpty(inputEl)) return;
      startCountdownBanner(snap);
    } else {
      openWatermarkAlert(snap);
    }
  }

  document.addEventListener('keydown', (e) => {
    const inputEl = getComposerInput();
    if (inputEl && (e.target === inputEl || inputEl.contains(e.target))) {
      lastUserTypingAt = Date.now();
      if (pipelineStage && pipelineStage !== 'notify') {
        abortPipeline('检测到你在打字，已让路取消');
      }
    }
  }, true);

  setInterval(tickChatFrame, 1500);
  setTimeout(tickChatFrame, 700);

  // =========================================================
  // PART 2: 顶层 UI 帧（Shadow DOM · 自动联动 oat-cream 皮肤色板）
  // =========================================================
  let shadowRoot, hostEl, pillEl, dotEl, pillTextEl, panelEl, alertBannerEl, toastEl;
  let toastTimer = null;
  let panelOpen = false;
  let foldOpen = false;
  let qrDockActive = false;
  let lastActionTs = 0;
  let liveInfo = {
    cid: '',
    title: '',
    used: 0,
    maxCtx: 512000,
    generating: false,
    pipelineStage: '',
    countdownRemain: 0,
  };

  function sendCommandToChatFrames(cmd) {
    const msg = { type: 'agy-ac-cmd', ...cmd };
    const sent = new Set();
    const frames = document.querySelectorAll('iframe');
    for (const f of frames) {
      try {
        const cw = f.contentWindow;
        if (cw && !sent.has(cw)) {
          sent.add(cw);
          cw.postMessage(msg, '*');
        }
      } catch {}
    }
    for (const win of Array.from(knownChatFrames)) {
      try {
        if (!win || win.closed) {
          knownChatFrames.delete(win);
          continue;
        }
        if (!sent.has(win)) {
          sent.add(win);
          win.postMessage(msg, '*');
        }
      } catch {}
    }
    try { window.postMessage(msg, '*'); } catch {}
  }

  async function copyTextToClipboard(text) {
    const val = String(text || '');
    if (!val) return false;
    try {
      if (typeof GM_setClipboard === 'function') {
        GM_setClipboard(val, 'text');
        return true;
      }
    } catch {}
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(val);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = val;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ta.style.pointerEvents = 'none';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  function getCurrentTitleForResume() {
    const fromState = cleanTitleText(liveInfo.title);
    if (fromState && /RP-/.test(fromState)) return fromState;
    const fromTop = readTitleFromDocument();
    if (fromTop && /RP-/.test(fromTop)) return fromTop;
    return fromState || fromTop || '';
  }

  async function handleCopyResumeCommand() {
    const title = getCurrentTitleForResume();
    if (!title) {
      await copyTextToClipboard('续玩 ');
      showToast('未读取到对话标题，已复制「续玩 」前缀');
      return;
    }
    const text = /^续玩\s/.test(title) ? title : `续玩 ${title}`;
    const ok = await copyTextToClipboard(text);
    if (ok) {
      showToast(`已复制：${text}`);
    } else {
      showToast('复制失败，请检查浏览器剪贴板权限');
    }
  }

  function computeShimmerState(used, threshold, stage) {
    if (stage === 'notify' || stage === 'countdown' || stage === 'saving' || stage === 'compacting') return 'reached';
    if (!threshold || used <= 0) return '';
    const ratio = used / threshold;
    if (ratio >= 1) return 'reached';
    if (ratio >= 0.85) return 'near';
    return '';
  }

  function registerToQrDock() {
    if (!IS_TOP) return;
    const cfg = resolveConfig(liveInfo.cid, liveInfo.maxCtx);
    const shimmer = computeShimmerState(liveInfo.used, cfg.threshold, liveInfo.pipelineStage);
    const label = liveInfo.pipelineStage === 'saving'
      ? '存档中'
      : liveInfo.pipelineStage === 'compacting'
      ? '大总结中'
      : liveInfo.pipelineStage === 'countdown'
      ? `自动 ${liveInfo.countdownRemain}s`
      : shimmer === 'reached'
      ? `到线 ${formatK(liveInfo.used)}`
      : liveInfo.used > 0
      ? `水位 ${formatK(liveInfo.used)}/${formatK(cfg.threshold)}`
      : '水位';
    const msg = {
      type: 'agy-qr-dock-register',
      id: DOCK_ITEM_ID,
      label,
      title: shimmer === 'reached'
        ? `已达设定水位（${formatK(liveInfo.used)}/${formatK(cfg.threshold)}），点击处理`
        : `缓存水位监测（${formatK(liveInfo.used)}/${formatK(cfg.threshold)}）`,
      order: 44,
      online: Boolean(cfg.enabled || prefs.notifyOnThreshold || liveInfo.pipelineStage),
      badge: liveInfo.pipelineStage === 'countdown' ? liveInfo.countdownRemain : 0,
      icon: 'stage',
      shimmer,
    };
    try { PAGE_WIN.postMessage(msg, '*'); } catch {}
    if (HAS_UNSAFE_WIN) {
      try { window.postMessage(msg, '*'); } catch {}
    }
  }

  function queryQrDockStatus() {
    if (!IS_TOP) return;
    for (const f of document.querySelectorAll('iframe')) {
      try { f.contentWindow?.postMessage({ type: 'agy-qr-dock-query' }, '*'); } catch {}
    }
  }

  function syncFabVisibility() {
    if (!pillEl) return;
    pillEl.style.display = qrDockActive ? 'none' : 'inline-flex';
  }

  function showToast(msg, duration = 2800) {
    if (!toastEl || !msg) return;
    clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.classList.add('open');
    toastTimer = setTimeout(() => toastEl.classList.remove('open'), duration);
  }

  function getShadowCss() {
    return `
      :host {
        all: initial;
        position: fixed;
        right: 14px;
        bottom: calc(136px + env(safe-area-inset-bottom, 0px));
        z-index: 2147483010;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
        font-size: 12px;
        line-height: 1.4;
        color: var(--cream-text, #26302c);
        -webkit-tap-highlight-color: transparent;
      }
      * {
        box-sizing: border-box;
        border: none;
        outline: none;
        font-family: inherit;
      }
      .ac-pill {
        display: none;
        align-items: center;
        gap: 6px;
        padding: 6px 12px;
        border-radius: 999px;
        cursor: pointer;
        touch-action: none;
        background: var(--cream-popover, rgba(251, 252, 249, 0.96));
        color: var(--cream-text, #26302c);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.14);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        font-size: 11.5px;
        font-weight: 550;
        user-select: none;
      }
      .ac-pill.shimmer-near {
        background-image: linear-gradient(110deg, var(--cream-popover, #fbfcf9) 0%, var(--cream-popover, #fbfcf9) 24%, #fcf4ce 44%, #fffef5 52%, #fcf4ce 60%, var(--cream-popover, #fbfcf9) 78%, var(--cream-popover, #fbfcf9) 100%);
        background-size: 260% 100%;
        animation: acShimmerFlow 3.2s linear infinite;
        box-shadow: 0 4px 16px rgba(240, 211, 102, 0.28);
      }
      .ac-pill.shimmer-reached {
        background-image: linear-gradient(110deg, var(--cream-popover, #fbfcf9) 0%, #fdf4c6 26%, #fae384 44%, #fffef5 52%, #fae384 60%, #fdf4c6 78%, var(--cream-popover, #fbfcf9) 100%);
        background-size: 260% 100%;
        color: #26302c;
        animation: acShimmerFlow 2.1s linear infinite, acGlowPulse 2.1s ease-in-out infinite;
        font-weight: 600;
      }
      @keyframes acShimmerFlow {
        0% { background-position: 220% 50%; }
        100% { background-position: -40% 50%; }
      }
      @keyframes acGlowPulse {
        0%, 100% { box-shadow: 0 4px 16px rgba(240, 211, 102, 0.34), 0 0 0 0 rgba(240, 211, 102, 0.2); }
        50% { box-shadow: 0 6px 22px rgba(240, 211, 102, 0.56), 0 0 14px 2px rgba(250, 226, 128, 0.34); }
      }
      .ac-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--cream-accent, #528974);
        flex-shrink: 0;
      }
      .ac-dot.off { background: rgba(130, 138, 145, 0.55); }
      .ac-dot.near { background: #e8c44e; }
      .ac-dot.busy {
        background: #e8c44e;
        animation: acPulse 1s ease-in-out infinite;
      }
      @keyframes acPulse {
        0%, 100% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.38); opacity: 0.5; }
      }

      /* 顶部到线提醒卡（自动联动 oat-cream 皮肤色板） */
      .ac-alert {
        position: fixed;
        left: 50%;
        top: calc(14px + env(safe-area-inset-top, 0px));
        transform: translateX(-50%) translateY(-14px);
        width: min(360px, calc(100vw - 24px));
        padding: 13px 14px;
        border-radius: 18px;
        background: var(--cream-popover, rgba(251, 252, 249, 0.98));
        color: var(--cream-text, #26302c);
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.16);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        display: none;
        flex-direction: column;
        gap: 9px;
        opacity: 0;
        transition: opacity 0.2s ease, transform 0.2s ease;
      }
      .ac-alert.open {
        display: flex;
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
      .ac-alert-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .ac-alert-title {
        font-size: 13.5px;
        font-weight: 650;
        color: var(--cream-strong, var(--cream-text, inherit));
      }
      .ac-alert-count {
        padding: 2px 9px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 650;
        background: rgba(240, 211, 102, 0.34);
        color: inherit;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .ac-alert-sub {
        font-size: 11.5px;
        color: var(--cream-text-sub, var(--cream-text-muted, inherit));
        opacity: 0.84;
      }
      .ac-alert-grid-primary {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
      }
      .ac-alert-grid-secondary {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
      }
      .ac-alert-btn {
        min-height: 34px;
        padding: 0 6px;
        border-radius: 11px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        background: color-mix(in srgb, currentColor 7%, transparent);
        color: inherit;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .ac-alert-btn.primary {
        background: var(--cream-accent-soft, color-mix(in srgb, var(--cream-accent, #528974) 24%, transparent));
      }
      .ac-alert-btn.soft {
        background: color-mix(in srgb, var(--cream-accent, #528974) 13%, transparent);
      }

      /* 设置与快捷操作浮层（自适应手机/电脑宽度） */
      .ac-panel {
        position: fixed;
        right: 12px;
        bottom: calc(146px + env(safe-area-inset-bottom, 0px));
        width: min(352px, calc(100vw - 24px));
        max-height: min(70dvh, 560px);
        display: none;
        flex-direction: column;
        gap: 10px;
        padding: 14px;
        border-radius: 18px;
        background: var(--cream-popover, rgba(251, 252, 249, 0.98));
        color: var(--cream-text, #26302c);
        box-shadow: 0 14px 38px rgba(0, 0, 0, 0.18);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
      }
      .ac-panel.open { display: flex; }
      .ac-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .ac-title {
        font-size: 13.5px;
        font-weight: 650;
        color: var(--cream-strong, var(--cream-text, inherit));
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .ac-badge {
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 550;
        background: var(--cream-accent-soft, color-mix(in srgb, var(--cream-accent, #528974) 18%, transparent));
        color: var(--cream-text, inherit);
      }
      .ac-close {
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 11px;
        cursor: pointer;
        background: color-mix(in srgb, currentColor 7%, transparent);
        color: inherit;
      }
      .ac-card {
        padding: 10px 12px;
        border-radius: 14px;
        background: var(--cream-pre-bg, color-mix(in srgb, currentColor 5%, transparent));
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ac-meter-row {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
      }
      .ac-meter-val {
        font-size: 15px;
        font-weight: 700;
        color: var(--cream-strong, var(--cream-text, inherit));
        font-variant-numeric: tabular-nums;
      }
      .ac-sub {
        font-size: 11px;
        color: var(--cream-text-sub, var(--cream-text-muted, inherit));
        opacity: 0.78;
      }
      .ac-bar {
        width: 100%;
        height: 6px;
        border-radius: 999px;
        background: color-mix(in srgb, currentColor 10%, transparent);
        overflow: hidden;
      }
      .ac-bar-fill {
        height: 100%;
        border-radius: 999px;
        background: var(--cream-accent, #528974);
        transition: width 0.25s ease;
      }
      .ac-bar-fill.near { background: #e4bd46; }
      .ac-chips {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 6px;
      }
      .ac-chip {
        height: 30px;
        padding: 0 6px;
        border-radius: 10px;
        font-size: 11.5px;
        font-weight: 550;
        cursor: pointer;
        background: color-mix(in srgb, currentColor 7%, transparent);
        color: inherit;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .ac-chip.active {
        background: var(--cream-accent-soft, color-mix(in srgb, var(--cream-accent, #528974) 26%, transparent));
        font-weight: 700;
      }
      .ac-input-row {
        display: flex;
        align-items: center;
        gap: 7px;
        flex-wrap: wrap;
      }
      .ac-num {
        width: 72px;
        height: 30px;
        padding: 0 9px;
        border-radius: 10px;
        background: var(--cream-input-matte, var(--cream-canvas, rgba(255, 255, 255, 0.88)));
        color: inherit;
        font-size: 12px;
        font-variant-numeric: tabular-nums;
      }
      .ac-mini-btn {
        height: 30px;
        padding: 0 10px;
        border-radius: 10px;
        font-size: 11px;
        font-weight: 550;
        cursor: pointer;
        background: color-mix(in srgb, currentColor 8%, transparent);
        color: inherit;
        margin-left: auto;
        white-space: nowrap;
      }
      .ac-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .ac-row-text {
        display: flex;
        flex-direction: column;
        gap: 1px;
        min-width: 0;
      }
      .ac-row-title {
        font-size: 12.5px;
        font-weight: 550;
      }
      .ac-switch {
        position: relative;
        width: 38px;
        height: 22px;
        border-radius: 999px;
        background: color-mix(in srgb, currentColor 18%, transparent);
        cursor: pointer;
        flex-shrink: 0;
        transition: background 0.18s ease;
      }
      .ac-switch::after {
        content: '';
        position: absolute;
        top: 3px;
        left: 3px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #ffffff;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
        transition: transform 0.18s ease;
      }
      .ac-switch.on { background: var(--cream-accent, #528974); }
      .ac-switch.on::after { transform: translateX(16px); }
      .ac-actions-3 {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
      }
      .ac-actions-1 {
        display: flex;
      }
      .ac-btn {
        min-height: 36px;
        padding: 0 6px;
        border-radius: 11px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        background: color-mix(in srgb, currentColor 8%, transparent);
        color: inherit;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .ac-btn.full { width: 100%; }
      .ac-btn.primary {
        background: var(--cream-accent-soft, color-mix(in srgb, var(--cream-accent, #528974) 24%, transparent));
      }
      .ac-btn.soft {
        background: color-mix(in srgb, var(--cream-accent, #528974) 13%, transparent);
      }
      .ac-btn.warn {
        background: rgba(240, 211, 102, 0.34);
      }
      .ac-fold-toggle {
        width: 100%;
        padding: 7px 10px;
        border-radius: 11px;
        font-size: 11.5px;
        font-weight: 550;
        cursor: pointer;
        background: var(--cream-pre-bg, color-mix(in srgb, currentColor 5%, transparent));
        color: inherit;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .ac-fold-body {
        display: none;
        flex-direction: column;
        gap: 9px;
        padding: 10px;
        border-radius: 13px;
        background: var(--cream-pre-bg, color-mix(in srgb, currentColor 4%, transparent));
      }
      .ac-fold-body.open { display: flex; }
      .ac-field-label {
        font-size: 11px;
        color: var(--cream-text-sub, var(--cream-text-muted, inherit));
        opacity: 0.82;
        margin-bottom: 3px;
      }
      .ac-textarea {
        width: 100%;
        min-height: 52px;
        padding: 7px 9px;
        border-radius: 10px;
        background: var(--cream-input-matte, var(--cream-canvas, rgba(255, 255, 255, 0.88)));
        color: inherit;
        font-size: 11.5px;
        resize: vertical;
      }
      .ac-toast {
        position: fixed;
        left: 50%;
        bottom: calc(146px + env(safe-area-inset-bottom, 0px));
        transform: translateX(-50%) translateY(8px);
        max-width: min(360px, calc(100vw - 28px));
        padding: 8px 14px;
        border-radius: 12px;
        background: var(--cream-popover, rgba(251, 252, 249, 0.96));
        color: var(--cream-text, #26302c);
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.16);
        font-size: 12px;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.18s ease, transform 0.18s ease;
      }
      .ac-toast.open {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
    `;
  }

  function makePillDraggable(host, pill) {
    let dragging = false;
    let moved = false;
    let startX = 0, startY = 0, origRight = 14, origBottom = 136;

    const saved = gmGetJson(POS_KEY, null);
    if (saved && typeof saved.right === 'number' && typeof saved.bottom === 'number') {
      host.style.right = `${Math.max(6, Math.min(window.innerWidth - 70, saved.right))}px`;
      host.style.bottom = `${Math.max(40, Math.min(window.innerHeight - 50, saved.bottom))}px`;
    }

    pill.addEventListener('pointerdown', (e) => {
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      const r = host.getBoundingClientRect();
      origRight = window.innerWidth - r.right;
      origBottom = window.innerHeight - r.bottom;
      pill.setPointerCapture?.(e.pointerId);
    });

    pill.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
      if (!moved) return;
      const nextRight = Math.max(6, Math.min(window.innerWidth - 80, origRight - dx));
      const nextBottom = Math.max(40, Math.min(window.innerHeight - 50, origBottom - dy));
      host.style.right = `${nextRight}px`;
      host.style.bottom = `${nextBottom}px`;
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        const r = host.getBoundingClientRect();
        gmSetJson(POS_KEY, { right: Math.round(window.innerWidth - r.right), bottom: Math.round(window.innerHeight - r.bottom) });
      } else {
        setPanelOpen(!panelOpen);
      }
    };
    pill.addEventListener('pointerup', endDrag);
    pill.addEventListener('pointercancel', endDrag);
  }

  function setPanelOpen(next) {
    panelOpen = Boolean(next);
    if (panelEl) {
      panelEl.classList.toggle('open', panelOpen);
      if (panelOpen) renderPanel();
    }
  }

  function clearEl(el) {
    if (!el) return;
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function makeEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function makeSwitchRow(titleText, descText, isOn, onClick) {
    const row = makeEl('div', 'ac-row');
    const txt = makeEl('div', 'ac-row-text');
    txt.append(makeEl('span', 'ac-row-title', titleText), makeEl('span', 'ac-sub', descText));
    const sw = makeEl('button', `ac-switch${isOn ? ' on' : ''}`);
    sw.type = 'button';
    sw.addEventListener('click', onClick);
    row.append(txt, sw);
    return row;
  }

  function renderAlertBanner() {
    if (!alertBannerEl) return;
    const stage = liveInfo.pipelineStage;
    if (stage === 'notify' && !prefs.notifyOnThreshold) {
      alertBannerEl.classList.remove('open');
      return;
    }
    if (stage !== 'notify' && stage !== 'countdown' && stage !== 'saving' && stage !== 'compacting') {
      alertBannerEl.classList.remove('open');
      return;
    }

    const cfg = resolveConfig(liveInfo.cid, liveInfo.maxCtx);
    clearEl(alertBannerEl);

    const head = makeEl('div', 'ac-alert-head');
    const title = makeEl('span', 'ac-alert-title');
    const badge = makeEl('span', 'ac-alert-count');
    const sub = makeEl('div', 'ac-alert-sub');

    if (stage === 'notify') {
      title.textContent = '已达设定水位';
      badge.textContent = `${formatK(liveInfo.used)} / ${formatK(cfg.threshold)}`;
      sub.textContent = '建议先存档再去新窗口续档，或直接触发原生大总结';
    } else if (stage === 'countdown') {
      title.textContent = '即将自动处理';
      badge.textContent = `${liveInfo.countdownRemain}s`;
      sub.textContent = `当前 ${formatK(liveInfo.used)} / 水位 ${formatK(cfg.threshold)}，倒计时结束后将${prefs.saveBeforeCompact ? '先存档再发送原生大总结' : '直接发送原生大总结'}`;
    } else if (stage === 'saving') {
      title.textContent = '正在发送存档指令';
      badge.textContent = '存档中';
      sub.textContent = '等待落盘完成…';
    } else {
      title.textContent = '正在发送原生大总结';
      badge.textContent = '压缩中';
      sub.textContent = '正在触发系统自带压缩命令…';
    }

    head.append(title, badge);
    alertBannerEl.append(head, sub);

    if (stage === 'notify') {
      const row1 = makeEl('div', 'ac-alert-grid-primary');

      const btnSave = makeEl('button', 'ac-alert-btn primary', '发送存档指令');
      btnSave.type = 'button';
      btnSave.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'save-only' });
      });

      const btnResume = makeEl('button', 'ac-alert-btn soft', '复制续档指令');
      btnResume.type = 'button';
      btnResume.addEventListener('click', () => {
        handleCopyResumeCommand();
      });

      const btnCompact = makeEl('button', 'ac-alert-btn', '发送原生大总结');
      btnCompact.type = 'button';
      btnCompact.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'compact-only' });
      });

      row1.append(btnSave, btnResume, btnCompact);

      const row2 = makeEl('div', 'ac-alert-grid-secondary');
      const btnSnooze = makeEl('button', 'ac-alert-btn', '推迟 +20K');
      btnSnooze.type = 'button';
      btnSnooze.addEventListener('click', () => {
        if (liveInfo.cid) {
          prefs.conversations[liveInfo.cid] = {
            ...(prefs.conversations[liveInfo.cid] || {}),
            snoozeUntilTokens: Math.max(liveInfo.used, cfg.threshold) + 20000,
          };
          savePrefs(true);
        }
        sendCommandToChatFrames({ action: 'snooze', notice: '已推迟 +20K 再提醒' });
      });

      const btnDismiss = makeEl('button', 'ac-alert-btn', '忽略本次');
      btnDismiss.type = 'button';
      btnDismiss.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'dismiss', notice: '已收起本次提醒' });
      });

      row2.append(btnSnooze, btnDismiss);
      alertBannerEl.append(row1, row2);
    } else if (stage === 'countdown') {
      const row = makeEl('div', 'ac-alert-grid-primary');
      const btnNow = makeEl('button', 'ac-alert-btn primary', '立即执行');
      btnNow.type = 'button';
      btnNow.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'run-now', withSave: prefs.saveBeforeCompact, compactAfter: true });
      });

      const btnSnooze = makeEl('button', 'ac-alert-btn', '推迟 +20K');
      btnSnooze.type = 'button';
      btnSnooze.addEventListener('click', () => {
        if (liveInfo.cid) {
          prefs.conversations[liveInfo.cid] = {
            ...(prefs.conversations[liveInfo.cid] || {}),
            snoozeUntilTokens: Math.max(liveInfo.used, cfg.threshold) + 20000,
          };
          savePrefs(true);
        }
        sendCommandToChatFrames({ action: 'snooze', notice: '已推迟 +20K 再提醒' });
      });

      const btnCancel = makeEl('button', 'ac-alert-btn', '本次取消');
      btnCancel.type = 'button';
      btnCancel.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'dismiss', notice: '已取消本次自动处理' });
      });

      row.append(btnNow, btnSnooze, btnCancel);
      alertBannerEl.appendChild(row);
    } else {
      const btnStop = makeEl('button', 'ac-alert-btn', '取消当前操作');
      btnStop.type = 'button';
      btnStop.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'abort', notice: '已中止当前操作' });
      });
      alertBannerEl.appendChild(btnStop);
    }

    alertBannerEl.classList.add('open');
  }

  function updatePillAndDock() {
    if (!pillEl || !dotEl || !pillTextEl) return;
    const cfg = resolveConfig(liveInfo.cid, liveInfo.maxCtx);
    const shimmer = computeShimmerState(liveInfo.used, cfg.threshold, liveInfo.pipelineStage);

    pillEl.classList.toggle('shimmer-near', shimmer === 'near');
    pillEl.classList.toggle('shimmer-reached', shimmer === 'reached');

    dotEl.className = 'ac-dot' +
      (liveInfo.pipelineStage && liveInfo.pipelineStage !== 'notify'
        ? ' busy'
        : shimmer === 'reached'
        ? ' busy'
        : shimmer === 'near'
        ? ' near'
        : !cfg.enabled && !prefs.notifyOnThreshold
        ? ' off'
        : '');

    if (liveInfo.pipelineStage === 'countdown') {
      pillTextEl.textContent = `自动处理 ${liveInfo.countdownRemain}s`;
    } else if (liveInfo.pipelineStage === 'saving') {
      pillTextEl.textContent = '存档中…';
    } else if (liveInfo.pipelineStage === 'compacting') {
      pillTextEl.textContent = '大总结中…';
    } else if (shimmer === 'reached') {
      pillTextEl.textContent = `到线 ${formatK(liveInfo.used)}/${formatK(cfg.threshold)}`;
    } else {
      pillTextEl.textContent = `水位 ${formatK(liveInfo.used)}/${formatK(cfg.threshold)}`;
    }

    renderAlertBanner();
    registerToQrDock();
    syncFabVisibility();
  }

  function applyThresholdToCurrentConvo(cid, nextTokens) {
    const val = clampThreshold(nextTokens);
    if (!cid) {
      prefs.defaultThreshold = val;
      savePrefs(true);
      updatePillAndDock();
      renderPanel();
      return;
    }
    const isSameAsDefault = val === clampThreshold(prefs.defaultThreshold || DEFAULT_THRESHOLD);
    prefs.conversations[cid] = {
      ...(prefs.conversations[cid] || {}),
      mode: isSameAsDefault ? 'default' : 'manual',
      manualThreshold: val,
      snoozeUntilTokens: 0,
    };
    savePrefs(true);
    updatePillAndDock();
    renderPanel();
  }

  function renderPanel() {
    if (!panelEl) return;
    const cid = liveInfo.cid;
    const cfg = resolveConfig(cid, liveInfo.maxCtx);
    const pct = Math.min(100, Math.round((liveInfo.used / Math.max(1, cfg.threshold)) * 100));
    const isSameAsDefault = cfg.baseThreshold === cfg.globalDefault;

    clearEl(panelEl);

    // 标题栏
    const head = makeEl('div', 'ac-head');
    const titleWrap = makeEl('div', 'ac-title');
    titleWrap.append(
      document.createTextNode('缓存水位 '),
      makeEl('span', 'ac-badge', isSameAsDefault ? `默认 ${formatK(cfg.globalDefault)}` : '本对话自定义')
    );
    const closeBtn = makeEl('button', 'ac-close', '收起');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => setPanelOpen(false));
    head.append(titleWrap, closeBtn);
    panelEl.appendChild(head);

    // 进度卡
    const meter = makeEl('div', 'ac-card');
    const meterRow = makeEl('div', 'ac-meter-row');
    meterRow.append(
      makeEl('span', 'ac-meter-val', `${formatK(liveInfo.used)} / ${formatK(cfg.threshold)}`),
      makeEl('span', 'ac-sub', `上限 ${formatK(liveInfo.maxCtx)} · ${pct}%${cfg.snoozed ? ' · 已推迟' : ''}`)
    );
    const bar = makeEl('div', 'ac-bar');
    const barFill = makeEl('div', `ac-bar-fill${pct >= 85 ? ' near' : ''}`);
    barFill.style.width = `${pct}%`;
    bar.appendChild(barFill);
    meter.append(meterRow, bar);
    panelEl.appendChild(meter);

    // 水位档位卡
    const levelCard = makeEl('div', 'ac-card');
    levelCard.appendChild(makeEl('div', 'ac-sub', '提醒水位（默认 180K，可点选或输入任意数值）'));

    const chips = makeEl('div', 'ac-chips');
    for (const val of QUICK_THRESHOLDS) {
      const chip = makeEl('button', `ac-chip${cfg.baseThreshold === val ? ' active' : ''}`, formatK(val));
      chip.type = 'button';
      chip.addEventListener('click', () => applyThresholdToCurrentConvo(cid, val));
      chips.appendChild(chip);
    }
    levelCard.appendChild(chips);

    const inputRow = makeEl('div', 'ac-input-row');
    inputRow.appendChild(makeEl('span', 'ac-sub', '自选(K)'));

    const numInput = document.createElement('input');
    numInput.type = 'number';
    numInput.min = String(MIN_THRESHOLD / 1000);
    numInput.max = String(MAX_THRESHOLD / 1000);
    numInput.step = '5';
    numInput.className = 'ac-num';
    numInput.value = String(Math.round(cfg.baseThreshold / 1000));
    numInput.addEventListener('change', () => {
      const k = Math.max(MIN_THRESHOLD / 1000, Math.min(MAX_THRESHOLD / 1000, Number(numInput.value) || 180));
      applyThresholdToCurrentConvo(cid, k * 1000);
    });

    const setDefBtn = makeEl('button', 'ac-mini-btn', isSameAsDefault ? '已是全局默认' : '设为全局默认');
    setDefBtn.type = 'button';
    setDefBtn.addEventListener('click', () => {
      prefs.defaultThreshold = cfg.baseThreshold;
      if (cid && prefs.conversations[cid]) {
        prefs.conversations[cid] = {
          ...prefs.conversations[cid],
          mode: 'default',
          manualThreshold: cfg.baseThreshold,
        };
      }
      savePrefs(true);
      updatePillAndDock();
      renderPanel();
      showToast(`全局默认水位已设为 ${formatK(prefs.defaultThreshold)}`);
    });

    inputRow.append(numInput, setDefBtn);
    levelCard.appendChild(inputRow);
    panelEl.appendChild(levelCard);

    // 核心提醒开关
    panelEl.appendChild(
      makeSwitchRow('到线时弹窗提醒', '关闭时仅流光提示，开启后到线弹出顶部卡片', Boolean(prefs.notifyOnThreshold), () => {
        prefs.notifyOnThreshold = !prefs.notifyOnThreshold;
        if (!prefs.notifyOnThreshold && liveInfo.pipelineStage === 'notify') {
          liveInfo.pipelineStage = '';
          sendCommandToChatFrames({ action: 'dismiss' });
        }
        savePrefs(true);
        updatePillAndDock();
        renderPanel();
      })
    );

    // 三大快捷按钮
    if (liveInfo.pipelineStage && liveInfo.pipelineStage !== 'notify') {
      const actions = makeEl('div', 'ac-actions-1');
      const btnStop = makeEl('button', 'ac-btn warn full', '取消当前操作');
      btnStop.type = 'button';
      btnStop.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'abort', notice: '已取消当前操作' });
        setPanelOpen(false);
      });
      actions.appendChild(btnStop);
      panelEl.appendChild(actions);
    } else {
      const actions = makeEl('div', 'ac-actions-3');

      const btnSave = makeEl('button', 'ac-btn primary', '发送存档指令');
      btnSave.type = 'button';
      btnSave.addEventListener('click', () => {
        setPanelOpen(false);
        setTimeout(() => sendCommandToChatFrames({ action: 'save-only' }), 100);
      });

      const btnResume = makeEl('button', 'ac-btn soft', '复制续档指令');
      btnResume.type = 'button';
      btnResume.addEventListener('click', () => {
        handleCopyResumeCommand();
      });

      const btnCompact = makeEl('button', 'ac-btn', '发送原生大总结');
      btnCompact.type = 'button';
      btnCompact.addEventListener('click', () => {
        setPanelOpen(false);
        setTimeout(() => sendCommandToChatFrames({ action: 'compact-only' }), 100);
      });

      actions.append(btnSave, btnResume, btnCompact);
      panelEl.appendChild(actions);
    }

    // 折叠区：指令模板与更多设置
    const foldToggle = makeEl('button', 'ac-fold-toggle');
    foldToggle.type = 'button';
    foldToggle.append(
      document.createTextNode('指令模板与更多设置'),
      makeEl('span', '', foldOpen ? '收起 ▴' : '展开 ▾')
    );
    foldToggle.addEventListener('click', () => {
      foldOpen = !foldOpen;
      renderPanel();
    });
    panelEl.appendChild(foldToggle);

    const foldBody = makeEl('div', `ac-fold-body${foldOpen ? ' open' : ''}`);

    foldBody.appendChild(
      makeSwitchRow('本对话到线后自动先存档再压缩', '仅作用于本对话，默认关闭', cfg.enabled, () => {
        if (!cid) return showToast('请先进入一个对话页面');
        prefs.conversations[cid] = { ...(prefs.conversations[cid] || {}), enabled: !cfg.enabled };
        savePrefs(true);
        updatePillAndDock();
        renderPanel();
      })
    );

    foldBody.appendChild(
      makeSwitchRow('自动执行前弹 5 秒倒计时', '关掉则在全自动开启时直接执行', prefs.countdownSec > 0, () => {
        prefs.countdownSec = prefs.countdownSec > 0 ? 0 : 5;
        savePrefs(true);
        renderPanel();
      })
    );

    const saveWrap = document.createElement('div');
    saveWrap.appendChild(makeEl('div', 'ac-field-label', '存档指令内容'));
    const saveArea = makeEl('textarea', 'ac-textarea');
    saveArea.value = prefs.saveCommand || DEFAULT_SAVE_COMMAND;
    saveArea.addEventListener('change', () => {
      prefs.saveCommand = saveArea.value.trim() || DEFAULT_SAVE_COMMAND;
      savePrefs(true);
    });
    saveWrap.appendChild(saveArea);
    foldBody.appendChild(saveWrap);

    const guideWrap = document.createElement('div');
    guideWrap.appendChild(makeEl('div', 'ac-field-label', '原生大总结附带提示词（留空则走系统默认）'));
    const guideArea = makeEl('textarea', 'ac-textarea');
    guideArea.placeholder = '可选，留空直接发送原生大总结';
    guideArea.value = prefs.compactGuide || '';
    guideArea.addEventListener('change', () => {
      prefs.compactGuide = guideArea.value.trim();
      savePrefs(true);
    });
    guideWrap.appendChild(guideArea);
    foldBody.appendChild(guideWrap);

    panelEl.appendChild(foldBody);
  }

  function mountUI() {
    if (!IS_TOP) return;
    document.getElementById(HOST_ID)?.remove();
    hostEl = document.createElement('div');
    hostEl.id = HOST_ID;
    hostEl.setAttribute('data-ag-rewrite-ignore', '1');
    shadowRoot = hostEl.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = getShadowCss();
    shadowRoot.appendChild(style);

    alertBannerEl = makeEl('div', 'ac-alert');
    panelEl = makeEl('div', 'ac-panel');

    pillEl = makeEl('button', 'ac-pill');
    pillEl.type = 'button';
    dotEl = makeEl('span', 'ac-dot off');
    pillTextEl = makeEl('span', '', '水位');
    pillEl.append(dotEl, pillTextEl);

    toastEl = makeEl('div', 'ac-toast');

    shadowRoot.append(alertBannerEl, panelEl, pillEl, toastEl);
    document.body.appendChild(hostEl);

    makePillDraggable(hostEl, pillEl);
    updatePillAndDock();
  }

  // =========================================================
  // PART 3: 跨帧消息总控（与 oat-cream QR 工具栏 + 子帧联动）
  // =========================================================
  function handleMessage(e) {
    const data = e?.data;
    if (!data || typeof data !== 'object') return;

    if (data.type === 'agy-ac-sync-prefs' && data.prefs) {
      prefs = normalizePrefs(data.prefs);
      if (!prefs.notifyOnThreshold && pipelineStage === 'notify') {
        pipelineStage = '';
        pipelineCid = '';
        reportStateToTop();
      }
      if (IS_TOP) {
        if (!prefs.notifyOnThreshold && liveInfo.pipelineStage === 'notify') {
          liveInfo.pipelineStage = '';
        }
        updatePillAndDock();
        if (panelOpen) renderPanel();
      }
      return;
    }

    if (data.type === 'agy-ac-cmd') {
      if (!getComposerInput()) return;
      const snap = readTokenSnapshot();
      if (data.action === 'abort') {
        abortPipeline(data.notice || '');
      } else if (data.action === 'dismiss') {
        if (snap.cid) convoLockMap.set(snap.cid, { lockedUntil: Date.now() + 60000, armed: false });
        abortPipeline(data.notice || '');
      } else if (data.action === 'snooze') {
        if (snap.cid) convoLockMap.set(snap.cid, { lockedUntil: Date.now() + 3000, armed: true });
        abortPipeline(data.notice || '');
      } else if (data.action === 'save-only') {
        executePipeline({ withSave: true, compactAfter: false, isAuto: false });
      } else if (data.action === 'compact-only') {
        executePipeline({ withSave: false, compactAfter: true, isAuto: false });
      } else if (data.action === 'run-now') {
        executePipeline({ withSave: Boolean(data.withSave), compactAfter: data.compactAfter !== false, isAuto: false });
      }
      return;
    }

    if (!IS_TOP) return;

    if (data.type === 'agy-ac-state') {
      if (e.source && e.source !== window && e.source !== PAGE_WIN) {
        knownChatFrames.add(e.source);
        const fKey = data.frameId || 'sub';
        if (frameSyncedRev.get(fKey) !== prefsRevision) {
          frameSyncedRev.set(fKey, prefsRevision);
          try { e.source.postMessage({ type: 'agy-ac-sync-prefs', prefs, rev: prefsRevision }, '*'); } catch {}
        }
      }
      const nextCid = data.cid || liveInfo.cid;
      const cidChanged = Boolean(data.cid && liveInfo.cid && data.cid !== liveInfo.cid);
      const nextStage = (data.pipelineStage === 'notify' && !prefs.notifyOnThreshold) ? '' : (data.pipelineStage || '');
      const changed =
        nextCid !== liveInfo.cid ||
        Number(data.used || 0) !== liveInfo.used ||
        Number(data.maxCtx || 512000) !== liveInfo.maxCtx ||
        nextStage !== liveInfo.pipelineStage ||
        Number(data.countdownRemain || 0) !== liveInfo.countdownRemain;
      liveInfo = {
        cid: nextCid,
        title: cidChanged ? (data.title || '') : (data.title || liveInfo.title),
        used: Number(data.used || 0),
        maxCtx: Number(data.maxCtx || 512000),
        generating: Boolean(data.generating),
        pipelineStage: nextStage,
        countdownRemain: Number(data.countdownRemain || 0),
      };
      if (data.toastMsg) showToast(data.toastMsg);
      updatePillAndDock();
      const activeTag = shadowRoot?.activeElement?.tagName;
      const editingInPanel = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
      if (panelOpen && changed && !editingInPanel) renderPanel();
      return;
    }

    if (data.type === 'agy-qr-dock-status') {
      const nextActive = Boolean(data.active);
      if (qrDockActive !== nextActive) {
        qrDockActive = nextActive;
        syncFabVisibility();
      }
      if (nextActive) registerToQrDock();
      return;
    }

    if (data.type === 'agy-qr-dock-action' && data.id === DOCK_ITEM_ID) {
      const now = Date.now();
      if (now - lastActionTs < 120) return;
      lastActionTs = now;
      const next = data.action === 'open' ? true : (data.action === 'close' ? false : !panelOpen);
      setPanelOpen(next);
    }
  }

  window.addEventListener('message', handleMessage);
  if (HAS_UNSAFE_WIN) {
    try { PAGE_WIN.addEventListener('message', handleMessage); } catch {}
  }

  try {
    if (typeof GM_addValueChangeListener === 'function') {
      GM_addValueChangeListener(STORAGE_KEY, (_name, _oldVal, newVal) => {
        try {
          const parsed = typeof newVal === 'string' ? JSON.parse(newVal) : newVal;
          prefs = normalizePrefs(parsed);
          if (!prefs.notifyOnThreshold && pipelineStage === 'notify') {
            pipelineStage = '';
            pipelineCid = '';
            reportStateToTop();
          }
          if (IS_TOP) {
            if (!prefs.notifyOnThreshold && liveInfo.pipelineStage === 'notify') {
              liveInfo.pipelineStage = '';
            }
            updatePillAndDock();
            if (panelOpen) renderPanel();
          }
        } catch {}
      });
    }
  } catch {}

  if (IS_TOP) {
    mountUI();
    registerToQrDock();
    queryQrDockStatus();
    syncFabVisibility();
    [500, 1500, 3500].forEach((ms) => setTimeout(() => {
      registerToQrDock();
      queryQrDockStatus();
      syncFabVisibility();
    }, ms));
    setInterval(() => {
      syncFabVisibility();
      if (!qrDockActive) {
        registerToQrDock();
        queryQrDockStatus();
      }
    }, 6000);

    try {
      if (typeof GM_registerMenuCommand === 'function') {
        GM_registerMenuCommand('打开/关闭 缓存水位面板', () => setPanelOpen(!panelOpen));
      }
    } catch {}
  }
})();
