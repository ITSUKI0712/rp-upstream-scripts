// ==UserScript==
// @name         Antigravity Word Rewrite (反重力正文净词硬替换)
// @namespace    https://gist.github.com/Anyno001/e064d0d5bdc2fe11620940bc1f46d082
// @version      1.2.4
// @description  参考 Veridis-Rewrite 的反重力网页/手机端正文硬性替词工具：Shadow DOM 样式隔离、unsafeWindow 跨帧联动 oat-cream 工具栏、双框可视化增改删与一键留空删除、本页替换明细透视，无描边跟随皮肤配色
// @author       Antigravity Word Rewrite
// @updateURL    https://gist.githubusercontent.com/Anyno001/e064d0d5bdc2fe11620940bc1f46d082/raw/agy-word-rewrite.user.js
// @downloadURL  https://gist.githubusercontent.com/Anyno001/e064d0d5bdc2fe11620940bc1f46d082/raw/agy-word-rewrite.user.js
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

  const STORAGE_KEY = 'agy_word_rewrite_config_v1';
  const PEEK_KEY = 'agy_word_rewrite_peek_v1';
  const POS_KEY = 'agy_word_rewrite_pill_pos_v1';
  const HOST_ID = 'agy-wr-shadow-host';
  const FRAME_ID = IS_TOP ? 'top' : `f_${Math.random().toString(36).slice(2, 7)}`;

  const RESPONSE_SELECTORS = [
    '[data-testid="agent-response"]',
    '[data-markdown-root]',
    '.prose',
  ].join(', ');

  const SKIP_TAGS = new Set([
    'CODE', 'PRE', 'KBD', 'SAMP', 'SCRIPT', 'STYLE',
    'TEXTAREA', 'INPUT', 'BUTTON', 'SVG', 'NOSCRIPT', 'SELECT', 'OPTION',
  ]);

  function defaultConfig() {
    return {
      version: 1,
      enabled: true,
      hookEnabled: true,
      groups: [
        {
          id: 'default',
          name: '默认禁词',
          enabled: true,
          rules: [],
        },
      ],
    };
  }

  // Always serialize as JSON string for maximum mobile userscript compatibility
  function gmGetJson(key, fallback) {
    let raw;
    try {
      if (typeof GM_getValue === 'function') {
        raw = GM_getValue(key, undefined);
      }
    } catch {}
    if (raw === undefined || raw === null || raw === '') {
      try {
        raw = localStorage.getItem(key);
      } catch {}
    }
    if (raw === undefined || raw === null || raw === '') return fallback;
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw);
      } catch {
        return fallback;
      }
    }
    if (typeof raw === 'object') return raw;
    return fallback;
  }

  function gmSetJson(key, value) {
    const serialized = JSON.stringify(value);
    try {
      if (typeof GM_setValue === 'function') GM_setValue(key, serialized);
    } catch {}
    try {
      localStorage.setItem(key, serialized);
    } catch {}
    return serialized;
  }

  function normalizeRule(raw, idx = 0) {
    const target = String(raw?.target ?? '').trim();
    const mode = raw?.mode === 'regex' || raw?.mode === 'simple' ? raw.mode : 'text';
    let replacements = [];
    if (Array.isArray(raw?.replacements)) {
      replacements = raw.replacements.map((s) => String(s ?? '').trim()).filter(Boolean);
    } else if (typeof raw?.replacement === 'string' && raw.replacement.trim().length) {
      replacements = [raw.replacement.trim()];
    } else if (typeof raw?.replacements === 'string' && raw.replacements.trim().length) {
      replacements = raw.replacements.split(/[|｜\n]/).map((s) => s.trim()).filter(Boolean);
    }
    return {
      id: String(raw?.id || `r_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 6)}`),
      target,
      replacements,
      mode,
      enabled: raw?.enabled !== false,
      hookAlert: raw?.hookAlert !== false,
    };
  }

  function normalizeConfig(raw) {
    if (!raw || typeof raw !== 'object') return defaultConfig();
    const groups = Array.isArray(raw.groups) && raw.groups.length > 0
      ? raw.groups.map((g, gi) => ({
          id: String(g?.id || (gi === 0 ? 'default' : `g_${gi}`)),
          name: String(g?.name || '默认禁词'),
          enabled: g?.enabled !== false,
          rules: Array.isArray(g?.rules)
            ? g.rules.map((r, ri) => normalizeRule(r, ri)).filter((r) => r.target.length > 0)
            : [],
        }))
      : defaultConfig().groups;
    return {
      version: 1,
      enabled: raw.enabled !== false,
      hookEnabled: raw.hookEnabled !== false,
      groups,
    };
  }

  function loadConfig() {
    return normalizeConfig(gmGetJson(STORAGE_KEY, null));
  }

  function saveConfig(cfg) {
    const normalized = normalizeConfig(cfg);
    gmSetJson(STORAGE_KEY, normalized);
    // Also broadcast to child iframes directly in case GM_addValueChangeListener is unsupported on mobile
    if (IS_TOP) {
      const frames = document.querySelectorAll('iframe');
      for (const f of frames) {
        try {
          f.contentWindow?.postMessage({ type: 'agy-wr-sync-config', config: normalized, peek: peekOriginal }, '*');
        } catch {}
      }
    }
    return normalized;
  }

  // ---- Rule Engine ----
  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function buildSimplePattern(target) {
    let out = '';
    for (let i = 0; i < target.length; i += 1) {
      const ch = target[i];
      if (ch === '*') {
        out += '[^\\r\\n。！？!?；;]{0,12}';
        continue;
      }
      if (ch === '{') {
        const close = target.indexOf('}', i + 1);
        if (close > i) {
          const alts = target
            .slice(i + 1, close)
            .split(/[,，|]/)
            .map((s) => s.trim())
            .filter(Boolean)
            .map(escapeRegExp);
          if (alts.length > 0) {
            out += `(?:${alts.join('|')})`;
            i = close;
            continue;
          }
        }
      }
      out += escapeRegExp(ch);
    }
    return out;
  }

  function compileAllRules(cfg) {
    const active = [];
    for (const g of cfg.groups || []) {
      if (g.enabled === false) continue;
      for (const r of g.rules || []) {
        if (r.enabled === false || !r.target) continue;
        active.push(r);
      }
    }
    active.sort((a, b) => {
      const at = a.mode === 'text' ? 0 : 1;
      const bt = b.mode === 'text' ? 0 : 1;
      if (at !== bt) return at - bt;
      return b.target.length - a.target.length;
    });
    const out = [];
    for (const r of active) {
      try {
        let regex;
        if (r.mode === 'regex') {
          const m = r.target.match(/^\/(.+)\/([gimsuy]*)$/);
          if (m) {
            const flags = m[2].includes('g') ? m[2] : `${m[2]}g`;
            regex = new RegExp(m[1], flags);
          } else {
            regex = new RegExp(r.target, 'g');
          }
        } else if (r.mode === 'simple') {
          regex = new RegExp(buildSimplePattern(r.target), 'g');
        } else {
          regex = new RegExp(escapeRegExp(r.target), 'g');
        }
        if (regex.test('')) continue;
        regex.lastIndex = 0;
        out.push({ ...r, regex });
      } catch {}
    }
    return out;
  }

  function stableHash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function pickStableReplacement(replacements, seed) {
    if (!Array.isArray(replacements) || replacements.length === 0) return '';
    if (replacements.length === 1) return replacements[0];
    return replacements[stableHash(seed) % replacements.length];
  }

  function importPresetObject(rawObj) {
    if (rawObj && typeof rawObj === 'object' && rawObj.version === 1 && Array.isArray(rawObj.groups)) {
      const out = [];
      for (const g of rawObj.groups) {
        for (const r of g.rules || []) {
          const nr = normalizeRule(r);
          if (nr.target) out.push(nr);
        }
      }
      return out;
    }

    const imported = [];
    const pushRule = (r) => {
      if (!r || typeof r !== 'object') return;
      if (r.type === 'ai' || r.isAi === true) return;
      const targets = Array.isArray(r.targets)
        ? r.targets
        : typeof r.target === 'string'
        ? [r.target]
        : typeof r.pattern === 'string'
        ? [r.pattern]
        : [];
      const replacements = Array.isArray(r.replacements)
        ? r.replacements.map((x) => String(x ?? '').trim()).filter(Boolean)
        : typeof r.replacement === 'string' && r.replacement.trim().length
        ? [r.replacement.trim()]
        : [];
      const mode = r.mode === 'regex' || r.isRegex
        ? 'regex'
        : r.mode === 'simple' || r.mode === 'wildcard'
        ? 'simple'
        : 'text';
      for (const t of targets) {
        const cleaned = String(t ?? '').trim();
        if (!cleaned) continue;
        imported.push(normalizeRule({ target: cleaned, replacements, mode, enabled: r.enabled !== false }));
      }
    };

    if (Array.isArray(rawObj)) {
      rawObj.forEach(pushRule);
    } else if (rawObj && typeof rawObj === 'object') {
      const collections = rawObj.groups || rawObj.collections || rawObj.ruleGroups || rawObj.preset?.groups || rawObj.preset?.collections;
      if (Array.isArray(collections)) {
        for (const col of collections) {
          if (Array.isArray(col?.rules)) col.rules.forEach(pushRule);
        }
      }
      if (Array.isArray(rawObj.rules)) rawObj.rules.forEach(pushRule);
    }
    return imported;
  }

  // ---- Runtime state & DOM replacement ----
  let config = loadConfig();
  let compiledRules = compileAllRules(config);
  let peekOriginal = Boolean(gmGetJson(PEEK_KEY, false));
  let panelOpen = false;
  let activeTab = 'rules'; // 'rules' | 'hits'
  let activeMode = 'text';
  let editingRuleId = null;
  let formExpanded = false;
  let searchQuery = '';
  let qrDockActive = false;
  let lastActionTs = 0;

  const frameHitsMap = new Map();
  let localHitsList = [];

  const nodeState = new WeakMap();
  const trackedNodes = new Set();
  let mutatingSelf = false;

  function rewriteTextWithLog(source, hitBucket) {
    if (!source || !config.enabled || peekOriginal || compiledRules.length === 0) {
      return { text: source, changed: false };
    }
    let current = source;
    let changed = false;
    for (const rule of compiledRules) {
      rule.regex.lastIndex = 0;
      let hitIdx = 0;
      current = current.replace(rule.regex, (...args) => {
        const matchStr = args[0];
        if (!matchStr) return matchStr;
        hitIdx += 1;
        changed = true;
        const offset = args[args.length - 2];
        const chosen = pickStableReplacement(
          rule.replacements,
          `${rule.id}:${offset}:${hitIdx}:${matchStr}`
        );
        let finalRepl = chosen;
        if (rule.mode === 'regex' && chosen.includes('$')) {
          finalRepl = chosen.replace(/\$(\d+|\$&)/g, (tok, ref) => {
            if (ref === '&') return matchStr;
            const idx = Number(ref);
            return idx >= 1 && idx < args.length - 2 ? String(args[idx] ?? '') : tok;
          });
        }
        if (hitBucket) {
          const key = `${rule.id}::${matchStr}::${finalRepl}`;
          const prev = hitBucket.get(key);
          if (prev) {
            prev.count += 1;
          } else {
            const start = Math.max(0, offset - 10);
            const end = Math.min(current.length, offset + matchStr.length + 12);
            const snippet = (start > 0 ? '…' : '') + current.slice(start, end).replace(/\s+/g, ' ') + (end < current.length ? '…' : '');
            hitBucket.set(key, {
              ruleId: rule.id,
              from: matchStr,
              to: finalRepl,
              count: 1,
              snippet,
            });
          }
        }
        return finalRepl;
      });
    }
    return { text: current, changed };
  }

  function isProtectedNode(textNode) {
    let cur = textNode.parentElement;
    let insideResponse = false;
    while (cur) {
      if (cur.id === HOST_ID || cur.id === 'agy-cream-switcher-host' || cur.id === 'agy-cream-qr-dock') return true;
      if (SKIP_TAGS.has(cur.tagName)) return true;
      if (cur.getAttribute('contenteditable') === 'true') return true;
      if (cur.hasAttribute('data-ag-rewrite-ignore')) return true;
      if (cur.getAttribute('data-testid') === 'agent-input-box') return true;
      if (
        cur.getAttribute('data-testid') === 'agent-response' ||
        cur.hasAttribute('data-markdown-root') ||
        cur.classList?.contains('prose')
      ) {
        insideResponse = true;
        break;
      }
      cur = cur.parentElement;
    }
    return !insideResponse;
  }

  function processTextNode(textNode, hitBucket) {
    if (!textNode || !textNode.isConnected) {
      trackedNodes.delete(textNode);
      return false;
    }
    if (isProtectedNode(textNode)) return false;

    const currentVal = textNode.nodeValue || '';
    let st = nodeState.get(textNode);
    if (!st) {
      st = { raw: currentVal, applied: currentVal };
      nodeState.set(textNode, st);
      trackedNodes.add(textNode);
    } else if (currentVal !== st.applied) {
      st.raw = currentVal;
    }

    const res = rewriteTextWithLog(st.raw, hitBucket);
    const targetVal = res.text;
    st.applied = targetVal;
    if (textNode.nodeValue !== targetVal) {
      mutatingSelf = true;
      try {
        textNode.nodeValue = targetVal;
      } finally {
        mutatingSelf = false;
      }
    }
    return targetVal !== st.raw;
  }

  function getMergedHits() {
    const merged = new Map();
    const ingest = (arr) => {
      for (const h of arr || []) {
        const key = `${h.ruleId}::${h.from}::${h.to}`;
        const prev = merged.get(key);
        if (prev) prev.count += h.count;
        else merged.set(key, { ...h });
      }
    };
    ingest(localHitsList);
    for (const arr of frameHitsMap.values()) ingest(arr);
    return Array.from(merged.values()).sort((a, b) => b.count - a.count);
  }

  function getTotalHitsCount() {
    return getMergedHits().reduce((acc, h) => acc + (h.count || 0), 0);
  }

  function scanResponses() {
    const hitBucket = new Map();
    const containers = document.querySelectorAll(RESPONSE_SELECTORS);
    const seen = new Set();
    for (const el of containers) {
      if (el.closest(`#${HOST_ID}, [data-testid="agent-input-box"]`)) continue;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (seen.has(node)) continue;
        seen.add(node);
        processTextNode(node, hitBucket);
      }
    }
    for (const n of trackedNodes) {
      if (!n.isConnected) trackedNodes.delete(n);
    }
    localHitsList = Array.from(hitBucket.values());
    if (!IS_TOP) {
      try {
        window.top.postMessage({
          type: 'agy-wr-hits-report',
          frameId: FRAME_ID,
          hits: localHitsList,
        }, '*');
      } catch {}
    } else {
      updatePillBadge();
      updateTabsUI();
      if (panelOpen && activeTab === 'hits') renderHitsList();
    }
  }

  let scanTimer = null;
  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = requestAnimationFrame(() => {
      scanTimer = null;
      scanResponses();
    });
  }

  function getDefaultGroup() {
    if (!Array.isArray(config.groups) || config.groups.length === 0) {
      config.groups = [{ id: 'default', name: '默认禁词', enabled: true, rules: [] }];
    }
    return config.groups[0];
  }

  function getEnabledRuleCount() {
    let total = 0;
    for (const g of config.groups || []) {
      total += (g.rules || []).filter((r) => r.enabled !== false).length;
    }
    return total;
  }

  function applyConfig(nextCfg, persist = false) {
    config = normalizeConfig(nextCfg);
    compiledRules = compileAllRules(config);
    if (persist) saveConfig(config);
    scanResponses();
    if (IS_TOP) {
      renderRulesList();
      renderHitsList();
      updateToggles();
      updateTabsUI();
      updatePillBadge();
    }
  }

  // Cross-iframe sync via Tampermonkey storage listener (handles JSON string cleanly)
  try {
    if (typeof GM_addValueChangeListener === 'function') {
      GM_addValueChangeListener(STORAGE_KEY, (_name, _oldVal, newVal) => {
        if (!newVal) return;
        let parsed = newVal;
        if (typeof newVal === 'string') {
          try { parsed = JSON.parse(newVal); } catch { return; }
        }
        if (parsed && typeof parsed === 'object') applyConfig(parsed, false);
      });
      GM_addValueChangeListener(PEEK_KEY, (_name, _oldVal, newVal) => {
        let parsed = newVal;
        if (typeof newVal === 'string') {
          try { parsed = JSON.parse(newVal); } catch {}
        }
        peekOriginal = Boolean(parsed);
        scanResponses();
        if (IS_TOP) {
          updateToggles();
          updatePillBadge();
        }
      });
    }
  } catch {}

  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY && ev.newValue) {
      try { applyConfig(JSON.parse(ev.newValue), false); } catch {}
    } else if (ev.key === PEEK_KEY && ev.newValue !== null) {
      try { peekOriginal = Boolean(JSON.parse(ev.newValue)); } catch {}
      scanResponses();
      if (IS_TOP) {
        updateToggles();
        updatePillBadge();
      }
    }
  });

  // ---- Shadow DOM UI (100% isolated from oat-cream !important CSS; borderless & zero-brown) ----
  let shadowRoot, hostEl, pillEl, dotEl, pillTextEl, panelEl, toastEl;
  let btnEnabled, btnPeek, tabRulesBtn, tabHitsBtn;
  let rulesViewEl, hitsViewEl, listEl, hitsListEl;
  let formEl, openAddBtnEl, targetInputEl, replInputEl, candWrapEl, saveBtnEl, cancelEditBtnEl, formTitleEl;
  const modeBtns = {};

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function hasOatCreamSkin() {
    return Boolean(
      document.getElementById('agy-cream-switcher-host') ||
      document.getElementById('agy-cream-sage-style') ||
      document.getElementById('agy-cream-qr-dock')
    );
  }

  function registerToQrDock() {
    if (!IS_TOP) return;
    const count = getEnabledRuleCount();
    const hitCount = getTotalHitsCount();
    const label = peekOriginal ? '原文' : (count > 0 ? `净词·${count}` : '净词');
    const title = peekOriginal
      ? `正文净词表（原文透视中 · ${count} 条规则）`
      : config.enabled
      ? `正文净词表（已启用 · ${count} 条规则 · 本页已替 ${hitCount} 处）`
      : `正文净词表（已停用 · ${count} 条规则）`;
    const msg = {
      type: 'agy-qr-dock-register',
      id: 'word-rewrite',
      label,
      title,
      order: 42,
      online: Boolean(config.enabled && !peekOriginal),
      badge: 0,
      icon: 'stage',
    };
    try { PAGE_WIN.postMessage(msg, '*'); } catch {}
    if (HAS_UNSAFE_WIN) {
      try { window.postMessage(msg, '*'); } catch {}
    }
  }

  function queryQrDockStatus() {
    if (!IS_TOP) return;
    const frames = document.querySelectorAll('iframe');
    for (const f of frames) {
      try {
        f.contentWindow?.postMessage({ type: 'agy-qr-dock-query' }, '*');
      } catch {}
    }
  }

  function syncFabVisibility() {
    if (!pillEl) return;
    // Only hide standalone pill when the composer QR dock is actually active;
    // when user switches skin to floating mode or collapses the dock, pill reappears immediately.
    pillEl.style.display = qrDockActive ? 'none' : 'inline-flex';
  }

  function setPanelOpen(next) {
    panelOpen = Boolean(next);
    if (panelEl) panelEl.classList.toggle('open', panelOpen);
    if (panelOpen) {
      renderRulesList();
      renderHitsList();
      updateTabsUI();
      updateToggles();
    }
  }

  function updatePillBadge() {
    if (!pillTextEl || !dotEl) return;
    const count = getEnabledRuleCount();
    dotEl.className = 'agy-wr-dot' + (!config.enabled ? ' off' : peekOriginal ? ' peek' : '');
    if (peekOriginal) pillTextEl.textContent = `原文 · ${count}`;
    else if (!config.enabled) pillTextEl.textContent = `停用 · ${count}`;
    else pillTextEl.textContent = `净词 · ${count}`;
    registerToQrDock();
    syncFabVisibility();
  }

  function updateTabsUI() {
    if (!tabRulesBtn || !tabHitsBtn) return;
    const ruleTotal = getDefaultGroup().rules.length;
    const hitTotal = getTotalHitsCount();
    tabRulesBtn.textContent = `词表 (${ruleTotal})`;
    tabHitsBtn.textContent = `本页已替 (${hitTotal})`;
    tabRulesBtn.className = 'agy-wr-tab' + (activeTab === 'rules' ? ' active' : '');
    tabHitsBtn.className = 'agy-wr-tab' + (activeTab === 'hits' ? ' active' : '');
    rulesViewEl.style.display = activeTab === 'rules' ? 'flex' : 'none';
    hitsViewEl.style.display = activeTab === 'hits' ? 'flex' : 'none';
  }

  function updateToggles() {
    if (!btnEnabled) return;
    btnEnabled.className = 'agy-wr-chip' + (config.enabled ? ' active' : '');
    btnEnabled.textContent = config.enabled ? '净化：开' : '净化：关';
    btnPeek.className = 'agy-wr-chip' + (peekOriginal ? ' active' : '');
    btnPeek.textContent = peekOriginal ? '透视原文中' : '原文透视';
    for (const [m, el] of Object.entries(modeBtns)) {
      el.className = 'agy-wr-chip' + (activeMode === m ? ' active' : '');
    }
  }

  function clearEl(el) {
    if (!el) return;
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function findRuleLocationById(ruleId) {
    if (!ruleId) return null;
    for (const g of config.groups || []) {
      const idx = (g.rules || []).findIndex((r) => r.id === ruleId);
      if (idx >= 0) return { group: g, rule: g.rules[idx], index: idx };
    }
    return null;
  }

  function parseReplField(raw) {
    const text = String(raw ?? '').trim();
    if (!text) return [];
    const seen = new Set();
    const out = [];
    for (const part of text.split(/[|｜\n]/)) {
      const cleaned = part.trim();
      if (!cleaned || seen.has(cleaned)) continue;
      seen.add(cleaned);
      out.push(cleaned);
    }
    return out;
  }

  function syncReplInputFromList(list) {
    if (!replInputEl) return;
    replInputEl.value = list.join(' | ');
    renderReplPreview();
  }

  function renderReplPreview() {
    if (!candWrapEl) return;
    clearEl(candWrapEl);
    const items = parseReplField(replInputEl?.value || '');
    candWrapEl.style.display = 'flex';
    if (items.length === 0) {
      const hint = document.createElement('span');
      hint.className = 'agy-wr-cand-empty';
      hint.textContent = '当前留空：保存后将直接删除原词';
      candWrapEl.appendChild(hint);
      return;
    }
    items.forEach((cand, idx) => {
      const chip = document.createElement('span');
      chip.className = 'agy-wr-cand-chip';
      const txt = document.createElement('span');
      txt.textContent = cand;
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'agy-wr-cand-x';
      x.textContent = '×';
      x.title = `移除候选「${cand}」`;
      x.onclick = () => {
        const next = items.filter((_, i) => i !== idx);
        syncReplInputFromList(next);
        replInputEl?.focus();
      };
      chip.appendChild(txt);
      chip.appendChild(x);
      candWrapEl.appendChild(chip);
    });
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'agy-wr-cand-clear';
    clearBtn.textContent = '留空删除';
    clearBtn.title = '清空全部替换词（改为直接删除原词）';
    clearBtn.onclick = () => {
      syncReplInputFromList([]);
      replInputEl?.focus();
    };
    candWrapEl.appendChild(clearBtn);
  }

  function setFormExpanded(expanded) {
    formExpanded = Boolean(expanded);
    if (formEl) formEl.style.display = formExpanded ? 'flex' : 'none';
    if (openAddBtnEl) openAddBtnEl.textContent = formExpanded ? '收起' : '+ 添加词条';
  }

  function resetForm(collapse = true) {
    editingRuleId = null;
    activeMode = 'text';
    if (targetInputEl) targetInputEl.value = '';
    if (replInputEl) replInputEl.value = '';
    if (formTitleEl) formTitleEl.textContent = '添加词条';
    if (saveBtnEl) saveBtnEl.textContent = '加入词表';
    renderReplPreview();
    updateToggles();
    if (collapse) setFormExpanded(false);
    renderRulesList();
  }

  function loadRuleIntoForm(rule) {
    if (!rule) return;
    activeTab = 'rules';
    updateTabsUI();
    editingRuleId = rule.id;
    activeMode = rule.mode || 'text';
    if (targetInputEl) targetInputEl.value = rule.target || '';
    if (replInputEl) replInputEl.value = (rule.replacements || []).join(' | ');
    if (formTitleEl) formTitleEl.textContent = `修改「${rule.target}」`;
    if (saveBtnEl) saveBtnEl.textContent = '保存修改';
    setFormExpanded(true);
    renderReplPreview();
    updateToggles();
    renderRulesList();
    if (rulesViewEl) rulesViewEl.scrollTop = 0;
    setTimeout(() => {
      if (!targetInputEl) return;
      targetInputEl.focus();
      try {
        const len = targetInputEl.value.length;
        targetInputEl.setSelectionRange(len, len);
      } catch {}
    }, 30);
  }

  function appendCandidateSeparator() {
    if (!replInputEl) return;
    const raw = replInputEl.value;
    const trimmed = raw.trim();
    if (!trimmed) {
      replInputEl.focus();
      showToast('先输入第一个替换词，再点 + 候选');
      return;
    }
    if (!/[|｜]\s*$/.test(trimmed)) {
      replInputEl.value = `${trimmed} | `;
    } else if (!/\s$/.test(raw)) {
      replInputEl.value = `${raw} `;
    }
    renderReplPreview();
    replInputEl.focus();
    try {
      const len = replInputEl.value.length;
      replInputEl.setSelectionRange(len, len);
    } catch {}
  }

  function commitForm() {
    const target = (targetInputEl?.value || '').trim();
    if (!target) {
      showToast('请先输入不想看到的词');
      targetInputEl?.focus();
      return;
    }
    const replacements = parseReplField(replInputEl?.value || '');

    let mode = activeMode;
    if (mode === 'text' && /^\/.+\/[gimsuy]*$/.test(target)) {
      mode = 'regex';
    }

    const group = getDefaultGroup();
    if (editingRuleId) {
      const loc = findRuleLocationById(editingRuleId);
      if (loc) {
        loc.rule.target = target;
        loc.rule.replacements = replacements;
        loc.rule.mode = mode;
        loc.rule.enabled = true;
        // Deduplicate if modified target collides with another existing rule in the same group
        loc.group.rules = loc.group.rules.filter(
          (r) => r.id === loc.rule.id || !(r.target === target && r.mode === mode)
        );
      }
      applyConfig(config, true);
      showToast(replacements.length ? `已保存「${target}」` : `已保存「${target}」→ 直接删除`);
      resetForm(true);
      return;
    }

    const same = group.rules.find((r) => r.target === target && r.mode === mode);
    if (same) {
      same.replacements = replacements;
      same.enabled = true;
    } else {
      group.rules.unshift(normalizeRule({ target, replacements, mode, enabled: true, hookAlert: true }));
    }
    applyConfig(config, true);
    showToast(replacements.length ? `已加入「${target}」` : `已加入「${target}」→ 直接删除`);
    resetForm(true);
  }

  function renderRulesList() {
    if (!listEl) return;
    const q = searchQuery.trim().toLowerCase();
    const group = getDefaultGroup();
    const rules = (group.rules || []).filter((r) => {
      if (!q) return true;
      return r.target.toLowerCase().includes(q) || (r.replacements || []).join(' ').toLowerCase().includes(q);
    });

    clearEl(listEl);
    if (rules.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'agy-wr-empty';
      empty.textContent = q ? '没有匹配的词条' : '还没有词条，点右上角「+ 添加词条」开始';
      listEl.appendChild(empty);
      return;
    }

    const modeLabels = { text: '普通', simple: '通配', regex: '正则' };
    for (const rule of rules) {
      const row = document.createElement('div');
      row.className = 'agy-wr-item' + (rule.enabled === false ? ' disabled' : '') + (editingRuleId === rule.id ? ' editing' : '');

      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'agy-wr-item-toggle' + (rule.enabled !== false ? ' on' : '');
      toggle.textContent = rule.enabled !== false ? '✓' : '';
      toggle.title = '启用/停用';
      toggle.onclick = (e) => {
        e.stopPropagation();
        rule.enabled = rule.enabled === false;
        applyConfig(config, true);
      };

      const body = document.createElement('div');
      body.className = 'agy-wr-item-body';
      body.title = '点击修改这条规则';
      body.onclick = () => loadRuleIntoForm(rule);

      const topLine = document.createElement('div');
      topLine.className = 'agy-wr-rule-line';

      const fromBadge = document.createElement('span');
      fromBadge.className = 'agy-wr-word-from';
      fromBadge.textContent = rule.target;

      const arrow = document.createElement('span');
      arrow.className = 'agy-wr-arrow';
      arrow.textContent = '→';

      topLine.appendChild(fromBadge);
      topLine.appendChild(arrow);

      if (rule.replacements && rule.replacements.length > 0) {
        rule.replacements.forEach((rep) => {
          const toBadge = document.createElement('span');
          toBadge.className = 'agy-wr-word-to';
          toBadge.textContent = rep;
          topLine.appendChild(toBadge);
        });
      } else {
        const delBadge = document.createElement('span');
        delBadge.className = 'agy-wr-word-del';
        delBadge.textContent = '直接删除';
        topLine.appendChild(delBadge);
      }

      body.appendChild(topLine);

      const actions = document.createElement('div');
      actions.className = 'agy-wr-item-actions';

      if (rule.mode !== 'text') {
        const tag = document.createElement('span');
        tag.className = 'agy-wr-tag';
        tag.textContent = modeLabels[rule.mode];
        actions.appendChild(tag);
      }

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'agy-wr-mini-btn';
      editBtn.textContent = '改';
      editBtn.onclick = (e) => {
        e.stopPropagation();
        loadRuleIntoForm(rule);
      };

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'agy-wr-del';
      del.textContent = '×';
      del.onclick = (e) => {
        e.stopPropagation();
        if (editingRuleId === rule.id) resetForm(true);
        group.rules = group.rules.filter((x) => x.id !== rule.id);
        applyConfig(config, true);
        showToast(`已删除「${rule.target}」`);
      };

      actions.appendChild(editBtn);
      actions.appendChild(del);

      row.appendChild(toggle);
      row.appendChild(body);
      row.appendChild(actions);
      listEl.appendChild(row);
    }
  }

  function renderHitsList() {
    if (!hitsListEl) return;
    const hits = getMergedHits();
    clearEl(hitsListEl);

    if (peekOriginal) {
      const tip = document.createElement('div');
      tip.className = 'agy-wr-empty';
      tip.textContent = '当前正在「原文透视」模式，关闭后可查看本页实际替换明细';
      hitsListEl.appendChild(tip);
      return;
    }

    if (hits.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'agy-wr-empty';
      empty.textContent = '当前页面还没有命中任何替换词';
      hitsListEl.appendChild(empty);
      return;
    }

    for (const h of hits) {
      const card = document.createElement('div');
      card.className = 'agy-wr-hit-card';
      card.onclick = () => {
        const loc = findRuleLocationById(h.ruleId);
        if (loc?.rule) loadRuleIntoForm(loc.rule);
      };

      const top = document.createElement('div');
      top.className = 'agy-wr-hit-top';

      const diff = document.createElement('div');
      diff.className = 'agy-wr-rule-line';

      const from = document.createElement('span');
      from.className = 'agy-wr-hit-from';
      from.textContent = h.from;

      const arrow = document.createElement('span');
      arrow.className = 'agy-wr-arrow';
      arrow.textContent = '→';

      const to = document.createElement('span');
      to.className = h.to ? 'agy-wr-word-to' : 'agy-wr-word-del';
      to.textContent = h.to || '已删除';

      diff.appendChild(from);
      diff.appendChild(arrow);
      diff.appendChild(to);

      const cnt = document.createElement('span');
      cnt.className = 'agy-wr-tag';
      cnt.textContent = `${h.count} 次`;

      top.appendChild(diff);
      top.appendChild(cnt);
      card.appendChild(top);

      if (h.snippet) {
        const snip = document.createElement('div');
        snip.className = 'agy-wr-hit-snip';
        snip.textContent = h.snippet;
        card.appendChild(snip);
      }

      hitsListEl.appendChild(card);
    }
  }

  function getShadowCss() {
    return `
      :host {
        all: initial;
        position: fixed;
        right: 14px;
        bottom: calc(96px + env(safe-area-inset-bottom, 0px));
        z-index: 2147483000;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
        font-size: 11.5px;
        line-height: 1.35;
        color: var(--cream-text, #24262b);
        -webkit-tap-highlight-color: transparent;
      }
      * {
        box-sizing: border-box;
        border: none;
        outline: none;
        font-family: inherit;
      }
      .agy-wr-pill {
        display: none;
        align-items: center;
        gap: 5px;
        padding: 5px 11px;
        border-radius: 999px;
        cursor: pointer;
        touch-action: none;
        background: var(--cream-panel-bg, var(--cream-popover, rgba(250, 248, 240, 0.96)));
        color: var(--cream-text, #24262b);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.13);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        font-size: 11.5px;
        font-weight: 500;
      }
      .agy-wr-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #2fa36b;
        flex-shrink: 0;
      }
      .agy-wr-dot.off { background: #9aa0a6; }
      .agy-wr-dot.peek { background: #eab308; }
      .agy-wr-panel {
        position: fixed;
        right: 12px;
        bottom: calc(96px + env(safe-area-inset-bottom, 0px));
        width: min(352px, calc(100vw - 24px));
        max-height: min(74dvh, 520px);
        display: none;
        flex-direction: column;
        gap: 8px;
        padding: 11px 12px;
        border-radius: 16px;
        background: var(--cream-panel-bg, var(--cream-popover, rgba(252, 250, 244, 0.98)));
        color: var(--cream-text, #24262b);
        box-shadow: 0 14px 38px rgba(0, 0, 0, 0.18);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        overflow: hidden;
      }
      .agy-wr-panel.open { display: flex; }
      .agy-wr-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-shrink: 0;
      }
      .agy-wr-title {
        font-weight: 600;
        font-size: 12.5px;
        color: inherit;
      }
      .agy-wr-head-actions {
        display: flex;
        align-items: center;
        gap: 5px;
      }
      .agy-wr-tabs {
        display: flex;
        gap: 4px;
        padding: 3px;
        border-radius: 10px;
        background: color-mix(in srgb, currentColor 6%, transparent);
        flex-shrink: 0;
      }
      .agy-wr-tab {
        flex: 1;
        padding: 4px 8px;
        border-radius: 7px;
        font-size: 11px;
        cursor: pointer;
        background: transparent;
        color: inherit;
        opacity: 0.72;
        font-weight: 500;
      }
      .agy-wr-tab.active {
        background: var(--cream-canvas, rgba(255, 255, 255, 0.94));
        opacity: 1;
        font-weight: 600;
        box-shadow: 0 1px 6px rgba(0, 0, 0, 0.06);
      }
      .agy-wr-view {
        display: flex;
        flex-direction: column;
        gap: 7px;
        min-height: 0;
        flex: 1 1 auto;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
      }
      .agy-wr-toolbar {
        display: flex;
        align-items: center;
        gap: 5px;
        flex-shrink: 0;
      }
      .agy-wr-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .agy-wr-chip {
        padding: 4px 8px;
        border-radius: 999px;
        font-size: 10.5px;
        cursor: pointer;
        background: color-mix(in srgb, currentColor 7.5%, transparent);
        color: inherit;
      }
      .agy-wr-chip.active {
        background: color-mix(in srgb, #eab308 30%, transparent);
        font-weight: 600;
      }
      .agy-wr-form {
        display: none;
        flex-direction: column;
        gap: 6px;
        padding: 8px 9px;
        border-radius: 12px;
        background: color-mix(in srgb, currentColor 5%, transparent);
        flex-shrink: 0;
      }
      .agy-wr-form-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }
      .agy-wr-form-title {
        font-size: 10.5px;
        font-weight: 600;
        opacity: 0.72;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .agy-wr-field-row {
        display: flex;
        gap: 5px;
        align-items: center;
      }
      .agy-wr-input {
        flex: 1;
        min-width: 0;
        padding: 6px 8px;
        border-radius: 8px;
        font-size: 11.5px;
        background: var(--cream-canvas, rgba(255, 255, 255, 0.94));
        color: inherit;
        user-select: text;
        -webkit-user-select: text;
      }
      .agy-wr-sub-btn {
        padding: 6px 8px;
        border-radius: 8px;
        font-size: 10.5px;
        cursor: pointer;
        background: color-mix(in srgb, currentColor 8.5%, transparent);
        color: inherit;
        flex-shrink: 0;
      }
      .agy-wr-cand-wrap {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px;
      }
      .agy-wr-cand-empty {
        font-size: 10px;
        opacity: 0.62;
        padding: 1px 2px;
      }
      .agy-wr-cand-clear {
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 10px;
        cursor: pointer;
        background: color-mix(in srgb, currentColor 9%, transparent);
        color: inherit;
        opacity: 0.85;
      }
      .agy-wr-cand-clear:hover {
        background: color-mix(in srgb, #ef4444 16%, transparent);
        opacity: 1;
      }
      .agy-wr-cand-chip {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 10.5px;
        background: color-mix(in srgb, #2fa36b 18%, transparent);
      }
      .agy-wr-cand-x {
        background: transparent;
        color: inherit;
        cursor: pointer;
        font-size: 12px;
        line-height: 1;
        opacity: 0.7;
        padding: 0 1px;
      }
      .agy-wr-form-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 5px;
        flex-wrap: wrap;
      }
      .agy-wr-primary-btn {
        padding: 5px 10px;
        border-radius: 8px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        background: color-mix(in srgb, #eab308 38%, transparent);
        color: inherit;
      }
      .agy-wr-search {
        flex: 1;
        min-width: 0;
        padding: 5px 8px;
        border-radius: 8px;
        font-size: 11px;
        background: color-mix(in srgb, currentColor 5.5%, transparent);
        color: inherit;
        user-select: text;
        -webkit-user-select: text;
      }
      .agy-wr-list {
        display: flex;
        flex-direction: column;
        gap: 5px;
        flex: 1 0 auto;
      }
      .agy-wr-item {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 8px;
        border-radius: 10px;
        background: color-mix(in srgb, currentColor 5%, transparent);
      }
      .agy-wr-item.editing {
        background: color-mix(in srgb, #eab308 20%, transparent);
      }
      .agy-wr-item.disabled { opacity: 0.45; }
      .agy-wr-item-toggle {
        width: 17px;
        height: 17px;
        border-radius: 50%;
        cursor: pointer;
        flex-shrink: 0;
        background: color-mix(in srgb, currentColor 14%, transparent);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 9.5px;
        color: inherit;
      }
      .agy-wr-item-toggle.on {
        background: #2fa36b;
        color: #ffffff;
      }
      .agy-wr-item-body {
        flex: 1;
        min-width: 0;
        cursor: pointer;
      }
      .agy-wr-rule-line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 3px;
      }
      .agy-wr-word-from {
        padding: 1.5px 6px;
        border-radius: 6px;
        font-size: 11px;
        font-weight: 500;
        background: color-mix(in srgb, #ef4444 15%, transparent);
        max-width: 100%;
        word-break: break-all;
      }
      .agy-wr-hit-from {
        padding: 1.5px 6px;
        border-radius: 6px;
        font-size: 11px;
        text-decoration: line-through;
        background: color-mix(in srgb, #ef4444 15%, transparent);
      }
      .agy-wr-arrow {
        opacity: 0.5;
        font-size: 10.5px;
      }
      .agy-wr-word-to {
        padding: 1.5px 6px;
        border-radius: 6px;
        font-size: 11px;
        background: color-mix(in srgb, #2fa36b 17%, transparent);
        max-width: 100%;
        word-break: break-all;
      }
      .agy-wr-word-del {
        padding: 1.5px 6px;
        border-radius: 6px;
        font-size: 10.5px;
        opacity: 0.72;
        background: color-mix(in srgb, currentColor 8%, transparent);
      }
      .agy-wr-item-actions {
        display: flex;
        align-items: center;
        gap: 3px;
        flex-shrink: 0;
      }
      .agy-wr-tag {
        font-size: 9.5px;
        padding: 1.5px 5px;
        border-radius: 6px;
        background: color-mix(in srgb, currentColor 8%, transparent);
        opacity: 0.8;
        flex-shrink: 0;
      }
      .agy-wr-mini-btn {
        padding: 3px 7px;
        border-radius: 7px;
        font-size: 10.5px;
        cursor: pointer;
        background: color-mix(in srgb, currentColor 9%, transparent);
        color: inherit;
      }
      .agy-wr-del {
        width: 22px;
        height: 22px;
        border-radius: 7px;
        cursor: pointer;
        flex-shrink: 0;
        background: transparent;
        color: inherit;
        opacity: 0.65;
        font-size: 14px;
        line-height: 1;
      }
      .agy-wr-hit-card {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 7px 8px;
        border-radius: 10px;
        cursor: pointer;
        background: color-mix(in srgb, currentColor 5%, transparent);
      }
      .agy-wr-hit-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 5px;
      }
      .agy-wr-hit-snip {
        font-size: 10.5px;
        opacity: 0.68;
        line-height: 1.4;
        word-break: break-all;
      }
      .agy-wr-empty {
        text-align: center;
        padding: 16px 8px;
        opacity: 0.58;
        font-size: 11px;
      }
      .agy-wr-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 5px;
        flex-wrap: wrap;
        flex-shrink: 0;
        padding-top: 2px;
      }
      .agy-wr-toast {
        font-size: 10.5px;
        padding: 3px 8px;
        border-radius: 999px;
        background: color-mix(in srgb, #2fa36b 22%, transparent);
        opacity: 0;
        transition: opacity 0.16s ease;
        pointer-events: none;
      }
      .agy-wr-toast.show { opacity: 1; }
    `;
  }

  function makePillDraggable(rootEl, handleEl) {
    const saved = gmGetJson(POS_KEY, null);
    if (saved && typeof saved.right === 'number' && typeof saved.bottom === 'number') {
      rootEl.style.right = `${Math.max(8, Math.min(window.innerWidth - 80, saved.right))}px`;
      rootEl.style.bottom = `${Math.max(12, Math.min(window.innerHeight - 50, saved.bottom))}px`;
    }
    let startX = 0, startY = 0, origRight = 0, origBottom = 0, moved = false;
    handleEl.addEventListener('pointerdown', (e) => {
      startX = e.clientX;
      startY = e.clientY;
      const rect = rootEl.getBoundingClientRect();
      origRight = window.innerWidth - rect.right;
      origBottom = window.innerHeight - rect.bottom;
      moved = false;
      handleEl.setPointerCapture?.(e.pointerId);
    });
    handleEl.addEventListener('pointermove', (e) => {
      if (e.buttons === 0 && e.pointerType === 'mouse') return;
      if (!startX && !startY) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
      if (!moved) return;
      rootEl.style.right = `${Math.max(8, Math.min(window.innerWidth - 80, origRight - dx))}px`;
      rootEl.style.bottom = `${Math.max(12, Math.min(window.innerHeight - 50, origBottom - dy))}px`;
    });
    handleEl.addEventListener('pointerup', () => {
      if (moved) {
        const rect = rootEl.getBoundingClientRect();
        gmSetJson(POS_KEY, {
          right: Math.round(window.innerWidth - rect.right),
          bottom: Math.round(window.innerHeight - rect.bottom),
        });
        handleEl._justDragged = true;
        setTimeout(() => { handleEl._justDragged = false; }, 120);
      }
      startX = 0;
      startY = 0;
    });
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

    panelEl = document.createElement('div');
    panelEl.className = 'agy-wr-panel';

    // Header
    const head = document.createElement('div');
    head.className = 'agy-wr-head';
    const title = document.createElement('div');
    title.className = 'agy-wr-title';
    title.textContent = '正文净词表';

    const headActions = document.createElement('div');
    headActions.className = 'agy-wr-head-actions';
    btnEnabled = document.createElement('button');
    btnEnabled.type = 'button';
    btnEnabled.onclick = () => {
      config.enabled = !config.enabled;
      applyConfig(config, true);
    };
    btnPeek = document.createElement('button');
    btnPeek.type = 'button';
    btnPeek.onclick = () => {
      peekOriginal = !peekOriginal;
      gmSetJson(PEEK_KEY, peekOriginal);
      saveConfig(config);
      scanResponses();
      updateToggles();
      updatePillBadge();
      renderHitsList();
    };
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'agy-wr-del';
    closeBtn.textContent = '×';
    closeBtn.onclick = () => setPanelOpen(false);
    headActions.appendChild(btnEnabled);
    headActions.appendChild(btnPeek);
    headActions.appendChild(closeBtn);
    head.appendChild(title);
    head.appendChild(headActions);

    // Tabs
    const tabs = document.createElement('div');
    tabs.className = 'agy-wr-tabs';
    tabRulesBtn = document.createElement('button');
    tabRulesBtn.type = 'button';
    tabRulesBtn.onclick = () => {
      activeTab = 'rules';
      updateTabsUI();
      renderRulesList();
    };
    tabHitsBtn = document.createElement('button');
    tabHitsBtn.type = 'button';
    tabHitsBtn.onclick = () => {
      activeTab = 'hits';
      updateTabsUI();
      renderHitsList();
    };
    tabs.appendChild(tabRulesBtn);
    tabs.appendChild(tabHitsBtn);

    // ---- View 1: Rules ----
    rulesViewEl = document.createElement('div');
    rulesViewEl.className = 'agy-wr-view';

    const toolbar = document.createElement('div');
    toolbar.className = 'agy-wr-toolbar';

    const stopKeyBubble = (el) => {
      if (!el) return;
      ['keydown', 'keyup', 'keypress'].forEach((ev) => {
        el.addEventListener(ev, (e) => e.stopPropagation());
      });
    };

    const searchInput = document.createElement('input');
    searchInput.className = 'agy-wr-search';
    searchInput.placeholder = '搜索词条（点词条可修改）...';
    stopKeyBubble(searchInput);
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      renderRulesList();
    });

    openAddBtnEl = document.createElement('button');
    openAddBtnEl.type = 'button';
    openAddBtnEl.className = 'agy-wr-primary-btn';
    openAddBtnEl.style.flexShrink = '0';
    openAddBtnEl.textContent = '+ 添加词条';
    openAddBtnEl.onclick = () => {
      if (formExpanded) {
        resetForm(true);
      } else {
        resetForm(false);
        setFormExpanded(true);
        setTimeout(() => targetInputEl?.focus(), 30);
      }
    };

    toolbar.appendChild(searchInput);
    toolbar.appendChild(openAddBtnEl);

    formEl = document.createElement('div');
    formEl.className = 'agy-wr-form';

    const formHead = document.createElement('div');
    formHead.className = 'agy-wr-form-head';
    formTitleEl = document.createElement('span');
    formTitleEl.className = 'agy-wr-form-title';
    formTitleEl.textContent = '添加词条';
    formHead.appendChild(formTitleEl);

    targetInputEl = document.createElement('input');
    targetInputEl.className = 'agy-wr-input';
    targetInputEl.placeholder = '不想看到的词（原词 / 被替换项）';
    stopKeyBubble(targetInputEl);
    targetInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        replInputEl.focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        resetForm(true);
      }
    });

    const replRow = document.createElement('div');
    replRow.className = 'agy-wr-field-row';
    replInputEl = document.createElement('input');
    replInputEl.className = 'agy-wr-input';
    replInputEl.placeholder = '替换成什么（留空 = 直接删除；多项用 | 隔开）';
    stopKeyBubble(replInputEl);
    replInputEl.addEventListener('input', () => {
      renderReplPreview();
    });
    replInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        commitForm();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        resetForm(true);
      }
    });
    const addCandBtn = document.createElement('button');
    addCandBtn.type = 'button';
    addCandBtn.className = 'agy-wr-sub-btn';
    addCandBtn.textContent = '+ 候选';
    addCandBtn.title = '追加分隔符 | 以继续输入更多随机替换词';
    addCandBtn.onclick = () => {
      appendCandidateSeparator();
    };
    replRow.appendChild(replInputEl);
    replRow.appendChild(addCandBtn);

    candWrapEl = document.createElement('div');
    candWrapEl.className = 'agy-wr-cand-wrap';

    const formFoot = document.createElement('div');
    formFoot.className = 'agy-wr-form-foot';
    const modeChips = document.createElement('div');
    modeChips.className = 'agy-wr-chips';
    for (const [m, label] of [['text', '普通'], ['simple', '通配'], ['regex', '正则']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = () => {
        activeMode = m;
        updateToggles();
      };
      modeBtns[m] = b;
      modeChips.appendChild(b);
    }

    const submitGroup = document.createElement('div');
    submitGroup.className = 'agy-wr-chips';
    cancelEditBtnEl = document.createElement('button');
    cancelEditBtnEl.type = 'button';
    cancelEditBtnEl.className = 'agy-wr-chip';
    cancelEditBtnEl.textContent = '取消';
    cancelEditBtnEl.onclick = () => resetForm(true);

    saveBtnEl = document.createElement('button');
    saveBtnEl.type = 'button';
    saveBtnEl.className = 'agy-wr-primary-btn';
    saveBtnEl.textContent = '加入词表';
    saveBtnEl.onclick = commitForm;

    submitGroup.appendChild(cancelEditBtnEl);
    submitGroup.appendChild(saveBtnEl);
    formFoot.appendChild(modeChips);
    formFoot.appendChild(submitGroup);

    formEl.appendChild(formHead);
    formEl.appendChild(targetInputEl);
    formEl.appendChild(replRow);
    formEl.appendChild(candWrapEl);
    formEl.appendChild(formFoot);

    listEl = document.createElement('div');
    listEl.className = 'agy-wr-list';

    rulesViewEl.appendChild(toolbar);
    rulesViewEl.appendChild(formEl);
    rulesViewEl.appendChild(listEl);

    // ---- View 2: Live Hits ----
    hitsViewEl = document.createElement('div');
    hitsViewEl.className = 'agy-wr-view';
    hitsViewEl.style.display = 'none';
    hitsListEl = document.createElement('div');
    hitsListEl.className = 'agy-wr-list';
    hitsListEl.style.maxHeight = '48vh';
    hitsViewEl.appendChild(hitsListEl);

    // Footer
    const foot = document.createElement('div');
    foot.className = 'agy-wr-foot';
    const footBtns = document.createElement('div');
    footBtns.className = 'agy-wr-chips';

    const importFileBtn = document.createElement('button');
    importFileBtn.type = 'button';
    importFileBtn.className = 'agy-wr-chip';
    importFileBtn.textContent = '导入 JSON';
    importFileBtn.onclick = () => {
      const fi = document.createElement('input');
      fi.type = 'file';
      fi.accept = '.json,application/json';
      fi.onchange = async () => {
        const f = fi.files?.[0];
        if (!f) return;
        try {
          const parsed = JSON.parse((await f.text()).replace(/^\uFEFF/, ''));
          const imported = importPresetObject(parsed);
          const group = getDefaultGroup();
          let added = 0;
          for (const r of imported) {
            if (!group.rules.some((x) => x.target === r.target && x.mode === r.mode)) {
              group.rules.push(r);
              added += 1;
            }
          }
          applyConfig(config, true);
          showToast(`导入新增 ${added} 条`);
        } catch {
          showToast('JSON 格式无效');
        }
      };
      fi.click();
    };

    const pasteBtn = document.createElement('button');
    pasteBtn.type = 'button';
    pasteBtn.className = 'agy-wr-chip';
    pasteBtn.textContent = '粘贴导入';
    pasteBtn.onclick = () => {
      const raw = window.prompt('粘贴 rules.json 或 Veridis 预设 JSON 内容：');
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw.replace(/^\uFEFF/, ''));
        const imported = importPresetObject(parsed);
        const group = getDefaultGroup();
        let added = 0;
        for (const r of imported) {
          if (!group.rules.some((x) => x.target === r.target && x.mode === r.mode)) {
            group.rules.push(r);
            added += 1;
          }
        }
        applyConfig(config, true);
        showToast(`导入新增 ${added} 条`);
      } catch {
        showToast('JSON 格式无效');
      }
    };

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'agy-wr-chip';
    copyBtn.textContent = '复制导出';
    copyBtn.onclick = async () => {
      const text = JSON.stringify(config, null, 2);
      try {
        await navigator.clipboard.writeText(text);
        showToast('已复制词表 JSON');
      } catch {
        window.prompt('请全选复制以下 JSON：', text);
      }
    };

    toastEl = document.createElement('span');
    toastEl.className = 'agy-wr-toast';

    footBtns.appendChild(importFileBtn);
    footBtns.appendChild(pasteBtn);
    footBtns.appendChild(copyBtn);
    foot.appendChild(footBtns);
    foot.appendChild(toastEl);

    panelEl.appendChild(head);
    panelEl.appendChild(tabs);
    panelEl.appendChild(rulesViewEl);
    panelEl.appendChild(hitsViewEl);
    panelEl.appendChild(foot);

    pillEl = document.createElement('button');
    pillEl.type = 'button';
    pillEl.className = 'agy-wr-pill';
    dotEl = document.createElement('span');
    dotEl.className = 'agy-wr-dot';
    pillTextEl = document.createElement('span');
    pillEl.appendChild(dotEl);
    pillEl.appendChild(pillTextEl);
    pillEl.onclick = () => {
      if (pillEl._justDragged) return;
      setPanelOpen(!panelOpen);
    };

    shadowRoot.appendChild(panelEl);
    shadowRoot.appendChild(pillEl);
    document.body.appendChild(hostEl);

    makePillDraggable(hostEl, pillEl);
    renderReplPreview();
    updateToggles();
    updateTabsUI();
    renderRulesList();
    updatePillBadge();
  }

  function handleMessage(e) {
    const data = e?.data;
    if (!data || typeof data !== 'object') return;

    if (!IS_TOP && data.type === 'agy-wr-sync-config') {
      if (data.config) {
        peekOriginal = Boolean(data.peek);
        applyConfig(data.config, false);
      }
      return;
    }

    if (!IS_TOP) return;

    if (data.type === 'agy-qr-dock-status') {
      const nextActive = Boolean(data.active);
      if (qrDockActive !== nextActive) {
        qrDockActive = nextActive;
        syncFabVisibility();
      }
      if (nextActive) registerToQrDock();
      return;
    }

    if (data.type === 'agy-qr-dock-action' && data.id === 'word-rewrite') {
      const now = Date.now();
      if (now - lastActionTs < 120) return; // Dedupe window + unsafeWindow dual listeners
      lastActionTs = now;
      const next = data.action === 'open' ? true : (data.action === 'close' ? false : !panelOpen);
      setPanelOpen(next);
      return;
    }

    if (data.type === 'agy-wr-hits-report' && data.frameId) {
      frameHitsMap.set(String(data.frameId), Array.isArray(data.hits) ? data.hits : []);
      updateTabsUI();
      registerToQrDock();
      if (panelOpen && activeTab === 'hits') renderHitsList();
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
    [500, 1400, 3000, 6000].forEach((ms) => setTimeout(() => {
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
        GM_registerMenuCommand('打开/关闭 正文净词表', () => setPanelOpen(!panelOpen));
        GM_registerMenuCommand('切换 原文透视', () => {
          peekOriginal = !peekOriginal;
          gmSetJson(PEEK_KEY, peekOriginal);
          saveConfig(config);
          scanResponses();
          updateToggles();
          updatePillBadge();
          renderHitsList();
        });
      }
    } catch {}
  }

  scanResponses();

  const observer = new MutationObserver((mutations) => {
    if (mutatingSelf) return;
    for (const m of mutations) {
      if (m.target && (m.target.id === HOST_ID || m.target.closest?.(`#${HOST_ID}`))) continue;
      scheduleScan();
      break;
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
})();
