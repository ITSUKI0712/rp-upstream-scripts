// ==UserScript==
// @name         Antigravity Word Rewrite (反重力正文净词硬替换)
// @namespace    https://gist.github.com/Anyno001/e064d0d5bdc2fe11620940bc1f46d082
// @version      1.3.3
// @description  参考 Veridis-Rewrite 的反重力网页/手机端正文硬性替词与截图打码工具：Shadow DOM 样式隔离、unsafeWindow 跨帧联动 oat-cream 工具栏、双框可视化增改删与一键留空删除、本页替换明细透视、一键截图打码模式（黑条/模糊/马赛克/文字/按行高图片贴纸，叠加生效），外围胶囊精简仅显「净词」，跟随皮肤配色
// @author       Antigravity Word Rewrite
// @updateURL    https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/agy-word-rewrite.user.js
// @downloadURL  https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/agy-word-rewrite.user.js
// @match        https://antigravity.google/*
// @match        https://*.antigravity.google/*
// @match        https://antigravity.google.com/*
// @match        https://*.antigravity.google.com/*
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
    '[data-testid="agent-message-bubble"]',
    '[data-testid="planner-response-text"]',
    '[data-markdown-root]',
    '[data-markdown-scope]',
    '.prose',
    '[data-testid="user-message"]',
    '[data-testid="user-message-bubble"]',
    '[data-testid="user-message-content"]',
    '[data-testid="user-turn"]',
    '[data-testid="live-user-turn"]',
  ].join(', ');
  const EXCLUDED_CONTAINERS_SEL = [
    `#${HOST_ID}`,
    '#agy-cream-switcher-host',
    '#agy-cream-qr-dock',
    '#story-platform-capsule-host',
    '#agy-hb-shadow-host',
    '#agy-ac-shadow-host',
    '[data-testid="agent-input-box"]',
    '[id="antigravity.agentSidePanelInputBox"]',
    '[data-ag-rewrite-ignore]',
    'aside',
    'nav',
    'header',
    '[role="navigation"]',
    '[role="banner"]',
    '[role="menu"]',
    '[role="listbox"]',
  ].join(', ');
  const CENSOR_STYLE_ID = 'agy-wr-censor-page-style';
  const CENSOR_HOST_CLASS = 'agy-wr-censor-host';
  const CENSOR_STYLE_LABELS = {
    bar: '黑条',
    blur: '模糊',
    mosaic: '马赛克',
    text: '文字',
    image: '图片',
  };

  const SKIP_TAGS = new Set([
    'CODE', 'PRE', 'KBD', 'SAMP', 'SCRIPT', 'STYLE',
    'TEXTAREA', 'INPUT', 'BUTTON', 'SVG', 'NOSCRIPT', 'SELECT', 'OPTION',
  ]);

  function defaultCensorConfig() {
    return {
      enabled: false,
      defaultStyle: 'bar',
      rules: [],
    };
  }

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
      censor: defaultCensorConfig(),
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

  function normalizeCensorRule(raw, idx = 0) {
    const target = String(raw?.target ?? '').trim();
    const mode = raw?.mode === 'regex' || raw?.mode === 'simple' ? raw.mode : 'text';
    const style = CENSOR_STYLE_LABELS[raw?.style] ? raw.style : 'bar';
    const maskText = typeof raw?.maskText === 'string' ? raw.maskText : '[已打码]';
    const imageData = typeof raw?.imageData === 'string' ? raw.imageData.trim() : '';
    return {
      id: String(raw?.id || `c_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 6)}`),
      target,
      mode,
      style,
      maskText,
      imageData,
      enabled: raw?.enabled !== false,
    };
  }

  function normalizeCensorConfig(raw) {
    if (!raw || typeof raw !== 'object') return defaultCensorConfig();
    const defaultStyle = CENSOR_STYLE_LABELS[raw.defaultStyle] ? raw.defaultStyle : 'bar';
    const rules = Array.isArray(raw.rules)
      ? raw.rules.map((r, ri) => normalizeCensorRule(r, ri)).filter((r) => r.target.length > 0)
      : [];
    return {
      enabled: raw.enabled === true,
      defaultStyle,
      rules,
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
      censor: normalizeCensorConfig(raw.censor),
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

  function compilePatternRule(r) {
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
      if (regex.test('')) return null;
      regex.lastIndex = 0;
      return { ...r, regex };
    } catch {
      return null;
    }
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
    return active.map(compilePatternRule).filter(Boolean);
  }

  function compileCensorRules(cfg) {
    const active = [];
    for (const r of cfg?.censor?.rules || []) {
      if (r.enabled === false || !r.target) continue;
      active.push(r);
    }
    active.sort((a, b) => {
      const at = a.mode === 'text' ? 0 : 1;
      const bt = b.mode === 'text' ? 0 : 1;
      if (at !== bt) return at - bt;
      return b.target.length - a.target.length;
    });
    return active.map(compilePatternRule).filter(Boolean);
  }

  function ensureCensorPageStyle() {
    if (document.getElementById(CENSOR_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = CENSOR_STYLE_ID;
    style.textContent = `
      .${CENSOR_HOST_CLASS} {
        display: inline;
      }
      .agy-wr-censor-bar {
        display: inline-block;
        padding: 0 0.25em;
        margin: 0 1px;
        border-radius: 4px;
        background: currentColor;
        color: transparent !important;
        -webkit-text-fill-color: transparent !important;
        user-select: none;
        line-height: 1.18;
        vertical-align: baseline;
      }
      .agy-wr-censor-blur {
        display: inline-block;
        padding: 0 0.18em;
        margin: 0 1px;
        border-radius: 4px;
        filter: blur(5.5px);
        user-select: none;
      }
      .agy-wr-censor-mosaic {
        display: inline-block;
        padding: 0 0.25em;
        margin: 0 1px;
        border-radius: 4px;
        color: transparent !important;
        -webkit-text-fill-color: transparent !important;
        user-select: none;
        line-height: 1.18;
        background-image: repeating-conic-gradient(
          color-mix(in srgb, currentColor 28%, transparent) 0% 25%,
          color-mix(in srgb, currentColor 64%, transparent) 0% 50%
        );
        background-size: 8px 8px;
      }
      .agy-wr-censor-text {
        display: inline-block;
        padding: 0 0.35em;
        margin: 0 1px;
        border-radius: 5px;
        background: color-mix(in srgb, currentColor 11%, transparent);
        font-weight: 500;
        line-height: 1.3;
        user-select: none;
      }
      .agy-wr-censor-img {
        display: inline-block;
        height: 1.25em;
        width: auto;
        max-width: 8em;
        vertical-align: -0.22em;
        object-fit: contain;
        border-radius: 4px;
        margin: 0 2px;
        user-select: none;
        pointer-events: none;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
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
  let compiledCensorRules = compileCensorRules(config);
  let peekOriginal = Boolean(gmGetJson(PEEK_KEY, false));
  let panelOpen = false;
  let activeTab = 'rules'; // 'rules' | 'censor' | 'hits'
  let activeMode = 'text';
  let editingRuleId = null;
  let formExpanded = false;
  let searchQuery = '';
  let qrDockActive = false;
  let lastActionTs = 0;

  let activeCensorMode = 'text';
  let activeCensorStyle = config.censor?.defaultStyle || 'bar';
  let editingCensorId = null;
  let censorFormExpanded = false;
  let censorSearchQuery = '';
  let currentCensorImageData = '';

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

  function segmentCensorText(source) {
    if (!source || !config.censor?.enabled || peekOriginal || compiledCensorRules.length === 0) {
      return null;
    }
    const matches = [];
    for (let prio = 0; prio < compiledCensorRules.length; prio += 1) {
      const rule = compiledCensorRules[prio];
      rule.regex.lastIndex = 0;
      let m;
      while ((m = rule.regex.exec(source)) !== null) {
        if (!m[0]) break;
        matches.push({
          start: m.index,
          end: m.index + m[0].length,
          text: m[0],
          rule,
          prio,
        });
        if (!rule.regex.global) break;
      }
    }
    if (matches.length === 0) return null;

    matches.sort((a, b) => {
      if (a.start !== b.start) return a.start - b.start;
      const lenDiff = (b.end - b.start) - (a.end - a.start);
      if (lenDiff !== 0) return lenDiff;
      return a.prio - b.prio;
    });

    const segments = [];
    let cursor = 0;
    let hitCount = 0;
    for (const m of matches) {
      if (m.start < cursor) continue;
      if (m.start > cursor) {
        segments.push({ type: 'text', value: source.slice(cursor, m.start) });
      }
      segments.push({ type: 'censor', matched: m.text, rule: m.rule });
      hitCount += 1;
      cursor = m.end;
    }
    if (hitCount === 0) return null;
    if (cursor < source.length) {
      segments.push({ type: 'text', value: source.slice(cursor) });
    }
    return { segments, hitCount };
  }

  function removeCensorHost(st) {
    if (st && st.censorHost) {
      mutatingSelf = true;
      try {
        if (st.censorHost.isConnected) st.censorHost.remove();
      } finally {
        mutatingSelf = false;
      }
      st.censorHost = null;
      st.censorSignature = '';
    }
  }

  function buildCensorSignature(segments) {
    return segments
      .map((seg) => {
        if (seg.type === 'text') return `t:${seg.value}`;
        const r = seg.rule;
        return `c:${r.id}:${r.style}:${r.maskText || ''}:${r.imageData ? r.imageData.length : 0}:${seg.matched}`;
      })
      .join('\u0001');
  }

  function createCensorElement(seg) {
    const r = seg.rule;
    const style = r.style || 'bar';
    if (style === 'image' && r.imageData) {
      const img = document.createElement('img');
      img.className = 'agy-wr-censor-img';
      img.src = r.imageData;
      img.alt = '已打码';
      img.draggable = false;
      img.setAttribute('data-ag-rewrite-ignore', '1');
      return img;
    }
    if (style === 'text') {
      const span = document.createElement('span');
      span.className = 'agy-wr-censor-text';
      span.textContent = r.maskText || '[已打码]';
      return span;
    }
    if (style === 'blur') {
      const span = document.createElement('span');
      span.className = 'agy-wr-censor-blur';
      span.textContent = seg.matched;
      return span;
    }
    if (style === 'mosaic') {
      const span = document.createElement('span');
      span.className = 'agy-wr-censor-mosaic';
      span.setAttribute('aria-label', '已打码');
      span.textContent = seg.matched;
      return span;
    }
    const bar = document.createElement('span');
    bar.className = 'agy-wr-censor-bar';
    bar.setAttribute('aria-label', '已打码');
    bar.textContent = seg.matched;
    return bar;
  }

  function getNodeScope(textNode) {
    let cur = textNode.parentElement;
    let matchedScope = null;
    while (cur) {
      if (
        cur.id === HOST_ID ||
        cur.id === 'agy-cream-switcher-host' ||
        cur.id === 'agy-cream-qr-dock' ||
        cur.id === 'story-platform-capsule-host' ||
        cur.id === 'agy-hb-shadow-host' ||
        cur.id === 'agy-ac-shadow-host' ||
        cur.id === 'antigravity.agentSidePanelInputBox'
      ) return null;
      if (SKIP_TAGS.has(cur.tagName)) return null;
      if (cur.tagName === 'ASIDE' || cur.tagName === 'NAV' || cur.tagName === 'HEADER') return null;
      if (cur.getAttribute('contenteditable') === 'true') return null;
      if (cur.hasAttribute('data-ag-rewrite-ignore')) return null;
      const role = cur.getAttribute('role');
      if (role === 'navigation' || role === 'banner' || role === 'menu' || role === 'listbox') return null;
      const testId = cur.getAttribute('data-testid');
      if (testId === 'agent-input-box' || testId === 'sidebar') return null;
      if (!matchedScope) {
        if (
          testId === 'user-message' ||
          testId === 'user-message-bubble' ||
          testId === 'user-message-content' ||
          testId === 'user-turn' ||
          testId === 'live-user-turn'
        ) {
          matchedScope = 'user';
        } else if (
          testId === 'agent-response' ||
          testId === 'agent-message-bubble' ||
          testId === 'planner-response-text' ||
          cur.hasAttribute('data-markdown-root') ||
          cur.hasAttribute('data-markdown-scope') ||
          cur.classList?.contains('prose')
        ) {
          matchedScope = 'agent';
        }
      }
      cur = cur.parentElement;
    }
    return matchedScope;
  }

  function processTextNode(textNode, hitBucket) {
    if (!textNode || !textNode.isConnected) {
      const deadSt = nodeState.get(textNode);
      if (deadSt) removeCensorHost(deadSt);
      trackedNodes.delete(textNode);
      return false;
    }
    const scope = getNodeScope(textNode);
    if (!scope) return false;

    const currentVal = textNode.nodeValue || '';
    let st = nodeState.get(textNode);
    if (!st) {
      st = { raw: currentVal, applied: currentVal, censorHost: null, censorSignature: '' };
      nodeState.set(textNode, st);
      trackedNodes.add(textNode);
    } else if (currentVal !== st.applied) {
      st.raw = currentVal;
    }

    const res = scope === 'agent' ? rewriteTextWithLog(st.raw, hitBucket) : { text: st.raw, changed: false };
    const afterRewrite = res.text;

    const censorRes = segmentCensorText(afterRewrite);
    if (censorRes && censorRes.segments.length > 0) {
      ensureCensorPageStyle();
      const sig = buildCensorSignature(censorRes.segments);
      const needsMount = !st.censorHost || !st.censorHost.isConnected || st.censorHost.previousSibling !== textNode;
      if (needsMount || st.censorSignature !== sig) {
        mutatingSelf = true;
        try {
          if (st.censorHost && st.censorHost.isConnected) st.censorHost.remove();
          const host = document.createElement('span');
          host.className = CENSOR_HOST_CLASS;
          host.setAttribute('data-ag-rewrite-ignore', '1');
          for (const seg of censorRes.segments) {
            if (seg.type === 'text') {
              host.appendChild(document.createTextNode(seg.value));
            } else {
              host.appendChild(createCensorElement(seg));
            }
          }
          if (textNode.parentNode) {
            textNode.parentNode.insertBefore(host, textNode.nextSibling);
            st.censorHost = host;
            st.censorSignature = sig;
          }
        } finally {
          mutatingSelf = false;
        }
      }
      st.applied = '';
      if (textNode.nodeValue !== '') {
        mutatingSelf = true;
        try {
          textNode.nodeValue = '';
        } finally {
          mutatingSelf = false;
        }
      }
      return true;
    }

    removeCensorHost(st);
    st.applied = afterRewrite;
    if (textNode.nodeValue !== afterRewrite) {
      mutatingSelf = true;
      try {
        textNode.nodeValue = afterRewrite;
      } finally {
        mutatingSelf = false;
      }
    }
    return afterRewrite !== st.raw;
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
      if (el.closest(EXCLUDED_CONTAINERS_SEL)) continue;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (seen.has(node)) continue;
        seen.add(node);
        processTextNode(node, hitBucket);
      }
    }
    for (const n of trackedNodes) {
      if (!n.isConnected) {
        const st = nodeState.get(n);
        if (st) removeCensorHost(st);
        trackedNodes.delete(n);
      }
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

  function getEnabledCensorCount() {
    return (config.censor?.rules || []).filter((r) => r.enabled !== false).length;
  }

  function applyConfig(nextCfg, persist = false) {
    config = normalizeConfig(nextCfg);
    compiledRules = compileAllRules(config);
    compiledCensorRules = compileCensorRules(config);
    if (persist) saveConfig(config);
    scanResponses();
    if (IS_TOP) {
      renderRulesList();
      renderCensorList();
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
  let shadowRoot, hostEl, dockEl, pillEl, dotEl, pillTextEl, quickCensorPillEl, quickCensorDotEl, quickCensorTextEl, panelEl, toastEl;
  let btnEnabled, btnCensorHead, btnPeek, tabRulesBtn, tabCensorBtn, tabHitsBtn;
  let rulesViewEl, censorViewEl, hitsViewEl, listEl, censorListEl, hitsListEl;
  let formEl, openAddBtnEl, targetInputEl, replInputEl, candWrapEl, saveBtnEl, cancelEditBtnEl, formTitleEl;
  let censorFormEl, openAddCensorBtnEl, censorFormTitleEl, censorTargetInputEl, censorMaskInputEl, censorImageInputEl;
  let censorMaskRowEl, censorImageWrapEl, censorImagePreviewEl, censorSaveBtnEl, censorCancelBtnEl;
  const modeBtns = {};
  const censorStyleBtns = {};
  const censorModeBtns = {};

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

  let lastDockRegSig = '';

  function registerToQrDock(force = false) {
    if (!IS_TOP) return;
    const count = getEnabledRuleCount();
    const censorCount = getEnabledCensorCount();
    const censorOn = Boolean(config.censor?.enabled) && !peekOriginal;
    const hitCount = getTotalHitsCount();
    const label = '净词';
    const title = peekOriginal
      ? `正文净词表（原文透视中 · ${count} 条规则）`
      : censorOn
      ? `截图打码中（${censorCount} 条打码词 · ${count} 条净词）`
      : config.enabled
      ? `正文净词表（已启用 · ${count} 条规则 · 本页已替 ${hitCount} 处）`
      : `正文净词表（已停用 · ${count} 条规则）`;
    const online = Boolean((config.enabled || censorOn) && !peekOriginal);
    const sig = `${label}|${title}|${online ? 1 : 0}`;
    if (!force && sig === lastDockRegSig) return;
    lastDockRegSig = sig;
    const msg = {
      type: 'agy-qr-dock-register',
      id: 'word-rewrite',
      label,
      title,
      order: 42,
      online,
      badge: 0,
      icon: '',
    };
    try { PAGE_WIN.postMessage(msg, '*'); } catch {}
    if (HAS_UNSAFE_WIN) {
      try { window.postMessage(msg, '*'); } catch {}
    }
  }

  function queryQrDockStatus() {
    if (!IS_TOP) return;
    const msg = { type: 'agy-qr-dock-query' };
    try { PAGE_WIN.postMessage(msg, '*'); } catch {}
    if (HAS_UNSAFE_WIN) {
      try { window.postMessage(msg, '*'); } catch {}
    }
    const frames = document.querySelectorAll('iframe');
    for (const f of frames) {
      try {
        f.contentWindow?.postMessage(msg, '*');
      } catch {}
    }
  }

  function syncFabVisibility() {
    if (!dockEl) return;
    // Only hide standalone pill dock when the composer QR dock is actually active;
    // when user switches skin to floating mode or collapses the dock, pill reappears immediately.
    dockEl.style.display = qrDockActive ? 'none' : 'inline-flex';
  }

  function setPanelOpen(next) {
    panelOpen = Boolean(next);
    if (panelEl) panelEl.classList.toggle('open', panelOpen);
    if (panelOpen) {
      renderRulesList();
      renderCensorList();
      renderHitsList();
      updateTabsUI();
      updateToggles();
    }
  }

  function toggleCensorQuick() {
    if (!config.censor?.enabled && getEnabledCensorCount() === 0) {
      activeTab = 'censor';
      setPanelOpen(true);
      setCensorFormExpanded(true);
      setTimeout(() => censorTargetInputEl?.focus(), 30);
      showToast('先添加要打码的角色/主角名');
      return;
    }
    config.censor.enabled = !config.censor.enabled;
    if (config.censor.enabled && peekOriginal) {
      peekOriginal = false;
      gmSetJson(PEEK_KEY, false);
    }
    applyConfig(config, true);
    showToast(config.censor.enabled ? '已开启截图打码' : '已关闭打码并还原');
  }

  function updatePillBadge() {
    if (!pillTextEl || !dotEl) return;
    const count = getEnabledRuleCount();
    const censorCount = getEnabledCensorCount();
    const censorOn = Boolean(config.censor?.enabled) && !peekOriginal;
    dotEl.style.display = 'none';
    pillTextEl.textContent = '净词';
    if (quickCensorPillEl && quickCensorDotEl && quickCensorTextEl) {
      quickCensorPillEl.className = 'agy-wr-censor-pill' + (censorOn ? ' on' : '');
      quickCensorDotEl.style.display = 'none';
      quickCensorTextEl.textContent = censorOn ? '打码中' : '打码';
    }
    registerToQrDock();
    syncFabVisibility();
  }

  function updateTabsUI() {
    if (!tabRulesBtn || !tabCensorBtn || !tabHitsBtn) return;
    const ruleTotal = getDefaultGroup().rules.length;
    const censorTotal = (config.censor?.rules || []).length;
    const hitTotal = getTotalHitsCount();
    tabRulesBtn.textContent = `词表 (${ruleTotal})`;
    tabCensorBtn.textContent = `打码 (${censorTotal})`;
    tabHitsBtn.textContent = `已替 (${hitTotal})`;
    tabRulesBtn.className = 'agy-wr-tab' + (activeTab === 'rules' ? ' active' : '');
    tabCensorBtn.className = 'agy-wr-tab' + (activeTab === 'censor' ? ' active' : '');
    tabHitsBtn.className = 'agy-wr-tab' + (activeTab === 'hits' ? ' active' : '');
    rulesViewEl.style.display = activeTab === 'rules' ? 'flex' : 'none';
    censorViewEl.style.display = activeTab === 'censor' ? 'flex' : 'none';
    hitsViewEl.style.display = activeTab === 'hits' ? 'flex' : 'none';
  }

  function updateToggles() {
    if (!btnEnabled) return;
    btnEnabled.className = 'agy-wr-chip' + (config.enabled ? ' active' : '');
    btnEnabled.textContent = config.enabled ? '净化：开' : '净化：关';
    if (btnCensorHead) {
      const censorOn = Boolean(config.censor?.enabled);
      btnCensorHead.className = 'agy-wr-chip' + (censorOn ? ' active' : '');
      btnCensorHead.textContent = censorOn ? '打码：开' : '打码：关';
    }
    btnPeek.className = 'agy-wr-chip' + (peekOriginal ? ' active' : '');
    btnPeek.textContent = peekOriginal ? '透视中' : '透视';
    for (const [m, el] of Object.entries(modeBtns)) {
      el.className = 'agy-wr-chip' + (activeMode === m ? ' active' : '');
    }
    updateCensorStyleUI();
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

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('read failed'));
      reader.readAsDataURL(file);
    });
  }

  async function compressImageFileToDataUrl(file) {
    const rawUrl = await readFileAsDataUrl(file);
    if (file.type === 'image/gif' || rawUrl.length <= 24000) return rawUrl;
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxH = 128;
          const maxW = 512;
          let w = img.naturalWidth || img.width || 64;
          let h = img.naturalHeight || img.height || 64;
          const scale = Math.min(1, maxH / h, maxW / w);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const webp = canvas.toDataURL('image/webp', 0.88);
          if (webp && webp.startsWith('data:image/webp')) {
            resolve(webp);
            return;
          }
          resolve(canvas.toDataURL('image/png'));
        } catch {
          resolve(rawUrl);
        }
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    });
  }

  function renderCensorImagePreview() {
    if (!censorImagePreviewEl) return;
    clearEl(censorImagePreviewEl);
    const src = (currentCensorImageData || censorImageInputEl?.value || '').trim();
    if (!src) {
      const hint = document.createElement('span');
      hint.className = 'agy-wr-cand-empty';
      hint.textContent = '未选图片（将暂以黑条兜底），可上传本地图或贴图链';
      censorImagePreviewEl.appendChild(hint);
      return;
    }
    const label = document.createElement('span');
    label.className = 'agy-wr-cand-empty';
    label.textContent = '行高预览：';
    const img = document.createElement('img');
    img.className = 'agy-wr-img-thumb';
    img.src = src;
    img.alt = '打码图预览';
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'agy-wr-cand-clear';
    clearBtn.textContent = '清除图片';
    clearBtn.onclick = () => {
      currentCensorImageData = '';
      if (censorImageInputEl) censorImageInputEl.value = '';
      renderCensorImagePreview();
    };
    censorImagePreviewEl.appendChild(label);
    censorImagePreviewEl.appendChild(img);
    censorImagePreviewEl.appendChild(clearBtn);
  }

  function updateCensorStyleUI() {
    if (censorMaskRowEl) {
      censorMaskRowEl.style.display = activeCensorStyle === 'text' ? 'flex' : 'none';
    }
    if (censorImageWrapEl) {
      censorImageWrapEl.style.display = activeCensorStyle === 'image' ? 'flex' : 'none';
    }
    for (const [s, el] of Object.entries(censorStyleBtns)) {
      el.className = 'agy-wr-chip' + (activeCensorStyle === s ? ' active' : '');
    }
    for (const [m, el] of Object.entries(censorModeBtns)) {
      el.className = 'agy-wr-chip' + (activeCensorMode === m ? ' active' : '');
    }
    renderCensorImagePreview();
  }

  function setCensorFormExpanded(expanded) {
    censorFormExpanded = Boolean(expanded);
    if (censorFormEl) censorFormEl.style.display = censorFormExpanded ? 'flex' : 'none';
    if (openAddCensorBtnEl) openAddCensorBtnEl.textContent = censorFormExpanded ? '收起' : '+ 添加打码';
  }

  function resetCensorForm(collapse = true) {
    editingCensorId = null;
    activeCensorMode = 'text';
    activeCensorStyle = config.censor?.defaultStyle || 'bar';
    currentCensorImageData = '';
    if (censorTargetInputEl) censorTargetInputEl.value = '';
    if (censorMaskInputEl) censorMaskInputEl.value = '[已打码]';
    if (censorImageInputEl) censorImageInputEl.value = '';
    if (censorFormTitleEl) censorFormTitleEl.textContent = '添加打码词（角色/主角名等）';
    if (censorSaveBtnEl) censorSaveBtnEl.textContent = '加入打码';
    updateCensorStyleUI();
    if (collapse) setCensorFormExpanded(false);
    renderCensorList();
  }

  function loadCensorRuleIntoForm(rule) {
    if (!rule) return;
    activeTab = 'censor';
    updateTabsUI();
    editingCensorId = rule.id;
    activeCensorMode = rule.mode || 'text';
    activeCensorStyle = CENSOR_STYLE_LABELS[rule.style] ? rule.style : 'bar';
    currentCensorImageData = rule.imageData || '';
    if (censorTargetInputEl) censorTargetInputEl.value = rule.target || '';
    if (censorMaskInputEl) censorMaskInputEl.value = rule.maskText || '[已打码]';
    if (censorImageInputEl) {
      censorImageInputEl.value = currentCensorImageData.startsWith('data:') ? '' : currentCensorImageData;
    }
    if (censorFormTitleEl) censorFormTitleEl.textContent = `修改打码「${rule.target}」`;
    if (censorSaveBtnEl) censorSaveBtnEl.textContent = '保存修改';
    setCensorFormExpanded(true);
    updateCensorStyleUI();
    renderCensorList();
    if (censorViewEl) censorViewEl.scrollTop = 0;
    setTimeout(() => censorTargetInputEl?.focus(), 30);
  }

  function commitCensorForm() {
    const target = (censorTargetInputEl?.value || '').trim();
    if (!target) {
      showToast('请先输入要打码的词');
      censorTargetInputEl?.focus();
      return;
    }
    let mode = activeCensorMode;
    if (mode === 'text') {
      if (/^\/.+\/[gimsuy]*$/.test(target)) mode = 'regex';
      else if (target.includes('*') || /\{[^}]+\}/.test(target)) mode = 'simple';
    }
    const style = CENSOR_STYLE_LABELS[activeCensorStyle] ? activeCensorStyle : 'bar';
    const maskText = (censorMaskInputEl?.value || '').trim() || '[已打码]';
    const inputImgUrl = (censorImageInputEl?.value || '').trim();
    const imageData = style === 'image' ? (inputImgUrl || currentCensorImageData || '') : (currentCensorImageData || '');

    config.censor.defaultStyle = style;

    if (editingCensorId) {
      const rule = config.censor.rules.find((r) => r.id === editingCensorId);
      if (rule) {
        rule.target = target;
        rule.mode = mode;
        rule.style = style;
        rule.maskText = maskText;
        rule.imageData = imageData;
        rule.enabled = true;
        config.censor.rules = config.censor.rules.filter(
          (r) => r.id === rule.id || !(r.target === target && r.mode === mode)
        );
      }
      applyConfig(config, true);
      showToast(`已保存打码「${target}」`);
      resetCensorForm(true);
      return;
    }

    const same = config.censor.rules.find((r) => r.target === target && r.mode === mode);
    if (same) {
      same.style = style;
      same.maskText = maskText;
      same.imageData = imageData;
      same.enabled = true;
    } else {
      config.censor.rules.unshift(normalizeCensorRule({ target, mode, style, maskText, imageData, enabled: true }));
    }
    applyConfig(config, true);
    showToast(`已加入打码「${target}」`);
    resetCensorForm(true);
  }

  function renderCensorList() {
    if (!censorListEl) return;
    const q = censorSearchQuery.trim().toLowerCase();
    const rules = (config.censor?.rules || []).filter((r) => {
      if (!q) return true;
      return r.target.toLowerCase().includes(q) || (r.maskText || '').toLowerCase().includes(q);
    });

    clearEl(censorListEl);
    if (rules.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'agy-wr-empty';
      empty.textContent = q ? '没有匹配的打码词' : '还没有打码词，点右上角「+ 添加打码」添加角色/主角名';
      censorListEl.appendChild(empty);
      return;
    }

    for (const rule of rules) {
      const row = document.createElement('div');
      row.className = 'agy-wr-item' + (rule.enabled === false ? ' disabled' : '') + (editingCensorId === rule.id ? ' editing' : '');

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
      body.title = '点击修改这条打码规则';
      body.onclick = () => loadCensorRuleIntoForm(rule);

      const line = document.createElement('div');
      line.className = 'agy-wr-rule-line';

      const fromBadge = document.createElement('span');
      fromBadge.className = 'agy-wr-word-from';
      fromBadge.textContent = rule.target;

      const arrow = document.createElement('span');
      arrow.className = 'agy-wr-arrow';
      arrow.textContent = '→';

      line.appendChild(fromBadge);
      line.appendChild(arrow);

      if (rule.style === 'image' && rule.imageData) {
        const thumb = document.createElement('img');
        thumb.className = 'agy-wr-img-thumb';
        thumb.src = rule.imageData;
        thumb.alt = '打码图';
        line.appendChild(thumb);
      } else if (rule.style === 'text') {
        const txtBadge = document.createElement('span');
        txtBadge.className = 'agy-wr-word-to';
        txtBadge.textContent = rule.maskText || '[已打码]';
        line.appendChild(txtBadge);
      } else {
        const styleBadge = document.createElement('span');
        styleBadge.className = 'agy-wr-word-del';
        styleBadge.textContent = `${CENSOR_STYLE_LABELS[rule.style] || '黑条'}遮挡`;
        line.appendChild(styleBadge);
      }

      body.appendChild(line);

      const actions = document.createElement('div');
      actions.className = 'agy-wr-item-actions';

      const tag = document.createElement('span');
      tag.className = 'agy-wr-tag';
      tag.textContent = CENSOR_STYLE_LABELS[rule.style] || '黑条';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'agy-wr-mini-btn';
      editBtn.textContent = '改';
      editBtn.onclick = (e) => {
        e.stopPropagation();
        loadCensorRuleIntoForm(rule);
      };

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'agy-wr-del';
      del.textContent = '×';
      del.onclick = (e) => {
        e.stopPropagation();
        if (editingCensorId === rule.id) resetCensorForm(true);
        config.censor.rules = config.censor.rules.filter((x) => x.id !== rule.id);
        applyConfig(config, true);
        showToast(`已删除打码「${rule.target}」`);
      };

      actions.appendChild(tag);
      actions.appendChild(editBtn);
      actions.appendChild(del);

      row.appendChild(toggle);
      row.appendChild(body);
      row.appendChild(actions);
      censorListEl.appendChild(row);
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
      .agy-wr-dock {
        display: none;
        align-items: center;
        gap: 6px;
      }
      .agy-wr-pill, .agy-wr-censor-pill {
        display: inline-flex;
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
      .agy-wr-censor-pill.on {
        font-weight: 600;
        background: color-mix(in srgb, #eab308 32%, var(--cream-panel-bg, var(--cream-popover, rgba(250, 248, 240, 0.96))));
      }
      .agy-wr-img-preview {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .agy-wr-img-thumb {
        display: inline-block;
        height: 20px;
        width: auto;
        max-width: 88px;
        border-radius: 4px;
        object-fit: contain;
        vertical-align: middle;
        background: color-mix(in srgb, currentColor 6%, transparent);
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
    btnCensorHead = document.createElement('button');
    btnCensorHead.type = 'button';
    btnCensorHead.onclick = () => toggleCensorQuick();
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
    headActions.appendChild(btnCensorHead);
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
    tabCensorBtn = document.createElement('button');
    tabCensorBtn.type = 'button';
    tabCensorBtn.onclick = () => {
      activeTab = 'censor';
      updateTabsUI();
      renderCensorList();
      updateCensorStyleUI();
    };
    tabHitsBtn = document.createElement('button');
    tabHitsBtn.type = 'button';
    tabHitsBtn.onclick = () => {
      activeTab = 'hits';
      updateTabsUI();
      renderHitsList();
    };
    tabs.appendChild(tabRulesBtn);
    tabs.appendChild(tabCensorBtn);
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

    // ---- View 2: Censor Mode ----
    censorViewEl = document.createElement('div');
    censorViewEl.className = 'agy-wr-view';
    censorViewEl.style.display = 'none';

    const censorToolbar = document.createElement('div');
    censorToolbar.className = 'agy-wr-toolbar';

    const censorSearchInput = document.createElement('input');
    censorSearchInput.className = 'agy-wr-search';
    censorSearchInput.placeholder = '搜索打码词（点词条可修改）...';
    stopKeyBubble(censorSearchInput);
    censorSearchInput.addEventListener('input', () => {
      censorSearchQuery = censorSearchInput.value;
      renderCensorList();
    });

    openAddCensorBtnEl = document.createElement('button');
    openAddCensorBtnEl.type = 'button';
    openAddCensorBtnEl.className = 'agy-wr-primary-btn';
    openAddCensorBtnEl.style.flexShrink = '0';
    openAddCensorBtnEl.textContent = '+ 添加打码';
    openAddCensorBtnEl.onclick = () => {
      if (censorFormExpanded) {
        resetCensorForm(true);
      } else {
        resetCensorForm(false);
        setCensorFormExpanded(true);
        setTimeout(() => censorTargetInputEl?.focus(), 30);
      }
    };

    censorToolbar.appendChild(censorSearchInput);
    censorToolbar.appendChild(openAddCensorBtnEl);

    censorFormEl = document.createElement('div');
    censorFormEl.className = 'agy-wr-form';

    const censorFormHead = document.createElement('div');
    censorFormHead.className = 'agy-wr-form-head';
    censorFormTitleEl = document.createElement('span');
    censorFormTitleEl.className = 'agy-wr-form-title';
    censorFormTitleEl.textContent = '添加打码词（角色/主角名等）';
    censorFormHead.appendChild(censorFormTitleEl);

    censorTargetInputEl = document.createElement('input');
    censorTargetInputEl.className = 'agy-wr-input';
    censorTargetInputEl.placeholder = '要打码的角色名 / 主角名 / 敏感词';
    stopKeyBubble(censorTargetInputEl);
    censorTargetInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        commitCensorForm();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        resetCensorForm(true);
      }
    });

    const styleChips = document.createElement('div');
    styleChips.className = 'agy-wr-chips';
    for (const [s, label] of Object.entries(CENSOR_STYLE_LABELS)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = () => {
        activeCensorStyle = s;
        updateCensorStyleUI();
      };
      censorStyleBtns[s] = b;
      styleChips.appendChild(b);
    }

    censorMaskRowEl = document.createElement('div');
    censorMaskRowEl.className = 'agy-wr-field-row';
    censorMaskInputEl = document.createElement('input');
    censorMaskInputEl.className = 'agy-wr-input';
    censorMaskInputEl.value = '[已打码]';
    censorMaskInputEl.placeholder = '替代文字（如 [主角] / 某人）';
    stopKeyBubble(censorMaskInputEl);
    censorMaskInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        commitCensorForm();
      }
    });
    censorMaskRowEl.appendChild(censorMaskInputEl);

    censorImageWrapEl = document.createElement('div');
    censorImageWrapEl.style.display = 'none';
    censorImageWrapEl.style.flexDirection = 'column';
    censorImageWrapEl.style.gap = '5px';

    const imgRow = document.createElement('div');
    imgRow.className = 'agy-wr-field-row';
    const uploadImgBtn = document.createElement('button');
    uploadImgBtn.type = 'button';
    uploadImgBtn.className = 'agy-wr-sub-btn';
    uploadImgBtn.textContent = '选本地图';
    uploadImgBtn.onclick = () => {
      const fi = document.createElement('input');
      fi.type = 'file';
      fi.accept = 'image/*';
      fi.onchange = async () => {
        const f = fi.files?.[0];
        if (!f) return;
        try {
          currentCensorImageData = await compressImageFileToDataUrl(f);
          if (censorImageInputEl) censorImageInputEl.value = '';
          renderCensorImagePreview();
          showToast('已载入打码图片');
        } catch {
          showToast('读取图片失败');
        }
      };
      fi.click();
    };
    censorImageInputEl = document.createElement('input');
    censorImageInputEl.className = 'agy-wr-input';
    censorImageInputEl.placeholder = '或粘贴图片链接（按行高自动缩放）';
    stopKeyBubble(censorImageInputEl);
    censorImageInputEl.addEventListener('input', () => {
      if (censorImageInputEl.value.trim()) currentCensorImageData = '';
      renderCensorImagePreview();
    });
    censorImageInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        commitCensorForm();
      }
    });
    imgRow.appendChild(uploadImgBtn);
    imgRow.appendChild(censorImageInputEl);

    censorImagePreviewEl = document.createElement('div');
    censorImagePreviewEl.className = 'agy-wr-img-preview';

    censorImageWrapEl.appendChild(imgRow);
    censorImageWrapEl.appendChild(censorImagePreviewEl);

    const censorFormFoot = document.createElement('div');
    censorFormFoot.className = 'agy-wr-form-foot';
    const censorModeChips = document.createElement('div');
    censorModeChips.className = 'agy-wr-chips';
    for (const [m, label] of [['text', '普通'], ['simple', '通配'], ['regex', '正则']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = () => {
        activeCensorMode = m;
        updateCensorStyleUI();
      };
      censorModeBtns[m] = b;
      censorModeChips.appendChild(b);
    }

    const censorSubmitGroup = document.createElement('div');
    censorSubmitGroup.className = 'agy-wr-chips';
    censorCancelBtnEl = document.createElement('button');
    censorCancelBtnEl.type = 'button';
    censorCancelBtnEl.className = 'agy-wr-chip';
    censorCancelBtnEl.textContent = '取消';
    censorCancelBtnEl.onclick = () => resetCensorForm(true);

    censorSaveBtnEl = document.createElement('button');
    censorSaveBtnEl.type = 'button';
    censorSaveBtnEl.className = 'agy-wr-primary-btn';
    censorSaveBtnEl.textContent = '加入打码';
    censorSaveBtnEl.onclick = commitCensorForm;

    censorSubmitGroup.appendChild(censorCancelBtnEl);
    censorSubmitGroup.appendChild(censorSaveBtnEl);
    censorFormFoot.appendChild(censorModeChips);
    censorFormFoot.appendChild(censorSubmitGroup);

    censorFormEl.appendChild(censorFormHead);
    censorFormEl.appendChild(censorTargetInputEl);
    censorFormEl.appendChild(styleChips);
    censorFormEl.appendChild(censorMaskRowEl);
    censorFormEl.appendChild(censorImageWrapEl);
    censorFormEl.appendChild(censorFormFoot);

    censorListEl = document.createElement('div');
    censorListEl.className = 'agy-wr-list';

    censorViewEl.appendChild(censorToolbar);
    censorViewEl.appendChild(censorFormEl);
    censorViewEl.appendChild(censorListEl);

    // ---- View 3: Live Hits ----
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
          let addedCensor = 0;
          if (parsed?.censor && Array.isArray(parsed.censor.rules)) {
            for (const cr of parsed.censor.rules) {
              const nr = normalizeCensorRule(cr);
              if (nr.target && !config.censor.rules.some((x) => x.target === nr.target && x.mode === nr.mode)) {
                config.censor.rules.push(nr);
                addedCensor += 1;
              }
            }
          }
          applyConfig(config, true);
          showToast(addedCensor > 0 ? `导入新增 ${added} 词 + ${addedCensor} 打码` : `导入新增 ${added} 条`);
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
    panelEl.appendChild(censorViewEl);
    panelEl.appendChild(hitsViewEl);
    panelEl.appendChild(foot);

    dockEl = document.createElement('div');
    dockEl.className = 'agy-wr-dock';

    quickCensorPillEl = document.createElement('button');
    quickCensorPillEl.type = 'button';
    quickCensorPillEl.className = 'agy-wr-censor-pill';
    quickCensorDotEl = document.createElement('span');
    quickCensorDotEl.className = 'agy-wr-dot off';
    quickCensorDotEl.style.display = 'none';
    quickCensorTextEl = document.createElement('span');
    quickCensorPillEl.appendChild(quickCensorDotEl);
    quickCensorPillEl.appendChild(quickCensorTextEl);
    quickCensorPillEl.onclick = () => {
      if (dockEl._justDragged) return;
      toggleCensorQuick();
    };
    quickCensorPillEl.oncontextmenu = (e) => {
      e.preventDefault();
      activeTab = 'censor';
      setPanelOpen(true);
    };

    pillEl = document.createElement('button');
    pillEl.type = 'button';
    pillEl.className = 'agy-wr-pill';
    dotEl = document.createElement('span');
    dotEl.className = 'agy-wr-dot';
    pillTextEl = document.createElement('span');
    pillEl.appendChild(dotEl);
    pillEl.appendChild(pillTextEl);
    pillEl.onclick = () => {
      if (dockEl._justDragged) return;
      setPanelOpen(!panelOpen);
    };

    dockEl.appendChild(quickCensorPillEl);
    dockEl.appendChild(pillEl);

    shadowRoot.appendChild(panelEl);
    shadowRoot.appendChild(dockEl);
    document.body.appendChild(hostEl);

    makePillDraggable(hostEl, dockEl);
    renderReplPreview();
    updateToggles();
    updateTabsUI();
    renderRulesList();
    renderCensorList();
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
      if (nextActive) registerToQrDock(true);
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

    registerToQrDock(true);
    queryQrDockStatus();
    syncFabVisibility();
    [500, 1400, 3000, 6000].forEach((ms) => setTimeout(() => {
      registerToQrDock(true);
      queryQrDockStatus();
      syncFabVisibility();
    }, ms));
    setInterval(() => {
      syncFabVisibility();
      if (!qrDockActive) {
        registerToQrDock(true);
        queryQrDockStatus();
      }
    }, 6000);

    try {
      if (typeof GM_registerMenuCommand === 'function') {
        GM_registerMenuCommand('打开/关闭 正文净词表', () => setPanelOpen(!panelOpen));
        GM_registerMenuCommand('一键切换 截图打码模式', () => toggleCensorQuick());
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

  const OBS_IGNORE_SEL = `#${HOST_ID}, #agy-cream-qr-dock, #agy-cream-switcher-host, #story-platform-capsule-host, #agy-hb-shadow-host, #agy-ac-shadow-host`;
  const observer = new MutationObserver((mutations) => {
    if (mutatingSelf) return;
    for (const m of mutations) {
      const target = m.target && m.target.nodeType === 1 ? m.target : m.target?.parentElement;
      if (target && target.closest?.(OBS_IGNORE_SEL)) continue;
      scheduleScan();
      break;
    }
  });
  const obsRoot = document.body || document.documentElement;
  if (obsRoot) {
    observer.observe(obsRoot, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  // SPA 路由切换与低频兜底重扫（适配单层页面切对话后异步渲染）
  const scheduleRouteRescan = () => {
    [120, 500, 1400].forEach((ms) => setTimeout(scheduleScan, ms));
  };
  try {
    const hist = PAGE_WIN.history;
    if (hist && !hist.__agyWrHooked) {
      hist.__agyWrHooked = true;
      ['pushState', 'replaceState'].forEach((fn) => {
        const orig = hist[fn];
        if (typeof orig === 'function') {
          hist[fn] = function (...args) {
            const ret = orig.apply(this, args);
            scheduleRouteRescan();
            return ret;
          };
        }
      });
    }
  } catch {}
  window.addEventListener('popstate', scheduleRouteRescan);
  setInterval(() => {
    if (!document.hidden && !mutatingSelf) scheduleScan();
  }, 2500);
})();
