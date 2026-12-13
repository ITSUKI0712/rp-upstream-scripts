// ==UserScript==
// @name         Antigravity Auto Compact (反重力自动总结)
// @namespace    https://gist.github.com/Anyno001/712983709d1c630709f0e0aed0dce505
// @version      1.0.4
// @description  适配手机/网页端 Antigravity 的自动总结脚本：Shadow DOM 样式隔离、无描边跟随 oat-cream 皮肤色板、无缝接入输入框 QR 工具栏；开局按 Prompt Cache 缓存折算最优模型自动算好阈值，临近/到达水位线自动让 QR 工具栏按钮与胶囊变流光，并默认在到达水位线时弹出柔和提醒卡（支持一键存档+/compact、仅先存档去开新窗、推迟或忽略），无需每次开新对话手动点胶囊。
// @author       Antigravity Auto Compact
// @updateURL    https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/agy-auto-compact.user.js
// @downloadURL  https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/agy-auto-compact.user.js
// @match        https://antigravity.google/*
// @match        https://*.antigravity.google/*
// @match        https://antigravity.google.com/*
// @match        https://antigravity.static.usercontent.goog/*
// @match        https://*.antigravity.static.usercontent.goog/*
// @grant        GM_getValue
// @grant        GM_setValue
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

  // 预置常见周目档位（基于 Prompt Cache 折算 EOQ 最优间隔：计入先存档 + /compact 输出(6x) + 缓存击穿重读底噪，卡在 200K 红线前）
  const BUILTIN_PROFILES = [
    {
      id: '诡秘之主',
      label: '诡秘之主',
      threshold512K: 155000,
      rehydrateFloor: 51000,
      reasons: '底噪≈51K · 净跑道≈104K(约15轮) · 缓存最优(<200K) · 超大世界书 · 引擎/强约束',
      keywords: ['诡秘', '廷根', 'lotm', '水仙花街', '克莱恩', '非凡'],
    },
    {
      id: '狂气山脉',
      label: '狂气山脉',
      threshold512K: 175000,
      rehydrateFloor: 51000,
      reasons: '底噪≈51K · 净跑道≈124K(约18轮) · 缓存最优(<200K) · 中型模组 · 跑团',
      keywords: ['狂气山脉', '狂气', '南极', '登山', '修格斯', '穗高', '凯文'],
    },
    {
      id: '堕渊',
      label: '堕渊',
      threshold512K: 170000,
      rehydrateFloor: 50000,
      reasons: '底噪≈50K · 净跑道≈120K(约17轮) · 缓存最优(<200K) · 中型模组 · 大纲硬锁',
      keywords: ['堕渊', '白墨', '敖丙'],
    },
    {
      id: '蛙祭',
      label: '蛙祭',
      threshold512K: 175000,
      rehydrateFloor: 53000,
      reasons: '底噪≈53K · 净跑道≈122K(约17轮) · 缓存最优(<200K) · 大型世界书 · 跑团',
      keywords: ['蛙祭', '蟾童', '香火子', '柳承祖'],
    },
    {
      id: 'HP-臭丫头',
      label: 'HP-臭丫头',
      threshold512K: 180000,
      rehydrateFloor: 50000,
      reasons: '底噪≈50K · 净跑道≈130K(约19轮) · 缓存最优(<200K) · 跑团',
      keywords: ['霍格沃茨', '对角巷', '斯内普', '马尔福', '臭丫头'],
    },
  ];

  // 开局自由计算公式（与桌面端 calc-threshold.js v1.0.7 一致：缓存折算 EOQ + 不缩水底噪 + 200K 红线保护）
  function computeCustomThreshold({ maxCtx = 512000, wbSize = 'medium', isTrpg = true, hasStrict = false }) {
    const cap = Math.max(64000, Number(maxCtx) || 512000);
    const rehydrateFloor = Math.min(51000, Math.round(cap * 0.45));
    const resetFixedCost = 45000 + 135000 + Math.round(rehydrateFloor * 0.7) + 20000;
    const turnGrowth = isTrpg ? 7000 : 5500;
    const callsPerTurn = isTrpg ? (wbSize === 'huge' ? 2.2 : 2.0) : 1.3;
    const cacheSlope = turnGrowth * callsPerTurn * 0.1;
    let runway = Math.round(turnGrowth * Math.sqrt((2 * resetFixedCost) / Math.max(400, cacheSlope)));
    if (wbSize === 'huge') runway -= 12000;
    else if (wbSize === 'large') runway -= 8000;
    else if (wbSize === 'medium') runway -= 4000;
    if (hasStrict) runway -= 6000;
    const maxSafe = cap >= 260000 ? 190000 : Math.round(cap * 0.78);
    const minRunway = Math.min(95000, Math.max(40000, maxSafe - rehydrateFloor));
    runway = Math.max(minRunway, runway);
    const raw = rehydrateFloor + runway;
    const minSafe = Math.min(maxSafe, rehydrateFloor + 45000);
    return roundTo5K(Math.max(minSafe, Math.min(maxSafe, raw)));
  }

  function roundTo5K(n) {
    return Math.max(50000, Math.round(n / 5000) * 5000);
  }

  function scaleThreshold(threshold512K, maxCtx, rehydrateFloor = 52000) {
    const cap = Math.max(64000, Number(maxCtx) || 512000);
    const floor = Math.min(Number(rehydrateFloor) || 52000, Math.round(cap * 0.45));
    const maxSafe = cap >= 260000 ? 190000 : Math.round(cap * 0.78);
    const minSafe = Math.min(maxSafe, floor + 45000);
    const target = Math.min(Number(threshold512K) || 180000, maxSafe);
    return roundTo5K(Math.max(minSafe, target));
  }

  function formatK(n) {
    const val = Number(n) || 0;
    if (val >= 1000) {
      const k = val / 1000;
      return k >= 100 ? `${Math.round(k)}K` : `${k.toFixed(1).replace(/\.0$/, '')}K`;
    }
    return String(val);
  }

  const LEGACY_SAVE_COMMANDS = new Set([
    '存档',
    '【自动总结提醒】本轮已达阈值，即将先存档并自动执行 /compact，请先执行存档。',
  ]);

  function defaultPrefs() {
    return {
      version: 1,
      notifyOnThreshold: true, // 默认开启：到达水位线自动弹窗提醒 + QR/胶囊流光（不抢跑发消息）
      saveBeforeCompact: true,
      countdownSec: 5, // 5 = 全自动模式下弹出 5 秒倒计时卡后执行；0 = 纯静默直发
      saveCommand: '【自动总结提醒】本轮已达阈值，即将自动执行 /compact。若本轮刚落盘且无新增剧情请直接回复「存档已完成」，否则请先执行存档。',
      saveOnlyCommand: '请先执行存档（本轮存档完成后准备新开对话续档，无需继续推进正文）。',
      compactGuide: '',
      // Per-conversation: { [cid]: { enabled?: boolean, mode?: 'auto'|'manual', profileId?: string, manualThreshold?: number, snoozeUntilTokens?: number } }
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

  function loadPrefs() {
    const raw = gmGetJson(STORAGE_KEY, null);
    if (!raw || typeof raw !== 'object') return defaultPrefs();
    const merged = {
      ...defaultPrefs(),
      ...raw,
      conversations: raw.conversations && typeof raw.conversations === 'object' ? raw.conversations : {},
    };
    if (!merged.saveCommand || LEGACY_SAVE_COMMANDS.has(merged.saveCommand)) {
      merged.saveCommand = defaultPrefs().saveCommand;
    }
    return merged;
  }

  let prefs = loadPrefs();

  function savePrefs(broadcast = true) {
    gmSetJson(STORAGE_KEY, prefs);
    if (broadcast) broadcastPrefs();
  }

  function broadcastPrefs() {
    const msg = { type: 'agy-ac-sync-prefs', prefs };
    if (IS_TOP) {
      const frames = document.querySelectorAll('iframe');
      for (const f of frames) {
        try { f.contentWindow?.postMessage(msg, '*'); } catch {}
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

  // =========================================================
  // PART 1: 聊天工作帧（在含输入框的帧里读取 Token 并执行动作）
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

  // Web DOM 兜底解析（兼容 "153.4K of 512K tokens"）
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
    const cid =
      live?.conversationId ||
      (location.pathname && location.pathname.length > 1 ? `path:${location.pathname}` : '') ||
      (document.title ? `title:${document.title.slice(0, 40)}` : 'default');
    const generating =
      Boolean(document.querySelector('button[data-testid="input-cancel-button"], button[data-testid="cancel-button"]')) ||
      (live ? live.fullyIdle === false : false);
    return { cid, used, maxCtx, generating };
  }

  function detectProfileInFrame() {
    const parts = [document.title || ''];
    const header = document.querySelector('header, [data-testid="conversation-title"]');
    if (header) parts.push(header.innerText || '');
    const msgs = document.querySelectorAll('[data-testid="user-message"], [data-testid="agent-response"]');
    for (let i = 0; i < Math.min(3, msgs.length); i++) {
      parts.push((msgs[i].innerText || '').slice(0, 260));
    }
    if (msgs.length > 3) {
      parts.push((msgs[msgs.length - 1].innerText || '').slice(0, 260));
    }
    const hay = parts.join('\n').toLowerCase();
    let best = null;
    let bestScore = 0;
    for (const p of BUILTIN_PROFILES) {
      let score = 0;
      if (hay.includes(p.id.toLowerCase())) score += 8;
      for (const kw of p.keywords) {
        if (hay.includes(kw.toLowerCase())) score += 4;
      }
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return bestScore >= 4 ? best.id : '';
  }

  function resolveConfig(cid, maxCtx, detectedProfileId) {
    const ov = (cid && prefs.conversations[cid]) || {};
    const pid = ov.profileId || detectedProfileId || '';
    const profile = BUILTIN_PROFILES.find((p) => p.id === pid) || null;
    const base512K = profile ? profile.threshold512K : 180000;
    const baseFloor = profile ? profile.rehydrateFloor : 52000;
    const autoThreshold = scaleThreshold(base512K, maxCtx, baseFloor);
    const isManual = ov.mode === 'manual' && Number(ov.manualThreshold) >= 35000;
    const baseThreshold = isManual ? Number(ov.manualThreshold) : autoThreshold;
    const snooze = Number(ov.snoozeUntilTokens || 0);
    const threshold = snooze > baseThreshold ? snooze : baseThreshold;
    return {
      cid,
      enabled: Boolean(ov.enabled),
      isManual,
      profile,
      autoThreshold,
      baseThreshold,
      threshold,
      snoozed: snooze > baseThreshold,
      reason: isManual
        ? '手动指定阈值'
        : profile
        ? `${profile.label} · ${profile.reasons}`
        : '通用对话 · 缓存回本最优(<200K)',
    };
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
    if (!ok) throw new Error('填入 /compact 失败');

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
    const finishedSub = /(存档已完成|快照.*已保存|结账回执|随时可以执行\s*\/compact|已落盘)/i.test(bodyTail);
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
        throw new Error('已切换对话，中止自动总结');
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
          /(存档已完成|快照.*已保存|结账回执|随时可以执行\s*\/compact|已落盘|存档.*完成)/i.test(latestResp);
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
        reportStateToTop(compactAfter ? '正在自动存档，完成后自动执行 /compact…' : '正在发送存档指令…');

        const cmdText = compactAfter
          ? (prefs.saveCommand || defaultPrefs().saveCommand)
          : (prefs.saveOnlyCommand || defaultPrefs().saveOnlyCommand);
        const ok = await fillPlainText(inputEl, cmdText, signal);
        if (!ok) throw new Error('填入存档指令失败');
        await sleep(120, signal);
        assertSameConvoAndIdle(snap.cid, false);
        await sendComposer(inputEl, signal);

        const done = await waitForTurnComplete(snap.cid, signal, 300000, true);
        if (!done) throw new Error(compactAfter ? '等待存档回复超时，已停止自动总结' : '等待存档回复超时');
        if (!compactAfter) {
          reportStateToTop('存档已完成，可直接开新对话续档啦');
          return;
        }
        await sleep(1500, signal);
      }

      if (!compactAfter) return;
      assertSameConvoAndIdle(snap.cid, true);
      pipelineStage = 'compacting';
      reportStateToTop('正在自动发送 /compact…');

      await sendSlashCompact(prefs.compactGuide, signal);
      reportStateToTop('已自动触发 /compact 总结');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      reportStateToTop(`自动总结已停：${err?.message || '未知错误'}`);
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

  function startCountdownBanner(snap, cfg) {
    if (pipelineStage || pipelineAbort) return;
    const sec = Math.max(0, Number(prefs.countdownSec ?? 5));
    if (sec === 0) {
      executePipeline({ withSave: prefs.saveBeforeCompact, isAuto: true });
      return;
    }
    pipelineStage = 'countdown';
    pipelineCid = snap.cid;
    countdownRemain = sec;
    reportStateToTop();

    countdownTimer = setInterval(() => {
      const cur = readTokenSnapshot();
      if (cur.cid !== pipelineCid || cur.generating || Date.now() - lastUserTypingAt < 3000) {
        abortPipeline('已暂停本次自动总结');
        return;
      }
      countdownRemain -= 1;
      if (countdownRemain <= 0) {
        clearCountdown();
        pipelineStage = '';
        executePipeline({ withSave: prefs.saveBeforeCompact, isAuto: true });
      } else {
        reportStateToTop();
      }
    }, 1000);
  }

  function reportStateToTop(toastMsg = '') {
    const hasChat = Boolean(getComposerInput());
    if (!hasChat) return;
    const snap = readTokenSnapshot();
    const detectedProfileId = detectProfileInFrame();
    postToTop({
      type: 'agy-ac-state',
      frameId: FRAME_ID,
      cid: snap.cid,
      used: snap.used,
      maxCtx: snap.maxCtx,
      generating: snap.generating,
      detectedProfileId,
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
        abortPipeline('已切换对话，自动总结已中止');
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

    const detectedProfileId = detectProfileInFrame();
    const cfg = resolveConfig(snap.cid, snap.maxCtx, detectedProfileId);

    // 若水位已下降（例如刚手动 /compact 或推迟了阈值），自动收起非侵入提醒卡
    if (pipelineStage === 'notify' && snap.used < cfg.threshold) {
      pipelineStage = '';
      pipelineCid = '';
      reportStateToTop();
    }

    if (pipelineStage || pipelineAbort) return;
    if (snap.used <= 0) return;

    const wantAuto = cfg.enabled;
    const wantNotify = prefs.notifyOnThreshold !== false;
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
      startCountdownBanner(snap, cfg);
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
  // PART 2: 顶层 UI 帧（Shadow DOM · 无描边 · 跟随 oat-cream 皮肤 + 手机倒计时弹窗）
  // =========================================================
  let shadowRoot, hostEl, pillEl, dotEl, pillTextEl, panelEl, alertBannerEl, toastEl;
  let toastTimer = null;
  let panelOpen = false;
  let qrDockActive = false;
  let lastActionTs = 0;
  let liveInfo = {
    cid: '',
    used: 0,
    maxCtx: 512000,
    generating: false,
    detectedProfileId: '',
    pipelineStage: '',
    countdownRemain: 0,
  };

  function sendCommandToChatFrames(cmd) {
    const msg = { type: 'agy-ac-cmd', ...cmd };
    const frames = document.querySelectorAll('iframe');
    for (const f of frames) {
      try { f.contentWindow?.postMessage(msg, '*'); } catch {}
    }
    try { window.postMessage(msg, '*'); } catch {}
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
    const cfg = resolveConfig(liveInfo.cid, liveInfo.maxCtx, liveInfo.detectedProfileId);
    const shimmer = computeShimmerState(liveInfo.used, cfg.threshold, liveInfo.pipelineStage);
    const label = liveInfo.pipelineStage === 'saving'
      ? '存档中'
      : liveInfo.pipelineStage === 'compacting'
      ? '总结中'
      : liveInfo.pipelineStage === 'countdown'
      ? `总结 ${liveInfo.countdownRemain}s`
      : shimmer === 'reached'
      ? `到线 ${formatK(liveInfo.used)}`
      : cfg.enabled
      ? `自动 ${formatK(liveInfo.used)}/${formatK(cfg.threshold)}`
      : liveInfo.used > 0
      ? `总结 ${formatK(liveInfo.used)}/${formatK(cfg.threshold)}`
      : '总结';
    const msg = {
      type: 'agy-qr-dock-register',
      id: DOCK_ITEM_ID,
      label,
      title: shimmer === 'reached'
        ? `已达建议水位（${formatK(liveInfo.used)}/${formatK(cfg.threshold)}），点此处理`
        : cfg.enabled
        ? `自动总结（本对话全自动 · ${formatK(liveInfo.used)}/${formatK(cfg.threshold)}）`
        : `水位监测中（${formatK(liveInfo.used)}/${formatK(cfg.threshold)} · 到线自动流光弹窗）`,
      order: 44,
      online: Boolean(cfg.enabled || prefs.notifyOnThreshold !== false || liveInfo.pipelineStage),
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
        color: var(--cream-text, #2e3236);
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
        background: var(--cream-panel-bg, var(--cream-popover, rgba(252, 249, 240, 0.96)));
        color: var(--cream-text, #2e3236);
        box-shadow: var(--cream-panel-shadow, 0 6px 18px rgba(0, 0, 0, 0.13));
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        font-size: 11.5px;
        font-weight: 500;
        user-select: none;
      }
      .ac-pill.shimmer-near {
        background-image: linear-gradient(110deg, var(--cream-panel-bg, #fcf9f0) 0%, var(--cream-panel-bg, #fcf9f0) 24%, #fcf4ce 44%, #fffef5 52%, #fcf4ce 60%, var(--cream-panel-bg, #fcf9f0) 78%, var(--cream-panel-bg, #fcf9f0) 100%);
        background-size: 260% 100%;
        animation: acShimmerFlow 3.2s linear infinite;
        box-shadow: 0 4px 16px rgba(245, 211, 92, 0.28);
      }
      .ac-pill.shimmer-reached {
        background-image: linear-gradient(110deg, var(--cream-panel-bg, #fcf9f0) 0%, #fdf4c6 26%, #fae384 44%, #fffef5 52%, #fae384 60%, #fdf4c6 78%, var(--cream-panel-bg, #fcf9f0) 100%);
        background-size: 260% 100%;
        animation: acShimmerFlow 2.1s linear infinite, acGlowPulse 2.1s ease-in-out infinite;
        font-weight: 600;
      }
      @keyframes acShimmerFlow {
        0% { background-position: 220% 50%; }
        100% { background-position: -40% 50%; }
      }
      @keyframes acGlowPulse {
        0%, 100% { box-shadow: 0 4px 16px rgba(245, 211, 92, 0.34), 0 0 0 0 rgba(245, 211, 92, 0.2); }
        50% { box-shadow: 0 6px 22px rgba(245, 211, 92, 0.56), 0 0 14px 2px rgba(250, 226, 128, 0.34); }
      }
      .ac-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--cream-accent, #5a8f7b);
        flex-shrink: 0;
      }
      .ac-dot.off { background: rgba(130, 138, 145, 0.55); }
      .ac-dot.near { background: #f0c94b; }
      .ac-dot.busy {
        background: #f0c94b;
        animation: acPulse 1s ease-in-out infinite;
      }
      @keyframes acPulse {
        0%, 100% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.38); opacity: 0.5; }
      }

      /* 手机/桌面通用：即将总结倒计时弹窗（柔和无描边，跟随皮肤） */
      .ac-alert {
        position: fixed;
        left: 50%;
        top: calc(14px + env(safe-area-inset-top, 0px));
        transform: translateX(-50%) translateY(-14px);
        width: min(360px, calc(100vw - 24px));
        padding: 13px 15px;
        border-radius: 18px;
        background: var(--cream-panel-bg, var(--cream-popover, rgba(253, 250, 242, 0.98)));
        color: var(--cream-text, #2e3236);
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
      }
      .ac-alert-count {
        padding: 2px 9px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 650;
        background: color-mix(in srgb, #e6b84c 28%, transparent);
        color: inherit;
        font-variant-numeric: tabular-nums;
      }
      .ac-alert-sub {
        font-size: 12px;
        opacity: 0.78;
      }
      .ac-alert-btns {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
      }
      .ac-alert-btn {
        flex: 1 1 42%;
        min-height: 34px;
        padding: 0 10px;
        border-radius: 11px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        background: color-mix(in srgb, currentColor 7%, transparent);
        color: inherit;
        white-space: nowrap;
      }
      .ac-alert-btn.primary {
        background: color-mix(in srgb, var(--cream-accent, #5a8f7b) 24%, transparent);
      }
      .ac-alert-btn.warn {
        background: color-mix(in srgb, #f5d35c 36%, transparent);
      }

      /* 设置浮层弹窗（手机自适应，留足空间绝不压住底部 QR 工具栏） */
      .ac-panel {
        position: fixed;
        right: 12px;
        bottom: calc(146px + env(safe-area-inset-bottom, 0px));
        width: min(352px, calc(100vw - 24px));
        max-height: min(68dvh, 520px);
        display: none;
        flex-direction: column;
        gap: 10px;
        padding: 14px;
        border-radius: 18px;
        background: var(--cream-panel-bg, var(--cream-popover, rgba(252, 250, 244, 0.98)));
        color: var(--cream-text, #2e3236);
        box-shadow: var(--cream-panel-shadow, 0 14px 38px rgba(0, 0, 0, 0.18));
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
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .ac-badge {
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 500;
        background: color-mix(in srgb, var(--cream-accent, #5a8f7b) 18%, transparent);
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
        background: color-mix(in srgb, currentColor 5%, transparent);
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .ac-meter-row {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
      }
      .ac-meter-val {
        font-size: 15px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }
      .ac-sub {
        font-size: 11px;
        opacity: 0.72;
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
        background: var(--cream-accent, #5a8f7b);
        transition: width 0.25s ease;
      }
      .ac-bar-fill.near { background: #e2b13c; }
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
        background: var(--cream-canvas, #ffffff);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.16);
        transition: transform 0.18s ease;
      }
      .ac-switch.on { background: var(--cream-accent, #5a8f7b); }
      .ac-switch.on::after { transform: translateX(16px); }
      .ac-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .ac-chip {
        padding: 5px 10px;
        border-radius: 999px;
        font-size: 11px;
        cursor: pointer;
        background: color-mix(in srgb, currentColor 7%, transparent);
        color: inherit;
      }
      .ac-chip.active {
        background: color-mix(in srgb, #e6b84c 30%, transparent);
        font-weight: 650;
      }
      .ac-input-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .ac-num {
        width: 78px;
        height: 30px;
        padding: 0 10px;
        border-radius: 10px;
        background: var(--cream-canvas, rgba(255, 255, 255, 0.86));
        color: inherit;
        font-size: 12px;
        font-variant-numeric: tabular-nums;
      }
      .ac-textarea {
        width: 100%;
        min-height: 46px;
        padding: 8px 10px;
        border-radius: 11px;
        background: var(--cream-canvas, rgba(255, 255, 255, 0.86));
        color: inherit;
        font-size: 11.5px;
        resize: vertical;
      }
      .ac-actions {
        display: flex;
        gap: 8px;
      }
      .ac-btn {
        flex: 1;
        height: 34px;
        border-radius: 11px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        background: color-mix(in srgb, currentColor 8%, transparent);
        color: inherit;
      }
      .ac-btn.primary {
        background: color-mix(in srgb, var(--cream-accent, #5a8f7b) 24%, transparent);
      }
      .ac-btn.warn {
        background: color-mix(in srgb, #e6b84c 30%, transparent);
      }
      .ac-toast {
        position: fixed;
        left: 50%;
        bottom: calc(146px + env(safe-area-inset-bottom, 0px));
        transform: translateX(-50%) translateY(8px);
        max-width: min(340px, calc(100vw - 28px));
        padding: 8px 14px;
        border-radius: 12px;
        background: var(--cream-panel-bg, var(--cream-popover, rgba(252, 250, 244, 0.96)));
        color: var(--cream-text, #2e3236);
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
    if (stage !== 'notify' && stage !== 'countdown' && stage !== 'saving' && stage !== 'compacting') {
      alertBannerEl.classList.remove('open');
      return;
    }

    const cfg = resolveConfig(liveInfo.cid, liveInfo.maxCtx, liveInfo.detectedProfileId);
    const name = cfg.profile ? cfg.profile.label : '当前对话';
    clearEl(alertBannerEl);

    const head = document.createElement('div');
    head.className = 'ac-alert-head';
    const title = document.createElement('span');
    title.className = 'ac-alert-title';
    const badge = document.createElement('span');
    badge.className = 'ac-alert-count';

    const sub = document.createElement('div');
    sub.className = 'ac-alert-sub';

    if (stage === 'notify') {
      title.textContent = `已达建议水位 · ${name}`;
      badge.textContent = `${formatK(liveInfo.used)} / ${formatK(cfg.threshold)}`;
      sub.textContent = '可直接一键整理，或先存档后开新对话（最省额度）；不点按钮绝不打断你继续聊';
    } else if (stage === 'countdown') {
      title.textContent = `即将自动总结 · ${name}`;
      badge.textContent = `${liveInfo.countdownRemain}s`;
      sub.textContent = `当前 ${formatK(liveInfo.used)} / 阈值 ${formatK(cfg.threshold)}，倒计时结束后将${prefs.saveBeforeCompact ? '先存档再 /compact' : '直接执行 /compact'}`;
    } else if (stage === 'saving') {
      title.textContent = `正在自动存档 · ${name}`;
      badge.textContent = '存档中';
      sub.textContent = '等待书记官落盘完成…';
    } else {
      title.textContent = `正在执行 /compact · ${name}`;
      badge.textContent = '步骤 2/2';
      sub.textContent = '正在压缩上下文以恢复文风与注意力…';
    }

    head.append(title, badge);
    alertBannerEl.append(head, sub);

    const btns = document.createElement('div');
    btns.className = 'ac-alert-btns';

    if (stage === 'notify') {
      const btnCompact = document.createElement('button');
      btnCompact.className = 'ac-alert-btn primary';
      btnCompact.textContent = '存档 + /compact';
      btnCompact.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'run-now', withSave: prefs.saveBeforeCompact, compactAfter: true });
      });

      const btnSaveOnly = document.createElement('button');
      btnSaveOnly.className = 'ac-alert-btn warn';
      btnSaveOnly.textContent = '仅先存档（去新窗）';
      btnSaveOnly.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'save-only' });
      });

      const btnSnooze = document.createElement('button');
      btnSnooze.className = 'ac-alert-btn';
      btnSnooze.textContent = '推迟 +20K';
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

      const btnDismiss = document.createElement('button');
      btnDismiss.className = 'ac-alert-btn';
      btnDismiss.textContent = '忽略本次';
      btnDismiss.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'dismiss', notice: '已收起提醒（QR 仍保持流光提示）' });
      });

      btns.append(btnCompact, btnSaveOnly, btnSnooze, btnDismiss);
    } else if (stage === 'countdown') {
      const btnNow = document.createElement('button');
      btnNow.className = 'ac-alert-btn primary';
      btnNow.textContent = '立即执行';
      btnNow.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'run-now', withSave: prefs.saveBeforeCompact, compactAfter: true });
      });

      const btnSnooze = document.createElement('button');
      btnSnooze.className = 'ac-alert-btn';
      btnSnooze.textContent = '推迟 +20K';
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

      const btnCancel = document.createElement('button');
      btnCancel.className = 'ac-alert-btn warn';
      btnCancel.textContent = '本次取消';
      btnCancel.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'dismiss', notice: '已取消本次自动总结' });
      });

      btns.append(btnNow, btnSnooze, btnCancel);
    } else {
      const btnStop = document.createElement('button');
      btnStop.className = 'ac-alert-btn warn';
      btnStop.textContent = '取消后续操作';
      btnStop.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'abort', notice: '已中止自动总结' });
      });
      btns.appendChild(btnStop);
    }

    alertBannerEl.appendChild(btns);
    alertBannerEl.classList.add('open');
  }

  function updatePillAndDock() {
    if (!pillEl || !dotEl || !pillTextEl) return;
    const cfg = resolveConfig(liveInfo.cid, liveInfo.maxCtx, liveInfo.detectedProfileId);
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
        : !cfg.enabled && prefs.notifyOnThreshold === false
        ? ' off'
        : '');

    if (liveInfo.pipelineStage === 'countdown') {
      pillTextEl.textContent = `即将总结 ${liveInfo.countdownRemain}s`;
    } else if (liveInfo.pipelineStage === 'saving') {
      pillTextEl.textContent = '自动存档中…';
    } else if (liveInfo.pipelineStage === 'compacting') {
      pillTextEl.textContent = '自动总结中…';
    } else if (shimmer === 'reached') {
      pillTextEl.textContent = `已到线 ${formatK(liveInfo.used)}/${formatK(cfg.threshold)}`;
    } else if (cfg.enabled) {
      pillTextEl.textContent = `自动 ${formatK(liveInfo.used)}/${formatK(cfg.threshold)}`;
    } else {
      pillTextEl.textContent = `总结 ${formatK(liveInfo.used)}/${formatK(cfg.threshold)}`;
    }

    renderAlertBanner();
    registerToQrDock();
    syncFabVisibility();
  }

  function renderPanel() {
    if (!panelEl) return;
    const cid = liveInfo.cid;
    const cfg = resolveConfig(cid, liveInfo.maxCtx, liveInfo.detectedProfileId);
    const pct = Math.min(100, Math.round((liveInfo.used / Math.max(1, cfg.threshold)) * 100));

    clearEl(panelEl);

    // Head (pure DOM, zero innerHTML for Trusted Types CSP)
    const head = makeEl('div', 'ac-head');
    const titleWrap = makeEl('div', 'ac-title');
    titleWrap.append(
      document.createTextNode('自动总结 '),
      makeEl('span', 'ac-badge', cfg.isManual ? '手动' : '开局自动算')
    );
    const closeBtn = makeEl('button', 'ac-close', '收起');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => setPanelOpen(false));
    head.append(titleWrap, closeBtn);
    panelEl.appendChild(head);

    // Meter card
    const meter = makeEl('div', 'ac-card');
    const meterRow = makeEl('div', 'ac-meter-row');
    meterRow.append(
      makeEl('span', 'ac-meter-val', `${formatK(liveInfo.used)} / ${formatK(cfg.threshold)}`),
      makeEl('span', 'ac-sub', `窗口 ${formatK(liveInfo.maxCtx)} · ${pct}%`)
    );
    const bar = makeEl('div', 'ac-bar');
    const barFill = makeEl('div', `ac-bar-fill${pct >= 85 ? ' near' : ''}`);
    barFill.style.width = `${pct}%`;
    bar.appendChild(barFill);
    const reasonEl = makeEl('div', 'ac-sub', `${cfg.reason}${cfg.snoozed ? '（已临时推迟）' : ''}`);
    meter.append(meterRow, bar, reasonEl);
    panelEl.appendChild(meter);

    // Switch 0: global default-on watermark alert + QR shimmer
    panelEl.appendChild(
      makeSwitchRow('到水位线弹窗提醒（默认开）', '免手动点胶囊：临近流光、到线弹窗给一键按钮', prefs.notifyOnThreshold !== false, () => {
        prefs.notifyOnThreshold = prefs.notifyOnThreshold === false;
        savePrefs(true);
        updatePillAndDock();
        renderPanel();
      })
    );

    // Switch 1: per-conversation full-auto opt-in
    panelEl.appendChild(
      makeSwitchRow('本对话到线后全自动执行', '开启后倒计时结束直接自动存档 + /compact', cfg.enabled, () => {
        if (!cid) return showToast('请先进入一个对话页面');
        prefs.conversations[cid] = { ...(prefs.conversations[cid] || {}), enabled: !cfg.enabled };
        savePrefs(true);
        updatePillAndDock();
        renderPanel();
      })
    );

    // Switch 2: save before compact
    panelEl.appendChild(
      makeSwitchRow('先存档再总结', '自动发提醒并存档，完成后再发 /compact', prefs.saveBeforeCompact, () => {
        prefs.saveBeforeCompact = !prefs.saveBeforeCompact;
        savePrefs(true);
        renderPanel();
      })
    );

    // Switch 3: mobile/desktop countdown popup toggle
    panelEl.appendChild(
      makeSwitchRow('总结前弹 5 秒倒计时提醒卡', '关掉则达到阈值后直接静默执行', prefs.countdownSec > 0, () => {
        prefs.countdownSec = prefs.countdownSec > 0 ? 0 : 5;
        savePrefs(true);
        renderPanel();
      })
    );

    // Profile chips & calculator
    const profCard = document.createElement('div');
    profCard.className = 'ac-card';
    const profLabel = document.createElement('div');
    profLabel.className = 'ac-sub';
    profLabel.textContent = '周目档位（按当前窗口自动缩放，也可点选或自定义）';
    profCard.appendChild(profLabel);

    const chips = document.createElement('div');
    chips.className = 'ac-chips';

    const autoChip = document.createElement('button');
    autoChip.className = `ac-chip ${!cfg.isManual && !(prefs.conversations[cid]?.profileId) ? 'active' : ''}`;
    autoChip.textContent = '自动识别';
    autoChip.addEventListener('click', () => {
      if (!cid) return;
      prefs.conversations[cid] = { ...(prefs.conversations[cid] || {}), mode: 'auto', profileId: '', snoozeUntilTokens: 0 };
      savePrefs(true);
      updatePillAndDock();
      renderPanel();
    });
    chips.appendChild(autoChip);

    for (const p of BUILTIN_PROFILES) {
      const scaled = scaleThreshold(p.threshold512K, liveInfo.maxCtx, p.rehydrateFloor);
      const chip = document.createElement('button');
      const isSel = !cfg.isManual && prefs.conversations[cid]?.profileId === p.id;
      chip.className = `ac-chip ${isSel ? 'active' : ''}`;
      chip.textContent = `${p.label} ${formatK(scaled)}`;
      chip.addEventListener('click', () => {
        if (!cid) return;
        prefs.conversations[cid] = { ...(prefs.conversations[cid] || {}), mode: 'auto', profileId: p.id, snoozeUntilTokens: 0 };
        savePrefs(true);
        updatePillAndDock();
        renderPanel();
      });
      chips.appendChild(chip);
    }
    profCard.appendChild(chips);

    // Quick new-campaign calculator chips
    const calcRow = document.createElement('div');
    calcRow.className = 'ac-input-row';
    const numLabel = document.createElement('span');
    numLabel.className = 'ac-sub';
    numLabel.textContent = '自定义(K)：';
    const numInput = document.createElement('input');
    numInput.type = 'number';
    numInput.min = '35';
    numInput.max = '450';
    numInput.step = '5';
    numInput.className = 'ac-num';
    numInput.value = String(Math.round(cfg.baseThreshold / 1000));
    numInput.addEventListener('change', () => {
      if (!cid) return;
      const k = Math.max(35, Math.min(450, Number(numInput.value) || 120));
      prefs.conversations[cid] = { ...(prefs.conversations[cid] || {}), mode: 'manual', manualThreshold: k * 1000, snoozeUntilTokens: 0 };
      savePrefs(true);
      updatePillAndDock();
      renderPanel();
    });

    const btnCalcHuge = document.createElement('button');
    btnCalcHuge.className = 'ac-chip';
    btnCalcHuge.textContent = `超大书算(${formatK(computeCustomThreshold({ maxCtx: liveInfo.maxCtx, wbSize: 'huge', hasStrict: true }))})`;
    btnCalcHuge.addEventListener('click', () => {
      if (!cid) return;
      const val = computeCustomThreshold({ maxCtx: liveInfo.maxCtx, wbSize: 'huge', hasStrict: true });
      prefs.conversations[cid] = { ...(prefs.conversations[cid] || {}), mode: 'manual', manualThreshold: val, snoozeUntilTokens: 0 };
      savePrefs(true);
      updatePillAndDock();
      renderPanel();
    });
    calcRow.append(numLabel, numInput, btnCalcHuge);
    profCard.appendChild(calcRow);
    panelEl.appendChild(profCard);

    // Compact guide textarea
    const guide = document.createElement('textarea');
    guide.className = 'ac-textarea';
    guide.placeholder = '可选：/compact 附带提示词（留空则使用默认压缩）';
    guide.value = prefs.compactGuide || '';
    guide.addEventListener('change', () => {
      prefs.compactGuide = guide.value.trim();
      savePrefs(true);
    });
    panelEl.appendChild(guide);

    // Bottom action buttons
    const actions = document.createElement('div');
    actions.className = 'ac-actions';
    if (liveInfo.pipelineStage) {
      const btnStop = document.createElement('button');
      btnStop.className = 'ac-btn warn';
      btnStop.textContent = '取消当前自动总结';
      btnStop.addEventListener('click', () => {
        sendCommandToChatFrames({ action: 'abort', notice: '已取消自动总结' });
        setPanelOpen(false);
      });
      actions.appendChild(btnStop);
    } else {
      const btnSave = document.createElement('button');
      btnSave.className = 'ac-btn primary';
      btnSave.textContent = '先存档并总结';
      btnSave.addEventListener('click', () => {
        setPanelOpen(false);
        setTimeout(() => sendCommandToChatFrames({ action: 'run-now', withSave: true }), 120);
      });
      const btnOnly = document.createElement('button');
      btnOnly.className = 'ac-btn';
      btnOnly.textContent = '仅立即总结';
      btnOnly.addEventListener('click', () => {
        setPanelOpen(false);
        setTimeout(() => sendCommandToChatFrames({ action: 'run-now', withSave: false }), 120);
      });
      actions.append(btnSave, btnOnly);
    }
    panelEl.appendChild(actions);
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

    alertBannerEl = document.createElement('div');
    alertBannerEl.className = 'ac-alert';

    panelEl = document.createElement('div');
    panelEl.className = 'ac-panel';

    pillEl = document.createElement('button');
    pillEl.type = 'button';
    pillEl.className = 'ac-pill';
    dotEl = document.createElement('span');
    dotEl.className = 'ac-dot off';
    pillTextEl = document.createElement('span');
    pillTextEl.textContent = '总结·关';
    pillEl.append(dotEl, pillTextEl);

    toastEl = document.createElement('div');
    toastEl.className = 'ac-toast';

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
      prefs = {
        ...defaultPrefs(),
        ...data.prefs,
        conversations: data.prefs.conversations && typeof data.prefs.conversations === 'object' ? data.prefs.conversations : {},
      };
      if (IS_TOP) {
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
      } else if (data.action === 'run-now') {
        executePipeline({ withSave: Boolean(data.withSave), compactAfter: data.compactAfter !== false, isAuto: false });
      }
      return;
    }

    if (!IS_TOP) return;

    if (data.type === 'agy-ac-state') {
      liveInfo = {
        cid: data.cid || liveInfo.cid,
        used: Number(data.used || 0),
        maxCtx: Number(data.maxCtx || 512000),
        generating: Boolean(data.generating),
        detectedProfileId: data.detectedProfileId || '',
        pipelineStage: data.pipelineStage || '',
        countdownRemain: Number(data.countdownRemain || 0),
      };
      if (data.toastMsg) showToast(data.toastMsg);
      updatePillAndDock();
      if (panelOpen) renderPanel();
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
        GM_registerMenuCommand('打开/关闭 自动总结面板', () => setPanelOpen(!panelOpen));
      }
    } catch {}
  }
})();
