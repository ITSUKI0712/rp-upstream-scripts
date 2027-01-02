// ==UserScript==
// @name         Oat Cream Reader (燕麦鼠尾草阅读样式)
// @namespace    https://gist.github.com/Anyno001/57d299c690dca93dd410b5dc75b1fe60
// @version      0.9.9.13
// @description  暮雨花窗 / 朝雾花窗 / 燕麦鼠尾草 / 雾夜冷灰 / 少女乌托邦 / 纸书黄页 / 暖暖奶茶 / 烛火酒馆 / 小浣熊 / 西柚气泡 / 黑粉回响 / 草莓奶龙 / 山间晚雾 / 小林一茶十四套主题，支持花窗对称圆角雾玻璃阅读舱与上下柔和渐隐、对称全圆角导航列表、横竖屏高清底图缓存、暮雨/夜雨天色、窗景微动与自由透明度调节，兼容 IGS 短信气泡皮肤、酒馆 QR 风输入框统一工具栏、实体纸书排版、全页字体切换、字号全局/仅对话切换、弹窗底色保护、台词高亮与 MCP 跑团面板联动
// @author       Custom Cream UI
// @updateURL    https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/oat-cream.user.js
// @downloadURL  https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/oat-cream.user.js
// @match        https://antigravity.google/*
// @match        https://*.antigravity.google/*
// @match        https://antigravity.google.com/*
// @match        https://*.antigravity.google.com/*
// @match        https://antigravity.static.usercontent.goog/*
// @match        https://*.antigravity.static.usercontent.goog/*
// @match        https://*.scf.usercontent.goog/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      youshop.mutoyo.top
// @connect      raw.githubusercontent.com
// @run-at       document-start
// ==/UserScript==

(function () {
  'use strict';

  const IS_TOP = window.top === window.self;
  const IS_MCP_APP_FRAME = /\.scf\.usercontent\.goog$/i.test(location.host || '');
  const SCRIPT_VERSION = '0.9.9.13';
  const QR_DOCK_ID = 'agy-cream-qr-dock';
  const FRAME_ID = IS_TOP ? 'top' : `sub_${Math.random().toString(36).slice(2, 7)}`;
  const PAGE_WIN = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;
  const HAS_UNSAFE_WIN = typeof unsafeWindow !== 'undefined' && unsafeWindow !== window;
  const STORAGE_KEY = 'agy_cream_sage_prefs_v4';
  const DIAG_REQ_KEY = 'agy_cream_diag_req_v1';
  const DIAG_BUS_KEY = 'agy_cream_diag_bus_v1';
  const BG_IMAGE_KEY = 'agy_cream_custom_bg_v1';
  const HEADER_IMAGE_KEY = 'agy_cream_custom_header_v1';
  const PAPERBOOK_BG_KEY = 'agy_cream_paperbook_bg_v1';
  const PAPERBOOK_BG_URL = 'https://youshop.mutoyo.top/autoupload/mbc8m/20261129/ncIe/1086X1930/retouch_2026112918593093.jpg';
  const FLOWER_BG_CACHE_PREFIX = 'agy_cream_flower_bg_v1_';
  const FLOWER_ASSETS = {
    duskRain: {
      desktop: 'https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/assets/dusk-rain-desktop.jpg',
      mobile: 'https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/assets/dusk-rain-mobile.jpg'
    },
    morningMist: {
      desktop: 'https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/assets/morning-mist-desktop.jpg',
      mobile: 'https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/assets/morning-mist-mobile.jpg'
    }
  };
  const FLOWER_DEFAULTS = {
    duskRain: {
      bgSource: 'builtin',
      skyTone: 'dusk',
      cardOpacity: 0.62,
      sidebarOpacity: 0.25,
      composerOpacity: 0.30,
      glassBlur: 14,
      fxEnabled: true
    },
    morningMist: {
      bgSource: 'builtin',
      cardOpacity: 0.72,
      sidebarOpacity: 0.25,
      composerOpacity: 0.30,
      glassBlur: 14,
      fxEnabled: true
    }
  };
  const STYLE_ID = 'agy-cream-sage-style';
  const FONT_LINK_ID = 'agy-cream-custom-font-link';
  const UI_HOST_ID = 'agy-cream-switcher-host';
  const BG_LAYER_ID = 'agy-cream-bg-layer';
  const FLOWER_FX_ID = 'agy-cream-flower-fx';
  const SYSTEM_FONT_STACK = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Segoe UI", system-ui, -apple-system, sans-serif';
  const FONT_PRESETS = {
    chillround: {
      name: '寒蝉全圆体',
      url: 'https://fontsapi.zeoseven.com/3/main/result.css',
      family: '寒蝉全圆体'
    }
  };

  // =========================================================
  // 主题色板仓库（十四套主题，花窗双主题置顶）
  // =========================================================
  const THEMES = {
    duskRain: {
      id: 'duskRain',
      name: '暮雨花窗',
      iconType: 'duskRain',
      mode: 'dark',
      skinStyle: 'flower-window',
      swatch: '#1C2432',
      dot: '#A8C2E0',
      canvas: '#18202C',
      canvasRgb: '24, 32, 44',
      sidebar: '#131A24',
      sidebarRgb: '19, 26, 36',
      popover: '#222D3D',
      preBg: '#1B2533',
      oat: '#202B3B',
      oatDeep: '#29364A',
      inputMatte: 'rgba(31, 42, 58, 0.80)',
      inputMatteFocus: 'rgba(38, 51, 70, 0.92)',
      codeBg: 'rgba(166, 194, 226, 0.14)',
      text: '#DCE6F2',
      strong: '#F2F6FC',
      textSub: '#AEBFD6',
      textMuted: '#94AAC4',
      accent: '#9EC0E6',
      accentText: '#131A24',
      accentSoft: 'rgba(158, 192, 230, 0.19)',
      sidebarSec: 'rgba(158, 192, 230, 0.11)',
      sidebarMuted: 'rgba(158, 192, 230, 0.065)',
      hairline: 'rgba(158, 192, 230, 0.12)',
      hairlineStrong: 'rgba(158, 192, 230, 0.24)',
      scrim: 'rgba(6, 10, 18, 0.56)',
      grainOpacity: '0.020',
      panelBg: 'rgba(28, 37, 50, 0.94)',
      panelShadow: '0 14px 34px rgba(4, 8, 16, 0.48)',
      dialogue: '#B5D1F0',
      dialogueQuote: 'rgba(181, 209, 240, 0.60)',
      dialogueAlt: '#E6C2CD',
      dialogueAltQuote: 'rgba(230, 194, 205, 0.56)',
      stripes: false,
      lace: false,
      trpgDecor: ''
    },
    morningMist: {
      id: 'morningMist',
      name: '朝雾花窗',
      iconType: 'morningMist',
      mode: 'light',
      skinStyle: 'flower-window',
      swatch: '#EDF2F7',
      dot: '#6B89AA',
      canvas: '#F4F7FA',
      canvasRgb: '244, 247, 250',
      sidebar: '#E9EFF5',
      sidebarRgb: '233, 239, 245',
      popover: '#FAFCFE',
      preBg: '#EBF0F6',
      oat: '#E7EEF5',
      oatDeep: '#DCE6F0',
      inputMatte: 'rgba(236, 242, 248, 0.80)',
      inputMatteFocus: 'rgba(250, 252, 255, 0.94)',
      codeBg: 'rgba(93, 121, 152, 0.105)',
      text: '#334152',
      strong: '#1F2B3A',
      textSub: '#6E7F93',
      textMuted: '#98A8B9',
      accent: '#6B89AA',
      accentText: '#FFFFFF',
      accentSoft: 'rgba(107, 137, 170, 0.17)',
      sidebarSec: 'rgba(107, 137, 170, 0.10)',
      sidebarMuted: 'rgba(107, 137, 170, 0.06)',
      hairline: 'rgba(107, 137, 170, 0.14)',
      hairlineStrong: 'rgba(107, 137, 170, 0.26)',
      scrim: 'rgba(31, 43, 58, 0.24)',
      grainOpacity: '0.017',
      panelBg: 'rgba(248, 251, 254, 0.94)',
      panelShadow: '0 12px 30px rgba(45, 64, 88, 0.11)',
      dialogue: '#4D7298',
      dialogueQuote: 'rgba(77, 114, 152, 0.56)',
      dialogueAlt: '#7C7294',
      dialogueAltQuote: 'rgba(124, 114, 148, 0.54)',
      stripes: false,
      lace: false,
      trpgDecor: ''
    },
    sage: {
      id: 'sage',
      name: '燕麦鼠尾草',
      iconType: 'leaf',
      mode: 'light',
      swatch: '#FAF6EE',
      dot: '#768D71',
      canvas: '#FAF6EE',
      canvasRgb: '250, 246, 238',
      sidebar: '#F4EFE4',
      popover: '#FDFBF6',
      preBg: '#F3ECE0',
      oat: '#EFE8D8',
      oatDeep: '#E8DFCE',
      inputMatte: 'rgba(231, 222, 204, 0.56)',
      inputMatteFocus: 'rgba(231, 222, 204, 0.80)',
      codeBg: 'rgba(145, 130, 108, 0.11)',
      text: '#3E3731',
      strong: '#2E2823',
      textSub: '#8F8274',
      textMuted: '#B0A495',
      accent: '#768D71',
      accentText: '#FFFFFF',
      accentSoft: 'rgba(118, 141, 113, 0.16)',
      sidebarSec: 'rgba(138, 122, 102, 0.10)',
      sidebarMuted: 'rgba(138, 122, 102, 0.055)',
      hairline: 'rgba(138, 122, 102, 0.14)',
      hairlineStrong: 'rgba(138, 122, 102, 0.23)',
      scrim: 'rgba(62, 55, 49, 0.22)',
      grainOpacity: '0.024',
      panelBg: 'rgba(253, 251, 246, 0.94)',
      panelShadow: '0 8px 26px rgba(76, 62, 44, 0.12)',
      dialogue: '#A14B33',
      dialogueQuote: 'rgba(161, 75, 51, 0.62)',
      dialogueAlt: '#735382',
      dialogueAltQuote: 'rgba(115, 83, 130, 0.58)',
      stripes: false,
      lace: false,
      trpgDecor: ''
    },
    night: {
      id: 'night',
      name: '雾夜冷灰',
      iconType: 'moon',
      mode: 'dark',
      swatch: '#16181C',
      dot: '#88A3B0',
      canvas: '#16181C',
      canvasRgb: '22, 24, 28',
      sidebar: '#121418',
      popover: '#1E2126',
      preBg: '#1B1E23',
      oat: '#21252B',
      oatDeep: '#2A2F37',
      inputMatte: 'rgba(36, 40, 48, 0.78)',
      inputMatteFocus: 'rgba(43, 48, 57, 0.92)',
      codeBg: 'rgba(216, 224, 236, 0.085)',
      text: '#D8DEE8',
      strong: '#ECF0F6',
      textSub: '#8E97A6',
      textMuted: '#667080',
      accent: '#88A3B0',
      accentText: '#121519',
      accentSoft: 'rgba(136, 163, 176, 0.16)',
      sidebarSec: 'rgba(216, 224, 236, 0.08)',
      sidebarMuted: 'rgba(216, 224, 236, 0.045)',
      hairline: 'rgba(216, 224, 236, 0.09)',
      hairlineStrong: 'rgba(216, 224, 236, 0.17)',
      scrim: 'rgba(6, 8, 12, 0.52)',
      grainOpacity: '0.025',
      panelBg: 'rgba(28, 31, 37, 0.94)',
      panelShadow: '0 10px 28px rgba(0, 0, 0, 0.42)',
      dialogue: '#E5BA90',
      dialogueQuote: 'rgba(229, 186, 144, 0.60)',
      dialogueAlt: '#C6A8DE',
      dialogueAltQuote: 'rgba(198, 168, 222, 0.58)',
      stripes: false,
      lace: false,
      trpgDecor: ''
    },
    utopia: {
      id: 'utopia',
      name: '少女乌托邦',
      iconType: 'sparkle',
      mode: 'light',
      swatch: '#F6F7FC',
      dot: '#84A9DC',
      canvas: '#FAF9F6',
      canvasRgb: '250, 249, 246',
      sidebar: '#F3F5FB',
      popover: '#FFFDFB',
      preBg: '#F1F4FA',
      oat: '#EDF2FA',
      oatDeep: '#E2EBF8',
      inputMatte: 'rgba(241, 245, 252, 0.78)',
      inputMatteFocus: 'rgba(246, 249, 255, 0.92)',
      codeBg: 'rgba(132, 169, 220, 0.13)',
      text: '#3C4354',
      strong: '#2A3142',
      textSub: '#7F8AA1',
      textMuted: '#A7B0C2',
      accent: '#7FA5DB',
      accentText: '#FFFFFF',
      accentSoft: 'rgba(127, 165, 219, 0.18)',
      sidebarSec: 'rgba(127, 165, 219, 0.12)',
      sidebarMuted: 'rgba(127, 165, 219, 0.065)',
      hairline: 'rgba(127, 165, 219, 0.18)',
      hairlineStrong: 'rgba(127, 165, 219, 0.30)',
      scrim: 'rgba(54, 62, 82, 0.22)',
      grainOpacity: '0.016',
      panelBg: 'rgba(255, 253, 251, 0.95)',
      panelShadow: '0 8px 26px rgba(96, 120, 162, 0.14)',
      dialogue: '#B25B78',
      dialogueQuote: 'rgba(178, 91, 120, 0.60)',
      dialogueAlt: '#6B659E',
      dialogueAltQuote: 'rgba(107, 101, 158, 0.58)',
      stripes: true,
      lace: true,
      trpgDecor: ''
    },
    paperbook: {
      id: 'paperbook',
      name: '纸书黄页',
      iconType: 'book',
      mode: 'light',
      swatch: '#EFE6D5',
      dot: '#275292',
      canvas: '#EFE6D5',
      canvasRgb: '239, 225, 198',
      sidebar: '#E8DCC6',
      popover: '#F5EDE0',
      preBg: 'rgba(74, 58, 42, 0.055)',
      oat: '#E8DEC9',
      oatDeep: '#DFD2B8',
      inputMatte: 'rgba(239, 225, 198, 0.72)',
      inputMatteFocus: 'rgba(248, 240, 224, 0.90)',
      codeBg: 'rgba(74, 58, 42, 0.09)',
      text: '#2C2927',
      strong: '#1A1816',
      textSub: '#7A6855',
      textMuted: '#968E86',
      accent: '#6B5642',
      accentText: '#FAF5EB',
      accentSoft: 'rgba(74, 58, 42, 0.12)',
      sidebarSec: 'rgba(74, 58, 42, 0.095)',
      sidebarMuted: 'rgba(74, 58, 42, 0.045)',
      hairline: 'rgba(74, 58, 42, 0.18)',
      hairlineStrong: 'rgba(74, 58, 42, 0.36)',
      scrim: 'rgba(54, 43, 32, 0.24)',
      grainOpacity: '0.022',
      panelBg: 'rgba(245, 237, 224, 0.96)',
      panelShadow: '0 6px 24px rgba(54, 43, 32, 0.14)',
      dialogue: '#275292',
      dialogueQuote: 'rgba(39, 82, 146, 0.62)',
      dialogueAlt: '#736478',
      dialogueAltQuote: 'rgba(115, 100, 120, 0.58)',
      stripes: false,
      lace: false,
      trpgDecor: 'paperbook'
    },
    milktea: {
      id: 'milktea',
      name: '暖暖奶茶',
      iconType: 'cup',
      mode: 'light',
      swatch: '#FEF4F3',
      dot: '#D46464',
      canvas: '#FEF4F3',
      canvasRgb: '254, 244, 243',
      sidebar: '#FDECEC',
      popover: '#FFF9F8',
      preBg: '#F9E6E5',
      oat: '#F8E3E2',
      oatDeep: '#F2D6D5',
      inputMatte: 'rgba(251, 232, 231, 0.80)',
      inputMatteFocus: 'rgba(255, 248, 248, 0.94)',
      codeBg: 'rgba(212, 100, 100, 0.11)',
      text: '#481F22',
      strong: '#331517',
      textSub: '#8A5C5F',
      textMuted: '#B58688',
      accent: '#D46464',
      accentText: '#FFFFFF',
      accentSoft: 'rgba(212, 100, 100, 0.15)',
      sidebarSec: 'rgba(138, 92, 95, 0.10)',
      sidebarMuted: 'rgba(138, 92, 95, 0.065)',
      hairline: 'rgba(138, 92, 95, 0.13)',
      hairlineStrong: 'rgba(212, 100, 100, 0.28)',
      scrim: 'rgba(72, 31, 34, 0.22)',
      grainOpacity: '0.018',
      panelBg: 'rgba(255, 249, 248, 0.96)',
      panelShadow: '0 10px 26px rgba(120, 56, 58, 0.12)',
      dialogue: '#C45357',
      dialogueQuote: 'rgba(196, 83, 87, 0.58)',
      dialogueAlt: '#986472',
      dialogueAltQuote: 'rgba(152, 100, 114, 0.54)',
      ambient: 'radial-gradient(ellipse 90% 150px at 50% 0%, rgba(221, 127, 127, 0.10), rgba(254, 244, 243, 0) 76%)',
      stripes: false,
      lace: false,
      trpgDecor: ''
    },
    tavern: {
      id: 'tavern',
      name: '烛火酒馆',
      iconType: 'flame',
      mode: 'dark',
      swatch: '#1A1714',
      dot: '#C99552',
      canvas: '#1A1714',
      canvasRgb: '26, 23, 20',
      sidebar: '#14110F',
      popover: '#24201B',
      preBg: '#201C18',
      oat: '#27221D',
      oatDeep: '#312B24',
      inputMatte: 'rgba(42, 36, 30, 0.80)',
      inputMatteFocus: 'rgba(52, 44, 36, 0.92)',
      codeBg: 'rgba(218, 192, 152, 0.10)',
      text: '#E3DACB',
      strong: '#F5EDE0',
      textSub: '#9E907E',
      textMuted: '#736757',
      accent: '#C99552',
      accentText: '#1A1612',
      accentSoft: 'rgba(201, 149, 82, 0.17)',
      sidebarSec: 'rgba(218, 192, 152, 0.085)',
      sidebarMuted: 'rgba(218, 192, 152, 0.048)',
      hairline: 'rgba(218, 192, 152, 0.11)',
      hairlineStrong: 'rgba(218, 192, 152, 0.21)',
      scrim: 'rgba(8, 6, 4, 0.58)',
      grainOpacity: '0.028',
      panelBg: 'rgba(34, 30, 25, 0.95)',
      panelShadow: '0 10px 30px rgba(0, 0, 0, 0.48)',
      dialogue: '#E8B57A',
      dialogueQuote: 'rgba(232, 181, 122, 0.60)',
      dialogueAlt: '#C9A4DE',
      dialogueAltQuote: 'rgba(201, 164, 222, 0.58)',
      stripes: false,
      lace: false,
      trpgDecor: 'tavern'
    },
    raccoon: {
      id: 'raccoon',
      name: '小浣熊',
      iconType: 'raccoon',
      mode: 'light',
      swatch: '#E5E7EC',
      dot: '#7B5EA7',
      canvas: '#F3F4F6',
      canvasRgb: '243, 244, 246',
      sidebar: '#E8EAEE',
      popover: '#FAFAFB',
      preBg: '#E6E8ED',
      oat: '#E1E4EA',
      oatDeep: '#DCE0E6',
      inputMatte: 'rgba(227, 230, 236, 0.72)',
      inputMatteFocus: 'rgba(237, 239, 244, 0.92)',
      codeBg: 'rgba(123, 94, 167, 0.09)',
      text: '#2B2F36',
      strong: '#171A1F',
      textSub: '#6B7280',
      textMuted: '#9CA3AF',
      accent: '#2D3138',
      accentText: '#F8FAFC',
      accentSoft: 'rgba(123, 94, 167, 0.14)',
      sidebarSec: 'rgba(45, 49, 56, 0.065)',
      sidebarMuted: 'rgba(45, 49, 56, 0.035)',
      hairline: 'rgba(45, 49, 56, 0.05)',
      hairlineStrong: 'rgba(123, 94, 167, 0.16)',
      scrim: 'rgba(23, 26, 31, 0.24)',
      grainOpacity: '0.022',
      panelBg: 'rgba(250, 250, 251, 0.96)',
      panelShadow: '0 10px 28px rgba(23, 26, 31, 0.12)',
      dialogue: '#7B5EA7',
      dialogueQuote: 'rgba(123, 94, 167, 0.58)',
      dialogueAlt: '#388777',
      dialogueAltQuote: 'rgba(56, 135, 119, 0.56)',
      stripes: false,
      lace: 'raccoon',
      trpgDecor: ''
    },
    grapefruit: {
      id: 'grapefruit',
      name: '西柚气泡',
      iconType: 'citrus',
      mode: 'light',
      swatch: '#F3FAFD',
      dot: '#F45D3A',
      canvas: '#FAFDFE',
      canvasRgb: '250, 253, 254',
      sidebar: '#F1F7FA',
      popover: '#FCFEFF',
      preBg: '#EDF4F8',
      oat: '#FFF0E6',
      oatDeep: '#FFE2D0',
      inputMatte: 'rgba(235, 245, 250, 0.76)',
      inputMatteFocus: 'rgba(244, 250, 253, 0.94)',
      codeBg: 'rgba(244, 93, 58, 0.09)',
      text: '#2D3439',
      strong: '#1B2226',
      textSub: '#6E7C85',
      textMuted: '#98A6AF',
      accent: '#F45D3A',
      accentText: '#FFFFFF',
      accentSoft: 'rgba(244, 93, 58, 0.14)',
      sidebarSec: 'rgba(37, 143, 179, 0.09)',
      sidebarMuted: 'rgba(37, 143, 179, 0.045)',
      hairline: 'rgba(37, 143, 179, 0.09)',
      hairlineStrong: 'rgba(244, 93, 58, 0.22)',
      scrim: 'rgba(27, 34, 38, 0.22)',
      grainOpacity: '0.016',
      panelBg: 'rgba(252, 254, 255, 0.96)',
      panelShadow: '0 10px 28px rgba(37, 143, 179, 0.12)',
      dialogue: '#EE5A36',
      dialogueQuote: 'rgba(238, 90, 54, 0.58)',
      dialogueAlt: '#258FB3',
      dialogueAltQuote: 'rgba(37, 143, 179, 0.56)',
      stripes: false,
      lace: false,
      trpgDecor: ''
    },
    echoPink: {
      id: 'echoPink',
      name: '黑粉回响',
      iconType: 'echo',
      mode: 'dark',
      swatch: '#1F1F1F',
      dot: '#FF89B3',
      canvas: '#1F1F1F',
      canvasRgb: '31, 31, 31',
      sidebar: '#191919',
      popover: '#2A282B',
      preBg: '#242424',
      oat: '#2E2B2E',
      oatDeep: '#393639',
      inputMatte: 'rgba(45, 42, 46, 0.84)',
      inputMatteFocus: 'rgba(55, 50, 56, 0.94)',
      codeBg: 'rgba(255, 137, 179, 0.13)',
      text: '#C9C6C4',
      strong: '#DDD4D7',
      textSub: '#9D9D9D',
      textMuted: '#767175',
      accent: '#FF89B3',
      accentText: '#23161B',
      accentSoft: 'rgba(255, 137, 179, 0.18)',
      sidebarSec: 'rgba(255, 137, 179, 0.10)',
      sidebarMuted: 'rgba(214, 214, 214, 0.045)',
      hairline: 'rgba(214, 214, 214, 0.085)',
      hairlineStrong: 'rgba(255, 137, 179, 0.28)',
      scrim: 'rgba(10, 10, 10, 0.60)',
      grainOpacity: '0.022',
      panelBg: 'rgba(38, 36, 39, 0.96)',
      panelShadow: '0 12px 30px rgba(0, 0, 0, 0.44)',
      dialogue: '#F296B8',
      dialogueQuote: 'rgba(242, 150, 184, 0.58)',
      dialogueAlt: '#D6B0BC',
      dialogueAltQuote: 'rgba(214, 176, 188, 0.56)',
      ambient: 'radial-gradient(ellipse 85% 160px at 50% 0%, rgba(255, 137, 179, 0.065), rgba(31, 31, 31, 0) 76%)',
      stripes: false,
      lace: false,
      trpgDecor: ''
    },
    strawberry: {
      id: 'strawberry',
      name: '草莓奶龙',
      iconType: 'strawberry',
      mode: 'light',
      swatch: '#F4E2E5',
      dot: '#D99AA3',
      canvas: '#FFF7F8',
      canvasRgb: '255, 247, 248',
      sidebar: '#F6E9EB',
      popover: '#FFFBFC',
      preBg: '#F8ECEE',
      oat: '#F4E2E5',
      oatDeep: '#ECD5D9',
      inputMatte: 'rgba(247, 232, 235, 0.82)',
      inputMatteFocus: 'rgba(255, 247, 248, 0.94)',
      codeBg: 'rgba(92, 74, 61, 0.085)',
      text: '#5C4A3D',
      strong: '#46372C',
      textSub: '#9B8579',
      textMuted: '#BEA8A2',
      accent: '#D99AA3',
      accentText: '#FFFFFF',
      accentSoft: 'rgba(217, 154, 163, 0.22)',
      sidebarSec: 'rgba(92, 74, 61, 0.085)',
      sidebarMuted: 'rgba(92, 74, 61, 0.055)',
      hairline: 'rgba(217, 154, 163, 0.18)',
      hairlineStrong: 'rgba(217, 154, 163, 0.34)',
      scrim: 'rgba(92, 74, 61, 0.20)',
      grainOpacity: '0.016',
      panelBg: 'rgba(255, 251, 252, 0.96)',
      panelShadow: '0 10px 28px rgba(92, 74, 61, 0.11)',
      dialogue: '#C97E8B',
      dialogueQuote: 'rgba(201, 126, 139, 0.58)',
      dialogueAlt: '#A8847C',
      dialogueAltQuote: 'rgba(168, 132, 124, 0.54)',
      stripes: 'strawberry',
      lace: 'strawberry',
      trpgDecor: ''
    },
    eveningmist: {
      id: 'eveningmist',
      name: '山间晚雾',
      iconType: 'mist',
      mode: 'dark',
      swatch: '#1F1F1F',
      dot: '#99AECC',
      canvas: '#1F2024',
      canvasRgb: '31, 32, 36',
      sidebar: '#1A1B1F',
      popover: '#2A2C38',
      preBg: '#22242A',
      oat: '#272B34',
      oatDeep: '#303442',
      inputMatte: 'rgba(42, 47, 56, 0.80)',
      inputMatteFocus: 'rgba(48, 51, 67, 0.92)',
      codeBg: 'rgba(153, 174, 204, 0.13)',
      text: '#C8CCD0',
      strong: '#D6DCE3',
      textSub: '#9D9D9D',
      textMuted: '#727782',
      accent: '#99AECC',
      accentText: '#1A1D24',
      accentSoft: 'rgba(153, 174, 204, 0.18)',
      sidebarSec: 'rgba(153, 174, 204, 0.10)',
      sidebarMuted: 'rgba(191, 204, 223, 0.055)',
      hairline: 'rgba(191, 204, 223, 0.095)',
      hairlineStrong: 'rgba(153, 174, 204, 0.26)',
      scrim: 'rgba(10, 12, 18, 0.58)',
      grainOpacity: '0.022',
      panelBg: 'rgba(34, 36, 44, 0.96)',
      panelShadow: '0 12px 30px rgba(0, 0, 0, 0.44)',
      dialogue: '#99AECC',
      dialogueQuote: 'rgba(153, 174, 204, 0.62)',
      dialogueAlt: '#B6C5DA',
      dialogueAltQuote: 'rgba(182, 197, 218, 0.56)',
      ambient: 'radial-gradient(ellipse 92% 180px at 50% 0%, rgba(153, 174, 204, 0.09), rgba(31, 32, 36, 0) 78%)',
      stripes: false,
      lace: false,
      trpgDecor: ''
    },
    issa: {
      id: 'issa',
      name: '小林一茶',
      iconType: 'tea',
      mode: 'light',
      swatch: '#F3F0EB',
      dot: '#6B705C',
      canvas: '#F3F0EB',
      canvasRgb: '243, 240, 235',
      sidebar: '#EBE7E0',
      popover: '#F8F6F2',
      preBg: '#F0EDE6',
      oat: '#EBE7E0',
      oatDeep: '#E2DDD4',
      inputMatte: 'rgba(235, 231, 224, 0.78)',
      inputMatteFocus: 'rgba(248, 246, 242, 0.94)',
      codeBg: 'rgba(107, 112, 92, 0.11)',
      text: '#3A3632',
      strong: '#282522',
      textSub: '#7E786C',
      textMuted: '#A5A098',
      accent: '#6B705C',
      accentText: '#F9F8F5',
      accentSoft: 'rgba(107, 112, 92, 0.16)',
      sidebarSec: 'rgba(107, 112, 92, 0.10)',
      sidebarMuted: 'rgba(107, 112, 92, 0.065)',
      hairline: 'rgba(126, 120, 108, 0.13)',
      hairlineStrong: 'rgba(107, 112, 92, 0.28)',
      scrim: 'rgba(58, 54, 50, 0.22)',
      grainOpacity: '0.020',
      panelBg: 'rgba(248, 246, 242, 0.96)',
      panelShadow: '0 10px 26px rgba(64, 62, 54, 0.11)',
      dialogue: '#525C47',
      dialogueQuote: 'rgba(82, 92, 71, 0.58)',
      dialogueAlt: '#637872',
      dialogueAltQuote: 'rgba(99, 120, 114, 0.56)',
      ambient: 'radial-gradient(ellipse 90% 150px at 50% 0%, rgba(107, 112, 92, 0.065), rgba(243, 240, 235, 0) 76%)',
      stripes: false,
      lace: false,
      trpgDecor: ''
    }
  };

  const LEGACY_THEME_MAP = {
    velvet: 'echoPink',
    parchment: 'milktea'
  };

  const DEFAULT_PREFS = {
    enabled: true,
    theme: 'sage',              // 十四套主题 ID
    smsBubble: false,           // IGS 短信气泡皮肤（复用当前已有配色，一段话一个气泡自动逐条弹出）
    smsSfx: 'cute',             // 'cute' | 'water' | 'soft' | 'chime' | 'tap' | 'off'
    smsSpeed: 'medium',         // 'fast' | 'medium' | 'slow'
    smsRadius: 18,              // 短信气泡圆角大小 px（8 / 14 / 18 / 24）
    composerStyle: 'matte',     // 'matte' (柔雾融纸) | 'stationery' (信纸细底线)
    dialogueHighlight: 'theme', // 'off' | 'theme' (随主题) | 'cinnabar' (统一朱赭)
    paragraphIndent: false,     // 全局正文首行缩进 2em（全部皮肤通用）
    fontSize: 12.5,
    fontScope: 'global',        // 'global' (全局) | 'chat' (仅对话)
    fontPreset: 'system',       // 'system' (默认) | 'chillround' (寒蝉全圆体) | 'custom' (自定义)
    customFontSnippet: '',      // 用户直接粘贴的整段字体引入代码
    customFontUrl: '',          // 自动解析出的在线字体样式表链接
    customFontFamily: '',       // 自动解析出的字体名称
    fontWeight: 400,            // 字重（300 细 / 400 标准 / 500 中等 / 600 偏粗）
    lineHeight: 1.78,           // 行距（1.65 / 1.78 / 1.92 / 2.08）
    paragraphGap: 0.75,         // 段距 em（0.45 / 0.75 / 1.05 / 1.4）
    paperGrain: true,
    showFab: true,
    dockMode: 'composer',       // 'composer' (酒馆 QR 风输入框顶栏) | 'fab' (右侧悬浮球)
    dockPinnedIds: ['auto-compact'], // 收起工具栏时留在外面的按钮 ID 列表
    dockCollapsed: false,       // 记住工具栏收起/展开状态
    fabTop: 64,
    veilLevel: 'mid',           // 兼容旧配置档位：'clear' (0.60) | 'mid' (0.78) | 'soft' (0.89)
    veilOpacity: 0.30,          // 背景贴图遮罩浓度 0 ~ 0.95
    headerVeilOpacity: 0.38,    // 顶栏贴图遮罩浓度 0 ~ 0.90
    sidebarOpacity: 0.74,       // 背景贴图模式下侧栏不透明度 0 ~ 1
    flower: {
      duskRain: { ...FLOWER_DEFAULTS.duskRain },
      morningMist: { ...FLOWER_DEFAULTS.morningMist }
    }
  };

  function isFlowerTheme(themeOrId) {
    const t = typeof themeOrId === 'string' ? THEMES[themeOrId] : themeOrId;
    return Boolean(t && t.skinStyle === 'flower-window');
  }

  function cloneDefaultFlowerPrefs() {
    return {
      duskRain: { ...FLOWER_DEFAULTS.duskRain },
      morningMist: { ...FLOWER_DEFAULTS.morningMist }
    };
  }

  function normalizeFlowerEntry(themeId, raw) {
    const def = FLOWER_DEFAULTS[themeId] || FLOWER_DEFAULTS.morningMist;
    const src = raw && typeof raw === 'object' ? raw : {};
    const bgSource = (src.bgSource === 'builtin' || src.bgSource === 'custom' || src.bgSource === 'pure')
      ? src.bgSource
      : def.bgSource;
    const entry = {
      bgSource,
      cardOpacity: Math.round(clampNum(Number(src.cardOpacity), 0, 1, def.cardOpacity) * 100) / 100,
      sidebarOpacity: Math.round(clampNum(Number(src.sidebarOpacity), 0, 1, def.sidebarOpacity) * 100) / 100,
      composerOpacity: Math.round(clampNum(Number(src.composerOpacity), 0, 1, def.composerOpacity) * 100) / 100,
      glassBlur: Math.round(clampNum(Number(src.glassBlur), 0, 30, def.glassBlur)),
      fxEnabled: typeof src.fxEnabled === 'boolean' ? src.fxEnabled : def.fxEnabled
    };
    if (themeId === 'duskRain') {
      entry.skyTone = src.skyTone === 'night' ? 'night' : 'dusk';
    }
    return entry;
  }

  function getFlowerCfg(p, themeId) {
    const id = themeId || (p && p.theme) || 'duskRain';
    const box = p && p.flower && typeof p.flower === 'object' ? p.flower : {};
    return normalizeFlowerEntry(id, box[id]);
  }

  const VEIL_MAP = {
    clear: 0.60,
    mid: 0.78,
    soft: 0.89
  };

  function clampNum(v, min, max, fallback) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
    return Math.min(max, Math.max(min, v));
  }

  function gmGet(key, fallback) {
    try {
      const val = typeof GM_getValue === 'function' ? GM_getValue(key, fallback) : localStorage.getItem(key);
      return val === null || val === undefined ? fallback : val;
    } catch {
      return fallback;
    }
  }

  function gmSet(key, val) {
    try {
      if (typeof GM_setValue === 'function') GM_setValue(key, val);
      else localStorage.setItem(key, val);
    } catch { /* ignore */ }
  }

  function sanitizeFontFamilyName(raw) {
    return String(raw || '')
      .replace(/["'\\;{}\r\n<>]/g, '')
      .trim()
      .slice(0, 80);
  }

  function sanitizeFontCssUrl(raw) {
    const val = String(raw || '').trim().replace(/^["']|["']$/g, '').trim();
    if (!val) return '';
    try {
      const u = new URL(val);
      if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
    } catch { /* ignore */ }
    return '';
  }

  function parseCustomFontSnippet(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return { url: '', family: '', ok: false };

    let url = '';
    const importMatch = text.match(/@import\s+(?:url\(\s*["']?([^"')]+)["']?\s*\)|["']([^"']+)["'])/i);
    if (importMatch) {
      url = sanitizeFontCssUrl(importMatch[1] || importMatch[2] || '');
    }
    if (!url) {
      const hrefMatch = text.match(/href\s*=\s*["']([^"']+)["']/i);
      if (hrefMatch) url = sanitizeFontCssUrl(hrefMatch[1]);
    }
    if (!url) {
      const plainUrlMatch = text.match(/https?:\/\/[^\s"'<>()]+/i);
      if (plainUrlMatch) url = sanitizeFontCssUrl(plainUrlMatch[0].replace(/[;.,]+$/, ''));
    }

    let family = '';
    const genericFamilies = new Set(['sans-serif', 'serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', 'inherit', 'initial', 'unset', 'revert']);
    const famRegex = /font-family\s*:\s*([^;}\r\n]+)/ig;
    let m;
    while ((m = famRegex.exec(text)) !== null) {
      const parts = m[1].split(',').map((s) => sanitizeFontFamilyName(s.replace(/!important/ig, ''))).filter(Boolean);
      const picked = parts.find((p) => !genericFamilies.has(p.toLowerCase()));
      if (picked) {
        family = picked;
        break;
      }
    }
    if (!family && !url && !text.includes('\n') && text.length <= 48 && !/[{}:/;<>]/.test(text)) {
      family = sanitizeFontFamilyName(text);
    }

    return {
      url,
      family,
      ok: Boolean(url || family)
    };
  }

  function resolveActiveFont(p) {
    const presetKey = p && p.fontPreset ? p.fontPreset : 'system';
    if (presetKey === 'chillround') {
      const cfg = FONT_PRESETS.chillround;
      return {
        url: cfg.url,
        family: cfg.family,
        label: cfg.name,
        stack: `"${cfg.family}", ${SYSTEM_FONT_STACK}`
      };
    }
    if (presetKey === 'custom') {
      const url = sanitizeFontCssUrl(p.customFontUrl);
      const family = sanitizeFontFamilyName(p.customFontFamily);
      return {
        url,
        family,
        label: family || (url ? '自定义字体' : '未设置'),
        stack: family ? `"${family}", ${SYSTEM_FONT_STACK}` : SYSTEM_FONT_STACK
      };
    }
    return {
      url: '',
      family: '',
      label: '默认',
      stack: SYSTEM_FONT_STACK
    };
  }

  function syncCustomFontLink() {
    if (IS_MCP_APP_FRAME) return;
    const parent = document.head || document.documentElement;
    if (!parent) return;
    const existing = document.getElementById(FONT_LINK_ID);
    const active = prefs.enabled ? resolveActiveFont(prefs) : { url: '' };
    if (!active.url) {
      if (existing) existing.remove();
      return;
    }
    if (existing) {
      if (existing.getAttribute('href') !== active.url) {
        existing.setAttribute('href', active.url);
      }
      return;
    }
    const link = document.createElement('link');
    link.id = FONT_LINK_ID;
    link.rel = 'stylesheet';
    link.href = active.url;
    parent.appendChild(link);
  }

  function normalizePrefs(raw) {
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : (raw && typeof raw === 'object' ? raw : {});
      const merged = { ...DEFAULT_PREFS, ...parsed };
      if (LEGACY_THEME_MAP[merged.theme]) merged.theme = LEGACY_THEME_MAP[merged.theme];
      if (!THEMES[merged.theme]) merged.theme = 'sage';
      merged.smsBubble = !!merged.smsBubble;
      if (!['cute', 'water', 'soft', 'chime', 'tap', 'off'].includes(merged.smsSfx)) merged.smsSfx = 'cute';
      if (!['fast', 'medium', 'slow'].includes(merged.smsSpeed)) merged.smsSpeed = 'medium';
      if (typeof merged.smsRadius !== 'number' || !Number.isFinite(merged.smsRadius)) merged.smsRadius = DEFAULT_PREFS.smsRadius;
      merged.smsRadius = Math.round(Math.max(0, Math.min(32, merged.smsRadius)));
      if (!VEIL_MAP[merged.veilLevel]) merged.veilLevel = 'mid';
      if (typeof parsed.veilOpacity === 'number' && Number.isFinite(parsed.veilOpacity)) {
        merged.veilOpacity = Math.round(clampNum(parsed.veilOpacity, 0, 0.95, DEFAULT_PREFS.veilOpacity) * 100) / 100;
      } else if (typeof parsed.veilLevel === 'string' && VEIL_MAP[parsed.veilLevel] !== undefined) {
        merged.veilOpacity = VEIL_MAP[parsed.veilLevel];
      } else {
        merged.veilOpacity = DEFAULT_PREFS.veilOpacity;
      }
      merged.headerVeilOpacity = Math.round(clampNum(parsed.headerVeilOpacity, 0, 0.90, DEFAULT_PREFS.headerVeilOpacity) * 100) / 100;
      merged.sidebarOpacity = Math.round(clampNum(parsed.sidebarOpacity, 0, 1, DEFAULT_PREFS.sidebarOpacity) * 100) / 100;
      if (!['off', 'theme', 'cinnabar'].includes(merged.dialogueHighlight)) merged.dialogueHighlight = 'theme';
      if (!['composer', 'fab'].includes(merged.dockMode)) merged.dockMode = 'composer';
      if (Array.isArray(parsed.dockPinnedIds)) {
        merged.dockPinnedIds = Array.from(new Set(
          parsed.dockPinnedIds.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim())
        ));
      } else {
        merged.dockPinnedIds = [...DEFAULT_PREFS.dockPinnedIds];
      }
      merged.dockCollapsed = !!merged.dockCollapsed;
      if (typeof merged.fontSize !== 'number' || !Number.isFinite(merged.fontSize)) merged.fontSize = DEFAULT_PREFS.fontSize;
      merged.fontSize = Math.round(Math.max(9, Math.min(32, merged.fontSize)) * 10) / 10;
      if (!['global', 'chat'].includes(merged.fontScope)) merged.fontScope = DEFAULT_PREFS.fontScope;
      if (!['system', 'chillround', 'custom'].includes(merged.fontPreset)) merged.fontPreset = DEFAULT_PREFS.fontPreset;
      merged.customFontSnippet = typeof merged.customFontSnippet === 'string' ? merged.customFontSnippet.slice(0, 2000) : '';
      merged.customFontUrl = sanitizeFontCssUrl(merged.customFontUrl);
      merged.customFontFamily = sanitizeFontFamilyName(merged.customFontFamily);
      if (merged.customFontSnippet && !merged.customFontUrl && !merged.customFontFamily) {
        const parsedFont = parseCustomFontSnippet(merged.customFontSnippet);
        merged.customFontUrl = parsedFont.url;
        merged.customFontFamily = parsedFont.family;
      }
      if (typeof merged.fontWeight !== 'number' || !Number.isFinite(merged.fontWeight) || merged.fontWeight < 100 || merged.fontWeight > 900) merged.fontWeight = DEFAULT_PREFS.fontWeight;
      if (typeof merged.lineHeight !== 'number' || !Number.isFinite(merged.lineHeight)) merged.lineHeight = DEFAULT_PREFS.lineHeight;
      if (typeof merged.paragraphGap !== 'number' || !Number.isFinite(merged.paragraphGap)) merged.paragraphGap = DEFAULT_PREFS.paragraphGap;
      const flowerRaw = parsed && parsed.flower && typeof parsed.flower === 'object' ? parsed.flower : {};
      merged.flower = {
        duskRain: normalizeFlowerEntry('duskRain', flowerRaw.duskRain),
        morningMist: normalizeFlowerEntry('morningMist', flowerRaw.morningMist)
      };
      return merged;
    } catch {
      return { ...DEFAULT_PREFS, flower: cloneDefaultFlowerPrefs() };
    }
  }

  function flowerEntryEqual(a, b) {
    if (a === b) return true;
    if (!a || !b) return false;
    return a.bgSource === b.bgSource
      && a.skyTone === b.skyTone
      && a.cardOpacity === b.cardOpacity
      && a.sidebarOpacity === b.sidebarOpacity
      && a.composerOpacity === b.composerOpacity
      && a.glassBlur === b.glassBlur
      && a.fxEnabled === b.fxEnabled;
  }

  function prefsEqual(a, b) {
    if (a === b) return true;
    if (!a || !b) return false;
    const keys = Object.keys(DEFAULT_PREFS);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const av = a[k];
      const bv = b[k];
      if (k === 'flower') {
        if (!av || !bv) return false;
        if (!flowerEntryEqual(av.duskRain, bv.duskRain) || !flowerEntryEqual(av.morningMist, bv.morningMist)) return false;
      } else if (Array.isArray(av) || Array.isArray(bv)) {
        if (!Array.isArray(av) || !Array.isArray(bv) || av.length !== bv.length) return false;
        for (let j = 0; j < av.length; j++) {
          if (av[j] !== bv[j]) return false;
        }
      } else if (av !== bv) {
        return false;
      }
    }
    return true;
  }

  function getImgSig(val) {
    if (!val || typeof val !== 'string') return '';
    return `${val.length}:${val.slice(-16)}`;
  }

  function loadPrefs() {
    const saved = gmGet(STORAGE_KEY, null);
    if (!saved) return { ...DEFAULT_PREFS, flower: cloneDefaultFlowerPrefs() };
    return normalizePrefs(saved);
  }

  function savePrefs(next) {
    gmSet(STORAGE_KEY, JSON.stringify(next));
  }

  let prefs = loadPrefs();
  let customBg = gmGet(BG_IMAGE_KEY, '') || '';
  let customHeader = gmGet(HEADER_IMAGE_KEY, '') || '';
  let paperbookBg = gmGet(PAPERBOOK_BG_KEY, '') || '';
  let paperbookBgFetching = false;
  const flowerBgCache = {};
  const flowerBgFetching = {};
  let lastFlowerOrient = '';
  let lastAppliedSyncTs = 0;
  let lastForwardedSyncTs = 0;

  function getFlowerOrient() {
    const w = window.innerWidth || document.documentElement.clientWidth || 1280;
    const h = window.innerHeight || document.documentElement.clientHeight || 800;
    return (w > 768 && w >= h) ? 'desktop' : 'mobile';
  }

  function getFlowerBgCacheKey(themeId, orient) {
    return `${themeId}_${orient}`;
  }

  function getFlowerBgDataUrl(themeId, orient) {
    if (!FLOWER_ASSETS[themeId]) return '';
    const ori = orient || getFlowerOrient();
    const key = getFlowerBgCacheKey(themeId, ori);
    if (flowerBgCache[key]) return flowerBgCache[key];
    const stored = gmGet(FLOWER_BG_CACHE_PREFIX + key, '') || '';
    if (stored) flowerBgCache[key] = stored;
    return stored;
  }

  function getCurrentFlowerBgDataUrl() {
    if (!isFlowerTheme(prefs.theme)) return '';
    return getFlowerBgDataUrl(prefs.theme, getFlowerOrient());
  }

  // 花窗高清底图拉取并本地 DataURL 缓存（绕过网页端 CSP img-src，离线秒开并按横竖屏分存）
  function ensureFlowerBgCached(themeId, orient) {
    const assetSet = FLOWER_ASSETS[themeId];
    if (!assetSet) return;
    const ori = orient || getFlowerOrient();
    const url = assetSet[ori];
    if (!url) return;
    const key = getFlowerBgCacheKey(themeId, ori);
    if (getFlowerBgDataUrl(themeId, ori) || flowerBgFetching[key]) return;
    if (typeof GM_xmlhttpRequest !== 'function') return;
    flowerBgFetching[key] = true;
    const commitDataUrl = (dataUrl) => {
      if (!dataUrl || !dataUrl.startsWith('data:image/')) return;
      flowerBgCache[key] = dataUrl;
      gmSet(FLOWER_BG_CACHE_PREFIX + key, dataUrl);
      if (prefs.enabled && prefs.theme === themeId && getFlowerOrient() === ori) {
        applyTheme({ preservePanel: true });
      }
    };
    try {
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        responseType: 'blob',
        onload: (res) => {
          flowerBgFetching[key] = false;
          if (!res || res.status < 200 || res.status >= 300 || !res.response) return;
          const reader = new FileReader();
          reader.onload = () => {
            const rawUrl = String(reader.result || '');
            if (!rawUrl.startsWith('data:image/')) return;
            const img = new Image();
            img.onload = () => {
              try {
                const maxEdge = ori === 'desktop' ? 1600 : 1280;
                const longest = Math.max(img.width || 0, img.height || 0);
                const scale = longest > maxEdge ? maxEdge / longest : 1;
                const w = Math.max(1, Math.round(img.width * scale));
                const h = Math.max(1, Math.round(img.height * scale));
                const c = document.createElement('canvas');
                c.width = w;
                c.height = h;
                c.getContext('2d').drawImage(img, 0, 0, w, h);
                const compressed = c.toDataURL('image/jpeg', 0.86);
                commitDataUrl(compressed);
              } catch {
                commitDataUrl(rawUrl);
              }
            };
            img.onerror = () => commitDataUrl(rawUrl);
            img.src = rawUrl;
          };
          reader.readAsDataURL(res.response);
        },
        onerror: () => { flowerBgFetching[key] = false; },
        ontimeout: () => { flowerBgFetching[key] = false; }
      });
    } catch {
      flowerBgFetching[key] = false;
    }
  }

  function syncPrefsFromStorage() {
    let changed = false;
    const nextPrefs = loadPrefs();
    if (!prefsEqual(prefs, nextPrefs)) {
      prefs = nextPrefs;
      changed = true;
    }
    const nextBg = gmGet(BG_IMAGE_KEY, '') || '';
    if (nextBg !== customBg) {
      customBg = nextBg;
      changed = true;
    }
    const nextHeader = gmGet(HEADER_IMAGE_KEY, '') || '';
    if (nextHeader !== customHeader) {
      customHeader = nextHeader;
      changed = true;
    }
    const nextPb = gmGet(PAPERBOOK_BG_KEY, '') || '';
    if (nextPb !== paperbookBg) {
      paperbookBg = nextPb;
      if (prefs.theme === 'paperbook') changed = true;
    }
    if (isFlowerTheme(prefs.theme)) {
      const ori = getFlowerOrient();
      const key = getFlowerBgCacheKey(prefs.theme, ori);
      const nextFl = gmGet(FLOWER_BG_CACHE_PREFIX + key, '') || '';
      if (nextFl !== (flowerBgCache[key] || '')) {
        flowerBgCache[key] = nextFl;
        changed = true;
      }
    }
    return changed;
  }

  // 实体纸书透字页底图自动拉取并本地 DataURL 缓存（绕过 Google CSP img-src，离线秒开）
  function ensurePaperbookBgCached() {
    if (paperbookBg || paperbookBgFetching) return;
    if (typeof GM_xmlhttpRequest !== 'function') return;
    paperbookBgFetching = true;
    try {
      GM_xmlhttpRequest({
        method: 'GET',
        url: PAPERBOOK_BG_URL,
        responseType: 'blob',
        onload: (res) => {
          paperbookBgFetching = false;
          if (!res || res.status < 200 || res.status >= 300 || !res.response) return;
          const reader = new FileReader();
          reader.onload = () => {
            const rawUrl = String(reader.result || '');
            if (!rawUrl.startsWith('data:image/')) return;
            const img = new Image();
            img.onload = () => {
              try {
                const maxW = 960;
                const scale = img.width > maxW ? maxW / img.width : 1;
                const w = Math.max(1, Math.round(img.width * scale));
                const h = Math.max(1, Math.round(img.height * scale));
                const c = document.createElement('canvas');
                c.width = w;
                c.height = h;
                c.getContext('2d').drawImage(img, 0, 0, w, h);
                const compressed = c.toDataURL('image/jpeg', 0.84);
                paperbookBg = compressed;
                gmSet(PAPERBOOK_BG_KEY, compressed);
                if (prefs.theme === 'paperbook') applyTheme();
              } catch {
                paperbookBg = rawUrl;
                gmSet(PAPERBOOK_BG_KEY, rawUrl);
                if (prefs.theme === 'paperbook') applyTheme();
              }
            };
            img.src = rawUrl;
          };
          reader.readAsDataURL(res.response);
        },
        onerror: () => { paperbookBgFetching = false; },
        ontimeout: () => { paperbookBgFetching = false; }
      });
    } catch {
      paperbookBgFetching = false;
    }
  }

  // 少女乌托邦淡蓝蕾丝花边 & 小浣熊 / 草莓奶龙装饰 SVG DataURL（纯几何矢量，零外链）
  const UTOPIA_LACE_SVG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='9' viewBox='0 0 36 9'%3E%3Cpath d='M0 0 Q9 8.5 18 0 Q27 8.5 36 0' fill='none' stroke='%2384A9DC' stroke-opacity='0.34' stroke-width='1.1'/%3E%3Ccircle cx='9' cy='4.2' r='1.1' fill='%23E7B8C8' fill-opacity='0.55'/%3E%3Ccircle cx='27' cy='4.2' r='1.1' fill='%23A8C3EC' fill-opacity='0.55'/%3E%3C/svg%3E\")";
  const RACCOON_LACE_SVG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='11' viewBox='0 0 44 11'%3E%3Cpath d='M0 0 Q11 9.5 22 0 Q33 9.5 44 0' fill='none' stroke='%232D3138' stroke-opacity='0.24' stroke-width='1.1'/%3E%3Ccircle cx='11' cy='5.6' r='1.15' fill='%232D3138' fill-opacity='0.38'/%3E%3Ccircle cx='9.3' cy='3.6' r='0.55' fill='%232D3138' fill-opacity='0.38'/%3E%3Ccircle cx='11' cy='3.1' r='0.55' fill='%232D3138' fill-opacity='0.38'/%3E%3Ccircle cx='12.7' cy='3.6' r='0.55' fill='%232D3138' fill-opacity='0.38'/%3E%3Ccircle cx='33' cy='4.4' r='1.05' fill='%237B5EA7' fill-opacity='0.52'/%3E%3Ccircle cx='31.6' cy='5.6' r='0.85' fill='%237B5EA7' fill-opacity='0.44'/%3E%3Ccircle cx='34.4' cy='5.6' r='0.85' fill='%237B5EA7' fill-opacity='0.44'/%3E%3C/svg%3E\")";
  const STRAWBERRY_LACE_SVG = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="24" viewBox="0 0 144 24">` +
    `<path d="M0 1 C5 7.2 19 7.2 24 1 C29 7.2 43 7.2 48 1 C53 7.2 67 7.2 72 1 C77 7.2 91 7.2 96 1 C101 7.2 115 7.2 120 1 C125 7.2 139 7.2 144 1" fill="#FFF9FA" fill-opacity="0.56" stroke="#CB929D" stroke-opacity="0.38" stroke-width="0.95"/>` +
    `<circle cx="12" cy="3.5" r="1" fill="#EBBCC5" fill-opacity="0.50"/><circle cx="36" cy="3.5" r="1" fill="#EBBCC5" fill-opacity="0.50"/><circle cx="60" cy="3.5" r="1" fill="#EBBCC5" fill-opacity="0.50"/><circle cx="84" cy="3.5" r="1" fill="#EBBCC5" fill-opacity="0.50"/><circle cx="108" cy="3.5" r="1" fill="#EBBCC5" fill-opacity="0.50"/><circle cx="132" cy="3.5" r="1" fill="#EBBCC5" fill-opacity="0.50"/>` +
    `<path d="M24 1.6 C24.6 5.2 29.8 6.4 31.2 10.6" fill="none" stroke="#969E92" stroke-opacity="0.68" stroke-width="0.95" stroke-linecap="round"/>` +
    `<path d="M26.5 6.2 C22.5 5.4 19.6 7.4 18.6 9.8 C21.8 10.4 25.1 9.0 26.5 6.2 Z" fill="#A7BCA9" fill-opacity="0.64" stroke="#839B86" stroke-opacity="0.66" stroke-width="0.68"/>` +
    `<path d="M25.6 6.8 Q22.8 7.6 20.5 8.9" fill="none" stroke="#839B86" stroke-opacity="0.48" stroke-width="0.55" stroke-linecap="round"/>` +
    `<path d="M28.6 7.6 C31.6 6.0 34.8 6.5 36.2 8.4 C33.6 9.4 30.8 9.2 28.6 7.6 Z" fill="#A7BCA9" fill-opacity="0.56" stroke="#839B86" stroke-opacity="0.62" stroke-width="0.65"/>` +
    `<path d="M25.4 4.8 C21.2 3.8 19.8 6.8 16.8 6.4 C15.2 6.2 14.8 4.9 16 4.7" fill="none" stroke="#969E92" stroke-opacity="0.46" stroke-width="0.72" stroke-linecap="round"/>` +
    `<g transform="translate(31.6,11.4) rotate(16)">` +
    `<path d="M0 0.2 C3.5 -0.2 5.4 2.4 4.4 5.8 C3.6 8.3 1.5 9.8 0.1 10.0 C-1.4 9.8 -3.6 8.2 -4.3 5.7 C-5.1 2.4 -3.4 -0.1 0 0.2 Z" fill="#E692A1" fill-opacity="0.86" stroke="#BC6D7C" stroke-opacity="0.72" stroke-width="0.78"/>` +
    `<path d="M-2.2 2.4 C-2.6 3.7 -2.3 5.1 -1.5 6.0" fill="none" stroke="#FFF9FA" stroke-opacity="0.58" stroke-width="0.9" stroke-linecap="round"/>` +
    `<path d="M-3.4 0.8 C-2.2 -0.6 -0.9 0.1 0 1.4 C0.9 0.1 2.3 -0.7 3.5 0.9 C2.2 1.7 1.1 1.4 0 2.3 C-1.1 1.4 -2.2 1.6 -3.4 0.8 Z" fill="#8DA590" fill-opacity="0.90"/>` +
    `<path d="M-1.2 -0.9 L0 0.8 L1.3 -0.8" fill="none" stroke="#8DA590" stroke-opacity="0.82" stroke-width="0.85" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="-1.3" cy="4.0" r="0.45" fill="#FFF9FA" fill-opacity="0.92"/><circle cx="1.6" cy="3.7" r="0.45" fill="#FFF9FA" fill-opacity="0.92"/><circle cx="0.2" cy="5.7" r="0.45" fill="#FFF9FA" fill-opacity="0.92"/><circle cx="-1.4" cy="6.9" r="0.40" fill="#FFF9FA" fill-opacity="0.86"/><circle cx="1.5" cy="6.8" r="0.40" fill="#FFF9FA" fill-opacity="0.86"/>` +
    `</g>` +
    `<path d="M72 1.8 C71.2 5.4 73.2 7.8 72.4 11.2" fill="none" stroke="#C5939C" stroke-opacity="0.52" stroke-width="0.8" stroke-dasharray="1.8 1.5" stroke-linecap="round"/>` +
    `<g transform="translate(72.3,13.6) rotate(-8)">` +
    `<path d="M0 -1.5 C-1.2 -3.1 -3.5 -2.4 -2.9 -0.6 C-2.3 1.0 0 2.6 0 2.6 C0 2.6 2.3 1.0 2.9 -0.6 C3.5 -2.4 1.2 -3.1 0 -1.5 Z" fill="#ECB5BF" fill-opacity="0.72" stroke="#BF818D" stroke-opacity="0.62" stroke-width="0.72"/>` +
    `</g>` +
    `<path d="M120 1.6 C119.2 5.2 114.6 6.4 113.4 10.2" fill="none" stroke="#969E92" stroke-opacity="0.66" stroke-width="0.9" stroke-linecap="round"/>` +
    `<path d="M118.0 5.9 C121.6 5.2 124.2 6.9 125.0 9.0 C122.0 9.5 119.2 8.4 118.0 5.9 Z" fill="#A7BCA9" fill-opacity="0.58" stroke="#839B86" stroke-opacity="0.62" stroke-width="0.65"/>` +
    `<path d="M115.6 7.4 C112.8 6.4 110.2 7.2 109.4 9.0 C111.8 9.6 114.0 9.0 115.6 7.4 Z" fill="#A7BCA9" fill-opacity="0.50" stroke="#839B86" stroke-opacity="0.56" stroke-width="0.6"/>` +
    `<g transform="translate(112.8,10.9) rotate(-18) scale(0.84)">` +
    `<path d="M0 0.2 C3.5 -0.2 5.4 2.4 4.4 5.8 C3.6 8.3 1.5 9.8 0.1 10.0 C-1.4 9.8 -3.6 8.2 -4.3 5.7 C-5.1 2.4 -3.4 -0.1 0 0.2 Z" fill="#E692A1" fill-opacity="0.82" stroke="#BC6D7C" stroke-opacity="0.68" stroke-width="0.82"/>` +
    `<path d="M-2.2 2.4 C-2.6 3.7 -2.3 5.1 -1.5 6.0" fill="none" stroke="#FFF9FA" stroke-opacity="0.56" stroke-width="0.9" stroke-linecap="round"/>` +
    `<path d="M-3.4 0.8 C-2.2 -0.6 -0.9 0.1 0 1.4 C0.9 0.1 2.3 -0.7 3.5 0.9 C2.2 1.7 1.1 1.4 0 2.3 C-1.1 1.4 -2.2 1.6 -3.4 0.8 Z" fill="#8DA590" fill-opacity="0.88"/>` +
    `<circle cx="-1.3" cy="4.2" r="0.48" fill="#FFF9FA" fill-opacity="0.92"/><circle cx="1.5" cy="4.0" r="0.48" fill="#FFF9FA" fill-opacity="0.92"/><circle cx="0.1" cy="6.4" r="0.46" fill="#FFF9FA" fill-opacity="0.90"/>` +
    `</g>` +
    `<g transform="translate(125.6,12.2) scale(0.86)">` +
    `<circle cx="0" cy="-1.9" r="1.4" fill="#FFF9FA" fill-opacity="0.95" stroke="#CCA0A8" stroke-opacity="0.62" stroke-width="0.62"/><circle cx="1.8" cy="-0.5" r="1.4" fill="#FFF9FA" fill-opacity="0.95" stroke="#CCA0A8" stroke-opacity="0.62" stroke-width="0.62"/><circle cx="1.1" cy="1.6" r="1.4" fill="#FFF9FA" fill-opacity="0.95" stroke="#CCA0A8" stroke-opacity="0.62" stroke-width="0.62"/><circle cx="-1.1" cy="1.6" r="1.4" fill="#FFF9FA" fill-opacity="0.95" stroke="#CCA0A8" stroke-opacity="0.62" stroke-width="0.62"/><circle cx="-1.8" cy="-0.5" r="1.4" fill="#FFF9FA" fill-opacity="0.95" stroke="#CCA0A8" stroke-opacity="0.62" stroke-width="0.62"/><circle cx="0" cy="0" r="1.05" fill="#E3C39F" fill-opacity="0.92"/>` +
    `</g></svg>`
  )}")`;

  function resolveDialoguePalette(t, mode) {
    const isDark = t.mode === 'dark';
    if (mode === 'cinnabar') {
      return isDark
        ? {
            speech: '#E8B57A',
            quote: 'rgba(232, 181, 122, 0.60)',
            alt: '#C9A4DE',
            altQuote: 'rgba(201, 164, 222, 0.58)'
          }
        : {
            speech: '#9A3F26',
            quote: 'rgba(154, 63, 38, 0.60)',
            alt: '#6E4B7C',
            altQuote: 'rgba(110, 75, 124, 0.58)'
          };
    }
    return {
      speech: t.dialogue,
      quote: t.dialogueQuote,
      alt: t.dialogueAlt,
      altQuote: t.dialogueAltQuote
    };
  }

  // 花窗书签水印 & 分割饰 SVG DataURL（纯矢量，零外链）
  const FLOWER_QUOTE_WATERMARK = {
    morningMist: `url("data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 26 26" fill="none" stroke="#6B89AA" stroke-opacity="0.22" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">` +
      `<circle cx="13" cy="12" r="2.1"/>` +
      `<path d="M13 4.5c2 2.2 2 4.3 0 5.4-2-1.1-2-3.2 0-5.4Z"/>` +
      `<path d="M20.2 12c-2.2 2-4.3 2-5.4 0 1.1-2 3.2-2 5.4 0Z"/>` +
      `<path d="M13 19.5c-2-2.2-2-4.3 0-5.4 2 1.1 2 3.2 0 5.4Z"/>` +
      `<path d="M5.8 12c2.2-2 4.3-2 5.4 0-1.1 2-3.2 2-5.4 0Z"/>` +
      `<path d="M20.6 17.4c1 1.4 1.8 2.3 1.8 3.3a1.8 1.8 0 1 1-3.6 0c0-1 .8-1.9 1.8-3.3Z"/>` +
      `</svg>`
    )}")`,
    duskRain: `url("data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 26 26" fill="none" stroke="#9EC0E6" stroke-opacity="0.24" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">` +
      `<path d="M16.5 4.2c3.2.8 4.6 3.5 3.1 6-1.6 2.5-5 3.1-7.2 1.1-1.3-1.6-.4-5.2 4.1-7.1Z"/>` +
      `<path d="M8.5 12.2l-2 4.5M12.2 16.5l-1.8 4.2M19.5 15.8l-1.6 3.6"/>` +
      `</svg>`
    )}")`
  };

  const FLOWER_HR_ICON = {
    morningMist: `url("data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="46" height="14" viewBox="0 0 46 14" fill="none" stroke="#6B89AA" stroke-opacity="0.65" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">` +
      `<circle cx="9" cy="7" r="1.2" fill="#6B89AA" fill-opacity="0.48" stroke="none"/>` +
      `<path d="M23 2.4c1.6 1.5 2.4 3 2.4 4.6s-.8 3.1-2.4 4.6c-1.6-1.5-2.4-3-2.4-4.6s.8-3.1 2.4-4.6Z"/>` +
      `<path d="M18.4 7c1.5-1.1 3-1.4 4.6-1.4s3.1.3 4.6 1.4c-1.5 1.1-3 1.4-4.6 1.4s-3.1-.3-4.6-1.4Z" opacity="0.65"/>` +
      `<circle cx="37" cy="7" r="1.2" fill="#6B89AA" fill-opacity="0.48" stroke="none"/>` +
      `</svg>`
    )}")`,
    duskRain: `url("data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="46" height="14" viewBox="0 0 46 14" fill="none" stroke="#9EC0E6" stroke-opacity="0.68" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">` +
      `<circle cx="9" cy="7" r="1.2" fill="#E6C2CD" fill-opacity="0.54" stroke="none"/>` +
      `<path d="M23 2.4c1.6 1.5 2.4 3 2.4 4.6s-.8 3.1-2.4 4.6c-1.6-1.5-2.4-3-2.4-4.6s.8-3.1 2.4-4.6Z"/>` +
      `<path d="M18.4 7c1.5-1.1 3-1.4 4.6-1.4s3.1.3 4.6 1.4c-1.5 1.1-3 1.4-4.6 1.4s-3.1-.3-4.6-1.4Z" opacity="0.65"/>` +
      `<circle cx="37" cy="7" r="1.2" fill="#E6C2CD" fill-opacity="0.54" stroke="none"/>` +
      `</svg>`
    )}")`
  };

  function buildFlowerFxNodes(container, themeId, isPureMode) {
    const NS = 'http://www.w3.org/2000/svg';
    const mkSvgEl = (tag, attrs, children) => {
      const n = document.createElementNS(NS, tag);
      if (attrs) {
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
      }
      if (children) {
        for (const c of children) if (c) n.appendChild(c);
      }
      return n;
    };
    const mkDiv = (cls, styleText) => {
      const d = document.createElement('div');
      d.className = cls;
      if (styleText) d.style.cssText = styleText;
      return d;
    };
    const mkSpan = (cls, styleText, child) => {
      const s = document.createElement('span');
      s.className = cls;
      if (styleText) s.style.cssText = styleText;
      if (child) s.appendChild(child);
      return s;
    };

    const frag = document.createDocumentFragment();
    frag.appendChild(mkDiv('agy-fw-eave-mist'));

    if (themeId === 'duskRain') {
      if (isPureMode) frag.appendChild(mkDiv('agy-fw-pure-glow is-dusk'));
      const stars = [
        { l: 3.2, t: 58, sz: 7, bg: '#FFF5E2', gl: 'rgba(255, 226, 178, 0.72)', d: 4.2, dl: -0.6 },
        { l: 7.4, t: 74, sz: 9, bg: '#FCE0BA', gl: 'rgba(252, 210, 152, 0.68)', d: 5.4, dl: -2.1 },
        { l: 11.8, t: 64, sz: 5, bg: '#E0F0FF', gl: 'rgba(182, 216, 252, 0.72)', d: 3.8, dl: -1.4 },
        { l: 15.4, t: 84, sz: 10, bg: '#FFE8CA', gl: 'rgba(255, 214, 162, 0.66)', d: 6.1, dl: -3.5 },
        { l: 19.6, t: 72, sz: 6, bg: '#FAD9E6', gl: 'rgba(246, 196, 216, 0.68)', d: 4.6, dl: -2.8 },
        { l: 24.0, t: 89, sz: 8, bg: '#FFF6E8', gl: 'rgba(255, 228, 186, 0.66)', d: 5.8, dl: -0.9 },
        { l: 5.0, t: 91, sz: 6, bg: '#D8ECFF', gl: 'rgba(176, 212, 252, 0.70)', d: 4.9, dl: -3.2 },
        { l: 13.5, t: 52, sz: 5, bg: '#FFF3DF', gl: 'rgba(255, 222, 176, 0.68)', d: 3.6, dl: -1.9 },
        { l: 76.4, t: 88, sz: 8, bg: '#FFF3DC', gl: 'rgba(255, 220, 168, 0.68)', d: 5.2, dl: -1.3 },
        { l: 81.2, t: 70, sz: 6, bg: '#F8D8E6', gl: 'rgba(246, 194, 216, 0.70)', d: 4.1, dl: -2.6 },
        { l: 84.8, t: 82, sz: 10, bg: '#FDE4BF', gl: 'rgba(252, 212, 156, 0.68)', d: 6.4, dl: -4.1 },
        { l: 88.6, t: 59, sz: 5, bg: '#DEF0FF', gl: 'rgba(182, 218, 255, 0.74)', d: 3.7, dl: -0.5 },
        { l: 91.5, t: 76, sz: 8, bg: '#FFF6E6', gl: 'rgba(255, 226, 182, 0.70)', d: 5.0, dl: -3.1 },
        { l: 94.8, t: 66, sz: 6, bg: '#FCE1EC', gl: 'rgba(248, 202, 222, 0.68)', d: 4.4, dl: -1.7 },
        { l: 96.4, t: 86, sz: 9, bg: '#FFE9C8', gl: 'rgba(255, 218, 166, 0.70)', d: 5.9, dl: -2.3 },
        { l: 86.4, t: 92, sz: 5, bg: '#D6EBFF', gl: 'rgba(176, 212, 252, 0.72)', d: 3.9, dl: -2.9 }
      ];
      for (const st of stars) {
        frag.appendChild(mkSpan(
          'agy-fw-star',
          `left:${st.l}%;top:${st.t}%;width:${st.sz}px;height:${st.sz}px;background:${st.bg};box-shadow:0 0 ${Math.round(st.sz * 1.4)}px ${Math.round(st.sz * 0.45)}px ${st.gl};--dur:${st.d}s;--delay:${st.dl}s;`
        ));
      }

      const raindrops = [
        { l: 2.4, t: -8, h: 74, d: 6.2, dl: -1.1, op: 0.92, s: 1.05 },
        { l: 6.2, t: -6, h: 58, d: 8.4, dl: -4.2, op: 0.82, s: 0.92 },
        { l: 10.5, t: -10, h: 82, d: 5.8, dl: -2.7, op: 0.95, s: 1.10 },
        { l: 14.8, t: -5, h: 62, d: 9.6, dl: -6.1, op: 0.78, s: 0.90 },
        { l: 19.2, t: -8, h: 68, d: 7.4, dl: -3.5, op: 0.84, s: 0.96 },
        { l: 25.5, t: -6, h: 54, d: 10.5, dl: -7.8, op: 0.70, s: 0.86 },
        { l: 74.5, t: -7, h: 56, d: 9.8, dl: -5.0, op: 0.72, s: 0.88 },
        { l: 80.6, t: -9, h: 76, d: 6.8, dl: -1.9, op: 0.88, s: 1.02 },
        { l: 85.4, t: -6, h: 64, d: 8.8, dl: -6.4, op: 0.84, s: 0.95 },
        { l: 89.8, t: -10, h: 84, d: 5.6, dl: -3.2, op: 0.96, s: 1.12 },
        { l: 93.8, t: -7, h: 66, d: 7.9, dl: -0.8, op: 0.88, s: 1.00 },
        { l: 97.4, t: -8, h: 72, d: 10.8, dl: -4.6, op: 0.86, s: 0.96 }
      ];
      raindrops.forEach((r, i) => {
        const svg = mkSvgEl('svg', { width: 12, height: r.h, viewBox: `0 0 12 ${r.h}`, fill: 'none', 'aria-hidden': 'true' }, [
          mkSvgEl('defs', null, [
            mkSvgEl('linearGradient', { id: `agy-dr-tr-${i}`, x1: 6, y1: 0, x2: 6, y2: r.h - 10, gradientUnits: 'userSpaceOnUse' }, [
              mkSvgEl('stop', { offset: '0%', 'stop-color': '#D8EAFF', 'stop-opacity': '0' }),
              mkSvgEl('stop', { offset: '55%', 'stop-color': '#C9E2FF', 'stop-opacity': '0.34' }),
              mkSvgEl('stop', { offset: '100%', 'stop-color': '#E8F3FF', 'stop-opacity': '0.72' })
            ]),
            mkSvgEl('radialGradient', { id: `agy-dr-hd-${i}`, cx: '38%', cy: '35%', r: '62%' }, [
              mkSvgEl('stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '0.96' }),
              mkSvgEl('stop', { offset: '48%', 'stop-color': '#CBE4FF', 'stop-opacity': '0.78' }),
              mkSvgEl('stop', { offset: '100%', 'stop-color': '#6B93C4', 'stop-opacity': '0.44' })
            ])
          ]),
          mkSvgEl('path', { d: `M6 0 L6 ${r.h - 9}`, stroke: `url(#agy-dr-tr-${i})`, 'stroke-width': '1.45', 'stroke-linecap': 'round' }),
          mkSvgEl('path', { d: `M6 ${r.h - 13} C8.6 ${r.h - 9.2} 9.3 ${r.h - 5.2} 6 ${r.h - 1.5} C2.7 ${r.h - 5.2} 3.4 ${r.h - 9.2} 6 ${r.h - 13} Z`, fill: `url(#agy-dr-hd-${i})` }),
          mkSvgEl('circle', { cx: '4.8', cy: String(r.h - 7.4), r: '1.15', fill: '#FFFFFF', 'fill-opacity': '0.95' })
        ]);
        frag.appendChild(mkSpan('agy-fw-raindrop', `left:${r.l}%;top:${r.t}%;height:${r.h}px;--dur:${r.d}s;--delay:${r.dl}s;--op:${r.op};--sc:${r.s};`, svg));
      });

      const petals = [
        { l: 3.5, t: 8, sz: 20, c1: '#F7FAFF', c2: '#DCEAF9', d: 11.5, dl: -2.4, dx: 46, dy: 240, rot: 42 },
        { l: 11.2, t: 24, sz: 17, c1: '#FBE6EE', c2: '#E9B9CB', d: 14.2, dl: -6.8, dx: 58, dy: 260, rot: -55 },
        { l: 17.8, t: 4, sz: 15, c1: '#F4F8FF', c2: '#CFE2F7', d: 10.2, dl: -4.1, dx: 38, dy: 210, rot: 36 },
        { l: 29.0, t: 2, sz: 16, c1: '#FCE9F0', c2: '#E5B4C6', d: 15.6, dl: -9.2, dx: 52, dy: 230, rot: -48 },
        { l: 71.5, t: 4, sz: 18, c1: '#F7FAFF', c2: '#D5E6FA', d: 12.8, dl: -3.6, dx: -44, dy: 250, rot: 50 },
        { l: 81.4, t: 18, sz: 21, c1: '#FBE5ED', c2: '#E7B6C8', d: 13.8, dl: -7.5, dx: -56, dy: 270, rot: -40 },
        { l: 88.2, t: 6, sz: 16, c1: '#F6FAFF', c2: '#CEE0F6', d: 9.8, dl: -1.6, dx: -36, dy: 220, rot: 62 },
        { l: 93.4, t: 32, sz: 19, c1: '#FCEAF1', c2: '#E6B7C9', d: 15.2, dl: -10.4, dx: -48, dy: 240, rot: -52 },
        { l: 96.2, t: 14, sz: 15, c1: '#F4F8FF', c2: '#D8E8FA', d: 11.2, dl: -5.3, dx: -40, dy: 230, rot: 46 }
      ];
      petals.forEach((p, i) => {
        const svg = mkSvgEl('svg', { width: p.sz, height: p.sz, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' }, [
          mkSvgEl('defs', null, [
            mkSvgEl('linearGradient', { id: `agy-dr-pt-${i}`, x1: 4, y1: 3, x2: 20, y2: 21, gradientUnits: 'userSpaceOnUse' }, [
              mkSvgEl('stop', { offset: '0%', 'stop-color': p.c1, 'stop-opacity': '0.94' }),
              mkSvgEl('stop', { offset: '100%', 'stop-color': p.c2, 'stop-opacity': '0.62' })
            ]),
            mkSvgEl('filter', { id: `agy-dr-pb-${i}`, x: '-25%', y: '-25%', width: '150%', height: '150%' }, [
              mkSvgEl('feGaussianBlur', { stdDeviation: '0.55' })
            ])
          ]),
          mkSvgEl('path', {
            d: 'M13.2 2.8 C18.4 4.2 21.2 9.4 18.8 15.0 C16.8 19.6 11.2 21.8 6.8 19.2 C4.0 17.5 3.6 12.8 6.2 8.4 C8.2 5.0 10.6 2.2 13.2 2.8 Z',
            fill: `url(#agy-dr-pt-${i})`,
            filter: `url(#agy-dr-pb-${i})`
          })
        ]);
        frag.appendChild(mkSpan('agy-fw-petal', `left:${p.l}%;top:${p.t}%;width:${p.sz}px;height:${p.sz}px;--dur:${p.d}s;--delay:${p.dl}s;--dx:${p.dx}px;--dy:${p.dy}px;--rot:${p.rot}deg;`, svg));
      });
    } else if (themeId === 'morningMist') {
      if (isPureMode) frag.appendChild(mkDiv('agy-fw-pure-glow is-morning'));
      frag.appendChild(mkSpan('agy-fw-mist-beam b1'));
      frag.appendChild(mkSpan('agy-fw-mist-beam b2'));

      const dewdrops = [
        { l: 2.6, t: -7, h: 66, d: 7.2, dl: -1.4, op: 0.92, s: 1.04 },
        { l: 6.4, t: -5, h: 56, d: 9.4, dl: -4.8, op: 0.86, s: 0.92 },
        { l: 10.8, t: -8, h: 74, d: 6.4, dl: -2.6, op: 0.95, s: 1.10 },
        { l: 15.2, t: -6, h: 58, d: 10.6, dl: -6.5, op: 0.82, s: 0.90 },
        { l: 19.6, t: -7, h: 64, d: 8.2, dl: -3.2, op: 0.86, s: 0.98 },
        { l: 26.0, t: -5, h: 52, d: 11.4, dl: -8.1, op: 0.78, s: 0.88 },
        { l: 74.0, t: -6, h: 54, d: 10.8, dl: -5.4, op: 0.78, s: 0.88 },
        { l: 80.4, t: -8, h: 70, d: 7.6, dl: -2.0, op: 0.90, s: 1.02 },
        { l: 85.2, t: -5, h: 60, d: 9.2, dl: -6.8, op: 0.86, s: 0.96 },
        { l: 89.6, t: -9, h: 76, d: 6.2, dl: -3.4, op: 0.96, s: 1.12 },
        { l: 93.8, t: -6, h: 62, d: 8.6, dl: -1.0, op: 0.90, s: 1.00 },
        { l: 97.4, t: -7, h: 68, d: 11.8, dl: -4.9, op: 0.88, s: 0.96 }
      ];
      dewdrops.forEach((r, i) => {
        const svg = mkSvgEl('svg', { width: 14, height: r.h, viewBox: `0 0 14 ${r.h}`, fill: 'none', 'aria-hidden': 'true' }, [
          mkSvgEl('defs', null, [
            mkSvgEl('linearGradient', { id: `agy-mm-tr-${i}`, x1: 7, y1: 0, x2: 7, y2: r.h - 11, gradientUnits: 'userSpaceOnUse' }, [
              mkSvgEl('stop', { offset: '0%', 'stop-color': '#6B89AA', 'stop-opacity': '0' }),
              mkSvgEl('stop', { offset: '55%', 'stop-color': '#6B89AA', 'stop-opacity': '0.28' }),
              mkSvgEl('stop', { offset: '100%', 'stop-color': '#537499', 'stop-opacity': '0.48' })
            ]),
            mkSvgEl('radialGradient', { id: `agy-mm-hd-${i}`, cx: '36%', cy: '32%', r: '68%' }, [
              mkSvgEl('stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '0.98' }),
              mkSvgEl('stop', { offset: '56%', 'stop-color': '#EBF3FB', 'stop-opacity': '0.82' }),
              mkSvgEl('stop', { offset: '100%', 'stop-color': '#5A7BA0', 'stop-opacity': '0.56' })
            ])
          ]),
          mkSvgEl('path', { d: `M7 0 L7 ${r.h - 10}`, stroke: `url(#agy-mm-tr-${i})`, 'stroke-width': '1.5', 'stroke-linecap': 'round' }),
          mkSvgEl('path', { d: `M7.4 ${r.h - 12.2} C10.6 ${r.h - 8.2} 11.2 ${r.h - 4.0} 7.4 ${r.h - 0.8} C3.8 ${r.h - 4.0} 4.4 ${r.h - 8.2} 7.4 ${r.h - 12.2} Z`, fill: 'rgba(68, 98, 132, 0.24)' }),
          mkSvgEl('path', { d: `M7 ${r.h - 13.5} C10.2 ${r.h - 9.4} 10.8 ${r.h - 5.0} 7 ${r.h - 1.6} C3.2 ${r.h - 5.0} 3.8 ${r.h - 9.4} 7 ${r.h - 13.5} Z`, fill: `url(#agy-mm-hd-${i})` }),
          mkSvgEl('circle', { cx: '5.5', cy: String(r.h - 8.0), r: '1.3', fill: '#FFFFFF', 'fill-opacity': '0.98' })
        ]);
        frag.appendChild(mkSpan('agy-fw-dewdrop', `left:${r.l}%;top:${r.t}%;height:${r.h}px;--dur:${r.d}s;--delay:${r.dl}s;--op:${r.op};--sc:${r.s};`, svg));
      });

      const petals = [
        { l: 4.5, t: 10, sz: 19, d: 11.8, dl: -2.2, dx: 42, dy: 230, rot: 38 },
        { l: 13.2, t: 28, sz: 17, d: 14.5, dl: -7.1, dx: 54, dy: 250, rot: -46 },
        { l: 21.0, t: 4, sz: 16, d: 12.6, dl: -4.6, dx: 36, dy: 210, rot: 44 },
        { l: 79.4, t: 8, sz: 18, d: 13.2, dl: -3.4, dx: -44, dy: 240, rot: -42 },
        { l: 87.8, t: 22, sz: 20, d: 15.4, dl: -8.6, dx: -52, dy: 260, rot: 50 },
        { l: 94.5, t: 14, sz: 16, d: 10.8, dl: -1.8, dx: -36, dy: 220, rot: -36 }
      ];
      petals.forEach((p, i) => {
        const svg = mkSvgEl('svg', { width: p.sz, height: p.sz, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' }, [
          mkSvgEl('defs', null, [
            mkSvgEl('linearGradient', { id: `agy-mm-pt-${i}`, x1: 4, y1: 3, x2: 20, y2: 21, gradientUnits: 'userSpaceOnUse' }, [
              mkSvgEl('stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '0.98' }),
              mkSvgEl('stop', { offset: '100%', 'stop-color': '#CBDCEE', 'stop-opacity': '0.82' })
            ]),
            mkSvgEl('filter', { id: `agy-mm-pb-${i}`, x: '-30%', y: '-30%', width: '160%', height: '160%' }, [
              mkSvgEl('feDropShadow', { dx: '0', dy: '1.2', stdDeviation: '1.1', 'flood-color': '#517296', 'flood-opacity': '0.34' }),
              mkSvgEl('feGaussianBlur', { stdDeviation: '0.35' })
            ])
          ]),
          mkSvgEl('path', {
            d: 'M13.2 2.8 C18.4 4.2 21.2 9.4 18.8 15.0 C16.8 19.6 11.2 21.8 6.8 19.2 C4.0 17.5 3.6 12.8 6.2 8.4 C8.2 5.0 10.6 2.2 13.2 2.8 Z',
            fill: `url(#agy-mm-pt-${i})`,
            filter: `url(#agy-mm-pb-${i})`
          })
        ]);
        frag.appendChild(mkSpan('agy-fw-petal is-morning', `left:${p.l}%;top:${p.t}%;width:${p.sz}px;height:${p.sz}px;--dur:${p.d}s;--delay:${p.dl}s;--dx:${p.dx}px;--dy:${p.dy}px;--rot:${p.rot}deg;`, svg));
      });
    }

    container.replaceChildren(frag);
  }

  function resolveFlowerBgState(p, t) {
    const cfg = getFlowerCfg(p, t.id);
    const effectiveBgMode = cfg.bgSource === 'custom'
      ? (customBg ? 'custom' : 'builtin')
      : cfg.bgSource;
    const orient = getFlowerOrient();
    const cachedBuiltin = effectiveBgMode === 'builtin' ? getFlowerBgDataUrl(t.id, orient) : '';
    const imageDataUrl = effectiveBgMode === 'custom' ? customBg : cachedBuiltin;
    return {
      cfg,
      effectiveBgMode,
      orient,
      imageDataUrl,
      hasBgLayer: effectiveBgMode === 'builtin' || effectiveBgMode === 'custom'
    };
  }

  function buildFlowerWindowCSS(p, t, flowerState) {
    const isDark = t.mode === 'dark';
    const cfg = flowerState.cfg;
    const defCfg = FLOWER_DEFAULTS[t.id] || FLOWER_DEFAULTS.morningMist;
    const cardOp = clampNum(cfg.cardOpacity, 0, 1, defCfg.cardOpacity);
    const sideOp = clampNum(cfg.sidebarOpacity, 0, 1, defCfg.sidebarOpacity);
    const compOp = clampNum(cfg.composerOpacity, 0, 1, defCfg.composerOpacity);
    const blurPx = Math.round(clampNum(cfg.glassBlur, 0, 30, defCfg.glassBlur));
    const isStationery = p.composerStyle === 'stationery';
    const isNightSky = isDark && cfg.skyTone === 'night';
    const hasImageBg = flowerState.hasBgLayer;

    const mkGlassBlur = (px, lightSat) => {
      if (px <= 0) return 'none';
      return isDark ? `blur(${px}px) brightness(0.84)` : `blur(${px}px) saturate(${lightSat}%)`;
    };
    const cardBlurCss = mkGlassBlur(blurPx, 132);
    const sideBlurCss = mkGlassBlur(blurPx, 136);
    const compBlurCss = mkGlassBlur(blurPx, 132);
    const mobileTopbarBlurCss = isDark ? 'blur(12px) brightness(0.86)' : 'blur(12px) saturate(134%)';

    const bubBase = cardOp === 0 ? 0 : Math.min(1, 0.24 + cardOp * 0.76);
    const baseComp = isStationery ? Math.max(0, compOp * 0.86) : compOp;
    const compHoverOp = baseComp === 0 ? 0.06 : Math.min(1, baseComp + 0.05);
    const compFocusOp = baseComp === 0 ? 0.14 : Math.min(1, baseComp + 0.09);

    const cardVis = Math.min(1, cardOp * 1.35 + (blurPx > 0 ? 0.12 : 0));
    const sideVis = Math.min(1, sideOp * 1.35 + (blurPx > 0 ? 0.12 : 0));
    const compVis = Math.min(1, compOp * 1.35 + (blurPx > 0 ? 0.12 : 0));

    const cardBg = !isDark
      ? `rgba(248, 251, 255, ${cardOp.toFixed(2)})`
      : `rgba(10, 15, 24, ${cardOp.toFixed(2)})`;
    const sideBg = !isDark
      ? `rgba(248, 251, 255, ${sideOp.toFixed(2)})`
      : `rgba(10, 15, 24, ${sideOp.toFixed(2)})`;
    const bubBg = !isDark
      ? `rgba(220, 236, 252, ${bubBase.toFixed(2)})`
      : `rgba(18, 28, 44, ${bubBase.toFixed(2)})`;
    const compBg = !isDark
      ? `rgba(248, 251, 255, ${baseComp.toFixed(2)})`
      : `rgba(10, 15, 24, ${baseComp.toFixed(2)})`;
    const compHoverBg = !isDark
      ? `rgba(252, 254, 255, ${compHoverOp.toFixed(2)})`
      : `rgba(14, 21, 33, ${compHoverOp.toFixed(2)})`;
    const compFocusBg = !isDark
      ? `rgba(255, 255, 255, ${compFocusOp.toFixed(2)})`
      : `rgba(16, 24, 38, ${compFocusOp.toFixed(2)})`;
    const preCardBg = cardOp === 0
      ? 'transparent'
      : (!isDark
        ? `rgba(235, 240, 246, ${Math.min(0.88, 0.08 + cardOp * 0.78).toFixed(2)})`
        : `rgba(10, 15, 24, ${Math.min(0.86, 0.08 + cardOp * 0.72).toFixed(2)})`);
    const mobileTopbarBg = !isDark
      ? `rgba(248, 251, 255, ${Math.max(0.72, sideOp * 0.92).toFixed(2)})`
      : `rgba(10, 15, 24, ${Math.max(0.64, sideOp * 0.90).toFixed(2)})`;
    const mobileTopbarShadow = !isDark
      ? '0 4px 14px rgba(42, 66, 94, 0.06)'
      : '0 4px 16px rgba(4, 10, 20, 0.24)';
    const desktopTopbarVeil = hasImageBg
      ? (!isDark
        ? 'linear-gradient(to bottom, rgba(248, 251, 255, 0.42) 0%, rgba(248, 251, 255, 0) 100%)'
        : 'linear-gradient(to bottom, rgba(10, 15, 24, 0.36) 0%, rgba(10, 15, 24, 0) 100%)')
      : 'none';

    const cardShadow = !isDark
      ? `0 10px 28px rgba(42, 66, 94, ${(0.095 * cardVis).toFixed(3)}), 0 2px 8px rgba(42, 66, 94, ${(0.045 * cardVis).toFixed(3)})`
      : `0 12px 30px rgba(4, 9, 18, ${(0.34 * cardVis).toFixed(3)}), 0 3px 10px rgba(4, 9, 18, ${(0.18 * cardVis).toFixed(3)})`;
    const sideShadow = !isDark
      ? `0 12px 28px rgba(40, 62, 88, ${(0.09 * sideVis).toFixed(3)})`
      : `0 14px 32px rgba(4, 9, 18, ${(0.32 * sideVis).toFixed(3)})`;
    const bubShadow = !isDark
      ? `0 8px 20px rgba(54, 84, 118, ${(0.10 * cardVis).toFixed(3)})`
      : `0 10px 24px rgba(4, 9, 18, ${(0.32 * cardVis).toFixed(3)})`;
    const compShadow = !isDark
      ? `0 12px 30px rgba(42, 66, 94, ${(0.11 * compVis).toFixed(3)}), 0 3px 10px rgba(42, 66, 94, ${(0.05 * compVis).toFixed(3)})`
      : `0 14px 34px rgba(4, 9, 18, ${(0.40 * compVis).toFixed(3)}), 0 4px 12px rgba(4, 9, 18, ${(0.22 * compVis).toFixed(3)})`;
    const compShadowHover = !isDark
      ? `0 15px 34px rgba(42, 66, 94, ${(0.14 * Math.max(0.35, compVis)).toFixed(3)}), 0 4px 12px rgba(42, 66, 94, ${(0.07 * Math.max(0.35, compVis)).toFixed(3)})`
      : `0 16px 38px rgba(4, 9, 18, ${(0.44 * Math.max(0.35, compVis)).toFixed(3)}), 0 5px 14px rgba(4, 9, 18, ${(0.24 * Math.max(0.35, compVis)).toFixed(3)})`;
    const compShadowFocus = !isDark
      ? `0 16px 38px rgba(42, 66, 94, ${(0.15 * Math.max(0.45, compVis)).toFixed(3)}), 0 0 22px ${t.accentSoft}`
      : `0 18px 42px rgba(4, 9, 18, ${(0.48 * Math.max(0.45, compVis)).toFixed(3)}), 0 0 22px ${t.accentSoft}`;

    const sendDewBg = !isDark
      ? 'radial-gradient(circle at 28% 24%, rgba(255, 255, 255, 0.42) 0%, rgba(162, 194, 224, 0.16) 38%, transparent 66%), linear-gradient(135deg, #7C9EC2 0%, #5F82A8 100%)'
      : 'radial-gradient(circle at 26% 24%, rgba(255, 250, 242, 0.80) 0%, rgba(255, 224, 200, 0.36) 40%, transparent 68%), linear-gradient(135deg, #C9DDF4 0%, #9EC0E6 100%)';
    const sendDewShadow = !isDark
      ? '0 5px 14px rgba(77, 114, 152, 0.26)'
      : '0 5px 16px rgba(158, 192, 230, 0.26)';
    const titleGlow = !isDark
      ? 'linear-gradient(90deg, rgba(107, 137, 170, 0.68) 0%, rgba(164, 194, 224, 0.24) 72%, transparent 100%)'
      : 'linear-gradient(90deg, rgba(158, 192, 230, 0.78) 0%, rgba(230, 194, 205, 0.32) 72%, transparent 100%)';
    const dewTagBg = !isDark
      ? 'linear-gradient(135deg, rgba(255, 255, 255, 0.74), rgba(212, 228, 245, 0.56))'
      : 'linear-gradient(135deg, rgba(158, 192, 230, 0.22), rgba(230, 194, 205, 0.14))';
    const quoteBg = !isDark
      ? `linear-gradient(135deg, rgba(232, 242, 252, ${Math.min(0.82, Math.max(0.16, cardOp * 0.85)).toFixed(2)}) 0%, rgba(246, 250, 255, ${Math.min(0.72, Math.max(0.12, cardOp * 0.68)).toFixed(2)}) 100%)`
      : `linear-gradient(135deg, rgba(36, 50, 72, ${Math.min(0.82, Math.max(0.18, cardOp * 0.90)).toFixed(2)}) 0%, rgba(44, 42, 62, ${Math.min(0.68, Math.max(0.14, cardOp * 0.72)).toFixed(2)}) 100%)`;
    const dividerTint = !isDark ? 'rgba(107, 137, 170, 0.30)' : 'rgba(158, 192, 230, 0.32)';
    const eaveBg = !isDark
      ? 'radial-gradient(ellipse 72% 100% at 50% 0%, rgba(255, 255, 255, 0.42), rgba(255, 255, 255, 0) 75%)'
      : 'radial-gradient(ellipse 72% 100% at 50% 0%, rgba(168, 200, 236, 0.14), rgba(168, 200, 236, 0) 76%)';

    const mainCabinBg = !isDark ? 'rgba(244, 248, 253, 0.26)' : 'rgba(12, 19, 30, 0.24)';
    const mainCabinShadow = !isDark
      ? '0 10px 30px rgba(68, 92, 118, 0.12)'
      : '0 10px 30px rgba(4, 9, 18, 0.22)';
    const cabinFadeAlpha = cardOp <= 0.04
      ? 0.14
      : Math.min(0.96, Math.max(0.74, cardOp + 0.30));
    const cabinFadeMidAlpha = Number((cabinFadeAlpha * 0.52).toFixed(3));
    const cabinFadeColor = !isDark
      ? `rgba(246, 250, 255, ${cabinFadeAlpha.toFixed(2)})`
      : `rgba(12, 18, 28, ${cabinFadeAlpha.toFixed(2)})`;
    const cabinFadeMidColor = !isDark
      ? `rgba(246, 250, 255, ${cabinFadeMidAlpha.toFixed(3)})`
      : `rgba(12, 18, 28, ${cabinFadeMidAlpha.toFixed(3)})`;
    const navItemBg = !isDark
      ? 'rgba(248, 251, 255, 0.36)'
      : 'rgba(14, 21, 33, 0.36)';
    const navItemHoverBg = !isDark
      ? 'rgba(250, 253, 255, 0.56)'
      : 'rgba(20, 30, 46, 0.54)';
    const navItemActiveBg = !isDark
      ? 'rgba(252, 254, 255, 0.80)'
      : 'rgba(24, 36, 54, 0.78)';
    const navItemActiveShadow = !isDark
      ? '0 5px 16px rgba(68, 96, 126, 0.12)'
      : '0 5px 18px rgba(4, 9, 18, 0.34)';
    const navItemBlurCss = blurPx > 0
      ? (isDark ? `blur(${Math.min(10, blurPx)}px) brightness(0.88)` : `blur(${Math.min(10, blurPx)}px) saturate(118%)`)
      : 'none';

    const pureShellBg = !isDark
      ? `radial-gradient(ellipse 46% 36% at 86% 14%, rgba(255, 255, 255, 0.92) 0%, rgba(255, 255, 255, 0.36) 44%, rgba(244, 247, 250, 0) 76%),
         radial-gradient(ellipse 34% 28% at 74% 34%, rgba(255, 255, 255, 0.62) 0%, rgba(232, 241, 250, 0) 72%),
         radial-gradient(ellipse 56% 42% at 14% 22%, rgba(168, 196, 224, 0.34) 0%, rgba(230, 239, 248, 0) 74%),
         radial-gradient(ellipse 48% 36% at 82% 86%, rgba(214, 224, 236, 0.42) 0%, rgba(236, 242, 248, 0) 72%),
         radial-gradient(ellipse 38% 30% at 24% 88%, rgba(186, 208, 230, 0.26) 0%, rgba(236, 242, 248, 0) 74%),
         linear-gradient(135deg, #E2EBF4 0%, #EEF3F8 48%, #E6EEF6 100%)`
      : (isNightSky
        ? `radial-gradient(circle 220px at 84% 16%, rgba(128, 166, 214, 0.13) 0%, rgba(10, 16, 26, 0) 74%),
           radial-gradient(circle 150px at 66% 32%, rgba(188, 166, 186, 0.08) 0%, rgba(10, 16, 26, 0) 72%),
           radial-gradient(circle 130px at 18% 84%, rgba(214, 186, 154, 0.09) 0%, rgba(9, 14, 24, 0) 70%),
           radial-gradient(circle 110px at 84% 86%, rgba(200, 156, 176, 0.09) 0%, rgba(9, 14, 24, 0) 72%),
           radial-gradient(circle 90px at 56% 90%, rgba(224, 202, 172, 0.07) 0%, rgba(9, 14, 24, 0) 70%),
           linear-gradient(135deg, #070C14 0%, #0D1624 48%, #09101C 100%)`
        : `radial-gradient(circle 220px at 84% 16%, rgba(170, 204, 242, 0.20) 0%, rgba(24, 34, 50, 0) 74%),
           radial-gradient(circle 150px at 66% 32%, rgba(232, 214, 226, 0.11) 0%, rgba(24, 34, 50, 0) 72%),
           radial-gradient(circle 130px at 18% 84%, rgba(248, 226, 198, 0.13) 0%, rgba(20, 28, 42, 0) 70%),
           radial-gradient(circle 110px at 84% 86%, rgba(238, 196, 212, 0.13) 0%, rgba(20, 28, 42, 0) 72%),
           radial-gradient(circle 90px at 56% 90%, rgba(255, 240, 216, 0.10) 0%, rgba(20, 28, 42, 0) 70%),
           linear-gradient(135deg, #101824 0%, #192538 48%, #131D2D 100%)`);

    const bgFilterRule = isNightSky
      ? 'filter: brightness(0.56) contrast(1.06) saturate(1.06) !important;'
      : 'filter: none !important;';

    const bgLayerImageRule = flowerState.imageDataUrl
      ? `background-image: url("${flowerState.imageDataUrl}") !important;
         background-size: cover !important;
         background-position: center !important;
         background-repeat: no-repeat !important;`
      : `background-image: ${pureShellBg} !important;
         background-size: cover !important;
         background-position: center !important;
         background-repeat: no-repeat !important;`;

    const sidebarSel = ':is([class*="bg-sidebar"], aside, [role="complementary"], [data-slot="sidebar"], [data-testid="sidebar"], [data-slot="sheet-content"], .mat-drawer, .mat-sidenav):not([role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="dialog"] *, [role="alertdialog"] *, [aria-modal="true"] *)';
    const mainAreaSel = ':is(main, [role="main"], .iframe-panel, [data-testid="chat-container"], [data-testid="conversation-panel"]):not([role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="dialog"] *, [role="alertdialog"] *, [aria-modal="true"] *)';
    const headerSel = ':is(.app-container header, .app-container [role="banner"], header, [role="banner"]):not([role="dialog"] *, [role="alertdialog"] *, [aria-modal="true"] *)';

    const cardRules = !p.smsBubble
      ? `
        /* 独立大圆角雾玻璃 AI 阅读纸页 */
        [data-testid="agent-response"],
        [data-testid="agent-message-bubble"],
        [data-testid="planner-response-text"]:not([data-testid="agent-response"] *):not([data-testid="agent-message-bubble"] *) {
          box-sizing: border-box !important;
          border-radius: 20px !important;
          background: ${cardBg} !important;
          background-color: ${cardBg} !important;
          -webkit-backdrop-filter: ${cardBlurCss} !important;
          backdrop-filter: ${cardBlurCss} !important;
          border: none !important;
          box-shadow: ${cardShadow} !important;
          padding: 14px 18px !important;
          margin: 10px 0 !important;
        }
        [data-testid="agent-response"] [data-testid="planner-response-text"],
        [data-testid="agent-message-bubble"] [data-testid="planner-response-text"] {
          background: transparent !important;
          box-shadow: none !important;
          border-radius: 0 !important;
          padding: 0 !important;
          margin: 0 !important;
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }
        /* 全圆润凝露用户气泡 */
        [data-testid="user-message-bubble"],
        [data-testid="user-message-content"]:not([data-testid="user-message-bubble"] *) {
          border-radius: 20px 20px 8px 20px !important;
          background: ${bubBg} !important;
          background-color: ${bubBg} !important;
          -webkit-backdrop-filter: ${cardBlurCss} !important;
          backdrop-filter: ${cardBlurCss} !important;
          border: none !important;
          box-shadow: ${bubShadow} !important;
          color: ${t.strong} !important;
          padding: 10px 15px !important;
        }
        @media (max-width: 768px) {
          /* 手机端由固定视口 20px 圆角雾玻璃阅读舱承托，单条回复正文通透排布 */
          [data-testid="agent-response"],
          [data-testid="agent-message-bubble"],
          [data-testid="planner-response-text"]:not([data-testid="agent-response"] *):not([data-testid="agent-message-bubble"] *) {
            border-radius: 0 !important;
            background: transparent !important;
            background-color: transparent !important;
            -webkit-backdrop-filter: none !important;
            backdrop-filter: none !important;
            border: none !important;
            box-shadow: none !important;
            padding: 4px 2px !important;
            margin: 6px 0 !important;
          }
        }
      `
      : '';

    const composerCoreSel = [
      'html body .surface-composer-card',
      'html body .surface-composer > .surface-composer-card',
      'html body [id="antigravity.agentSidePanelInputBox"] .surface-composer-card',
      'html body [id="antigravity.agentSidePanelInputBox"] > div.bg-card'
    ].join(',\n      ');
    const composerHoverSel = [
      'html body .surface-composer-card:hover:not(:focus-within)',
      'html body .surface-composer > .surface-composer-card:hover:not(:focus-within)',
      'html body [id="antigravity.agentSidePanelInputBox"] .surface-composer-card:hover:not(:focus-within)',
      'html body [id="antigravity.agentSidePanelInputBox"] > div.bg-card:hover:not(:focus-within)'
    ].join(',\n      ');
    const composerFocusSel = [
      'html body .surface-composer-card:focus-within',
      'html body .surface-composer > .surface-composer-card:focus-within',
      'html body [id="antigravity.agentSidePanelInputBox"] .surface-composer-card:focus-within',
      'html body [id="antigravity.agentSidePanelInputBox"] > div.bg-card:focus-within'
    ].join(',\n      ');

    return `
      /* === 花窗对称圆角雾玻璃与阅读仪式感 === */
      html, body, #root, #app, ga-root, .app-container,
      [class*="bg-shell"]:not([role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="dialog"] *, [role="alertdialog"] *, [aria-modal="true"] *),
      [class*="bg-background"]:not([role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="dialog"] *, [role="alertdialog"] *, [aria-modal="true"] *) {
        background-color: transparent !important;
        background-image: none !important;
      }

      ${!hasImageBg ? `
      html, body {
        background-color: ${t.canvas} !important;
        background-image: ${pureShellBg} !important;
        background-attachment: fixed !important;
        background-size: cover !important;
      }
      ` : ''}

      /* 侧栏柔雾玻璃（实时联动侧栏不透明与玻璃雾化） */
      ${sidebarSel} {
        background: ${sideBg} !important;
        background-color: ${sideBg} !important;
        -webkit-backdrop-filter: ${sideBlurCss} !important;
        backdrop-filter: ${sideBlurCss} !important;
        border: none !important;
        box-shadow: ${sideShadow} !important;
      }

      /* 顶栏：桌面端保持通透并辅以轻柔顶雾，手机端使用贴顶高对比柔雾底栏 */
      ${headerSel} {
        background: transparent !important;
        background-color: transparent !important;
        background-image: ${desktopTopbarVeil} !important;
        -webkit-backdrop-filter: none !important;
        backdrop-filter: none !important;
        border: none !important;
        box-shadow: none !important;
      }

      @media (min-width: 769px) {
        .app-container {
          box-sizing: border-box !important;
          padding: 10px !important;
          gap: 10px !important;
        }
        ${sidebarSel} {
          border-radius: 20px !important;
          overflow: hidden !important;
        }
        ${mainAreaSel} {
          border-radius: 20px !important;
          background: ${mainCabinBg} !important;
          background-color: ${mainCabinBg} !important;
          box-shadow: ${mainCabinShadow} !important;
          border: none !important;
          overflow: hidden !important;
        }
        [data-agy-fw-chat-scroll="1"] {
          -webkit-mask-image: linear-gradient(to bottom, transparent 0px, #000 18px, #000 calc(100% - 22px), transparent 100%) !important;
          mask-image: linear-gradient(to bottom, transparent 0px, #000 18px, #000 calc(100% - 22px), transparent 100%) !important;
        }
      }

      @media (max-width: 768px) {
        .app-container {
          padding: 0 !important;
          gap: 0 !important;
        }
        ${sidebarSel} {
          border-radius: 0 !important;
        }
        ${mainAreaSel} {
          border-radius: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
        }
        ${headerSel} {
          background: ${mobileTopbarBg} !important;
          background-color: ${mobileTopbarBg} !important;
          background-image: none !important;
          -webkit-backdrop-filter: ${mobileTopbarBlurCss} !important;
          backdrop-filter: ${mobileTopbarBlurCss} !important;
          box-shadow: ${mobileTopbarShadow} !important;
        }
        /* 手机端固定视口 20px 圆角雾玻璃阅读舱（与底部 24px 输入舱左右同宽对齐） */
        [data-agy-fw-chat-scroll="1"] {
          box-sizing: border-box !important;
          position: relative !important;
          margin: 8px 12px 10px 12px !important;
          width: calc(100% - 24px) !important;
          max-width: calc(100% - 24px) !important;
          border-radius: 20px !important;
          background: ${cardBg} !important;
          background-color: ${cardBg} !important;
          -webkit-backdrop-filter: ${cardBlurCss} !important;
          backdrop-filter: ${cardBlurCss} !important;
          border: none !important;
          box-shadow: ${cardShadow} !important;
          padding: 0 16px !important;
          overflow-x: hidden !important;
          overflow-y: auto !important;
          -webkit-overflow-scrolling: touch !important;
        }
        [data-agy-fw-chat-scroll="1"]::before {
          content: "" !important;
          display: block !important;
          position: sticky !important;
          top: 0 !important;
          left: 0 !important;
          right: 0 !important;
          width: calc(100% + 32px) !important;
          height: 30px !important;
          margin: 0 -16px -20px -16px !important;
          pointer-events: none !important;
          z-index: 5 !important;
          flex-shrink: 0 !important;
          background: linear-gradient(to bottom, ${cabinFadeColor} 0%, ${cabinFadeColor} 22%, ${cabinFadeMidColor} 62%, transparent 100%) !important;
        }
        [data-agy-fw-chat-scroll="1"]::after {
          content: "" !important;
          display: block !important;
          position: sticky !important;
          bottom: 0 !important;
          left: 0 !important;
          right: 0 !important;
          width: calc(100% + 32px) !important;
          height: 36px !important;
          margin: -24px -16px 0 -16px !important;
          pointer-events: none !important;
          z-index: 5 !important;
          flex-shrink: 0 !important;
          background: linear-gradient(to top, ${cabinFadeColor} 0%, ${cabinFadeColor} 24%, ${cabinFadeMidColor} 64%, transparent 100%) !important;
        }
        ${composerCoreSel} {
          box-sizing: border-box !important;
          margin-left: 12px !important;
          margin-right: 12px !important;
          width: calc(100% - 24px) !important;
          max-width: calc(100% - 24px) !important;
        }
      }

      /* 首页与侧栏导航列表：对称全圆角柔和玻璃项与上下对称渐隐 */
      [data-agy-fw-nav-item="1"] {
        box-sizing: border-box !important;
        border-radius: 16px !important;
        margin: 4px 12px !important;
        width: calc(100% - 24px) !important;
        max-width: calc(100% - 24px) !important;
        background: ${navItemBg} !important;
        background-color: ${navItemBg} !important;
        -webkit-backdrop-filter: ${navItemBlurCss} !important;
        backdrop-filter: ${navItemBlurCss} !important;
        border: none !important;
        box-shadow: none !important;
      }
      [data-agy-fw-nav-item="1"]:hover {
        background: ${navItemHoverBg} !important;
        background-color: ${navItemHoverBg} !important;
      }
      [data-agy-fw-nav-item="1"]:is([aria-current="page"], [aria-selected="true"], [data-active="true"], [data-state="active"], .active, .selected, .mat-mdc-list-item-active) {
        background: ${navItemActiveBg} !important;
        background-color: ${navItemActiveBg} !important;
        box-shadow: ${navItemActiveShadow} !important;
      }
      [data-agy-fw-list-scroll="1"] {
        overflow-x: hidden !important;
        -webkit-mask-image: linear-gradient(to bottom, transparent 0px, #000 14px, #000 calc(100% - 28px), transparent 100%) !important;
        mask-image: linear-gradient(to bottom, transparent 0px, #000 14px, #000 calc(100% - 28px), transparent 100%) !important;
      }

      ${cardRules}

      /* 悬浮雾玻璃输入舱（实时联动输入框不透明与雾化，禁用亚像素位移） */
      ${composerCoreSel} {
        border-radius: 24px !important;
        background: ${compBg} !important;
        background-color: ${compBg} !important;
        -webkit-backdrop-filter: ${compBlurCss} !important;
        backdrop-filter: ${compBlurCss} !important;
        border: none !important;
        outline: none !important;
        box-shadow: ${compShadow} !important;
        transform: none !important;
      }
      ${composerHoverSel} {
        background: ${compHoverBg} !important;
        background-color: ${compHoverBg} !important;
        border: none !important;
        outline: none !important;
        box-shadow: ${compShadowHover} !important;
        transform: none !important;
      }
      ${composerFocusSel} {
        background: ${compFocusBg} !important;
        background-color: ${compFocusBg} !important;
        border: none !important;
        outline: none !important;
        box-shadow: ${compShadowFocus} !important;
        transform: none !important;
      }

      button[data-testid="send-button"]:not(:disabled),
      .agy-send-button:not(:disabled),
      button[type="submit"]:not(:disabled),
      button[aria-label*="Send" i]:not(:disabled),
      button[aria-label*="发送"]:not(:disabled) {
        background: ${sendDewBg} !important;
        color: ${t.accentText} !important;
        border: none !important;
        border-radius: 999px !important;
        box-shadow: ${sendDewShadow} !important;
      }

      /* 正文阅读仪式感：标题柔雾光带、居中花瓣露珠分割饰、圆角水印书签引用卡、玻璃珠行内代码 */
      :is([data-markdown-root], .prose, [class*="markdown" i]) :is(h1, h2, h3) {
        position: relative !important;
        padding-bottom: 6px !important;
      }
      :is([data-markdown-root], .prose, [class*="markdown" i]) :is(h1, h2, h3)::after {
        content: "" !important;
        position: absolute !important;
        left: 0 !important;
        bottom: 0 !important;
        width: 44px !important;
        height: 3px !important;
        border-radius: 999px !important;
        background: ${titleGlow} !important;
      }
      :is([data-markdown-root], .prose, [class*="markdown" i]) hr {
        border: none !important;
        height: 14px !important;
        margin: 1.05em 0 !important;
        background-color: transparent !important;
        background-image:
          ${FLOWER_HR_ICON[t.id]},
          linear-gradient(90deg, transparent 0%, ${dividerTint} 36%, transparent 45%, transparent 55%, ${dividerTint} 64%, transparent 100%) !important;
        background-repeat: no-repeat, no-repeat !important;
        background-position: center center, center center !important;
        background-size: 46px 14px, 100% 1px !important;
        opacity: 0.92 !important;
      }
      :is([data-markdown-root], .prose, [class*="markdown" i]) hr::after {
        content: none !important;
        display: none !important;
      }
      :is([data-markdown-root], .prose, [class*="markdown" i]) blockquote {
        position: relative !important;
        background: ${quoteBg} !important;
        border: none !important;
        border-left: none !important;
        border-radius: 16px !important;
        padding: 10px 38px 10px 14px !important;
        box-shadow: none !important;
        overflow: hidden !important;
        color: ${t.textSub} !important;
      }
      :is([data-markdown-root], .prose, [class*="markdown" i]) blockquote::before {
        content: none !important;
        display: none !important;
      }
      :is([data-markdown-root], .prose, [class*="markdown" i]) blockquote::after {
        content: "" !important;
        position: absolute !important;
        top: 6px !important;
        right: 10px !important;
        width: 26px !important;
        height: 26px !important;
        pointer-events: none !important;
        background-image: ${FLOWER_QUOTE_WATERMARK[t.id]} !important;
        background-repeat: no-repeat !important;
        background-size: contain !important;
      }
      :is([data-markdown-root], .prose, [class*="markdown" i]) :not(pre) > code {
        border-radius: 999px !important;
        padding: 1px 9px !important;
        background: ${dewTagBg} !important;
        box-shadow: none !important;
      }
      pre {
        background: ${preCardBg} !important;
        border: none !important;
        border-radius: 14px !important;
      }

      /* 窗景微动氛围层（位于背景之上、界面之下） */
      #${FLOWER_FX_ID} {
        position: fixed !important;
        inset: 0 !important;
        pointer-events: none !important;
        z-index: 0 !important;
        overflow: hidden !important;
      }
      #${FLOWER_FX_ID} .agy-fw-eave-mist {
        position: absolute;
        top: 0;
        left: 8%;
        right: 8%;
        height: 24px;
        border-radius: 0 0 999px 999px;
        filter: blur(10px);
        background: ${eaveBg};
      }
      #${FLOWER_FX_ID} .agy-fw-pure-glow {
        position: absolute;
        inset: 0;
        pointer-events: none;
        animation: agyFwHaloBreath 9s ease-in-out infinite;
      }
      #${FLOWER_FX_ID} .agy-fw-pure-glow.is-dusk {
        background:
          radial-gradient(ellipse 30% 24% at 86% 18%, rgba(182, 212, 246, 0.22), transparent 72%),
          radial-gradient(ellipse 28% 22% at 15% 86%, rgba(252, 224, 194, 0.18), transparent 72%),
          radial-gradient(ellipse 26% 20% at 82% 88%, rgba(242, 198, 214, 0.16), transparent 72%);
      }
      #${FLOWER_FX_ID} .agy-fw-pure-glow.is-morning {
        background:
          radial-gradient(ellipse 36% 28% at 86% 14%, rgba(255, 255, 255, 0.56), transparent 72%),
          radial-gradient(ellipse 34% 26% at 16% 84%, rgba(255, 255, 255, 0.44), transparent 72%);
      }
      #${FLOWER_FX_ID} .agy-fw-raindrop,
      #${FLOWER_FX_ID} .agy-fw-dewdrop {
        position: absolute;
        width: 14px;
        pointer-events: none;
        will-change: transform, opacity;
        animation: agyFwDropFall var(--dur, 7.5s) cubic-bezier(0.35, 0.08, 0.65, 0.92) var(--delay, 0s) infinite;
      }
      #${FLOWER_FX_ID} .agy-fw-raindrop svg,
      #${FLOWER_FX_ID} .agy-fw-dewdrop svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      #${FLOWER_FX_ID} .agy-fw-petal {
        position: absolute;
        pointer-events: none;
        will-change: transform, opacity;
        animation: agyFwPetalDrift var(--dur, 12s) ease-in-out var(--delay, 0s) infinite;
      }
      #${FLOWER_FX_ID} .agy-fw-petal svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      #${FLOWER_FX_ID} .agy-fw-star {
        position: absolute;
        border-radius: 999px;
        pointer-events: none;
        will-change: transform, opacity;
        animation: agyFwStarPulse var(--dur, 4.8s) ease-in-out var(--delay, 0s) infinite;
      }
      #${FLOWER_FX_ID} .agy-fw-mist-beam {
        position: absolute;
        width: 44vw;
        height: 120vh;
        top: -12vh;
        pointer-events: none;
        filter: blur(28px);
        will-change: transform, opacity;
        animation: agyFwMistDrift 14s ease-in-out infinite;
      }
      #${FLOWER_FX_ID} .agy-fw-mist-beam.b1 {
        left: -10vw;
        background: linear-gradient(122deg, transparent 15%, rgba(255, 255, 255, 0.44) 48%, rgba(212, 232, 250, 0.24) 68%, transparent 86%);
      }
      #${FLOWER_FX_ID} .agy-fw-mist-beam.b2 {
        right: -12vw;
        background: linear-gradient(118deg, transparent 16%, rgba(232, 244, 255, 0.34) 46%, rgba(255, 255, 255, 0.46) 66%, transparent 86%);
        animation-duration: 17.5s;
        animation-delay: -6.5s;
      }
      @keyframes agyFwDropFall {
        0% { transform: translate3d(0, -16px, 0) scale(var(--sc, 1)); opacity: 0; }
        10% { opacity: var(--op, 0.9); }
        78% { opacity: var(--op, 0.85); }
        100% { transform: translate3d(0, 74vh, 0) scale(var(--sc, 1)); opacity: 0; }
      }
      @keyframes agyFwPetalDrift {
        0% { transform: translate3d(0, -14px, 0) rotate(0deg); opacity: 0; }
        12% { opacity: 0.88; }
        52% { transform: translate3d(calc(var(--dx, 40px) * 0.55), calc(var(--dy, 230px) * 0.52), 0) rotate(calc(var(--rot, 40deg) * 0.6)); opacity: 0.92; }
        84% { opacity: 0.72; }
        100% { transform: translate3d(var(--dx, 40px), var(--dy, 230px), 0) rotate(var(--rot, 40deg)); opacity: 0; }
      }
      @keyframes agyFwStarPulse {
        0%, 100% { opacity: 0.16; transform: scale(0.82); }
        50% { opacity: 0.88; transform: scale(1.26); }
      }
      @keyframes agyFwMistDrift {
        0%, 100% { transform: translate3d(-18px, 0, 0) rotate(-6deg); opacity: 0.52; }
        50% { transform: translate3d(24px, 14px, 0) rotate(-3deg); opacity: 0.90; }
      }
      @keyframes agyFwHaloBreath {
        0%, 100% { opacity: 0.68; }
        50% { opacity: 1; }
      }
      @media (prefers-reduced-motion: reduce) {
        #${FLOWER_FX_ID} .agy-fw-raindrop,
        #${FLOWER_FX_ID} .agy-fw-dewdrop,
        #${FLOWER_FX_ID} .agy-fw-petal,
        #${FLOWER_FX_ID} .agy-fw-star,
        #${FLOWER_FX_ID} .agy-fw-mist-beam,
        #${FLOWER_FX_ID} .agy-fw-pure-glow {
          animation: none !important;
        }
      }

      #${BG_LAYER_ID} {
        position: fixed !important;
        inset: 0 !important;
        z-index: -1 !important;
        pointer-events: none !important;
        background-color: ${t.canvas} !important;
        ${bgLayerImageRule}
        ${bgFilterRule}
      }
    `;
  }

  function buildCSS(p) {
    if (!p.enabled) return '';
    const t = THEMES[p.theme] || THEMES.sage;
    const isDark = t.mode === 'dark';
    const isFlower = isFlowerTheme(t);
    const flowerState = isFlower ? resolveFlowerBgState(p, t) : null;
    const hasBgImg = !isFlower && !!customBg;
    const isPaperbook = t.trpgDecor === 'paperbook';
    const hasEffectiveBg = isFlower ? flowerState.hasBgLayer : (hasBgImg || isPaperbook);
    const effectiveBgUrl = isFlower
      ? (flowerState.imageDataUrl || '')
      : (hasBgImg ? customBg : (isPaperbook ? (paperbookBg || PAPERBOOK_BG_URL) : ''));
    const hasHeaderImg = !!customHeader;
    const veilAlpha = clampNum(p.veilOpacity, 0, 0.95, DEFAULT_PREFS.veilOpacity);
    const headerVeilAlpha = clampNum(p.headerVeilOpacity, 0, 0.90, DEFAULT_PREFS.headerVeilOpacity);
    const sidebarAlpha = clampNum(p.sidebarOpacity, 0, 1, DEFAULT_PREFS.sidebarOpacity);
    const isChatFontOnly = p.fontScope === 'chat';
    const dlg = resolveDialoguePalette(t, p.dialogueHighlight);
    const dlgWeightShadow = isDark ? '0 0 0.3px currentColor' : '0 0 0.35px currentColor';
    const flowerCSS = (!IS_MCP_APP_FRAME && isFlower) ? buildFlowerWindowCSS(p, t, flowerState) : '';

    const composerCoreList = [
      'html body .surface-composer-card',
      'html body .surface-composer > .surface-composer-card',
      'html body [id="antigravity.agentSidePanelInputBox"] .surface-composer-card',
      'html body [id="antigravity.agentSidePanelInputBox"] > div.bg-card'
    ];
    const composerCoreSel = composerCoreList.join(',\n      ');
    const composerCoreFocusSel = composerCoreList.map(s => `${s}:focus-within`).join(',\n      ');

    // 彻底剥离 Antigravity 原生双层输入框外框（绝不使用 CSS 规范禁止的嵌套 :has()，防整块规则被 Chromium 静默丢弃）
    const composerGlowKill = `
      html body #antigravity\\.agentSidePanelInputBox,
      html body [id="antigravity.agentSidePanelInputBox"],
      html body .surface-composer,
      html body .surface-composer.bg-card-border,
      html body .agy-floating-composer-pill.surface-composer,
      html body .agy-floating-composer-expanded .surface-composer,
      html body .surface-composer:hover,
      html body .surface-composer:focus-within,
      html body [id="antigravity.agentSidePanelInputBox"]:hover,
      html body [id="antigravity.agentSidePanelInputBox"]:focus-within,
      html body .voice-glow-ring {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
        border: 0 solid transparent !important;
        border-width: 0 !important;
        border-radius: 0 !important;
        padding: 0 !important;
        outline: none !important;
        box-shadow: none !important;
        --tw-ring-shadow: 0 0 #0000 !important;
        --tw-ring-offset-shadow: 0 0 #0000 !important;
      }
      html body .voice-glow-ring {
        display: none !important;
      }
      html body #antigravity\\.agentSidePanelInputBox::before,
      html body #antigravity\\.agentSidePanelInputBox::after,
      html body .surface-composer::before,
      html body .surface-composer::after,
      html body .surface-composer-card::before,
      html body .surface-composer-card::after {
        content: none !important;
        display: none !important;
        background: none !important;
        border: none !important;
        box-shadow: none !important;
      }
    `;

    const composerInnerReset = `
      html body .surface-composer-card > div,
      html body .surface-composer-card > div.relative.w-full,
      html body div:has(> [contenteditable="true"]) {
        background: transparent !important;
        background-color: transparent !important;
        border: none !important;
        outline: none !important;
        box-shadow: none !important;
        --tw-ring-shadow: 0 0 #0000 !important;
        --tw-ring-offset-shadow: 0 0 #0000 !important;
      }
    `;

    const composerDockReserveCSS = (!IS_MCP_APP_FRAME && p.dockMode === 'composer')
      ? `
      html body #antigravity\\.agentSidePanelInputBox,
      html body [id="antigravity.agentSidePanelInputBox"] {
        padding-top: 34px !important;
      }
      `
      : '';

    const composerRule = (p.composerStyle === 'stationery'
      ? `
        ${composerGlowKill}
        ${composerDockReserveCSS}
        ${composerCoreSel} {
          background: transparent !important;
          background-color: transparent !important;
          border: none !important;
          border-bottom: 1.2px solid var(--cream-hairline-strong) !important;
          border-radius: 0 !important;
          overflow: hidden !important;
          outline: none !important;
          box-shadow: none !important;
          --tw-ring-shadow: 0 0 #0000 !important;
          --tw-ring-offset-shadow: 0 0 #0000 !important;
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }
        ${composerCoreFocusSel} {
          border-bottom-color: var(--cream-accent) !important;
        }
        ${composerInnerReset}
      `
      : `
        ${composerGlowKill}
        ${composerDockReserveCSS}
        ${composerCoreSel} {
          background: var(--cream-input-matte) !important;
          background-color: var(--cream-input-matte) !important;
          border: 1px solid transparent !important;
          outline: none !important;
          border-radius: 20px !important;
          overflow: hidden !important;
          box-shadow: none !important;
          --tw-ring-shadow: 0 0 #0000 !important;
          --tw-ring-offset-shadow: 0 0 #0000 !important;
          backdrop-filter: blur(8px) !important;
          -webkit-backdrop-filter: blur(8px) !important;
          transition: background-color 0.2s ease, border-color 0.2s ease !important;
        }
        ${composerCoreFocusSel} {
          background: var(--cream-input-matte-focus) !important;
          background-color: var(--cream-input-matte-focus) !important;
          border-color: var(--cream-hairline-strong) !important;
        }
        ${composerInnerReset}
      `);

    // 少女乌托邦 / 草莓奶龙专属：顶部极轻柔雾渐变（有自定义壁纸时自动让位给壁纸）
    const utopiaDecorCSS = (!hasBgImg && t.stripes)
      ? (t.stripes === 'strawberry'
        ? `
        html, body, [class*="bg-shell"], [class*="bg-background"] {
          background-color: #FFF7F8 !important;
          background-image: linear-gradient(
            180deg,
            rgba(244, 226, 229, 0.58) 0px,
            rgba(255, 242, 244, 0.24) 84px,
            rgba(255, 247, 248, 0) 170px
          ) !important;
          background-attachment: fixed !important;
        }
      `
        : `
        html, body, [class*="bg-shell"], [class*="bg-background"] {
          background-color: #FBF9F6 !important;
          background-image: linear-gradient(
            180deg,
            rgba(227, 236, 251, 0.55) 0px,
            rgba(246, 248, 253, 0.25) 72px,
            rgba(251, 249, 246, 0) 150px
          ) !important;
          background-attachment: fixed !important;
        }
      `)
      : '';

    const isStrawberryLace = t.lace === 'strawberry';
    const laceSvg = isStrawberryLace ? STRAWBERRY_LACE_SVG : (t.lace === 'raccoon' ? RACCOON_LACE_SVG : UTOPIA_LACE_SVG);
    const laceSelector = isStrawberryLace
      ? (IS_TOP ? 'body::after' : 'body.theme-standalone::after')
      : '.app-container header::after,\n        .app-container [role="banner"]::after,\n        body.theme-standalone::after';
    const laceBorderCSS = t.lace
      ? `
        ${laceSelector} {
          content: "";
          position: fixed;
          top: ${IS_TOP ? '48px' : '0px'};
          left: 0;
          right: 0;
          height: ${isStrawberryLace ? '24px' : (t.lace === 'raccoon' ? '11px' : '9px')};
          pointer-events: none;
          z-index: 20;
          background-image: ${laceSvg};
          background-repeat: repeat-x;
          background-position: top center;
          ${isStrawberryLace ? 'background-size: 144px 24px;' : ''}
          opacity: ${isStrawberryLace ? '0.94' : '0.9'};
        }
      `
      : '';

    // 顶部极轻径向氛围晕（有自定义壁纸时自动让位给壁纸）
    const ambientDecorCSS = (!hasBgImg && t.ambient)
      ? `
        html, body, [class*="bg-shell"], [class*="bg-background"] {
          background-color: ${t.canvas} !important;
          background-image: ${t.ambient} !important;
          background-attachment: fixed !important;
        }
      `
      : '';

    // 跑团与纸书主题专属克制氛围装饰（纸书黄页实体排版 / 烛火酒馆顶部炉火微光晕）
    const trpgDecorCSS = t.trpgDecor === 'paperbook'
      ? `
        /* 仿纸质书正文排版（移植自 纸书·无书脊黄，行距/段距跟随面板调节） */
        [data-markdown-root], .prose, [class*="markdown" i] {
          letter-spacing: 0.055em !important;
          text-align: justify !important;
          text-justify: inter-ideograph !important;
        }
        em {
          font-style: normal !important;
          color: #6E6760 !important;
        }
        h1, h2, h3 {
          text-align: center !important;
          text-indent: 0 !important;
          letter-spacing: 0.16em !important;
          color: #1F1D1B !important;
        }
        blockquote {
          text-indent: 0 !important;
          background: rgba(44, 41, 39, 0.032) !important;
          border-left: 2px solid rgba(44, 41, 39, 0.25) !important;
          border-radius: 0 !important;
          padding: 6px 12px !important;
          color: #6E6760 !important;
        }
        hr {
          border: none !important;
          height: auto !important;
          background: none !important;
          text-align: center !important;
          margin: 1.35em 0 !important;
          opacity: 0.58 !important;
        }
        hr::after {
          content: "✦   ✦   ✦";
          display: inline-block;
          font-size: 10.5px;
          letter-spacing: 0.38em;
          color: #968E86;
        }
        /* 思维链 / 工具调用 -> 书页批注风 */
        details,
        [class*="thought" i], [class*="thinking" i],
        [class*="tool-call" i], [class*="toolCall"] {
          background: rgba(44, 41, 39, 0.028) !important;
          border-left: 2px solid rgba(44, 41, 39, 0.24) !important;
          border-top: 1px dashed rgba(44, 41, 39, 0.12) !important;
          border-bottom: 1px dashed rgba(44, 41, 39, 0.12) !important;
          padding: 6px 10px 6px 12px !important;
          color: #6E6760 !important;
        }
        /* 顶栏融入书页 */
        .app-container header,
        .app-container [role="banner"] {
          background-color: rgba(239, 225, 198, 0.92) !important;
          border-bottom: 1px solid rgba(74, 58, 42, 0.16) !important;
        }
        /* 纸书沉浸隐藏滚动条 */
        ::-webkit-scrollbar { width: 0 !important; height: 0 !important; display: none !important; }
      `
      : t.trpgDecor === 'tavern'
      ? `
        ${!hasBgImg ? `
        html, body, [class*="bg-shell"], [class*="bg-background"] {
          background-color: ${t.canvas} !important;
          background-image: radial-gradient(
            ellipse 90% 170px at 50% 0%,
            rgba(201, 149, 82, 0.10),
            rgba(26, 23, 20, 0) 74%
          ) !important;
          background-attachment: fixed !important;
        }
        ` : ''}
        blockquote {
          background: rgba(201, 149, 82, 0.06) !important;
          border-left: 2px solid var(--cream-accent) !important;
          border-radius: 0 7px 7px 0 !important;
          padding: 5px 10px !important;
        }
        hr {
          border: none !important;
          border-top: 1px solid var(--cream-hairline-strong) !important;
        }
      `
      : '';

    // 全局正文首行缩进（全部皮肤通用，严格跳过引用/列表/思考栏/用户输入；开启短信气泡皮肤时由气泡排版接管）
    const paragraphIndentCSS = (p.paragraphIndent && !p.smsBubble)
      ? `
        [data-markdown-root] p,
        .prose p,
        [class*="markdown" i] p {
          text-indent: 2em !important;
        }
        blockquote p,
        li p,
        td p,
        th p,
        details p,
        pre p,
        [class*="thought" i] p,
        [class*="thinking" i] p,
        [class*="tool-call" i] p,
        [class*="toolCall"] p,
        [data-testid="user-message-content"] p,
        [contenteditable="true"] p {
          text-indent: 0 !important;
        }
      `
      : '';

    // IGS 短信风气泡皮肤（复用当前已有配色、无描边、一段话一个气泡、自动逐条弹入）
    const smsAiBubbleBg = hasEffectiveBg
      ? `rgba(${t.canvasRgb}, ${isDark ? '0.86' : '0.90'})`
      : 'var(--cream-popover)';
    const smsUserBubbleBg = 'var(--cream-accent-soft)';
    const smsAiShadow = isDark
      ? '0 3px 14px rgba(0, 0, 0, 0.30), 0 1px 3px rgba(0, 0, 0, 0.20)'
      : '0 2px 10px rgba(0, 0, 0, 0.055), 0 1px 2px rgba(0, 0, 0, 0.03)';
    const smsUserShadow = isDark
      ? '0 3px 12px rgba(0, 0, 0, 0.24)'
      : '0 2px 8px rgba(0, 0, 0, 0.045)';
    const smsRad = typeof p.smsRadius === 'number' && Number.isFinite(p.smsRadius) ? p.smsRadius : 18;
    const smsTip = smsRad <= 4 ? 0 : (smsRad <= 10 ? 2 : 3);

    const smsBubbleCSS = (!IS_MCP_APP_FRAME && p.smsBubble)
      ? `
        @keyframes agy-sms-pop-in {
          0% {
            opacity: 0;
            transform: translateY(7px) scale(0.64);
          }
          100% {
            opacity: 1;
            transform: none;
          }
        }
        @keyframes agy-sms-dot-bounce {
          0%, 60%, 100% {
            opacity: 0.32;
            transform: translateY(0);
          }
          30% {
            opacity: 0.92;
            transform: translateY(-3px);
          }
        }

        /* AI 正文：一段话 / 一条列表 / 一段引用 / 一个标题各自独立成气泡（完整兼容 Markdown，无描边，复用当前主题色板） */
        [data-markdown-root] > p,
        .prose > p,
        [class*="markdown" i] > p,
        [data-markdown-root] > blockquote,
        .prose > blockquote,
        [class*="markdown" i] > blockquote,
        [data-markdown-root] > h1,
        [data-markdown-root] > h2,
        [data-markdown-root] > h3,
        [data-markdown-root] > h4,
        [data-markdown-root] > h5,
        [data-markdown-root] > h6,
        .prose > h1,
        .prose > h2,
        .prose > h3,
        .prose > h4,
        .prose > h5,
        .prose > h6,
        [class*="markdown" i] > h1,
        [class*="markdown" i] > h2,
        [class*="markdown" i] > h3,
        [class*="markdown" i] > h4,
        [class*="markdown" i] > h5,
        [class*="markdown" i] > h6,
        [data-markdown-root] > ol > li,
        [data-markdown-root] > ul > li,
        .prose > ol > li,
        .prose > ul > li,
        [class*="markdown" i] > ol > li,
        [class*="markdown" i] > ul > li,
        [data-agy-sms-bubble="1"] {
          display: block !important;
          width: fit-content !important;
          max-width: min(92%, 620px) !important;
          box-sizing: border-box !important;
          padding: 9px 14px !important;
          margin-top: 0 !important;
          margin-bottom: 8px !important;
          margin-right: auto !important;
          border: none !important;
          border-radius: ${smsTip}px ${smsRad}px ${smsRad}px ${smsRad}px !important;
          border-top-left-radius: ${smsTip}px !important;
          border-top-right-radius: ${smsRad}px !important;
          border-bottom-right-radius: ${smsRad}px !important;
          border-bottom-left-radius: ${smsRad}px !important;
          border-start-start-radius: ${smsTip}px !important;
          border-start-end-radius: ${smsRad}px !important;
          border-end-end-radius: ${smsRad}px !important;
          border-end-start-radius: ${smsRad}px !important;
          background-color: ${smsAiBubbleBg} !important;
          ${hasEffectiveBg ? 'backdrop-filter: blur(8px) !important; -webkit-backdrop-filter: blur(8px) !important;' : ''}
          color: var(--cream-text) !important;
          box-shadow: ${smsAiShadow} !important;
          text-indent: 0 !important;
          word-break: break-word !important;
          overflow-wrap: anywhere !important;
          transform-origin: left bottom !important;
        }

        /* 顶层有序/无序列表容器去缩进，让每条列表气泡与正文气泡左侧齐平 */
        [data-markdown-root] > ol,
        [data-markdown-root] > ul,
        .prose > ol,
        .prose > ul,
        [class*="markdown" i] > ol,
        [class*="markdown" i] > ul {
          padding-left: 0 !important;
          margin-top: 0 !important;
          margin-bottom: 8px !important;
          list-style-position: inside !important;
        }
        [data-markdown-root] > ol > li,
        [data-markdown-root] > ul > li,
        .prose > ol > li,
        .prose > ul > li,
        [class*="markdown" i] > ol > li,
        [class*="markdown" i] > ul > li,
        li[data-agy-sms-bubble="1"] {
          display: list-item !important;
          list-style-position: inside !important;
        }
        /* 避免列表项内首段 <p> 把序号 1. / • 挤成单独一行 */
        li[data-agy-sms-bubble="1"] > p:first-child,
        [data-markdown-root] > ol > li > p:first-child,
        [data-markdown-root] > ul > li > p:first-child,
        .prose > ol > li > p:first-child,
        .prose > ul > li > p:first-child,
        [class*="markdown" i] > ol > li > p:first-child,
        [class*="markdown" i] > ul > li > p:first-child {
          display: inline !important;
          margin: 0 !important;
          padding: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
        }
        li[data-agy-sms-bubble="1"] > p:not(:first-child),
        [data-markdown-root] > ol > li > p:not(:first-child),
        [data-markdown-root] > ul > li > p:not(:first-child),
        .prose > ol > li > p:not(:first-child),
        .prose > ul > li > p:not(:first-child),
        [class*="markdown" i] > ol > li > p:not(:first-child),
        [class*="markdown" i] > ul > li > p:not(:first-child) {
          display: block !important;
          margin: 6px 0 0 0 !important;
          padding: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
        }
        /* 列表气泡内部嵌套子列表保持干净缩进，不套娃成二次气泡 */
        li[data-agy-sms-bubble="1"] ul,
        li[data-agy-sms-bubble="1"] ol,
        [data-markdown-root] > ol > li ul,
        [data-markdown-root] > ul > li ul,
        [data-markdown-root] > ol > li ol,
        [data-markdown-root] > ul > li ol,
        .prose > ol > li ul,
        .prose > ul > li ul,
        [class*="markdown" i] > ol > li ul,
        [class*="markdown" i] > ul > li ul {
          margin: 6px 0 0 0 !important;
          padding-left: 1.3em !important;
          list-style-position: outside !important;
        }
        li[data-agy-sms-bubble="1"] li,
        [data-markdown-root] > ol > li li,
        [data-markdown-root] > ul > li li,
        .prose > ol > li li,
        .prose > ul > li li,
        [class*="markdown" i] > ol > li li,
        [class*="markdown" i] > ul > li li {
          display: list-item !important;
          width: auto !important;
          max-width: none !important;
          padding: 0 !important;
          margin: 3px 0 !important;
          border-radius: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }
        /* 引用块气泡保持微左强调条但无外描边 */
        blockquote[data-agy-sms-bubble="1"],
        [data-markdown-root] > blockquote,
        .prose > blockquote,
        [class*="markdown" i] > blockquote {
          border-left: 3px solid var(--cream-accent) !important;
          padding: 9px 14px 9px 12px !important;
        }
        /* 表格 / 代码块在气泡流里按顺序弹入，保留自身卡片排版 */
        table[data-agy-sms-bubble="1"] {
          display: table !important;
          max-width: 100% !important;
          overflow-x: auto !important;
        }
        pre[data-agy-sms-bubble="1"] {
          display: block !important;
          width: auto !important;
          max-width: 100% !important;
          background-color: ${hasBgImg ? `rgba(${t.canvasRgb}, 0.84)` : 'var(--cream-pre-bg)'} !important;
          border: none !important;
          border-radius: 14px !important;
        }

        /* 左侧气泡统一左上角尖尖（排除用户消息） */
        [data-markdown-root] > :first-child:is(p, blockquote, h1, h2, h3, h4, h5, h6):not([data-testid="user-message-content"]),
        .prose > :first-child:is(p, blockquote, h1, h2, h3, h4, h5, h6):not([data-testid="user-message-content"]),
        [class*="markdown" i] > :first-child:is(p, blockquote, h1, h2, h3, h4, h5, h6):not([data-testid="user-message-content"]),
        [data-agy-sms-first="1"]:not([data-testid="user-message-content"]) {
          border-top-left-radius: ${smsTip}px !important;
          border-start-start-radius: ${smsTip}px !important;
        }

        /* 严格排除引用内段落 / 列表内段落 / 表格单元格 / 思考栏 / 工具调用 / 输入框内的元素 */
        blockquote p,
        li p,
        td p,
        th p,
        details p,
        details li,
        details blockquote,
        pre p,
        header p,
        nav p,
        aside p,
        [role="dialog"] p,
        [role="menu"] p,
        [class*="thought" i] p,
        [class*="thought" i] li,
        [class*="thinking" i] p,
        [class*="thinking" i] li,
        [class*="tool-call" i] p,
        [class*="tool-call" i] li,
        [class*="toolCall"] p,
        [class*="toolCall"] li,
        [contenteditable="true"] p {
          width: auto !important;
          max-width: none !important;
          padding: 0 !important;
          border-radius: 0 !important;
          background-color: transparent !important;
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
          box-shadow: none !important;
        }

        /* 用户发出的消息：剥离宿主自带的外层/内层底壳与裁切圆角，只保留单层靠右短信气泡（右上角尖尖，其余三角圆润，无描边） */
        div:has(> [data-testid="user-message-content"]),
        div:has(> div > [data-testid="user-message-content"])[class*="rounded"] {
          background: transparent !important;
          background-color: transparent !important;
          border: none !important;
          border-radius: 0 !important;
          overflow: visible !important;
          box-shadow: none !important;
          padding: 0 !important;
        }
        [data-testid="user-message-content"] {
          display: block !important;
          width: fit-content !important;
          max-width: 100% !important;
          margin-left: auto !important;
          margin-right: 0 !important;
          padding: 9px 14px !important;
          border: none !important;
          border-radius: ${smsRad}px ${smsTip}px ${smsRad}px ${smsRad}px !important;
          border-top-left-radius: ${smsRad}px !important;
          border-top-right-radius: ${smsTip}px !important;
          border-bottom-right-radius: ${smsRad}px !important;
          border-bottom-left-radius: ${smsRad}px !important;
          border-start-start-radius: ${smsRad}px !important;
          border-start-end-radius: ${smsTip}px !important;
          border-end-end-radius: ${smsRad}px !important;
          border-end-start-radius: ${smsRad}px !important;
          background-color: ${smsUserBubbleBg} !important;
          color: var(--cream-strong) !important;
          box-shadow: ${smsUserShadow} !important;
          transform-origin: right bottom !important;
        }
        [data-testid="user-message-content"] > div {
          background: transparent !important;
          background-color: transparent !important;
          border: none !important;
          box-shadow: none !important;
          padding: 0 !important;
          margin: 0 !important;
        }
        [data-testid="user-message-content"] [data-markdown-root] > p,
        [data-testid="user-message-content"] .prose > p,
        [data-testid="user-message-content"] [class*="markdown" i] > p,
        [data-testid="user-message-content"] p {
          display: block !important;
          width: auto !important;
          max-width: none !important;
          padding: 0 !important;
          margin: 0 0 4px 0 !important;
          border: none !important;
          border-radius: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
          color: inherit !important;
        }
        [data-testid="user-message-content"] p:last-child {
          margin-bottom: 0 !important;
        }

        /* 自动逐条冒出动画状态机（streaming 等待本段输出完毕，pending 等待队列节拍） */
        [data-agy-sms="streaming"],
        [data-agy-sms="pending"] {
          display: none !important;
        }
        [data-agy-sms="pop"] {
          animation: agy-sms-pop-in 0.26s cubic-bezier(0.34, 1.56, 0.64, 1) both !important;
          will-change: transform, opacity;
        }
        [data-agy-sms="shown"] {
          opacity: 1;
        }

        /* 正在输入三点微气泡（队列待弹出时浮现，完全脱离 React 节点零冲突） */
        #agy-sms-typing-pill {
          position: fixed !important;
          left: 16px !important;
          bottom: 92px !important;
          z-index: 2147483000 !important;
          display: none;
          align-items: center !important;
          gap: 5px !important;
          padding: 9px 13px !important;
          border: none !important;
          border-radius: ${Math.min(smsRad, 18)}px !important;
          border-top-left-radius: ${smsTip}px !important;
          background-color: ${smsAiBubbleBg} !important;
          color: var(--cream-text-sub) !important;
          box-shadow: ${smsAiShadow} !important;
          pointer-events: none !important;
          animation: agy-sms-pop-in 0.2s cubic-bezier(0.34, 1.56, 0.64, 1) both !important;
        }
        #agy-sms-typing-pill.is-active {
          display: inline-flex !important;
        }
        #agy-sms-typing-pill i {
          display: block !important;
          width: 5.5px !important;
          height: 5.5px !important;
          border-radius: 50% !important;
          background-color: var(--cream-accent) !important;
          animation: agy-sms-dot-bounce 1.05s ease-in-out infinite !important;
        }
        #agy-sms-typing-pill i:nth-child(2) { animation-delay: 0.14s !important; }
        #agy-sms-typing-pill i:nth-child(3) { animation-delay: 0.28s !important; }

        @media (prefers-reduced-motion: reduce) {
          [data-agy-sms="pop"],
          #agy-sms-typing-pill,
          #agy-sms-typing-pill i {
            animation: none !important;
          }
        }
      `
      : '';

    // 精装书感台词高亮（基于 CSS Custom Highlight API，零 DOM 改写，直接写入字面色值防旧内核 var 继承问题）
    const dialogueHighlightCSS = p.dialogueHighlight !== 'off'
      ? `
        ::highlight(agy-dlg-speech) {
          color: ${dlg.speech};
          text-shadow: ${dlgWeightShadow};
        }
        ::highlight(agy-dlg-quote) {
          color: ${dlg.quote};
        }
        ::highlight(agy-dlg-alt) {
          color: ${dlg.alt};
          text-shadow: ${dlgWeightShadow};
        }
        ::highlight(agy-dlg-alt-quote) {
          color: ${dlg.altQuote};
        }
      `
      : '';

    // 自定义顶栏横幅图（支持自由调节遮罩浓度，0% 为纯原图）
    const headerBgDecl = headerVeilAlpha > 0.001
      ? `linear-gradient(rgba(${t.canvasRgb}, ${headerVeilAlpha}), rgba(${t.canvasRgb}, ${headerVeilAlpha})), url("${customHeader}")`
      : `url("${customHeader}")`;
    const customHeaderCSS = (IS_TOP && hasHeaderImg)
      ? `
        .app-container header,
        .app-container [role="banner"],
        header:not([role="dialog"] *, [role="alertdialog"] *, [aria-modal="true"] *),
        [role="banner"]:not([role="dialog"] *, [role="alertdialog"] *, [aria-modal="true"] *) {
          background-color: ${t.canvas} !important;
          background-image: ${headerBgDecl} !important;
          background-size: cover !important;
          background-position: center !important;
          background-repeat: no-repeat !important;
        }
      `
      : '';

    // 有自定义背景壁纸或纸书底图时：让对话容器外层变透明，透出底层固定书页/壁纸（排除弹窗与设置窗口）
    const customBgTransparencyCSS = (!IS_MCP_APP_FRAME && hasEffectiveBg)
      ? `
        html, body, #root, #app, ga-root, .app-container,
        [class*="bg-shell"]:not([role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="dialog"] *, [role="alertdialog"] *, [aria-modal="true"] *),
        [class*="bg-background"]:not([role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="dialog"] *, [role="alertdialog"] *, [aria-modal="true"] *) {
          background-color: transparent !important;
          background-image: none !important;
        }
        /* 严禁覆写 body > * 的 position/z-index，避免将原生 fixed 模态弹窗/遮罩打回文档流底部 */
        ${!hasHeaderImg ? `
        /* 确保对话流清晰可读，顶部/底部栏略带磨砂 */
        header:not([role="dialog"] *, [role="alertdialog"] *, [aria-modal="true"] *),
        [role="banner"]:not([role="dialog"] *, [role="alertdialog"] *, [aria-modal="true"] *) {
          background-color: rgba(${t.canvasRgb}, ${isPaperbook && !hasBgImg ? '0.88' : '0.80'}) !important;
          backdrop-filter: blur(10px) !important;
          -webkit-backdrop-filter: blur(10px) !important;
        }
        ` : ''}
        ${hasBgImg ? `
        /* 背景贴图模式下侧栏按自由不透明度半透（弹窗与设置窗口单独保护） */
        :is([class*="bg-sidebar"], aside, [role="complementary"], [data-slot="sidebar"], [data-testid="sidebar"], [data-slot="sheet-content"], .mat-drawer, .mat-sidenav):not([role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="dialog"] *, [role="alertdialog"] *, [aria-modal="true"] *) {
          background-color: rgba(${t.canvasRgb}, ${sidebarAlpha}) !important;
        }
        ` : ''}
      `
      : '';

    return `
      :root,
      html,
      body,
      body.theme-standalone,
      body.theme-light,
      body.theme-dark,
      .theme-standalone,
      .theme-light,
      .theme-dark,
      .dark,
      [data-theme="dark"],
      [data-theme="light"],
      ga-root {
        color-scheme: ${isDark ? 'dark only' : 'light only'} !important;

        --cream-canvas: ${t.canvas};
        --cream-sidebar: ${t.sidebar};
        --cream-popover: ${t.popover};
        --cream-pre-bg: ${t.preBg};
        --cream-oat: ${t.oat};
        --cream-input-matte: ${t.inputMatte};
        --cream-input-matte-focus: ${t.inputMatteFocus};
        --cream-code-bg: ${t.codeBg};
        --cream-text: ${t.text};
        --cream-strong: ${t.strong};
        --cream-text-sub: ${t.textSub};
        --cream-text-muted: ${t.textMuted};
        --cream-accent: ${t.accent};
        --cream-accent-text: ${t.accentText};
        --cream-accent-soft: ${t.accentSoft};
        --cream-hairline: ${t.hairline};
        --cream-hairline-strong: ${t.hairlineStrong};
        --cream-dialogue: ${dlg.speech};
        --cream-dialogue-q: ${dlg.quote};
        --cream-dialogue-alt: ${dlg.alt};
        --cream-dialogue-alt-q: ${dlg.altQuote};

        --cream-font-size: ${p.fontSize}px;
        --cream-font-weight: ${p.fontWeight};
        --cream-strong-weight: ${Math.min(800, Math.max(600, p.fontWeight + 200))};
        --cream-line-height: ${p.lineHeight};
        --cream-para-gap: ${p.paragraphGap}em;
        --cream-font-family: ${resolveActiveFont(p).stack};
        ${resolveActiveFont(p).family ? `
        --font-sans: var(--cream-font-family) !important;
        --mat-sys-plain-font: var(--cream-font-family) !important;
        --mat-sys-brand-font: var(--cream-font-family) !important;
        ` : ''}

        /* --- Antigravity iframe 原生核心变量 --- */
        --background: ${(!IS_MCP_APP_FRAME && hasEffectiveBg) ? 'transparent' : t.canvas} !important;
        --foreground: ${t.text} !important;
        --shell: ${(!IS_MCP_APP_FRAME && hasEffectiveBg) ? 'transparent' : t.canvas} !important;
        --sidebar: ${(!IS_MCP_APP_FRAME && hasBgImg) ? `rgba(${t.canvasRgb}, ${sidebarAlpha})` : t.sidebar} !important;
        --sidebar-secondary: ${t.sidebarSec} !important;
        --sidebar-muted: ${t.sidebarMuted} !important;
        --card: transparent !important;
        --card-foreground: ${t.text} !important;
        --card-border: transparent !important;
        --glass: ${t.canvas} !important;
        --glass-border: transparent !important;
        --glass-highlight: transparent !important;
        --popover: ${t.popover} !important;
        --popover-foreground: ${t.text} !important;
        --surface: ${t.canvas} !important;
        --primary: ${t.accent} !important;
        --primary-foreground: ${t.accentText} !important;
        --cta: ${t.accent} !important;
        --cta-foreground: ${t.accentText} !important;
        --secondary: ${t.oat} !important;
        --secondary-foreground: ${t.text} !important;
        --muted: ${t.oat} !important;
        --muted-foreground: ${t.textSub} !important;
        --placeholder: ${t.textMuted} !important;
        --accent: ${t.accentSoft} !important;
        --accent-foreground: ${t.text} !important;
        --border: ${t.hairline} !important;
        --input: transparent !important;
        --ring: ${t.accent} !important;
        --focus-ring-color: ${t.accentSoft} !important;
        --focus-ring-offset-color: transparent !important;
        --tw-ring-offset-color: ${t.canvas} !important;
        --scrim: ${t.scrim} !important;
        --rt-color-white: ${t.canvas} !important;
        --rt-color-dark: ${t.text} !important;

        /* --- 外壳 Angular Material 3 (--mat-sys-*) 与 --ga-* 变量 --- */
        --mat-sys-surface: ${t.canvas} !important;
        --mat-sys-surface-dim: ${t.sidebar} !important;
        --mat-sys-surface-bright: ${t.popover} !important;
        --mat-sys-surface-container-lowest: ${t.popover} !important;
        --mat-sys-surface-container-low: ${t.canvas} !important;
        --mat-sys-surface-container: ${t.sidebar} !important;
        --mat-sys-surface-container-high: ${t.oat} !important;
        --mat-sys-surface-container-highest: ${t.oatDeep} !important;
        --mat-sys-background: ${t.canvas} !important;
        --mat-sys-on-background: ${t.text} !important;
        --mat-sys-on-surface: ${t.text} !important;
        --mat-sys-on-surface-variant: ${t.textSub} !important;
        --mat-sys-outline: ${t.hairlineStrong} !important;
        --mat-sys-outline-variant: ${t.hairline} !important;
        --mat-sys-primary: ${t.accent} !important;
        --mat-sys-on-primary: ${t.accentText} !important;
        --mat-sys-primary-container: ${t.accentSoft} !important;
        --mat-sys-on-primary-container: ${t.text} !important;
        --mat-sys-secondary: ${t.textSub} !important;
        --mat-sys-secondary-container: ${t.oat} !important;
        --mat-sys-on-secondary-container: ${t.text} !important;
        --mat-sys-inverse-surface: ${t.text} !important;
        --mat-sys-inverse-on-surface: ${t.canvas} !important;

        --ga-font-family: var(--cream-font-family) !important;
        --ga-font-family-brand: var(--cream-font-family) !important;
        ${isChatFontOnly ? '' : `
        --ga-font-size-base: ${p.fontSize}px !important;
        --ga-font-size-sm: ${Math.max(10.5, p.fontSize - 1)}px !important;
        --ga-font-size-xs: ${Math.max(10, p.fontSize - 2)}px !important;
        `}
      }

      html, body, ga-root, .app-container, .iframe-panel, .skip-to-content-link, iframe {
        background-color: var(--cream-canvas) !important;
        color: var(--cream-text) !important;
        font-family: var(--cream-font-family) !important;
        ${isChatFontOnly ? '' : `
        font-size: var(--cream-font-size) !important;
        font-weight: var(--cream-font-weight) !important;
        line-height: var(--cream-line-height) !important;
        letter-spacing: 0.02em !important;
        `}
        -webkit-font-smoothing: antialiased !important;
        transition: background-color 0.22s ease, color 0.22s ease;
      }

      ${resolveActiveFont(p).family ? `
      /* 全页面统一切换所选字体，同时保护原生图标字体与等宽代码字体 */
      body, ga-root, .app-container, button, input, textarea, select,
      [data-markdown-root], [data-markdown-scope], .prose, [class*="markdown" i],
      [data-testid="agent-response"], [data-testid="agent-message-bubble"],
      [data-testid="planner-response-text"], [data-testid="user-message-content"],
      [data-testid="user-message-bubble"], [contenteditable="true"],
      [role="dialog"], [role="menu"], [role="listbox"] {
        font-family: var(--cream-font-family) !important;
      }
      mat-icon, .mat-icon, .material-icons, [class*="material-symbols"] {
        font-family: "Material Symbols Outlined", "Material Symbols Rounded", "Material Icons", "Google Symbols" !important;
      }
      code, pre, kbd, samp, .font-mono, [class*="font-mono"] {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
      }
      ` : ''}

      .app-container header,
      .app-container [role="banner"] {
        background-color: var(--cream-canvas) !important;
        color: var(--cream-text) !important;
      }

      /* 消除右上角 Google 头像栏异色方块 */
      .boqOnegoogleliteOgbOneGoogleBar,
      .boqOnegoogleliteOgbOneGoogleBar > *,
      .boqOnegoogleliteOgbOneGoogleBar header,
      .boqOnegoogleliteOgbOneGoogleBar div:not([role="dialog"]),
      .boqOnegoogleliteOgbOneGoogleBar a,
      [class^="gb_"]:not([role="dialog"]),
      [class*=" gb_"]:not([role="dialog"]) {
        background: transparent !important;
        background-color: transparent !important;
        box-shadow: none !important;
      }

      ${p.paperGrain && !hasEffectiveBg ? `
      body::before {
        content: "";
        position: fixed;
        inset: 0;
        pointer-events: none;
        opacity: ${t.grainOpacity};
        z-index: 99990;
        background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
      }
      ` : ''}

      /* 极弱卡片感 */
      [class*="shadow"] {
        box-shadow: none !important;
      }

      [class*="bg-shell"], [class*="bg-background"] {
        background-color: var(--cream-canvas) !important;
      }

      [class*="bg-sidebar"],
      aside,
      [role="complementary"],
      [data-slot="sidebar"],
      [data-slot="sheet-content"],
      .mat-drawer,
      .mat-sidenav {
        background-color: var(--cream-sidebar) !important;
        color: var(--cream-text) !important;
      }

      .cdk-overlay-backdrop,
      [data-slot="sheet-overlay"] {
        background-color: var(--scrim) !important;
      }

      [class*="bg-card"] {
        background-color: transparent !important;
        border-color: transparent !important;
      }

      [class*="border-card-border"], [class*="border-glass-border"] {
        border-color: transparent !important;
      }

      [class*="bg-black"], [class*="bg-zinc-9"], [class*="bg-neutral-9"],
      [class*="bg-gray-9"], [class*="bg-slate-9"]${isDark ? ', [class*="bg-white"]' : ''} {
        background-color: ${(!IS_MCP_APP_FRAME && hasEffectiveBg) ? 'transparent' : 'var(--cream-canvas)'} !important;
        color: var(--cream-text) !important;
      }

      ${isDark ? `
      [class*="text-black"], [class*="text-gray-9"], [class*="text-zinc-9"],
      [class*="text-neutral-9"], [class*="text-slate-9"],
      [class*="text-gray-8"], [class*="text-zinc-8"], [class*="text-neutral-8"] {
        color: var(--cream-text) !important;
      }
      ` : ''}

      ${isChatFontOnly ? `
      /* 对话正文排版（仅作用于对话正文与用户消息，隔离侧边栏及外壳 UI） */
      :is([data-markdown-root], .prose, [class*="markdown" i], [data-testid="planner-response-text"], [data-testid="user-message-content"]),
      :is([data-markdown-root], .prose, [class*="markdown" i], [data-testid="agent-response"], [data-testid="planner-response-text"]) :is(p, li, blockquote, td, th, dd, dt, .whitespace-pre-wrap),
      [data-testid="user-message-content"] :is(p, div, span, .whitespace-pre-wrap):not(button):not([role="button"]) {
        font-size: var(--cream-font-size) !important;
        font-weight: var(--cream-font-weight) !important;
        line-height: var(--cream-line-height) !important;
        letter-spacing: 0.02em !important;
        color: var(--cream-text) !important;
      }
      ` : `
      /* 全局排版与 Markdown（字重 / 行距 / 段距全皮肤统一受控） */
      p, li, blockquote, td, th, dd, dt, .prose, [class*="markdown" i] {
        font-size: var(--cream-font-size) !important;
        font-weight: var(--cream-font-weight) !important;
        line-height: var(--cream-line-height) !important;
        color: var(--cream-text) !important;
      }
      `}

      [data-markdown-root] p,
      .prose p,
      [class*="markdown" i] p {
        margin-top: 0 !important;
        margin-bottom: var(--cream-para-gap) !important;
      }

      [data-markdown-root] p:last-child,
      .prose p:last-child,
      [class*="markdown" i] p:last-child,
      [contenteditable="true"] p,
      li > p:last-child,
      blockquote > p:last-child {
        margin-bottom: 0 !important;
      }

      strong, b {
        color: var(--cream-strong) !important;
        font-weight: var(--cream-strong-weight) !important;
      }

      ${isChatFontOnly ? `
      :is([data-markdown-root], .prose, [class*="markdown" i], [data-testid="agent-response"], [data-testid="planner-response-text"]) h1 { font-size: calc(var(--cream-font-size) + 4px) !important; font-weight: var(--cream-strong-weight) !important; color: var(--cream-strong) !important; line-height: 1.4 !important; }
      :is([data-markdown-root], .prose, [class*="markdown" i], [data-testid="agent-response"], [data-testid="planner-response-text"]) h2 { font-size: calc(var(--cream-font-size) + 2.5px) !important; font-weight: var(--cream-strong-weight) !important; color: var(--cream-strong) !important; line-height: 1.45 !important; }
      :is([data-markdown-root], .prose, [class*="markdown" i], [data-testid="agent-response"], [data-testid="planner-response-text"]) :is(h3, h4) { font-size: calc(var(--cream-font-size) + 1px) !important; font-weight: var(--cream-strong-weight) !important; color: var(--cream-strong) !important; line-height: 1.5 !important; }
      ` : `
      h1 { font-size: calc(var(--cream-font-size) + 3px) !important; font-weight: var(--cream-strong-weight) !important; color: var(--cream-strong) !important; }
      h2 { font-size: calc(var(--cream-font-size) + 2px) !important; font-weight: var(--cream-strong-weight) !important; color: var(--cream-strong) !important; }
      h3, h4 { font-size: calc(var(--cream-font-size) + 0.5px) !important; font-weight: var(--cream-strong-weight) !important; color: var(--cream-strong) !important; }
      `}

      blockquote {
        border-left: 2px solid var(--cream-accent) !important;
        background: transparent !important;
        padding: 3px 0 3px 10px !important;
        color: var(--cream-text-sub) !important;
      }

      code {
        background: var(--cream-code-bg) !important;
        color: var(--cream-text) !important;
        ${isChatFontOnly ? '' : 'font-size: calc(var(--cream-font-size) - 1.5px) !important;'}
        padding: 1px 5px !important;
        border-radius: 5px !important;
      }
      ${isChatFontOnly ? `
      :is([data-markdown-root], .prose, [class*="markdown" i], [data-testid="agent-response"], [data-testid="planner-response-text"]) code {
        font-size: max(12px, calc(var(--cream-font-size) - 1.5px)) !important;
      }
      ` : ''}

      pre {
        background: ${hasBgImg ? `rgba(${t.canvasRgb}, 0.82)` : 'var(--cream-pre-bg)'} !important;
        border: 1px solid var(--cream-hairline) !important;
        border-radius: 10px !important;
        padding: 9px 11px !important;
        box-shadow: none !important;
      }
      pre code {
        background: transparent !important;
        padding: 0 !important;
      }

      a, .context-scope-mention, [class*="mention" i] {
        color: var(--cream-accent) !important;
      }

      /* 思考过程 / 工具调用压成轻折叠细注脚 */
      details,
      [class*="thought" i], [class*="thinking" i],
      [class*="tool-call" i], [class*="toolCall"] {
        background: transparent !important;
        border: none !important;
        border-left: 1.5px solid var(--cream-hairline-strong) !important;
        border-radius: 0 !important;
        padding: 2px 0 2px 10px !important;
        margin: 5px 0 !important;
        box-shadow: none !important;
        font-size: ${isChatFontOnly ? 'clamp(11.5px, calc(var(--cream-font-size) - 2px), 13.5px)' : 'calc(var(--cream-font-size) - 1px)'} !important;
        color: var(--cream-text-sub) !important;
      }

      ${isChatFontOnly ? `
      /* 侧边栏、顶栏、导航、弹窗、菜单字号隔离保护 */
      :is(aside, nav, header, [role="banner"], [role="complementary"], [role="navigation"], [role="menu"], [role="listbox"], [role="dialog"], [data-slot="sidebar"], [data-testid="sidebar"], [class*="sidebar" i], .mat-drawer, .mat-sidenav) :is([data-markdown-root], .prose, [class*="markdown" i], [data-testid="planner-response-text"], [data-testid="user-message-content"], p, li, blockquote, h1, h2, h3, h4, code) {
        font-size: revert !important;
        line-height: revert !important;
        font-weight: revert !important;
        letter-spacing: revert !important;
      }
      ` : ''}

      /* 用量、额度、上下文与缓存保留 */
      [class*="usage" i], [class*="quota" i], [class*="token" i],
      [class*="cache" i], [class*="context" i], [role="progressbar"] {
        visibility: visible !important;
        opacity: 1 !important;
      }

      progress, [role="progressbar"] > div {
        accent-color: var(--cream-accent) !important;
      }

      /* 底部输入框 */
      ${composerRule}

      [contenteditable="true"],
      div:has(> [contenteditable="true"]),
      textarea {
        background: transparent !important;
        background-color: transparent !important;
        border: none !important;
        outline: none !important;
        box-shadow: none !important;
        color: var(--cream-text) !important;
        font-family: var(--cream-font-family) !important;
        font-size: var(--cream-font-size) !important;
        font-weight: var(--cream-font-weight) !important;
        line-height: 1.55 !important;
        caret-color: var(--cream-accent) !important;
      }

      button[data-testid="send-button"],
      .agy-send-button,
      button[type="submit"],
      button[aria-label*="Send" i],
      button[aria-label*="发送"] {
        background-color: var(--cream-accent) !important;
        color: var(--cream-accent-text) !important;
        border: none !important;
        border-radius: 999px !important;
        box-shadow: none !important;
      }

      button[data-testid="send-button"] svg,
      .agy-send-button svg {
        color: var(--cream-accent-text) !important;
        stroke: currentColor !important;
        opacity: 1 !important;
      }

      button[data-testid="send-button"]:disabled,
      .agy-send-button:disabled {
        background-color: var(--cream-accent-soft) !important;
        color: var(--cream-accent) !important;
        opacity: 1 !important;
      }

      button[data-testid="send-button"]:disabled svg,
      .agy-send-button:disabled svg {
        color: var(--cream-accent) !important;
        stroke: currentColor !important;
      }

      [role="menu"], [role="listbox"], [role="dialog"], .mat-mdc-menu-panel {
        background-color: var(--cream-popover) !important;
        color: var(--cream-text) !important;
        border: 1px solid var(--cream-hairline-strong) !important;
        box-shadow: ${t.panelShadow} !important;
      }

      /* 少女乌托邦条纹/蕾丝、主题轻氛围晕、跑团氛围装饰、首行缩进、IGS 短信气泡皮肤、台词高亮 & 自定义贴图薄纱层 */
      ${utopiaDecorCSS}
      ${ambientDecorCSS}
      ${laceBorderCSS}
      ${trpgDecorCSS}
      ${paragraphIndentCSS}
      ${smsBubbleCSS}
      ${dialogueHighlightCSS}
      ${!isFlower ? customBgTransparencyCSS : ''}
      ${customHeaderCSS}
      ${flowerCSS}

      /* 弹窗与设置窗口底色保护：自定义壁纸或纸书/花窗底图模式下保持实体底色不叠字 */
      [role="dialog"], [role="alertdialog"], [aria-modal="true"] {
        --background: var(--cream-popover) !important;
        --shell: var(--cream-popover) !important;
        --sidebar: var(--cream-sidebar) !important;
      }
      [role="dialog"], [role="alertdialog"], .mat-mdc-dialog-surface {
        background-color: var(--cream-popover) !important;
        color: var(--cream-text) !important;
        box-shadow: ${t.panelShadow} !important;
      }
      :is([role="dialog"], [role="alertdialog"], [aria-modal="true"]) :is([class*="bg-background"], [class*="bg-shell"]) {
        background-color: var(--cream-popover) !important;
      }

      ${!isFlower ? `
      #${BG_LAYER_ID} {
        position: fixed !important;
        inset: 0 !important;
        z-index: -1 !important;
        pointer-events: none !important;
        background-color: ${t.canvas} !important;
        ${hasBgImg
          ? `background-image: ${veilAlpha > 0.001
              ? `linear-gradient(rgba(${t.canvasRgb}, ${veilAlpha}), rgba(${t.canvasRgb}, ${veilAlpha})), url("${effectiveBgUrl}")`
              : `url("${effectiveBgUrl}")`} !important;
             background-size: cover !important;
             background-position: center !important;
             background-repeat: no-repeat !important;`
          : `background-image: url("${effectiveBgUrl}") !important;
             background-size: 100% auto !important;
             background-position: center top !important;
             background-repeat: repeat-y !important;`}
      }
      ` : ''}

      ::-webkit-scrollbar { width: 3px; height: 3px; }
      ::-webkit-scrollbar-thumb { background: var(--cream-hairline-strong); border-radius: 99px; }
      ::-webkit-scrollbar-track { background: transparent; }

      #agy-cream-panel,
      #${QR_DOCK_ID} {
        scrollbar-width: none !important;
        -ms-overflow-style: none !important;
      }
      #agy-cream-panel::-webkit-scrollbar,
      #${QR_DOCK_ID}::-webkit-scrollbar {
        width: 0 !important;
        height: 0 !important;
        display: none !important;
      }
    `;
  }

  function renderBgLayer() {
    if (IS_MCP_APP_FRAME || !document.body) return;
    let layer = document.getElementById(BG_LAYER_ID);
    const t = THEMES[prefs.theme] || THEMES.sage;
    const needLayer = prefs.enabled && (
      isFlowerTheme(t)
        ? resolveFlowerBgState(prefs, t).hasBgLayer
        : (!!customBg || prefs.theme === 'paperbook')
    );
    if (!needLayer) {
      if (layer) layer.remove();
      return;
    }
    if (!layer) {
      layer = document.createElement('div');
      layer.id = BG_LAYER_ID;
      document.body.insertBefore(layer, document.body.firstChild);
    }
  }

  function renderFlowerFxLayer() {
    if (IS_MCP_APP_FRAME || !document.body) return;
    let fx = document.getElementById(FLOWER_FX_ID);
    const t = THEMES[prefs.theme] || THEMES.sage;
    const flowerActive = prefs.enabled && isFlowerTheme(t);
    const flowerCfg = flowerActive ? getFlowerCfg(prefs, t.id) : null;
    const needFx = Boolean(flowerActive && flowerCfg && flowerCfg.fxEnabled);
    if (!needFx) {
      if (fx) fx.remove();
      return;
    }
    const isPure = resolveFlowerBgState(prefs, t).effectiveBgMode === 'pure';
    const fxSig = `${t.id}|${isPure ? 'pure' : 'img'}`;
    if (!fx) {
      fx = document.createElement('div');
      fx.id = FLOWER_FX_ID;
      fx.setAttribute('aria-hidden', 'true');
      fx.setAttribute('data-ag-rewrite-ignore', '1');
      const bgLayer = document.getElementById(BG_LAYER_ID);
      if (bgLayer && bgLayer.parentElement === document.body) {
        bgLayer.insertAdjacentElement('afterend', fx);
      } else {
        document.body.insertBefore(fx, document.body.firstChild);
      }
    }
    if (fx.dataset.fxSig !== fxSig) {
      fx.dataset.fxSig = fxSig;
      buildFlowerFxNodes(fx, t.id, isPure);
    }
  }

  // =========================================================
  // 花窗主题轻量 DOM 布局标记器（识别真实对话滚动舱与导航列表项）
  // =========================================================
  const FLOWER_CHAT_SCROLL_ATTR = 'data-agy-fw-chat-scroll';
  const FLOWER_NAV_ITEM_ATTR = 'data-agy-fw-nav-item';
  const FLOWER_LIST_SCROLL_ATTR = 'data-agy-fw-list-scroll';
  const FLOWER_EXCLUDED_ZONE_SEL = [
    '[role="dialog"]',
    '[role="alertdialog"]',
    '[aria-modal="true"]',
    '[role="menu"]',
    '[role="listbox"]',
    'header',
    '[role="banner"]',
    '.surface-composer',
    '.surface-composer-card',
    '[id="antigravity.agentSidePanelInputBox"]',
    '[data-testid="agent-input-box"]',
    '#agy-cream-switcher-host',
    '#agy-cream-qr-dock',
    '#agy-cream-panel',
    '[data-ag-rewrite-ignore="1"]'
  ].join(', ');
  const FLOWER_SIDEBAR_ZONE_SEL = 'aside, nav, [role="navigation"], [role="complementary"], [data-slot="sidebar"], [data-testid="sidebar"], [class*="sidebar" i], .mat-drawer, .mat-sidenav';
  const FLOWER_CHAT_ANCHOR_SEL = '[data-testid="agent-response"], [data-testid="agent-message-bubble"], [data-testid="planner-response-text"], [data-testid="user-message-content"], [data-testid="user-message-bubble"], [data-markdown-root]';
  const FLOWER_NAV_CANDIDATE_SEL = 'a, button, [role="listitem"], [role="treeitem"], .mat-mdc-list-item, [role="option"], [data-testid*="conversation" i], [data-testid*="project" i], [data-testid*="nav" i], [class*="list-item" i], [class*="nav-item" i], [class*="rounded-r"]';
  const flowerOneSideSeen = new WeakSet();
  let flowerLayoutTimer = null;
  let flowerLayoutObserver = null;

  function isFlowerScrollableY(el) {
    if (!el || el.nodeType !== 1 || el === document.body || el === document.documentElement) return false;
    let cs;
    try { cs = window.getComputedStyle(el); } catch { return false; }
    if (!cs) return false;
    const oy = cs.overflowY || '';
    if (oy !== 'auto' && oy !== 'scroll' && oy !== 'overlay') return false;
    const rect = el.getBoundingClientRect();
    return rect.width >= 160 && rect.height >= 120;
  }

  function isFlowerExcludedEl(el) {
    if (!el || el.nodeType !== 1) return true;
    return Boolean(el.closest(FLOWER_EXCLUDED_ZONE_SEL));
  }

  function clearFlowerLayoutMarks() {
    if (flowerLayoutTimer) {
      clearTimeout(flowerLayoutTimer);
      flowerLayoutTimer = null;
    }
    if (!document.documentElement) return;
    const nodes = document.querySelectorAll(`[${FLOWER_CHAT_SCROLL_ATTR}], [${FLOWER_NAV_ITEM_ATTR}], [${FLOWER_LIST_SCROLL_ATTR}]`);
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].removeAttribute(FLOWER_CHAT_SCROLL_ATTR);
      nodes[i].removeAttribute(FLOWER_NAV_ITEM_ATTR);
      nodes[i].removeAttribute(FLOWER_LIST_SCROLL_ATTR);
    }
  }

  function stopFlowerLayoutObserver() {
    if (flowerLayoutObserver) {
      try { flowerLayoutObserver.disconnect(); } catch { /* ignore */ }
      flowerLayoutObserver = null;
    }
  }

  function syncFlowerLayoutMarks() {
    if (IS_MCP_APP_FRAME || !document.body) return;
    const t = THEMES[prefs.theme] || THEMES.sage;
    if (!prefs.enabled || !isFlowerTheme(t)) {
      stopFlowerLayoutObserver();
      clearFlowerLayoutMarks();
      return;
    }

    // 1. 识别真实对话垂直滚动容器
    let chatScrollTarget = null;
    const anchors = document.querySelectorAll(FLOWER_CHAT_ANCHOR_SEL);
    if (anchors.length) {
      const scoreMap = new Map();
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        if (isFlowerExcludedEl(a) || a.closest(FLOWER_SIDEBAR_ZONE_SEL)) continue;
        let cur = a.parentElement;
        while (cur && cur !== document.body && cur !== document.documentElement) {
          if (isFlowerExcludedEl(cur) || cur.matches(FLOWER_SIDEBAR_ZONE_SEL)) break;
          if (isFlowerScrollableY(cur)) {
            scoreMap.set(cur, (scoreMap.get(cur) || 0) + 1);
            break;
          }
          cur = cur.parentElement;
        }
      }
      let bestScore = -1;
      for (const [el, count] of scoreMap.entries()) {
        if (count > bestScore) {
          bestScore = count;
          chatScrollTarget = el;
        }
      }
    }

    const prevChats = document.querySelectorAll(`[${FLOWER_CHAT_SCROLL_ATTR}]`);
    for (let i = 0; i < prevChats.length; i++) {
      if (prevChats[i] !== chatScrollTarget) prevChats[i].removeAttribute(FLOWER_CHAT_SCROLL_ATTR);
    }
    if (chatScrollTarget && chatScrollTarget.getAttribute(FLOWER_CHAT_SCROLL_ATTR) !== '1') {
      chatScrollTarget.setAttribute(FLOWER_CHAT_SCROLL_ATTR, '1');
    }

    // 2. 识别侧栏与手机首页导航列表项及列表滚动区
    const navTargets = new Set();
    const listScrollTargets = new Set();
    const roots = [];
    const sideRoots = document.querySelectorAll(FLOWER_SIDEBAR_ZONE_SEL);
    for (let i = 0; i < sideRoots.length; i++) {
      if (!isFlowerExcludedEl(sideRoots[i])) roots.push(sideRoots[i]);
    }
    if (!chatScrollTarget) {
      const mainRoots = document.querySelectorAll('main, [role="main"], .app-container');
      for (let i = 0; i < mainRoots.length; i++) {
        if (!isFlowerExcludedEl(mainRoots[i])) roots.push(mainRoots[i]);
      }
      if (!roots.length) roots.push(document.body);
    }

    const candidateSet = new Set();
    for (let r = 0; r < roots.length; r++) {
      const root = roots[r];
      const list = root.querySelectorAll(FLOWER_NAV_CANDIDATE_SEL);
      for (let i = 0; i < list.length; i++) candidateSet.add(list[i]);
    }

    const matchedList = [];
    for (const el of candidateSet) {
      if (isFlowerExcludedEl(el)) continue;
      if (chatScrollTarget && (el === chatScrollTarget || chatScrollTarget.contains(el))) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 140 || rect.height < 28 || rect.height > 68) continue;

      let cs;
      try { cs = window.getComputedStyle(el); } catch { continue; }
      if (!cs || cs.display === 'none' || cs.visibility === 'hidden') continue;

      const tl = parseFloat(cs.borderTopLeftRadius) || 0;
      const tr = parseFloat(cs.borderTopRightRadius) || 0;
      const bl = parseFloat(cs.borderBottomLeftRadius) || 0;
      const br = parseFloat(cs.borderBottomRightRadius) || 0;
      const hasOneSideRadius = (tl <= 1 && tr >= 8) || (bl <= 1 && br >= 8);
      if (hasOneSideRadius) flowerOneSideSeen.add(el);

      const isSemanticNav = el.matches('a, button, [role="listitem"], [role="treeitem"], .mat-mdc-list-item, [role="option"]');
      if (hasOneSideRadius || flowerOneSideSeen.has(el) || isSemanticNav) {
        matchedList.push(el);
      }
    }

    // 只保留最内层实际列表项，防止父子同时缩进
    for (let i = 0; i < matchedList.length; i++) {
      const el = matchedList[i];
      let hasChildMatch = false;
      for (let j = 0; j < matchedList.length; j++) {
        if (i !== j && el.contains(matchedList[j])) {
          hasChildMatch = true;
          break;
        }
      }
      if (!hasChildMatch) navTargets.add(el);
    }

    for (const item of navTargets) {
      let cur = item.parentElement;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        if (cur === chatScrollTarget || isFlowerExcludedEl(cur)) break;
        if (isFlowerScrollableY(cur)) {
          listScrollTargets.add(cur);
          break;
        }
        cur = cur.parentElement;
      }
    }

    const prevNavs = document.querySelectorAll(`[${FLOWER_NAV_ITEM_ATTR}]`);
    for (let i = 0; i < prevNavs.length; i++) {
      if (!navTargets.has(prevNavs[i])) prevNavs[i].removeAttribute(FLOWER_NAV_ITEM_ATTR);
    }
    for (const item of navTargets) {
      if (item.getAttribute(FLOWER_NAV_ITEM_ATTR) !== '1') {
        item.setAttribute(FLOWER_NAV_ITEM_ATTR, '1');
      }
    }

    const prevLists = document.querySelectorAll(`[${FLOWER_LIST_SCROLL_ATTR}]`);
    for (let i = 0; i < prevLists.length; i++) {
      if (!listScrollTargets.has(prevLists[i])) prevLists[i].removeAttribute(FLOWER_LIST_SCROLL_ATTR);
    }
    for (const sc of listScrollTargets) {
      if (sc.getAttribute(FLOWER_LIST_SCROLL_ATTR) !== '1') {
        sc.setAttribute(FLOWER_LIST_SCROLL_ATTR, '1');
      }
    }
  }

  function scheduleFlowerLayoutSync(delay = 180) {
    if (IS_MCP_APP_FRAME) return;
    if (flowerLayoutTimer) clearTimeout(flowerLayoutTimer);
    flowerLayoutTimer = setTimeout(() => {
      flowerLayoutTimer = null;
      syncFlowerLayoutMarks();
    }, delay);
  }

  function startFlowerLayoutObserver() {
    if (IS_MCP_APP_FRAME || !document.body || flowerLayoutObserver) return;
    const t = THEMES[prefs.theme] || THEMES.sage;
    if (!prefs.enabled || !isFlowerTheme(t)) return;
    flowerLayoutObserver = new MutationObserver((mutations) => {
      for (let i = 0; i < mutations.length; i++) {
        if (mutations[i].type === 'childList' && (mutations[i].addedNodes.length || mutations[i].removedNodes.length)) {
          scheduleFlowerLayoutSync(180);
          return;
        }
      }
    });
    flowerLayoutObserver.observe(document.body, { childList: true, subtree: true });
  }

  function ensureMeta() {
    if (!document.head) return;
    const t = THEMES[prefs.theme] || THEMES.sage;
    const isDark = t.mode === 'dark';

    let csMeta = document.querySelector('meta[name="color-scheme"]');
    if (!csMeta) {
      csMeta = document.createElement('meta');
      csMeta.name = 'color-scheme';
      document.head.appendChild(csMeta);
    }
    csMeta.setAttribute('content', prefs.enabled ? (isDark ? 'only dark' : 'only light') : 'normal');

    if (IS_TOP) {
      let themeMeta = document.querySelector('meta[name="theme-color"]');
      if (!themeMeta) {
        themeMeta = document.createElement('meta');
        themeMeta.name = 'theme-color';
        document.head.appendChild(themeMeta);
      }
      themeMeta.setAttribute('content', prefs.enabled ? t.canvas : '#131314');
    }
  }

  // =========================================================
  // 精装书感台词高亮引擎（CSS Custom Highlight API，零 DOM 改写）
  // 兼容 React 流式输出与 Google Trusted Types CSP，严格跳过代码块与思考栏
  // =========================================================
  const DLG_HIGHLIGHT_NAMES = ['agy-dlg-speech', 'agy-dlg-quote', 'agy-dlg-alt', 'agy-dlg-alt-quote'];
  const DLG_REGEX = /(“[^“”\n]{1,900}”|「[^「」\n]{1,900}」|『[^『』\n]{1,900}』)/g;
  const DLG_BLOCK_SEL = 'p, li, blockquote, dd, dt, [data-testid="user-message-content"], .whitespace-pre-wrap';
  const DLG_EXCLUDED_SEL = 'code, pre, kbd, samp, textarea, input, button, select, option, script, style, svg, header, nav, aside, summary, details, [contenteditable="true"], [role="menu"], [role="listbox"], [role="dialog"], [role="navigation"], [role="banner"], [role="button"], [class*="thought" i], [class*="thinking" i], [class*="tool-call" i], [class*="toolCall"], #agy-cream-qr-dock, #agy-cream-switcher-host';
  const DLG_SKIP_TAGS = new Set(['CODE', 'PRE', 'KBD', 'SAMP', 'TEXTAREA', 'INPUT', 'BUTTON', 'SELECT', 'OPTION', 'SCRIPT', 'STYLE', 'SVG', 'HEADER', 'NAV', 'SUMMARY', 'DETAILS', 'NOSCRIPT']);
  const DLG_NESTED_BLOCKS = new Set(['P', 'LI', 'BLOCKQUOTE', 'DD', 'DT', 'PRE', 'TABLE', 'UL', 'OL']);
  const SUPPORTS_CSS_HIGHLIGHT = typeof window !== 'undefined' && typeof window.Highlight === 'function' && !!(window.CSS && window.CSS.highlights);
  let dlgTimer = null;
  let dlgObserverStarted = false;

  function clearDialogueHighlights() {
    if (!SUPPORTS_CSS_HIGHLIGHT) return;
    for (const name of DLG_HIGHLIGHT_NAMES) {
      try { CSS.highlights.delete(name); } catch { /* ignore */ }
    }
  }

  function makeTextRange(segments, startPos, endPos) {
    if (endPos <= startPos || !segments.length) return null;
    let startNode = null;
    let startOff = 0;
    let endNode = null;
    let endOff = 0;
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      if (!startNode && startPos >= s.start && startPos < s.end) {
        startNode = s.node;
        startOff = startPos - s.start;
      }
      if (endPos > s.start && endPos <= s.end) {
        endNode = s.node;
        endOff = endPos - s.start;
        break;
      }
    }
    if (!startNode || !endNode) return null;
    try {
      const r = document.createRange();
      r.setStart(startNode, startOff);
      r.setEnd(endNode, endOff);
      return r;
    } catch {
      return null;
    }
  }

  function collectBlockSegments(rootEl) {
    const segments = [];
    let fullText = '';

    function walk(node) {
      const children = node.childNodes;
      for (let i = 0; i < children.length; i++) {
        const ch = children[i];
        if (ch.nodeType === 3) {
          const val = ch.nodeValue;
          if (val) {
            const start = fullText.length;
            fullText += val;
            segments.push({ node: ch, start, end: fullText.length });
          }
        } else if (ch.nodeType === 1) {
          const tag = ch.tagName;
          if (tag === 'BR' || DLG_SKIP_TAGS.has(tag) || DLG_NESTED_BLOCKS.has(tag)) {
            fullText += '\n';
            continue;
          }
          if (ch.isContentEditable || (ch.getAttribute && ch.getAttribute('role') === 'button')) {
            fullText += '\n';
            continue;
          }
          walk(ch);
        }
      }
    }

    walk(rootEl);
    return { fullText, segments };
  }

  function refreshDialogueHighlights() {
    if (IS_MCP_APP_FRAME || !SUPPORTS_CSS_HIGHLIGHT || !document.body) return;
    if (!prefs.enabled || prefs.dialogueHighlight === 'off') {
      clearDialogueHighlights();
      return;
    }

    const speechRanges = [];
    const quoteRanges = [];
    const altRanges = [];
    const altQuoteRanges = [];

    const blocks = document.querySelectorAll(DLG_BLOCK_SEL);
    for (let i = 0; i < blocks.length; i++) {
      const el = blocks[i];
      if (el.closest(DLG_EXCLUDED_SEL)) continue;
      const raw = el.textContent;
      if (!raw || (raw.indexOf('“') === -1 && raw.indexOf('「') === -1 && raw.indexOf('『') === -1)) continue;

      const { fullText, segments } = collectBlockSegments(el);
      if (!segments.length) continue;

      DLG_REGEX.lastIndex = 0;
      let m;
      while ((m = DLG_REGEX.exec(fullText)) !== null) {
        const mStart = m.index;
        const mEnd = mStart + m[0].length;
        const isAlt = m[0].charCodeAt(0) === 0x300E; // '『'
        const targetBody = isAlt ? altRanges : speechRanges;
        const targetQuote = isAlt ? altQuoteRanges : quoteRanges;

        const rOpen = makeTextRange(segments, mStart, mStart + 1);
        const rClose = makeTextRange(segments, mEnd - 1, mEnd);
        if (rOpen) targetQuote.push(rOpen);
        if (rClose) targetQuote.push(rClose);
        if (mEnd - mStart > 2) {
          const rBody = makeTextRange(segments, mStart + 1, mEnd - 1);
          if (rBody) targetBody.push(rBody);
        }
      }
    }

    const sets = [
      ['agy-dlg-speech', speechRanges],
      ['agy-dlg-quote', quoteRanges],
      ['agy-dlg-alt', altRanges],
      ['agy-dlg-alt-quote', altQuoteRanges]
    ];
    for (const [name, ranges] of sets) {
      try {
        if (ranges.length) CSS.highlights.set(name, new Highlight(...ranges));
        else CSS.highlights.delete(name);
      } catch { /* ignore */ }
    }
  }

  function scheduleDialogueRefresh(delayMs) {
    if (IS_MCP_APP_FRAME || !SUPPORTS_CSS_HIGHLIGHT) return;
    if (dlgTimer) clearTimeout(dlgTimer);
    dlgTimer = setTimeout(() => {
      dlgTimer = null;
      refreshDialogueHighlights();
    }, typeof delayMs === 'number' ? delayMs : 160);
  }

  const SMS_TYPING_PILL_ID = 'agy-sms-typing-pill';

  function isOwnUiNode(node) {
    if (!node) return false;
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return false;
    if (el.id === QR_DOCK_ID || el.id === UI_HOST_ID || el.id === BG_LAYER_ID || el.id === FLOWER_FX_ID || el.id === SMS_TYPING_PILL_ID) return true;
    return !!(el.closest && el.closest(`#${QR_DOCK_ID}, #${UI_HOST_ID}, #${BG_LAYER_ID}, #${FLOWER_FX_ID}, #${SMS_TYPING_PILL_ID}`));
  }

  function startDialogueObserver() {
    if (IS_MCP_APP_FRAME || dlgObserverStarted || !SUPPORTS_CSS_HIGHLIGHT || !document.body) return;
    dlgObserverStarted = true;
    const obs = new MutationObserver((mutations) => {
      if (!prefs.enabled || prefs.dialogueHighlight === 'off') return;
      if (document.hidden) return;
      let relevant = false;
      for (let i = 0; i < mutations.length; i++) {
        if (!isOwnUiNode(mutations[i].target)) {
          relevant = true;
          break;
        }
      }
      if (relevant) scheduleDialogueRefresh(180);
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    scheduleDialogueRefresh(60);
  }

  // =========================================================
  // IGS 短信风气泡自动逐条弹出引擎 + 连续合成音效（移植自 IGS chat-sfx.js）
  // 零 React DOM 改写，仅操作 data-agy-sms 状态与独立 Web Audio 合成器
  // =========================================================
  const SMS_SFX_PRESETS = Object.freeze({
    cute: {
      label: '叮啵',
      receive: [
        { wave: 'sine', from: 1046, to: 1318, start: 0, duration: 0.09, gain: 0.9 },
        { wave: 'sine', from: 2092, to: 2636, start: 0, duration: 0.05, gain: 0.12 },
        { wave: 'sine', from: 1568, to: 1760, start: 0.075, duration: 0.16, gain: 0.8 },
        { wave: 'sine', from: 3136, to: 3520, start: 0.075, duration: 0.08, gain: 0.1 }
      ],
      send: [
        { wave: 'sine', from: 420, to: 1250, start: 0, duration: 0.085, gain: 1.0 },
        { wave: 'triangle', from: 1250, to: 1480, start: 0.03, duration: 0.07, gain: 0.22 }
      ]
    },
    water: {
      label: '水泡',
      receive: [
        { wave: 'sine', from: 320, to: 1400, start: 0, duration: 0.07, gain: 1.0, attack: 0.003, sweep: 1 },
        { wave: 'sine', from: 480, to: 1900, start: 0.1, duration: 0.065, gain: 0.85, attack: 0.003, sweep: 1 }
      ],
      send: [
        { wave: 'sine', from: 260, to: 1150, start: 0, duration: 0.065, gain: 1.0, attack: 0.003, sweep: 1 },
        { wave: 'sine', from: 900, to: 2300, start: 0.05, duration: 0.04, gain: 0.3, attack: 0.002, sweep: 1 }
      ]
    },
    soft: {
      label: '柔和',
      receive: [
        { wave: 'sine', from: 659, to: 698, start: 0, duration: 0.26, gain: 0.75, attack: 0.025 },
        { wave: 'sine', from: 988, to: 1047, start: 0.1, duration: 0.3, gain: 0.5, attack: 0.03 }
      ],
      send: [
        { wave: 'sine', from: 523, to: 784, start: 0, duration: 0.18, gain: 0.8, attack: 0.02, sweep: 0.5 }
      ]
    },
    chime: {
      label: '音盒',
      receive: [
        { wave: 'triangle', from: 1047, to: 1047, start: 0, duration: 0.32, gain: 0.8, attack: 0.002 },
        { wave: 'sine', from: 2094, to: 2094, start: 0, duration: 0.12, gain: 0.18, attack: 0.002 },
        { wave: 'triangle', from: 1568, to: 1568, start: 0.11, duration: 0.38, gain: 0.75, attack: 0.002 },
        { wave: 'sine', from: 3136, to: 3136, start: 0.11, duration: 0.14, gain: 0.15, attack: 0.002 }
      ],
      send: [
        { wave: 'triangle', from: 1319, to: 1319, start: 0, duration: 0.26, gain: 0.8, attack: 0.002 },
        { wave: 'sine', from: 2638, to: 2638, start: 0, duration: 0.1, gain: 0.16, attack: 0.002 }
      ]
    },
    tap: {
      label: '轻敲',
      receive: [
        { wave: 'triangle', from: 880, to: 700, start: 0, duration: 0.045, gain: 0.9, attack: 0.001, sweep: 1 },
        { wave: 'triangle', from: 1175, to: 950, start: 0.07, duration: 0.05, gain: 0.8, attack: 0.001, sweep: 1 }
      ],
      send: [
        { wave: 'triangle', from: 1047, to: 820, start: 0, duration: 0.04, gain: 0.9, attack: 0.001, sweep: 1 }
      ]
    }
  });

  const SMS_SPEED_MAP = Object.freeze({
    fast: { base: 240, perChar: 2.2, maxExtra: 160 },
    medium: { base: 380, perChar: 3.6, maxExtra: 240 },
    slow: { base: 580, perChar: 5.0, maxExtra: 340 }
  });
  const SMS_STREAK_PITCH = [1, 1.018, 1.036, 1.018, 1, 0.992];
  const SMS_ROOT_SEL = '[data-markdown-root], .prose, [class*="markdown" i]';
  const SMS_BLOCK_TAGS = new Set(['P', 'LI', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'PRE', 'TABLE']);
  const SMS_QUERY_SEL = [
    ':is([data-markdown-root], .prose, [class*="markdown" i]) :is(p, li, blockquote, h1, h2, h3, h4, h5, h6, pre, table)',
    '[data-testid="user-message-content"]'
  ].join(', ');
  const SMS_EXCLUDED_ANCESTOR_SEL = 'details, header, nav, aside, [role="dialog"], [role="menu"], [class*="thought" i], [class*="thinking" i], [class*="tool-call" i], [class*="toolCall"], [contenteditable="true"], #agy-cream-switcher-host';

  let smsAudioCtx = null;
  let smsAudioUnlockBound = false;
  let smsObserverStarted = false;
  let smsSeenEls = new WeakSet();
  let smsStreamingMap = new Map();
  let smsStreamTickTimer = null;
  let smsQueue = [];
  let smsPumpTimer = null;
  let smsScanTimer = null;
  let smsHistoryGraceUntil = Date.now() + 1600;
  let smsStreak = 0;
  let smsLastPopAt = 0;
  let smsWasEnabled = !!(prefs.enabled && prefs.smsBubble);

  function getSmsAudioCtx() {
    if (smsAudioCtx) return smsAudioCtx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      smsAudioCtx = new Ctor();
      return smsAudioCtx;
    } catch {
      return null;
    }
  }

  function bindSmsAudioUnlock() {
    if (smsAudioUnlockBound) return;
    smsAudioUnlockBound = true;
    const unlock = () => {
      const ctx = getSmsAudioCtx();
      if (ctx && ctx.state === 'suspended') {
        try { ctx.resume(); } catch { /* ignore */ }
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true, capture: true });
    window.addEventListener('keydown', unlock, { passive: true, capture: true });
    window.addEventListener('click', unlock, { passive: true, capture: true });
    window.addEventListener('touchstart', unlock, { passive: true, capture: true });
  }

  function playSmsSfx(kind, presetName, streakIdx) {
    const presetKey = presetName || prefs.smsSfx || 'cute';
    if (presetKey === 'off') return;
    const pack = SMS_SFX_PRESETS[presetKey] || SMS_SFX_PRESETS.cute;
    const partials = pack[kind === 'send' ? 'send' : 'receive'];
    if (!partials || !partials.length) return;
    const ctx = getSmsAudioCtx();
    if (!ctx) return;

    const pitchMul = typeof streakIdx === 'number'
      ? SMS_STREAK_PITCH[streakIdx % SMS_STREAK_PITCH.length]
      : 1;

    const fire = () => {
      if (ctx.state !== 'running') return;
      const now = ctx.currentTime + 0.008;
      const masterVol = 0.24;
      for (let i = 0; i < partials.length; i++) {
        const p = partials[i];
        try {
          const t0 = now + p.start;
          const dur = p.duration;
          const atk = p.attack == null ? 0.005 : p.attack;
          const sweepDur = dur * (p.sweep == null ? 0.6 : p.sweep);
          const peak = Math.max(0.0005, p.gain * masterVol);

          const gainNode = ctx.createGain();
          gainNode.gain.setValueAtTime(0.0001, t0);
          gainNode.gain.linearRampToValueAtTime(peak, t0 + atk);
          gainNode.gain.exponentialRampToValueAtTime(0.0002, t0 + dur);
          gainNode.connect(ctx.destination);

          const osc = ctx.createOscillator();
          osc.type = p.wave || 'sine';
          const fFrom = Math.max(40, p.from * pitchMul);
          const fTo = Math.max(40, p.to * pitchMul);
          osc.frequency.setValueAtTime(fFrom, t0);
          if (fFrom !== fTo) {
            osc.frequency.exponentialRampToValueAtTime(fTo, t0 + Math.max(0.005, sweepDur));
          }
          osc.connect(gainNode);
          osc.onended = () => {
            try { osc.disconnect(); } catch { /* ignore */ }
            try { gainNode.disconnect(); } catch { /* ignore */ }
          };
          osc.start(t0);
          osc.stop(t0 + dur + 0.02);
        } catch { /* ignore */ }
      }
    };

    if (ctx.state === 'running') {
      fire();
    } else {
      const requestedAt = Date.now();
      let relayed = false;
      const relayToTop = () => {
        if (relayed || IS_TOP) return;
        relayed = true;
        try {
          if (window.top && window.top !== window) {
            window.top.postMessage({
              type: 'agy-cream-sms-sfx-relay',
              kind: kind === 'send' ? 'send' : 'receive',
              preset: presetKey,
              streak: typeof streakIdx === 'number' ? streakIdx : 0
            }, '*');
          }
        } catch { /* ignore */ }
      };
      try {
        ctx.resume().then(() => {
          if (ctx.state === 'running' && Date.now() - requestedAt < 450) fire();
          else relayToTop();
        }).catch(relayToTop);
      } catch {
        relayToTop();
      }
    }
  }

  function setSmsTypingPillVisible(active) {
    if (IS_MCP_APP_FRAME || !document.body) return;
    let pill = document.getElementById(SMS_TYPING_PILL_ID);
    if (!active) {
      if (pill) pill.classList.remove('is-active');
      return;
    }
    if (!pill) {
      pill = document.createElement('div');
      pill.id = SMS_TYPING_PILL_ID;
      pill.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 3; i++) {
        pill.appendChild(document.createElement('i'));
      }
      document.body.appendChild(pill);
    }
    pill.classList.add('is-active');
  }

  function isSmsBubbleEligible(el) {
    if (!el || el.nodeType !== 1 || !el.isConnected) return false;
    if (isOwnUiNode(el)) return false;
    const isUser = el.matches && el.matches('[data-testid="user-message-content"]');
    if (!isUser) {
      if (!SMS_BLOCK_TAGS.has(el.tagName)) return false;
      if (el.closest('[data-testid="user-message-content"]')) return false;
      if (el.closest(SMS_EXCLUDED_ANCESTOR_SEL)) return false;
      if (!el.closest(SMS_ROOT_SEL)) return false;
      // 防止嵌套元素重复套气泡（例如 li 里的 p、li 里的子 li、blockquote 里的 p、table 里的 p）
      if (el.parentElement && el.parentElement.closest('li, blockquote, pre, table, td, th')) return false;
    }
    const text = (el.textContent || '').trim();
    if (!text && !el.querySelector('img, svg, video, audio')) return false;
    return true;
  }

  function markSmsBubbleAttrs(el, isUser) {
    if (!el || isUser) return;
    el.setAttribute('data-agy-sms-bubble', '1');
    const root = el.closest(SMS_ROOT_SEL);
    if (!root) return;
    if (!root.querySelector('[data-agy-sms-first="1"]')) {
      const blocks = root.querySelectorAll('p, li, blockquote, h1, h2, h3, h4, h5, h6, pre, table');
      for (let i = 0; i < blocks.length; i++) {
        if (isSmsBubbleEligible(blocks[i])) {
          blocks[i].setAttribute('data-agy-sms-first', '1');
          break;
        }
      }
    }
  }

  function calcSmsNextDelay(el) {
    const cfg = SMS_SPEED_MAP[prefs.smsSpeed] || SMS_SPEED_MAP.medium;
    const len = ((el && el.textContent) || '').trim().length;
    const extra = Math.min(cfg.maxExtra, Math.round(len * cfg.perChar));
    return cfg.base + extra;
  }

  function scrollBubbleIntoViewSoftly(el) {
    try {
      if (!el || !el.isConnected) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      if (rect.bottom > vh - 72 && rect.top < vh + 320) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } catch { /* ignore */ }
  }

  function stopSmsStreamTicker() {
    if (smsStreamTickTimer) {
      clearInterval(smsStreamTickTimer);
      smsStreamTickTimer = null;
    }
  }

  function flushSmsQueueNow() {
    stopSmsStreamTicker();
    if (smsPumpTimer) {
      clearTimeout(smsPumpTimer);
      smsPumpTimer = null;
    }
    for (const entry of smsStreamingMap.values()) {
      if (entry && entry.el && entry.el.isConnected) {
        entry.el.setAttribute('data-agy-sms', 'shown');
      }
    }
    smsStreamingMap.clear();
    while (smsQueue.length) {
      const item = smsQueue.shift();
      if (item && item.el && item.el.isConnected) {
        item.el.setAttribute('data-agy-sms', 'shown');
      }
    }
    setSmsTypingPillVisible(false);
  }

  function clearSmsBubbles() {
    flushSmsQueueNow();
    if (smsScanTimer) {
      clearTimeout(smsScanTimer);
      smsScanTimer = null;
    }
    const pill = document.getElementById(SMS_TYPING_PILL_ID);
    if (pill) pill.remove();
    const nodes = document.querySelectorAll('[data-agy-sms], [data-agy-sms-first], [data-agy-sms-bubble]');
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].removeAttribute('data-agy-sms');
      nodes[i].removeAttribute('data-agy-sms-first');
      nodes[i].removeAttribute('data-agy-sms-bubble');
    }
    smsSeenEls = new WeakSet();
    smsStreak = 0;
  }

  function pumpSmsQueue() {
    smsPumpTimer = null;
    if (!prefs.enabled || !prefs.smsBubble) {
      flushSmsQueueNow();
      return;
    }
    if (document.hidden) {
      flushSmsQueueNow();
      return;
    }
    while (smsQueue.length && (!smsQueue[0].el || !smsQueue[0].el.isConnected)) {
      smsQueue.shift();
    }
    if (!smsQueue.length) {
      setSmsTypingPillVisible(false);
      return;
    }

    const item = smsQueue.shift();
    const el = item.el;
    const now = Date.now();
    if (now - smsLastPopAt > 2600) smsStreak = 0;
    smsLastPopAt = now;

    markSmsBubbleAttrs(el, item.isUser);
    el.setAttribute('data-agy-sms', 'pop');
    playSmsSfx(item.isUser ? 'send' : 'receive', prefs.smsSfx, smsStreak++);
    scrollBubbleIntoViewSoftly(el);

    setTimeout(() => {
      if (el.isConnected && el.getAttribute('data-agy-sms') === 'pop') {
        el.setAttribute('data-agy-sms', 'shown');
      }
    }, 320);

    if (smsQueue.length > 0) {
      setSmsTypingPillVisible(true);
      const waitMs = calcSmsNextDelay(el);
      smsPumpTimer = setTimeout(pumpSmsQueue, waitMs);
    } else if (smsStreamingMap.size > 0) {
      setSmsTypingPillVisible(true);
    } else {
      setSmsTypingPillVisible(false);
    }
  }

  function enqueueSmsBubbleForPop(item) {
    if (!item || !item.el || !item.el.isConnected) return;
    markSmsBubbleAttrs(item.el, item.isUser);
    item.el.setAttribute('data-agy-sms', 'pending');
    smsQueue.push(item);

    if (!smsPumpTimer) {
      const gapSinceLast = Date.now() - smsLastPopAt;
      const cfg = SMS_SPEED_MAP[prefs.smsSpeed] || SMS_SPEED_MAP.medium;
      if (gapSinceLast >= cfg.base) {
        pumpSmsQueue();
      } else {
        setSmsTypingPillVisible(true);
        smsPumpTimer = setTimeout(pumpSmsQueue, Math.max(80, cfg.base - gapSinceLast));
      }
    }
  }

  function isBlockFinishedInRoot(el, root) {
    if (!el || !root || !root.isConnected) return true;
    const blocks = root.querySelectorAll('p, li, blockquote, h1, h2, h3, h4, h5, h6, pre, table');
    let lastEligible = null;
    for (let i = blocks.length - 1; i >= 0; i--) {
      if (isSmsBubbleEligible(blocks[i])) {
        lastEligible = blocks[i];
        break;
      }
    }
    // 只要同一条回复里后面已经出现了新的顶层块，说明当前块已流式输出完毕
    return !!lastEligible && lastEligible !== el;
  }

  function checkSettledStreamingBubbles() {
    if (!prefs.enabled || !prefs.smsBubble || document.hidden) {
      flushSmsQueueNow();
      return;
    }
    if (!smsStreamingMap.size) {
      stopSmsStreamTicker();
      if (!smsQueue.length && !smsPumpTimer) setSmsTypingPillVisible(false);
      return;
    }
    const now = Date.now();
    const ready = [];
    for (const [el, entry] of smsStreamingMap.entries()) {
      if (!el || !el.isConnected) {
        smsStreamingMap.delete(el);
        continue;
      }
      const curText = el.textContent || '';
      if (curText !== entry.lastText) {
        entry.lastText = curText;
        entry.lastMutAt = now;
      }
      const hasNext = isBlockFinishedInRoot(el, entry.root);
      const idleMs = now - entry.lastMutAt;
      const totalMs = now - entry.createdAt;
      if (hasNext || idleMs >= 620 || totalMs >= 7500) {
        smsStreamingMap.delete(el);
        ready.push({ el, isUser: false });
      }
    }
    for (let i = 0; i < ready.length; i++) {
      enqueueSmsBubbleForPop(ready[i]);
    }
    if (!smsStreamingMap.size) {
      stopSmsStreamTicker();
      if (!smsQueue.length && !smsPumpTimer) setSmsTypingPillVisible(false);
    } else {
      setSmsTypingPillVisible(true);
    }
  }

  function ensureSmsStreamTicker() {
    if (smsStreamTickTimer || !smsStreamingMap.size) return;
    smsStreamTickTimer = setInterval(checkSettledStreamingBubbles, 120);
  }

  function scanSmsBubbles(forceHistory) {
    if (IS_MCP_APP_FRAME || !document.body) return;
    if (!prefs.enabled || !prefs.smsBubble) return;

    const candidates = document.querySelectorAll(SMS_QUERY_SEL);
    const fresh = [];
    const freshRoots = new Set();

    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (smsSeenEls.has(el)) continue;
      if (!isSmsBubbleEligible(el)) continue;
      smsSeenEls.add(el);
      const isUser = el.matches('[data-testid="user-message-content"]');
      const root = isUser ? el : (el.closest(SMS_ROOT_SEL) || el);
      freshRoots.add(root);
      fresh.push({ el, isUser, root });
    }

    if (fresh.length) {
      const inGrace = !!forceHistory || Date.now() < smsHistoryGraceUntil || freshRoots.size >= 3 || fresh.length > 24;
      if (inGrace) {
        for (let i = 0; i < fresh.length; i++) {
          markSmsBubbleAttrs(fresh[i].el, fresh[i].isUser);
          fresh[i].el.setAttribute('data-agy-sms', 'shown');
        }
        return;
      }

      const now = Date.now();
      for (let i = 0; i < fresh.length; i++) {
        const item = fresh[i];
        markSmsBubbleAttrs(item.el, item.isUser);
        if (item.isUser) {
          enqueueSmsBubbleForPop(item);
        } else {
          // AI 段落先暂隐等待本段流式写完，再整段作为完整气泡弹出并播音效
          item.el.setAttribute('data-agy-sms', 'streaming');
          smsStreamingMap.set(item.el, {
            el: item.el,
            root: item.root,
            lastText: item.el.textContent || '',
            lastMutAt: now,
            createdAt: now
          });
        }
      }
      if (smsStreamingMap.size > 0) {
        setSmsTypingPillVisible(true);
        ensureSmsStreamTicker();
      }
    }

    if (smsStreamingMap.size > 0) {
      checkSettledStreamingBubbles();
    }
  }

  function replayLatestSmsTurn() {
    if (IS_MCP_APP_FRAME || !document.body || !prefs.enabled || !prefs.smsBubble) return;
    flushSmsQueueNow();
    const roots = document.querySelectorAll(SMS_ROOT_SEL);
    let targetBubbles = [];
    for (let i = roots.length - 1; i >= 0; i--) {
      const blocks = roots[i].querySelectorAll('p, li, blockquote, h1, h2, h3, h4, h5, h6, pre, table');
      const valid = [];
      for (let j = 0; j < blocks.length; j++) {
        if (isSmsBubbleEligible(blocks[j])) valid.push(blocks[j]);
      }
      if (valid.length) {
        targetBubbles = valid.slice(-18);
        break;
      }
    }
    if (!targetBubbles.length) return;
    smsStreak = 0;
    smsLastPopAt = 0;
    for (let i = 0; i < targetBubbles.length; i++) {
      const el = targetBubbles[i];
      smsSeenEls.add(el);
      markSmsBubbleAttrs(el, false);
      el.setAttribute('data-agy-sms', 'pending');
      smsQueue.push({ el, isUser: false });
    }
    pumpSmsQueue();
  }

  function scheduleSmsScan(delayMs) {
    if (IS_MCP_APP_FRAME || !prefs.enabled || !prefs.smsBubble) return;
    if (smsScanTimer) clearTimeout(smsScanTimer);
    smsScanTimer = setTimeout(() => {
      smsScanTimer = null;
      scanSmsBubbles(false);
    }, typeof delayMs === 'number' ? delayMs : 60);
  }

  function startSmsBubbleObserver() {
    bindSmsAudioUnlock();
    if (IS_MCP_APP_FRAME || smsObserverStarted || !document.body) return;
    smsObserverStarted = true;
    smsHistoryGraceUntil = Date.now() + 1500;

    const obs = new MutationObserver((mutations) => {
      if (!prefs.enabled || !prefs.smsBubble) return;
      if (document.hidden) return;
      let relevant = false;
      let hasNewNodes = false;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (isOwnUiNode(m.target)) continue;
        relevant = true;
        if (m.type === 'childList' && m.addedNodes && m.addedNodes.length > 0) {
          hasNewNodes = true;
        }
      }
      if (!relevant) return;
      // 新段落节点刚挂入 DOM 时同步截获，0ms 防流式闪烁
      if (hasNewNodes && Date.now() >= smsHistoryGraceUntil) {
        scanSmsBubbles(false);
      } else {
        scheduleSmsScan(40);
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    if (prefs.enabled && prefs.smsBubble) {
      scanSmsBubbles(true);
    }
  }

  // =========================================================
  // 跨帧主题桥接与变色诊断日志（支持 Shadow DOM 扫帧 + 多帧联调汇报）
  // =========================================================
  const themeSubscribers = new Set();
  const bridgeLog = {
    startedAt: new Date().toISOString(),
    requestsReceived: 0,
    requestEvents: [],
    pongsReceived: [],
    broadcastHistory: [],
    otherMsgSummary: {},
    diagErrors: []
  };
  let pendingDiagReq = null;

  function safeUrlBrief(raw) {
    if (!raw) return '';
    try {
      const u = new URL(String(raw), location.href);
      return `${u.origin}${u.pathname}`.slice(0, 120);
    } catch {
      return String(raw).slice(0, 120);
    }
  }

  function collectAllIframes(rootDoc) {
    const found = [];
    const visited = new Set();
    const walk = (node, inShadow) => {
      if (!node || visited.has(node)) return;
      visited.add(node);
      let list = [];
      try {
        list = node.querySelectorAll ? node.querySelectorAll('*') : [];
      } catch {
        return;
      }
      for (let i = 0; i < list.length; i++) {
        const el = list[i];
        if (el.tagName === 'IFRAME') {
          found.push({ el, inShadow });
        }
        if (el.shadowRoot) {
          walk(el.shadowRoot, true);
        }
      }
    };
    walk(rootDoc || document, false);
    return found;
  }

  function describeIframes(probePayload) {
    const items = collectAllIframes(document);
    return items.map(({ el, inShadow }, idx) => {
      let rect = null;
      try {
        const r = el.getBoundingClientRect();
        rect = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
      } catch { /* ignore */ }
      let cwOk = false;
      let postRes = 'skipped';
      try {
        const cw = el.contentWindow;
        cwOk = !!(cw && cw !== window && cw !== PAGE_WIN);
        if (cwOk && probePayload) {
          cw.postMessage(probePayload, '*');
          postRes = 'ok';
        }
      } catch (err) {
        postRes = `err:${String(err && err.message ? err.message : err)}`;
      }
      return {
        idx,
        inShadow,
        id: el.id || undefined,
        name: el.getAttribute('name') || undefined,
        title: (el.getAttribute('title') || '').slice(0, 60) || undefined,
        cls: (typeof el.className === 'string' ? el.className : '').trim().slice(0, 90) || undefined,
        src: safeUrlBrief(el.getAttribute('src')),
        hasSrcdoc: el.hasAttribute('srcdoc') || undefined,
        sandbox: el.getAttribute('sandbox') || undefined,
        allow: (el.getAttribute('allow') || '').slice(0, 80) || undefined,
        rect,
        cwOk,
        postRes
      };
    });
  }

  function buildThemeSyncPayload() {
    const t = THEMES[prefs.theme] || THEMES.sage;
    const flowerOri = getFlowerOrient();
    const flowerKey = isFlowerTheme(t) ? getFlowerBgCacheKey(t.id, flowerOri) : '';
    return {
      type: 'agy-cream-theme-sync',
      syncTs: lastAppliedSyncTs || Date.now(),
      enabled: !!prefs.enabled,
      themeId: t.id,
      mode: t.mode,
      prefs: {
        ...prefs,
        dockPinnedIds: Array.isArray(prefs.dockPinnedIds) ? [...prefs.dockPinnedIds] : [],
        flower: {
          duskRain: { ...getFlowerCfg(prefs, 'duskRain') },
          morningMist: { ...getFlowerCfg(prefs, 'morningMist') }
        }
      },
      bgSig: getImgSig(customBg),
      headerSig: getImgSig(customHeader),
      paperbookBgSig: getImgSig(paperbookBg),
      flowerBgKey: flowerKey,
      flowerBgSig: flowerKey ? getImgSig(getFlowerBgDataUrl(t.id, flowerOri)) : '',
      palette: {
        id: t.id,
        name: t.name,
        mode: t.mode,
        dot: t.dot,
        canvas: t.canvas,
        sidebar: t.sidebar,
        surface: t.preBg,
        preBg: t.preBg,
        oat: t.oat,
        oatDeep: t.oatDeep,
        popover: t.popover,
        strong: t.strong,
        text: t.text,
        textSub: t.textSub,
        textMuted: t.textMuted,
        hairline: t.hairline,
        hairlineStrong: t.hairlineStrong,
        accentText: t.accentText,
        bgPage: t.canvas,
        bgSoft: t.sidebar,
        bgSubtle: t.oat,
        bgOat: t.oat,
        bgHover: t.oatDeep,
        bgHoverDeep: t.oatDeep,
        bgCard: t.popover,
        bgElevated: t.popover,
        bgChip: t.oat,
        fgStrong: t.strong,
        fgPrimary: t.text,
        fgSecondary: t.textSub,
        fgMuted: t.textMuted,
        borderMain: t.hairlineStrong,
        borderSubtle: t.hairline,
        border: t.hairline,
        borderStrong: t.hairlineStrong,
        accent: t.accent,
        accentFg: t.accentText,
        accentBg: t.accentSoft,
        trpgDecor: t.trpgDecor || ''
      }
    };
  }

  function broadcastThemeToSubframes(extraPingReqId) {
    const payload = buildThemeSyncPayload();
    try { PAGE_WIN.__AGY_CREAM_LATEST__ = payload; } catch { /* ignore */ }
    try { window.__AGY_CREAM_LATEST__ = payload; } catch { /* ignore */ }
    let posted = 0;
    const errors = [];
    if (IS_TOP) {
      try {
        PAGE_WIN.postMessage(payload, '*');
        posted++;
      } catch (err) {
        errors.push(`top:${String(err && err.message ? err.message : err)}`);
      }
    }
    for (const win of Array.from(themeSubscribers)) {
      try {
        if (!win || win.closed) {
          themeSubscribers.delete(win);
          continue;
        }
        win.postMessage(payload, '*');
        if (extraPingReqId) win.postMessage({ type: 'agy-cream-theme-ping', reqId: extraPingReqId }, '*');
        posted++;
      } catch (err) {
        errors.push(`sub:${String(err && err.message ? err.message : err)}`);
        themeSubscribers.delete(win);
      }
    }
    let iframesFound = 0;
    try {
      const frames = collectAllIframes(document);
      iframesFound = frames.length;
      for (let i = 0; i < frames.length; i++) {
        const cw = frames[i].el.contentWindow;
        if (cw && cw !== window && cw !== PAGE_WIN) {
          try {
            cw.postMessage(payload, '*');
            if (extraPingReqId) cw.postMessage({ type: 'agy-cream-theme-ping', reqId: extraPingReqId }, '*');
            posted++;
          } catch (err) {
            errors.push(`if#${i}:${String(err && err.message ? err.message : err)}`);
          }
        }
      }
    } catch (err) {
      errors.push(`scan:${String(err && err.message ? err.message : err)}`);
    }
    bridgeLog.broadcastHistory.push({
      ts: new Date().toISOString().slice(11, 23),
      theme: payload.themeId,
      enabled: payload.enabled,
      subs: themeSubscribers.size,
      iframesFound,
      posted,
      errors: errors.length ? errors.slice(0, 4) : undefined
    });
    if (bridgeLog.broadcastHistory.length > 8) bridgeLog.broadcastHistory.shift();
  }

  function samplePointStack(xRatio, yRatio) {
    try {
      const x = Math.max(1, Math.round((window.innerWidth || 360) * xRatio));
      const y = Math.max(1, Math.round((window.innerHeight || 640) * yRatio));
      const els = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [];
      return els.slice(0, 6).map((el) => {
        const cs = getComputedStyle(el);
        return {
          tag: el.tagName ? el.tagName.toLowerCase() : '',
          id: el.id || undefined,
          role: el.getAttribute ? (el.getAttribute('role') || undefined) : undefined,
          cls: (typeof el.className === 'string' ? el.className : '').trim().slice(0, 80) || undefined,
          bg: cs.backgroundColor,
          bgImg: cs.backgroundImage !== 'none' ? cs.backgroundImage.slice(0, 50) : undefined,
          color: cs.color,
          z: cs.zIndex !== 'auto' ? cs.zIndex : undefined,
          op: cs.opacity !== '1' ? cs.opacity : undefined
        };
      });
    } catch (err) {
      return [{ err: String(err && err.message ? err.message : err) }];
    }
  }

  function buildFrameDiagSnapshot(reqId) {
    const payload = buildThemeSyncPayload();
    const iframes = describeIframes(payload);
    if (reqId) {
      const ping = { type: 'agy-cream-theme-ping', reqId };
      for (const { el } of collectAllIframes(document)) {
        try {
          const cw = el.contentWindow;
          if (cw && cw !== window && cw !== PAGE_WIN) cw.postMessage(ping, '*');
        } catch { /* ignore */ }
      }
      for (const win of Array.from(themeSubscribers)) {
        try { if (win && !win.closed) win.postMessage(ping, '*'); } catch { /* ignore */ }
      }
    }
    const styleEl = document.getElementById(STYLE_ID);
    const head = document.head;
    return {
      frameId: FRAME_ID,
      isTop: IS_TOP,
      version: SCRIPT_VERSION,
      origin: location.origin,
      path: location.pathname.slice(0, 80),
      hasUnsafeWin: HAS_UNSAFE_WIN,
      stylePresent: !!styleEl,
      styleIsLastInHead: !!(styleEl && head && head.lastElementChild === styleEl),
      styleLen: styleEl ? (styleEl.textContent || '').length : 0,
      fabPresent: IS_TOP ? !!document.getElementById(UI_HOST_ID) : undefined,
      htmlClass: document.documentElement ? String(document.documentElement.className || '').slice(0, 90) : null,
      bodyClass: document.body ? String(document.body.className || '').slice(0, 90) : null,
      docThemeAttr: document.documentElement ? document.documentElement.getAttribute('data-theme') : null,
      docDarkClass: document.documentElement ? document.documentElement.classList.contains('dark') : false,
      colorSchemeMeta: document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') || null,
      bodyBg: document.body ? getComputedStyle(document.body).backgroundColor : null,
      leftPointStack: samplePointStack(0.25, 0.5),
      centerPointStack: samplePointStack(0.5, 0.5),
      prefsTheme: prefs.theme,
      prefsEnabled: prefs.enabled,
      subscribersCount: themeSubscribers.size,
      iframeCount: iframes.length,
      iframes,
      requestsReceived: bridgeLog.requestsReceived,
      requestEvents: bridgeLog.requestEvents.slice(-8),
      pongsReceived: bridgeLog.pongsReceived.slice(-6),
      broadcastHistory: bridgeLog.broadcastHistory.slice(-4),
      otherMsgOrigins: Object.entries(bridgeLog.otherMsgSummary).slice(0, 12).map(([k, count]) => ({ sig: k, count })),
      diagErrors: bridgeLog.diagErrors.slice(-6)
    };
  }

  function reportSubframeDiag(reqId, replyWin) {
    try {
      const snap = buildFrameDiagSnapshot(reqId);
      // 通道 1：GM 存储回报
      try {
        const raw = gmGet(DIAG_BUS_KEY, '{}');
        const bus = typeof raw === 'string' ? JSON.parse(raw || '{}') : (raw || {});
        if (bus.reqId !== reqId) {
          gmSet(DIAG_BUS_KEY, JSON.stringify({ reqId, frames: { [FRAME_ID]: snap } }));
        } else {
          bus.frames = bus.frames || {};
          bus.frames[FRAME_ID] = snap;
          gmSet(DIAG_BUS_KEY, JSON.stringify(bus));
        }
      } catch (err) {
        bridgeLog.diagErrors.push(`gmBus:${String(err && err.message ? err.message : err)}`);
      }
      // 通道 2：postMessage 回报给顶层
      const msg = { type: 'agy-cream-diag-rep', reqId, report: snap };
      try {
        if (replyWin && replyWin !== window) replyWin.postMessage(msg, '*');
      } catch { /* ignore */ }
      try {
        if (window.top && window.top !== window) window.top.postMessage(msg, '*');
      } catch { /* ignore */ }
    } catch (err) {
      bridgeLog.diagErrors.push(`subSnap:${String(err && err.message ? err.message : err)}`);
    }
  }

  const seenMsgTokens = new WeakSet();
  function handleIncomingMessage(e, via) {
    if (!e) return;
    if (seenMsgTokens.has(e)) return;
    seenMsgTokens.add(e);

    const data = e.data;
    const msgOrigin = e.origin || '(empty)';

    if (!data || typeof data !== 'object') {
      const sig = `${msgOrigin}|${typeof data}`;
      bridgeLog.otherMsgSummary[sig] = (bridgeLog.otherMsgSummary[sig] || 0) + 1;
      return;
    }

    if (data.type === 'agy-cream-theme-request') {
      bridgeLog.requestsReceived += 1;
      const src = e.source;
      const ev = {
        ts: new Date().toISOString().slice(11, 23),
        via,
        origin: msgOrigin,
        app: data.app || undefined,
        ancestorCount: data.ancestorCount,
        hasSource: !!src,
        srcEqWin: src === window || src === PAGE_WIN,
        replyOk: false,
        replyErr: undefined
      };
      if (src && src !== window && src !== PAGE_WIN) {
        themeSubscribers.add(src);
        try {
          src.postMessage(buildThemeSyncPayload(), '*');
          ev.replyOk = true;
        } catch (err) {
          ev.replyErr = String(err && err.message ? err.message : err);
        }
      } else if (IS_TOP && (src === window || src === PAGE_WIN)) {
        try {
          const payload = buildThemeSyncPayload();
          try { PAGE_WIN.__AGY_CREAM_LATEST__ = payload; } catch { /* ignore */ }
          try { window.__AGY_CREAM_LATEST__ = payload; } catch { /* ignore */ }
          PAGE_WIN.postMessage(payload, '*');
          ev.replyOk = true;
        } catch (err) {
          ev.replyErr = String(err && err.message ? err.message : err);
        }
      } else {
        ev.replyErr = !src ? 'no-source' : 'source-is-self';
      }
      bridgeLog.requestEvents.push(ev);
      if (bridgeLog.requestEvents.length > 12) bridgeLog.requestEvents.shift();
      return;
    }

    if (data.type === 'agy-cream-theme-pong') {
      const rec = {
        ts: new Date().toISOString().slice(11, 23),
        via,
        origin: msgOrigin,
        ...data
      };
      bridgeLog.pongsReceived.push(rec);
      if (bridgeLog.pongsReceived.length > 10) bridgeLog.pongsReceived.shift();
      if (pendingDiagReq && (!data.reqId || data.reqId === pendingDiagReq.reqId)) {
        pendingDiagReq.pongs.push(rec);
      }
      if (!IS_TOP && window.top && window.top !== window) {
        try { window.top.postMessage({ type: 'agy-cream-diag-pong-fwd', from: FRAME_ID, pong: rec }, '*'); } catch { /* ignore */ }
      }
      return;
    }

    if (IS_TOP && data.type === 'agy-qr-dock-status') {
      if (data.__fromSelfTop) return;
      subframeDockActive = Boolean(data.active);
      syncTopDockActiveState();
      return;
    }

    if (IS_TOP && data.type === 'agy-qr-dock-action' && data.id === 'cream') {
      const now = Date.now();
      if (now - lastDockActionTs < 120) return;
      lastDockActionTs = now;
      panelOpen = data.action === 'open' ? true : (data.action === 'close' ? false : !panelOpen);
      if (panelOpen) requestSubframeDockItems();
      renderSwitcherUI();
      return;
    }

    if (IS_TOP && data.type === 'agy-qr-dock-collapsed') {
      const nextCollapsed = Boolean(data.collapsed);
      if (prefs.dockCollapsed !== nextCollapsed) {
        prefs = normalizePrefs({ ...prefs, dockCollapsed: nextCollapsed });
        lastAppliedSyncTs = Date.now();
        savePrefs(prefs);
      }
      return;
    }

    if (IS_TOP && data.type === 'agy-qr-dock-items' && Array.isArray(data.items)) {
      let changed = false;
      for (const it of data.items) {
        if (!it || !it.id) continue;
        const idKey = String(it.id);
        const prev = topDockItems.get(idKey);
        const nextRec = {
          id: idKey,
          label: String(it.label || idKey),
          order: typeof it.order === 'number' ? it.order : 50
        };
        if (!prev || prev.label !== nextRec.label || prev.order !== nextRec.order) {
          topDockItems.set(idKey, nextRec);
          changed = true;
        }
      }
      if (changed && panelOpen) renderSwitcherUI();
      return;
    }

    if (IS_TOP && data.type === 'agy-qr-dock-register') {
      if (data.id) {
        const idKey = String(data.id);
        const prev = topDockItems.get(idKey);
        const nextRec = {
          id: idKey,
          label: String(data.label || idKey),
          order: typeof data.order === 'number' ? data.order : 50
        };
        if (!prev || prev.label !== nextRec.label || prev.order !== nextRec.order) {
          topDockItems.set(idKey, nextRec);
          if (panelOpen) renderSwitcherUI();
        }
        if (!IS_MCP_APP_FRAME) {
          const isNew = !qrDockExternalItems.has(idKey);
          const shimmerMode = data.shimmer === 'reached' ? 'reached' : (data.shimmer === 'near' || data.shimmer === true ? 'near' : '');
          const rawProgress = typeof data.progress === 'number' ? data.progress : (typeof data.fillPct === 'number' ? data.fillPct : null);
          const progressVal = rawProgress !== null && Number.isFinite(rawProgress)
            ? Math.max(0, Math.min(100, Math.round(rawProgress)))
            : null;
          qrDockExternalItems.set(idKey, {
            id: idKey,
            label: String(data.label || data.id),
            title: data.title ? String(data.title) : undefined,
            order: typeof data.order === 'number' ? data.order : 50,
            online: Boolean(data.online),
            badge: Number(data.badge) || 0,
            icon: data.icon || '',
            shimmer: shimmerMode,
            progress: progressVal
          });
          renderQrDock();
          if (isNew && prefs.dockMode === 'composer' && prefs.showFab && findComposerAnchor()) {
            postDockStatusToTop(true, true);
          }
        }
      }
      // 顶层脚本发给 window 的注册消息，接力转发给工作台子帧的 QR 栏（兼容旧版双层页面）
      for (const { el } of collectAllIframes(document)) {
        try {
          const cw = el.contentWindow;
          if (cw && cw !== window && cw !== PAGE_WIN) cw.postMessage(data, '*');
        } catch { /* ignore */ }
      }
      return;
    }

    if (IS_TOP && !IS_MCP_APP_FRAME && data.type === 'agy-qr-dock-query') {
      const hasLocal = prefs.dockMode === 'composer' && prefs.showFab && !!findComposerAnchor();
      if (hasLocal) {
        postDockStatusToTop(true, true);
      } else if (!subframeDockActive) {
        postDockStatusToTop(false, false);
      }
      return;
    }

    if (!IS_TOP && !IS_MCP_APP_FRAME && data.type === 'agy-qr-dock-register' && data.id) {
      const idKey = String(data.id);
      const isNew = !qrDockExternalItems.has(idKey);
      const shimmerMode = data.shimmer === 'reached' ? 'reached' : (data.shimmer === 'near' || data.shimmer === true ? 'near' : '');
      const rawProgress = typeof data.progress === 'number' ? data.progress : (typeof data.fillPct === 'number' ? data.fillPct : null);
      const progressVal = rawProgress !== null && Number.isFinite(rawProgress)
        ? Math.max(0, Math.min(100, Math.round(rawProgress)))
        : null;
      qrDockExternalItems.set(idKey, {
        id: idKey,
        label: String(data.label || data.id),
        title: data.title ? String(data.title) : undefined,
        order: typeof data.order === 'number' ? data.order : 50,
        online: Boolean(data.online),
        badge: Number(data.badge) || 0,
        icon: data.icon || '',
        shimmer: shimmerMode,
        progress: progressVal
      });
      renderQrDock();
      if (isNew) {
        postDockItemsToTop();
        if (prefs.dockMode === 'composer' && prefs.showFab && findComposerAnchor()) {
          postDockStatusToTop(true);
        }
      }
      return;
    }

    if (!IS_TOP && !IS_MCP_APP_FRAME && data.type === 'agy-qr-dock-query') {
      postDockStatusToTop(prefs.dockMode === 'composer' && prefs.showFab && !!findComposerAnchor(), true);
      postDockItemsToTop();
      return;
    }

    if (data.type === 'agy-cream-theme-sync' && IS_TOP) {
      return;
    }

    if (data.type === 'agy-cream-theme-sync' && !IS_TOP) {
      // 忽略自己发给自己的消息，避免循环触发
      if (e.source === window || e.source === PAGE_WIN) return;

      const incomingTs = typeof data.syncTs === 'number' && Number.isFinite(data.syncTs) ? data.syncTs : 0;
      if (incomingTs && lastAppliedSyncTs && incomingTs < lastAppliedSyncTs) return;
      if (incomingTs > lastAppliedSyncTs) lastAppliedSyncTs = incomingTs;

      const resolvedIncomingTheme = typeof data.themeId === 'string'
        ? (LEGACY_THEME_MAP[data.themeId] || data.themeId)
        : '';
      const nextPrefs = data.prefs && typeof data.prefs === 'object'
        ? normalizePrefs(data.prefs)
        : normalizePrefs({
            ...prefs,
            enabled: typeof data.enabled === 'boolean' ? data.enabled : prefs.enabled,
            theme: resolvedIncomingTheme && THEMES[resolvedIncomingTheme] ? resolvedIncomingTheme : prefs.theme
          });

      let stateChanged = !prefsEqual(prefs, nextPrefs);
      if (stateChanged) prefs = nextPrefs;

      // 背景贴图签名变化时按需从 GM 存储秒级拉齐，避免大 Base64 走 postMessage 卡顿
      if (typeof data.bgSig === 'string' && data.bgSig !== getImgSig(customBg)) {
        customBg = gmGet(BG_IMAGE_KEY, '') || '';
        stateChanged = true;
      }
      if (typeof data.paperbookBgSig === 'string' && data.paperbookBgSig !== getImgSig(paperbookBg)) {
        paperbookBg = gmGet(PAPERBOOK_BG_KEY, '') || '';
        if (prefs.theme === 'paperbook') stateChanged = true;
      }
      if (typeof data.flowerBgKey === 'string' && data.flowerBgKey && typeof data.flowerBgSig === 'string') {
        const curFlowerVal = flowerBgCache[data.flowerBgKey] || gmGet(FLOWER_BG_CACHE_PREFIX + data.flowerBgKey, '') || '';
        if (data.flowerBgSig !== getImgSig(curFlowerVal)) {
          flowerBgCache[data.flowerBgKey] = gmGet(FLOWER_BG_CACHE_PREFIX + data.flowerBgKey, '') || '';
          if (isFlowerTheme(prefs.theme)) stateChanged = true;
        }
      }

      if (IS_MCP_APP_FRAME) {
        // 原生消息已直达 MCP App 内部，只需同步本地锁色与最新缓存，不再二次 postMessage 重绘
        const t = THEMES[prefs.theme] || THEMES.sage;
        ensureMeta();
    syncCustomFontLink();
        if (document.documentElement) {
          document.documentElement.style.setProperty('color-scheme', prefs.enabled ? (t.mode === 'dark' ? 'only dark' : 'only light') : 'normal', 'important');
          document.documentElement.style.setProperty('forced-color-adjust', 'none', 'important');
        }
        try { PAGE_WIN.__AGY_CREAM_LATEST__ = buildThemeSyncPayload(); } catch { /* ignore */ }
        try { window.__AGY_CREAM_LATEST__ = buildThemeSyncPayload(); } catch { /* ignore */ }
        return;
      }

      if (stateChanged) {
        // 先立即应用新主题，applyTheme 内部会把已更新的新色接力转发给内嵌 MCP App iframe
        lastForwardedSyncTs = incomingTs || Date.now();
        applyTheme();
      } else if (!incomingTs || incomingTs !== lastForwardedSyncTs) {
        lastForwardedSyncTs = incomingTs || Date.now();
        broadcastThemeToSubframes();
      }
      return;
    }

    if (data.type === 'agy-cream-diag-req' && !IS_TOP) {
      reportSubframeDiag(data.reqId, e.source);
      return;
    }

    if (data.type === 'agy-cream-sms-replay' && !IS_TOP && !IS_MCP_APP_FRAME) {
      replayLatestSmsTurn();
      return;
    }

    if (data.type === 'agy-cream-sms-sfx-relay' && IS_TOP) {
      if (prefs.enabled && prefs.smsBubble && prefs.smsSfx !== 'off') {
        playSmsSfx(data.kind, data.preset || prefs.smsSfx, typeof data.streak === 'number' ? data.streak : 0);
      }
      return;
    }

    if (IS_TOP && pendingDiagReq) {
      if (data.type === 'agy-cream-diag-rep' && data.reqId === pendingDiagReq.reqId && data.report) {
        pendingDiagReq.frames[data.report.frameId || msgOrigin] = data.report;
        return;
      }
      if (data.type === 'agy-cream-diag-pong-fwd' && data.pong) {
        pendingDiagReq.pongs.push({ forwardedBy: data.from, ...data.pong });
        return;
      }
    }

    const typeTag = data.type || data.method || (data.jsonrpc ? 'jsonrpc' : Object.keys(data).slice(0, 3).join(','));
    const sig = `${msgOrigin}|${String(typeTag).slice(0, 40)}`;
    bridgeLog.otherMsgSummary[sig] = (bridgeLog.otherMsgSummary[sig] || 0) + 1;
  }

  const observedIframes = new WeakSet();
  let iframeObserverStarted = false;

  function pushThemeToIframe(el) {
    if (!el || el.tagName !== 'IFRAME') return;
    const send = () => {
      try {
        const cw = el.contentWindow;
        if (cw && cw !== window && cw !== PAGE_WIN) {
          cw.postMessage(buildThemeSyncPayload(), '*');
        }
      } catch { /* ignore */ }
    };
    send();
    if (!observedIframes.has(el)) {
      observedIframes.add(el);
      el.addEventListener('load', () => {
        send();
        setTimeout(send, 260);
        setTimeout(send, 950);
      });
      setTimeout(send, 260);
      setTimeout(send, 950);
    }
  }

  function startIframeThemeObserver() {
    if (iframeObserverStarted || !document.body) return;
    iframeObserverStarted = true;
    for (const { el } of collectAllIframes(document)) {
      pushThemeToIframe(el);
    }
    let scanTimer = null;
    const scheduleScan = () => {
      if (scanTimer) return;
      scanTimer = setTimeout(() => {
        scanTimer = null;
        for (const { el } of collectAllIframes(document)) {
          if (!observedIframes.has(el)) pushThemeToIframe(el);
        }
      }, 180);
    };
    const obs = new MutationObserver((mutations) => {
      for (let i = 0; i < mutations.length; i++) {
        const added = mutations[i].addedNodes;
        if (!added || !added.length) continue;
        for (let j = 0; j < added.length; j++) {
          const n = added[j];
          if (!n || n.nodeType !== 1 || isOwnUiNode(n)) continue;
          if (n.tagName === 'IFRAME') {
            pushThemeToIframe(n);
          } else if (n.querySelector && (n.querySelector('iframe') || n.shadowRoot)) {
            scheduleScan();
          }
        }
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  window.addEventListener('message', (e) => handleIncomingMessage(e, 'window'));
  if (HAS_UNSAFE_WIN) {
    try {
      PAGE_WIN.addEventListener('message', (e) => handleIncomingMessage(e, 'unsafeWindow'));
    } catch (err) {
      bridgeLog.diagErrors.push(`unsafeListen:${String(err && err.message ? err.message : err)}`);
    }
  }

  // =========================================================
  // 酒馆 QR 风输入框统一工具栏（支持自由勾选外显与收纳，零正文遮挡）
  // =========================================================
  let topDockActive = false;
  let localDockActive = false;
  let subframeDockActive = false;
  let qrDockObserverStarted = false;
  let qrDockResizeObs = null;
  let qrDockTrackedEl = null;
  let lastPostedDockActive = null;
  let lastQrDockSig = '';
  let lastQrDockPosKey = '';
  const qrDockExternalItems = new Map(); // 实时注册项: id -> { id, label, order, online, badge, icon, shimmer }
  const topDockItems = new Map();        // 顶层设置面板清单: id -> { id, label, order }

  function syncTopDockActiveState() {
    if (!IS_TOP) return;
    const nextActive = prefs.dockMode === 'composer' && prefs.showFab && (localDockActive || subframeDockActive);
    if (topDockActive !== nextActive) {
      topDockActive = nextActive;
      renderSwitcherUI();
    }
  }

  function shouldHideDockDot(_id) {
    return true;
  }

  function getDockDisplayLabel(id, rawLabel) {
    const text = String(rawLabel || id || '').trim();
    if (id === 'word-rewrite') return '净词';
    if (id === 'word-rewrite-mask' || /^打码(?:\s*[·•]\s*\d+)?$/.test(text)) return '打码';
    if (id === 'auto-compact') {
      if (!text || text === '水位') return '水位';
      return text.replace(/^(?:水位|到线)\s+/, '');
    }
    return text || String(id || '');
  }

  function getDockShortName(id, rawLabel) {
    const known = {
      cream: '皮肤',
      'auto-compact': '水位',
      'word-rewrite': '净词',
      'story-platform': '月台',
      'story-platform-tts': '朗读',
      heartbeat: '保活',
      igs: 'IGS'
    };
    if (known[id]) return known[id];
    const clean = String(rawLabel || id || '').trim().split(/[·\s]/)[0];
    return clean || String(id || '');
  }

  function postDockItemsToTop() {
    if (IS_TOP || IS_MCP_APP_FRAME) return;
    try {
      if (window.top && window.top !== window) {
        const items = Array.from(qrDockExternalItems.values())
          .sort((a, b) => (a.order || 50) - (b.order || 50))
          .map((it) => ({ id: it.id, label: it.label, order: it.order }));
        window.top.postMessage({ type: 'agy-qr-dock-items', items }, '*');
      }
    } catch { /* ignore */ }
  }

  function requestSubframeDockItems() {
    if (!IS_TOP) return;
    for (const { el } of collectAllIframes(document)) {
      try {
        const cw = el.contentWindow;
        if (cw && cw !== window && cw !== PAGE_WIN) {
          cw.postMessage({ type: 'agy-qr-dock-query' }, '*');
        }
      } catch { /* ignore */ }
    }
  }

  function setQrDockCollapsed(next) {
    const val = Boolean(next);
    if (prefs.dockCollapsed !== val) {
      prefs = normalizePrefs({ ...prefs, dockCollapsed: val });
      lastAppliedSyncTs = Date.now();
      savePrefs(prefs);
    }
    try {
      if (!IS_TOP && window.top && window.top !== window) {
        window.top.postMessage({ type: 'agy-qr-dock-collapsed', collapsed: val }, '*');
      }
    } catch { /* ignore */ }
    renderQrDock();
  }

  function postDockActionToTop(id, action) {
    const msg = { type: 'agy-qr-dock-action', id, action };
    if (IS_TOP) {
      try { PAGE_WIN.postMessage(msg, '*'); } catch { /* ignore */ }
      if (HAS_UNSAFE_WIN) {
        try { window.postMessage(msg, '*'); } catch { /* ignore */ }
      }
      return;
    }
    try { window.top.postMessage(msg, '*'); } catch { /* ignore */ }
  }

  function postDockStatusToTop(active, force) {
    if (IS_MCP_APP_FRAME) return;
    const next = !!active;
    if (IS_TOP) {
      localDockActive = next;
      syncTopDockActiveState();
      if (!next && subframeDockActive) return;
      if (!force && lastPostedDockActive === next) return;
      lastPostedDockActive = next;
      const msg = { type: 'agy-qr-dock-status', active: next, __fromSelfTop: true };
      try { PAGE_WIN.postMessage(msg, '*'); } catch { /* ignore */ }
      if (HAS_UNSAFE_WIN) {
        try { window.postMessage(msg, '*'); } catch { /* ignore */ }
      }
      return;
    }
    if (!force && lastPostedDockActive === next) return;
    lastPostedDockActive = next;
    try {
      if (window.top && window.top !== window) {
        window.top.postMessage({ type: 'agy-qr-dock-status', active: next }, '*');
      }
    } catch { /* ignore */ }
  }

  function findComposerAnchor() {
    const selectors = [
      '[id="antigravity.agentSidePanelInputBox"]',
      '.surface-composer',
      '.surface-composer-card',
      '[data-testid="agent-input-box"]'
    ];
    for (const sel of selectors) {
      try {
        const el = document.querySelector(sel);
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width >= 140 && r.height >= 24) return el;
        }
      } catch { /* ignore */ }
    }
    return null;
  }

  function syncQrDockPosition() {
    const bar = document.getElementById(QR_DOCK_ID);
    if (!bar) return;
    const anchor = findComposerAnchor();
    if (!anchor || prefs.dockMode !== 'composer' || !prefs.showFab) {
      if (lastQrDockPosKey !== 'none') {
        lastQrDockPosKey = 'none';
        bar.style.setProperty('display', 'none', 'important');
      }
      postDockStatusToTop(false);
      return;
    }
    if (qrDockResizeObs && qrDockTrackedEl !== anchor) {
      try { qrDockResizeObs.disconnect(); } catch { /* ignore */ }
      qrDockTrackedEl = anchor;
      try { qrDockResizeObs.observe(anchor); } catch { /* ignore */ }
    }
    const card = anchor.querySelector('.surface-composer-card') || anchor.querySelector('.surface-composer') || anchor;
    const cr = card.getBoundingClientRect();
    const left = Math.max(8, Math.round(cr.left));
    const width = Math.max(180, Math.min(window.innerWidth - 16, Math.round(cr.width)));
    const top = Math.max(46, Math.round(cr.top - 30));
    const posKey = `flex|${left}|${width}|${top}`;
    if (lastQrDockPosKey !== posKey) {
      lastQrDockPosKey = posKey;
      bar.style.setProperty('display', 'flex', 'important');
      bar.style.setProperty('left', `${left}px`, 'important');
      bar.style.setProperty('width', `${width}px`, 'important');
      bar.style.setProperty('top', `${top}px`, 'important');
    }
    postDockStatusToTop(true);
  }

  function renderQrDock(forceRebuild) {
    if (IS_MCP_APP_FRAME || !document.body) return;
    let bar = document.getElementById(QR_DOCK_ID);
    if (prefs.dockMode !== 'composer' || !prefs.showFab) {
      lastQrDockSig = '';
      lastQrDockPosKey = '';
      if (bar) bar.remove();
      postDockStatusToTop(false);
      return;
    }

    const externals = Array.from(qrDockExternalItems.values()).sort((a, b) => (a.order || 50) - (b.order || 50));
    const pinnedList = Array.isArray(prefs.dockPinnedIds) ? prefs.dockPinnedIds : [];
    const pinnedSet = new Set(pinnedList);
    const allEntries = [
      { id: 'cream', isSkin: true, order: 0, label: '皮肤', title: '打开皮肤与排版面板', badge: 0, shimmer: '' },
      ...externals
    ];
    const pinnedEntries = allEntries.filter((it) => pinnedSet.has(it.id));
    const collapsedEntries = allEntries.filter((it) => !pinnedSet.has(it.id));
    const effectiveCollapsed = Boolean(prefs.dockCollapsed) && collapsedEntries.length > 0;

    const sig = [
      prefs.enabled ? '1' : '0',
      prefs.theme,
      effectiveCollapsed ? '1' : '0',
      pinnedList.join(','),
      externals.map((it) => `${it.id}|${it.label}|${it.title || ''}|${it.order}|${it.online ? 1 : 0}|${it.badge || 0}|${it.icon || ''}|${it.shimmer || ''}|${it.progress ?? ''}`).join(';')
    ].join('::');

    if (bar && bar.parentElement === document.body && !forceRebuild && lastQrDockSig === sig) {
      syncQrDockPosition();
      return;
    }

    const t = THEMES[prefs.theme] || THEMES.sage;
    const csLock = t.mode === 'dark' ? 'only dark' : 'only light';
    const fontStack = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei UI",system-ui,sans-serif';

    const parseHex = (hex) => {
      const s = String(hex || '').trim();
      const m6 = /^#([0-9a-f]{6})$/i.exec(s);
      if (m6) {
        const n = parseInt(m6[1], 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      }
      const m3 = /^#([0-9a-f]{3})$/i.exec(s);
      if (m3) {
        return [parseInt(m3[1][0] + m3[1][0], 16), parseInt(m3[1][1] + m3[1][1], 16), parseInt(m3[1][2] + m3[1][2], 16)];
      }
      return [118, 141, 113];
    };
    const mixHex = (a, b, r) => {
      const [r1, g1, b1] = parseHex(a);
      const [r2, g2, b2] = parseHex(b);
      const k = Math.max(0, Math.min(1, r));
      return `rgb(${Math.round(r1 + (r2 - r1) * k)},${Math.round(g1 + (g2 - g1) * k)},${Math.round(b1 + (b2 - b1) * k)})`;
    };
    const hexRgba = (hex, a) => {
      const [r, g, b] = parseHex(hex);
      return `rgba(${r},${g},${b},${a})`;
    };
    const themeTone = t.dot || t.accent || '#768D71';
    const isDarkTheme = t.mode === 'dark';
    const toneKey = `${t.id}|${themeTone}|${isDarkTheme ? 'd' : 'l'}`;

    const maxShimmer = externals.some((it) => it.shimmer === 'reached')
      ? 'reached'
      : externals.some((it) => it.shimmer === 'near')
      ? 'near'
      : '';

    let fx = document.getElementById('agy-qr-dock-fx-style');
    if (!fx) {
      fx = document.createElement('style');
      fx.id = 'agy-qr-dock-fx-style';
      (document.head || document.documentElement).appendChild(fx);
    }
    if (fx.dataset.toneKey !== toneKey) {
      fx.dataset.toneKey = toneKey;
      const glowA = `0 2px 11px ${hexRgba(themeTone, isDarkTheme ? 0.34 : 0.26)},0 0 0 0 ${hexRgba(themeTone, 0.16)}`;
      const glowB = `0 4px 18px ${hexRgba(themeTone, isDarkTheme ? 0.56 : 0.44)},0 0 11px 2px ${hexRgba(themeTone, isDarkTheme ? 0.30 : 0.24)}`;
      fx.textContent = [
        `#${QR_DOCK_ID} ::-webkit-scrollbar{display:none !important;width:0 !important;height:0 !important;}`,
        '@keyframes agyQrShimmerFlow{0%{background-position:220% 50%}100%{background-position:-40% 50%}}',
        `@keyframes agyQrGlowPulse{0%,100%{box-shadow:${glowA}}50%{box-shadow:${glowB}}}`
      ].join('');
    }

    const buildShimmerExtraCss = (mode) => {
      if (!mode) return '';
      if (mode === 'reached') {
        const grad = isDarkTheme
          ? `linear-gradient(110deg,${mixHex(t.popover, themeTone, 0.16)} 0%,${mixHex(t.popover, themeTone, 0.34)} 26%,${mixHex(t.popover, themeTone, 0.52)} 45%,${mixHex(themeTone, '#ffffff', 0.34)} 52%,${mixHex(t.popover, themeTone, 0.52)} 59%,${mixHex(t.popover, themeTone, 0.34)} 76%,${mixHex(t.popover, themeTone, 0.16)} 100%)`
          : `linear-gradient(110deg,${mixHex(t.popover, themeTone, 0.10)} 0%,${mixHex(t.popover, themeTone, 0.24)} 26%,${mixHex(t.popover, themeTone, 0.38)} 45%,${mixHex(t.popover, '#ffffff', 0.78)} 52%,${mixHex(t.popover, themeTone, 0.38)} 59%,${mixHex(t.popover, themeTone, 0.24)} 76%,${mixHex(t.popover, themeTone, 0.10)} 100%)`;
        return [
          `background-image:${grad} !important`,
          'background-size:260% 100% !important',
          `color:${t.strong} !important`,
          'animation:agyQrShimmerFlow 2.2s linear infinite,agyQrGlowPulse 2.2s ease-in-out infinite !important',
          'font-weight:600 !important'
        ].join(';');
      }
      const gradNear = isDarkTheme
        ? `linear-gradient(110deg,${t.popover} 0%,${t.popover} 26%,${mixHex(t.popover, themeTone, 0.24)} 44%,${mixHex(themeTone, '#ffffff', 0.22)} 52%,${mixHex(t.popover, themeTone, 0.24)} 60%,${t.popover} 76%,${t.popover} 100%)`
        : `linear-gradient(110deg,${t.popover} 0%,${t.popover} 26%,${mixHex(t.popover, themeTone, 0.20)} 44%,${mixHex(t.popover, '#ffffff', 0.74)} 52%,${mixHex(t.popover, themeTone, 0.20)} 60%,${t.popover} 76%,${t.popover} 100%)`;
      return [
        `background-image:${gradNear} !important`,
        'background-size:260% 100% !important',
        'animation:agyQrShimmerFlow 3.1s linear infinite !important',
        `box-shadow:0 2px 11px ${hexRgba(themeTone, isDarkTheme ? 0.30 : 0.24)} !important`
      ].join(';');
    };

    const makeProgressRingSvg = (pct) => {
      const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
      const r = 5.4;
      const circ = 2 * Math.PI * r;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', '13');
      svg.setAttribute('height', '13');
      svg.setAttribute('viewBox', '0 0 16 16');
      svg.setAttribute('aria-hidden', 'true');
      svg.style.cssText = 'width:13px !important;height:13px !important;transform:rotate(-90deg) !important;flex-shrink:0 !important;display:block !important;';
      const bgCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      bgCircle.setAttribute('cx', '8');
      bgCircle.setAttribute('cy', '8');
      bgCircle.setAttribute('r', String(r));
      bgCircle.setAttribute('fill', 'none');
      bgCircle.setAttribute('stroke', hexRgba(themeTone, isDarkTheme ? 0.26 : 0.22));
      bgCircle.setAttribute('stroke-width', '2.1');
      const fgCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      fgCircle.setAttribute('cx', '8');
      fgCircle.setAttribute('cy', '8');
      fgCircle.setAttribute('r', String(r));
      fgCircle.setAttribute('fill', 'none');
      fgCircle.setAttribute('stroke', themeTone);
      fgCircle.setAttribute('stroke-width', '2.1');
      fgCircle.setAttribute('stroke-linecap', 'round');
      fgCircle.setAttribute('stroke-dasharray', circ.toFixed(2));
      fgCircle.setAttribute('stroke-dashoffset', (circ * (1 - clamped / 100)).toFixed(2));
      svg.appendChild(bgCircle);
      svg.appendChild(fgCircle);
      return svg;
    };

    if (!bar) {
      bar = document.createElement('div');
      bar.id = QR_DOCK_ID;
      bar.setAttribute('data-ag-rewrite-ignore', '1');
      document.body.appendChild(bar);
    } else if (bar.parentElement !== document.body) {
      bar.setAttribute('data-ag-rewrite-ignore', '1');
      document.body.appendChild(bar);
    }
    lastQrDockSig = sig;
    lastQrDockPosKey = '';

    bar.style.cssText = [
      'position:fixed !important',
      'z-index:40 !important',
      'height:28px !important',
      'display:flex !important',
      'align-items:center !important',
      'justify-content:center !important',
      'gap:6px !important',
      'padding:0 4px !important',
      'box-sizing:border-box !important',
      'overflow:hidden !important',
      'pointer-events:none !important',
      'background:transparent !important',
      `color-scheme:${csLock} !important`,
      'forced-color-adjust:none !important'
    ].join(';');

    const pillCss = [
      'pointer-events:auto !important',
      'display:inline-flex !important',
      'align-items:center !important',
      'justify-content:center !important',
      'gap:5px !important',
      'height:24px !important',
      'padding:0 10px !important',
      'border-radius:999px !important',
      'border:none !important',
      `background-color:${t.popover} !important`,
      `background-image:linear-gradient(${t.popover}, ${t.popover}) !important`,
      `color:${t.text} !important`,
      `font-family:${fontStack} !important`,
      'font-size:11px !important',
      'font-weight:500 !important',
      'line-height:1 !important',
      'white-space:nowrap !important',
      'cursor:pointer !important',
      'flex-shrink:0 !important',
      `box-shadow:${t.mode === 'dark' ? '0 2px 8px rgba(0,0,0,0.34)' : '0 1px 6px rgba(60,72,96,0.10)'} !important`,
      'user-select:none !important',
      `color-scheme:${csLock} !important`,
      'forced-color-adjust:none !important'
    ].join(';');

    const buildEntryBtn = (entry) => {
      if (entry.isSkin) {
        return makeEl('button', pillCss, {
          type: 'button',
          title: '打开皮肤与排版面板',
          onclick: (e) => {
            e.stopPropagation();
            postDockActionToTop('cream', 'toggle');
          }
        }, [
          makeSvg(prefs.enabled ? t.iconType : 'pause', 11, prefs.enabled ? t.accent : t.textMuted),
          makeEl('span', `color:${t.text} !important;background:transparent !important;`, { text: '皮肤' })
        ]);
      }

      const inner = [];
      const hideDot = shouldHideDockDot(entry.id);
      const hasProgressRing = typeof entry.progress === 'number' && Number.isFinite(entry.progress);
      if (hasProgressRing) {
        inner.push(makeProgressRingSvg(entry.progress));
      } else if (entry.icon === 'phone') {
        inner.push(makeSvg('phone', 11, t.accent));
      } else if (entry.icon === 'stage' && !hideDot) {
        const dotColor = entry.shimmer === 'reached' || entry.shimmer === 'near' ? themeTone : (entry.online ? '#2e8b57' : t.textMuted);
        inner.push(makeEl('span', `width:6px !important;height:6px !important;border-radius:50% !important;background:${dotColor} !important;display:inline-block !important;flex-shrink:0 !important;`));
      }
      const displayLabel = getDockDisplayLabel(entry.id, entry.label);
      inner.push(makeEl('span', `color:${entry.shimmer === 'reached' ? t.strong : t.text} !important;background:transparent !important;`, { text: displayLabel }));
      if (entry.icon === 'phone') {
        inner.push(makeEl('span', `width:5.5px !important;height:5.5px !important;border-radius:50% !important;background:${entry.online ? '#22c55e' : '#d97706'} !important;display:inline-block !important;flex-shrink:0 !important;`));
      }
      if (entry.badge && Number(entry.badge) > 0) {
        inner.push(makeEl('span', [
          'min-width:14px !important',
          'height:14px !important',
          'padding:0 4px !important',
          'border-radius:999px !important',
          'background:#e11d48 !important',
          'color:#ffffff !important',
          'font-size:9.5px !important',
          'font-weight:700 !important',
          'display:inline-flex !important',
          'align-items:center !important',
          'justify-content:center !important',
          'line-height:1 !important'
        ].join(';'), { text: Number(entry.badge) > 99 ? '99+' : String(entry.badge) }));
      }

      const ringPadCss = hasProgressRing ? 'padding:0 10px 0 7px !important;gap:5px !important' : '';
      const baseItemCss = ringPadCss ? `${pillCss};${ringPadCss}` : pillCss;
      const itemPillCss = entry.shimmer ? `${baseItemCss};${buildShimmerExtraCss(entry.shimmer)}` : baseItemCss;
      return makeEl('button', itemPillCss, {
        type: 'button',
        'data-qr-id': entry.id,
        title: entry.title || displayLabel,
        onclick: (e) => {
          e.stopPropagation();
          postDockActionToTop(entry.id, 'toggle');
        }
      }, inner);
    };

    const scrollItems = [];
    let collapseBtn = null;

    if (effectiveCollapsed) {
      // 收起状态：左侧图标胶囊收纳未勾选按钮，右侧并排显示勾选留在外面的按钮
      const collapsedUnread = collapsedEntries.reduce((sum, it) => sum + (Number(it.badge) || 0), 0);
      const collapsedShimmer = collapsedEntries.some((it) => it.shimmer === 'reached')
        ? 'reached'
        : collapsedEntries.some((it) => it.shimmer === 'near')
        ? 'near'
        : '';
      const skinInside = collapsedEntries.some((it) => it.isSkin);
      const collapsedIconType = skinInside ? (prefs.enabled ? t.iconType : 'pause') : 'menu';
      const collapsedIconColor = skinInside ? (prefs.enabled ? t.accent : t.textMuted) : t.textSub;
      const collapsedInner = [
        makeSvg(collapsedIconType, 12, collapsedIconColor)
      ];
      if (collapsedUnread > 0) {
        collapsedInner.push(makeEl('span', [
          'min-width:14px !important',
          'height:14px !important',
          'padding:0 4px !important',
          'border-radius:999px !important',
          'background:#e11d48 !important',
          'color:#ffffff !important',
          'font-size:9.5px !important',
          'font-weight:700 !important',
          'display:inline-flex !important',
          'align-items:center !important',
          'justify-content:center !important',
          'line-height:1 !important'
        ].join(';'), { text: collapsedUnread > 99 ? '99+' : String(collapsedUnread) }));
      }
      const collapsedSizeCss = collapsedUnread > 0
        ? 'min-width:24px !important;padding:0 7px !important;gap:4px !important'
        : 'width:24px !important;min-width:24px !important;padding:0 !important;gap:0 !important';
      const collapsedBaseCss = `${pillCss};${collapsedSizeCss}`;
      const collapsedCss = collapsedShimmer ? `${collapsedBaseCss};${buildShimmerExtraCss(collapsedShimmer)}` : collapsedBaseCss;
      scrollItems.push(makeEl('button', collapsedCss, {
        type: 'button',
        'aria-label': '展开输入框工具栏',
        title: collapsedShimmer === 'reached' ? '有水位线提醒，点击展开工具栏' : '展开输入框工具栏',
        onclick: (e) => {
          e.stopPropagation();
          setQrDockCollapsed(false);
        }
      }, collapsedInner));

      for (const pinned of pinnedEntries) {
        scrollItems.push(buildEntryBtn(pinned));
      }
    } else {
      // 展开状态：胶囊区独立横向可滑（未超宽时居中、超宽时从最左完整显示），右侧常驻收纳按钮永不挤出
      for (const entry of allEntries) {
        scrollItems.push(buildEntryBtn(entry));
      }

      if (collapsedEntries.length > 0 && allEntries.length > 1) {
        collapseBtn = makeEl('button', [
          'pointer-events:auto !important',
          'display:inline-flex !important',
          'align-items:center !important',
          'justify-content:center !important',
          'width:24px !important',
          'height:24px !important',
          'padding:0 !important',
          'border-radius:999px !important',
          'border:none !important',
          `background-color:${t.oat} !important`,
          `color:${t.textSub} !important`,
          'font-size:12px !important',
          'line-height:1 !important',
          'cursor:pointer !important',
          'flex-shrink:0 !important',
          `box-shadow:${t.mode === 'dark' ? '0 2px 8px rgba(0,0,0,0.34)' : '0 1px 6px rgba(60,72,96,0.10)'} !important`,
          `color-scheme:${csLock} !important`,
          'forced-color-adjust:none !important'
        ].join(';'), {
          type: 'button',
          title: '收起工具栏',
          text: '−',
          onclick: (e) => {
            e.stopPropagation();
            setQrDockCollapsed(true);
          }
        });
      }
    }

    const scrollTrack = makeEl('div', [
      'pointer-events:auto !important',
      'display:flex !important',
      'align-items:center !important',
      'gap:6px !important',
      'flex:0 1 auto !important',
      'min-width:0 !important',
      'max-width:100% !important',
      'height:28px !important',
      'padding:0 2px !important',
      'box-sizing:border-box !important',
      'overflow-x:auto !important',
      'overflow-y:hidden !important',
      'scrollbar-width:none !important',
      '-webkit-overflow-scrolling:touch !important',
      'background:transparent !important'
    ].join(';'), null, scrollItems);

    const barChildren = collapseBtn ? [scrollTrack, collapseBtn] : [scrollTrack];
    bar.replaceChildren(...barChildren);
    syncQrDockPosition();
  }

  function startQrDockObserver() {
    if (IS_MCP_APP_FRAME || qrDockObserverStarted || !document.body) return;
    qrDockObserverStarted = true;
    if (typeof ResizeObserver === 'function') {
      qrDockResizeObs = new ResizeObserver(() => syncQrDockPosition());
    }
    let posTimer = null;
    const sched = () => {
      if (posTimer) return;
      posTimer = setTimeout(() => {
        posTimer = null;
        if (prefs.dockMode !== 'composer' || !prefs.showFab) return;
        if (!document.getElementById(QR_DOCK_ID)) renderQrDock(true);
        else syncQrDockPosition();
      }, 150);
    };
    new MutationObserver((mutations) => {
      if (prefs.dockMode !== 'composer' || !prefs.showFab) return;
      let relevant = false;
      for (let i = 0; i < mutations.length; i++) {
        if (!isOwnUiNode(mutations[i].target)) {
          relevant = true;
          break;
        }
      }
      if (relevant) sched();
    }).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', syncQrDockPosition);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncQrDockPosition);
      window.visualViewport.addEventListener('scroll', syncQrDockPosition);
    }
    renderQrDock(true);
    setTimeout(() => { renderQrDock(); postDockStatusToTop(prefs.dockMode === 'composer' && !!findComposerAnchor(), true); postDockItemsToTop(); }, 700);
    setTimeout(() => { renderQrDock(); postDockStatusToTop(prefs.dockMode === 'composer' && !!findComposerAnchor(), true); postDockItemsToTop(); }, 2200);
  }

  function pushThemeIntoCurrentMcpFrame() {
    const payload = buildThemeSyncPayload();
    try { PAGE_WIN.__AGY_CREAM_LATEST__ = payload; } catch { /* ignore */ }
    try { window.__AGY_CREAM_LATEST__ = payload; } catch { /* ignore */ }
    try { PAGE_WIN.postMessage(payload, '*'); } catch { /* ignore */ }
    try { if (window !== PAGE_WIN) window.postMessage(payload, '*'); } catch { /* ignore */ }
  }

  function applyTheme(opts = null) {
    if (IS_MCP_APP_FRAME) {
      // MCP App 沙箱子域名专用轻桥接：绝不注入工作台样式污染小手机/骰盘，仅在首帧锁色并直推主题包
      ensureMeta();
    syncCustomFontLink();
      const t = THEMES[prefs.theme] || THEMES.sage;
      if (document.documentElement) {
        document.documentElement.style.setProperty('color-scheme', prefs.enabled ? (t.mode === 'dark' ? 'only dark' : 'only light') : 'normal', 'important');
        document.documentElement.style.setProperty('forced-color-adjust', 'none', 'important');
      }
      pushThemeIntoCurrentMcpFrame();
      return;
    }

    const parent = document.head || document.documentElement;
    if (!parent) return;

    let el = document.getElementById(STYLE_ID);
    const css = buildCSS(prefs);
    if (!css) {
      if (el) el.remove();
    } else {
      if (!el) {
        el = document.createElement('style');
        el.id = STYLE_ID;
        parent.appendChild(el);
      } else if (parent.lastElementChild !== el) {
        parent.appendChild(el);
      }
      if (el.textContent !== css) {
        el.textContent = css;
      }
    }

    ensureMeta();
    syncCustomFontLink();
    if (prefs.enabled && prefs.theme === 'paperbook' && !paperbookBg) {
      ensurePaperbookBgCached();
    }
    if (prefs.enabled && isFlowerTheme(prefs.theme)) {
      const fState = resolveFlowerBgState(prefs, THEMES[prefs.theme]);
      lastFlowerOrient = fState.orient;
      if (fState.effectiveBgMode === 'builtin' && !fState.imageDataUrl) {
        ensureFlowerBgCached(prefs.theme, fState.orient);
      }
    }
    renderBgLayer();
    renderFlowerFxLayer();
    if (!IS_MCP_APP_FRAME) {
      if (prefs.enabled && isFlowerTheme(prefs.theme)) {
        syncFlowerLayoutMarks();
        startFlowerLayoutObserver();
        scheduleFlowerLayoutSync(180);
      } else {
        stopFlowerLayoutObserver();
        clearFlowerLayoutMarks();
      }
    }
    broadcastThemeToSubframes();
    if (!IS_MCP_APP_FRAME) {
      if (!prefs.enabled || prefs.dialogueHighlight === 'off') clearDialogueHighlights();
      else scheduleDialogueRefresh(60);

      const smsActiveNow = !!(prefs.enabled && prefs.smsBubble);
      if (!smsActiveNow) {
        clearSmsBubbles();
      } else {
        startSmsBubbleObserver();
        if (!smsWasEnabled) {
          scanSmsBubbles(true);
          setTimeout(() => replayLatestSmsTurn(), 80);
        } else {
          scheduleSmsScan(60);
        }
      }
      smsWasEnabled = smsActiveNow;

      renderQrDock();
    }
    if (IS_TOP) {
      if (prefs.dockMode !== 'composer') {
        localDockActive = false;
        subframeDockActive = false;
        topDockActive = false;
      } else {
        syncTopDockActiveState();
      }
      const keepOpenPanel = Boolean(opts && opts.preservePanel && panelOpen && document.getElementById('agy-cream-panel'));
      if (!keepOpenPanel) {
        renderSwitcherUI();
      }
    }
  }

  // =========================================================
  // 本地相册选图并轻量压缩（不走外网、永不防盗链、秒开）
  // =========================================================
  function pickLocalImage(maxWidth, quality, onDone) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);

    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      input.remove();
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          try {
            const scale = img.width > maxWidth ? maxWidth / img.width : 1;
            const w = Math.max(1, Math.round(img.width * scale));
            const h = Math.max(1, Math.round(img.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            onDone(dataUrl);
          } catch {
            onDone(String(reader.result || ''));
          }
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });

    input.click();
  }

  // =========================================================
  // 迷你单色细线 SVG 悬浮切换面板（纯原生 DOM 节点创建）
  // =========================================================
  let panelOpen = false;
  let lastTapAt = 0;
  let lastDockActionTs = 0;
  let lastUiError = null;

  function updatePrefs(patch, opts) {
    prefs = normalizePrefs({ ...prefs, ...patch });
    lastAppliedSyncTs = Date.now();
    savePrefs(prefs);
    applyTheme(opts || null);
  }

  function updateFlowerPrefs(themeId, patch, opts) {
    const cur = getFlowerCfg(prefs, themeId);
    const nextFlower = {
      duskRain: getFlowerCfg(prefs, 'duskRain'),
      morningMist: getFlowerCfg(prefs, 'morningMist'),
      [themeId]: normalizeFlowerEntry(themeId, { ...cur, ...patch })
    };
    prefs = normalizePrefs({ ...prefs, flower: nextFlower });
    lastAppliedSyncTs = Date.now();
    if (!opts || opts.save !== false) {
      savePrefs(prefs);
    }
    applyTheme(opts || null);
  }

  function makeEl(tag, styles, props, children) {
    const node = document.createElement(tag);
    if (styles) node.style.cssText = styles;
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (k === 'text') node.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v);
      }
    }
    if (children) {
      for (const c of children) {
        if (c) node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      }
    }
    return node;
  }

  function makeSvg(iconType, size, color) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', color || 'currentColor');
    svg.setAttribute('stroke-width', '1.7');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.style.cssText = 'display:block !important;pointer-events:none !important;flex-shrink:0 !important;';

    const add = (tag, attrs) => {
      const n = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      svg.appendChild(n);
    };

    if (iconType === 'duskRain') {
      // 暮雨花窗单色细线花瓣与细雨
      add('path', { d: 'M14.8 4.2c3 .8 4.3 3.3 2.9 5.7-1.5 2.4-4.7 3-6.8 1.1-1.2-1.5-.4-4.9 3.9-6.8Z' });
      add('path', { d: 'M8.2 12.6l-1.9 4.4M12 16.4l-1.7 4.1M18.2 15.6l-1.5 3.6' });
    } else if (iconType === 'morningMist') {
      // 朝雾花窗单色细线晨花与露珠
      add('circle', { cx: '11.5', cy: '11.5', r: '1.9' });
      add('path', { d: 'M11.5 4.8c1.7 1.9 1.7 3.7 0 4.8-1.7-1.1-1.7-2.9 0-4.8Z' });
      add('path', { d: 'M18.2 11.5c-1.9 1.7-3.7 1.7-4.8 0 1.1-1.7 2.9-1.7 4.8 0Z' });
      add('path', { d: 'M11.5 18.2c-1.7-1.9-1.7-3.7 0-4.8 1.7 1.1 1.7 2.9 0 4.8Z' });
      add('path', { d: 'M4.8 11.5c1.9-1.7 3.7-1.7 4.8 0-1.1 1.7-2.9 1.7-4.8 0Z' });
      add('path', { d: 'M19.2 15.6c.9 1.3 1.6 2.1 1.6 3a1.6 1.6 0 1 1-3.2 0c0-.9.7-1.7 1.6-3Z' });
    } else if (iconType === 'moon') {
      add('path', { d: 'M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11Z' });
    } else if (iconType === 'sparkle') {
      // 四芒星（少女乌托邦单色细线图标）
      add('path', { d: 'M12 3.5c.8 4.4 2.1 5.7 6.5 6.5-4.4.8-5.7 2.1-6.5 6.5-.8-4.4-2.1-5.7-6.5-6.5 4.4-.8 5.7-2.1 6.5-6.5Z' });
      add('path', { d: 'M18.5 16.5v3M17 18h3' });
    } else if (iconType === 'book') {
      // 翻开纸书（纸书黄页单色细线图标）
      add('path', { d: 'M3.5 6.5c2.8-.6 5.6 0 8.5 1.8 2.9-1.8 5.7-2.4 8.5-1.8v11.8c-2.8-.6-5.6 0-8.5 1.8-2.9-1.8-5.7-2.4-8.5-1.8V6.5Z' });
      add('path', { d: 'M12 8.3v11.8' });
    } else if (iconType === 'flame') {
      // 烛火提灯（烛火酒馆单色细线图标）
      add('path', { d: 'M12 3.2c3.2 4 5.5 7 5.5 10.6a5.5 5.5 0 0 1-11 0c0-3.6 2.3-6.6 5.5-10.6Z' });
      add('path', { d: 'M12 11.2c1.3 1.6 2 2.8 2 4.1a2 2 0 0 1-4 0c0-1.3.7-2.5 2-4.1Z' });
    } else if (iconType === 'raccoon') {
      // 小浣熊耳罩轮廓
      add('path', { d: 'M5 9.5L6.5 4.2l4 2.4a8.2 8.2 0 0 1 3 0l4-2.4L19 9.5c1.2 1.6 1.6 3.5 1 5.3-1 3-4.2 5-8 5s-7-2-8-5c-.6-1.8-.2-3.7 1-5.3Z' });
      add('circle', { cx: '9.2', cy: '12.6', r: '1.2' });
      add('circle', { cx: '14.8', cy: '12.6', r: '1.2' });
      add('path', { d: 'M11 15.8l1 1 1-1' });
    } else if (iconType === 'citrus') {
      // 西柚气泡切片
      add('circle', { cx: '12', cy: '12', r: '8.2' });
      add('path', { d: 'M12 3.8v16.4M3.8 12h16.4M6.2 6.2l11.6 11.6M17.8 6.2L6.2 17.8' });
    } else if (iconType === 'echo') {
      // 黑粉回响四芒星弦月
      add('path', { d: 'M11.5 3.6c.7 3.8 1.9 5 5.7 5.7-3.8.7-5 1.9-5.7 5.7-.7-3.8-1.9-5-5.7-5.7 3.8-.7 5-1.9 5.7-5.7Z' });
      add('path', { d: 'M18.2 14.8a3.8 3.8 0 0 1-5 5 3.1 3.1 0 0 0 5-5Z' });
    } else if (iconType === 'cup') {
      // 暖暖奶茶圆润奶茶杯与吸管
      add('path', { d: 'M7 9h10l-1.1 9.8a2.2 2.2 0 0 1-2.2 2h-3.4a2.2 2.2 0 0 1-2.2-2L7 9Z' });
      add('path', { d: 'M6 9h12' });
      add('path', { d: 'M13.5 9L15 3.8l2.5-.6' });
      add('circle', { cx: '10.2', cy: '16.8', r: '0.8' });
      add('circle', { cx: '13.4', cy: '17.2', r: '0.8' });
    } else if (iconType === 'mist') {
      // 山间晚雾远山与轻雾线条
      add('path', { d: 'M3.5 14.5l5-6.2 4.3 4.8 3.2-3.4 4.5 4.8' });
      add('path', { d: 'M4.5 17.5h15' });
      add('path', { d: 'M7 20.2h10' });
    } else if (iconType === 'tea') {
      // 小林一茶茶盏与嫩茶芽
      add('path', { d: 'M5.5 11.2h11v3.2a5.5 5.5 0 0 1-11 0v-3.2Z' });
      add('path', { d: 'M16.5 12.2h1.6a2.1 2.1 0 0 1 0 4.2h-1.8' });
      add('path', { d: 'M8 20h6' });
      add('path', { d: 'M11 8.5c0-2.1 1.4-3.6 3.5-4.1-.2 2.2-1.4 3.6-3.5 4.1Z' });
    } else if (iconType === 'strawberry') {
      // 草莓奶龙单色细线小草莓
      add('path', { d: 'M12 6.8c4.1 0 6.4 2.7 5.6 7.1-.7 3.7-3.4 6.7-5.6 6.7s-4.9-3-5.6-6.7c-.8-4.4 1.5-7.1 5.6-7.1Z' });
      add('path', { d: 'M8.8 6.8c1-1.6 2.2-2.4 3.2-2.4s2.2.8 3.2 2.4' });
      add('path', { d: 'M12 4.2v2.4' });
      add('circle', { cx: '10.2', cy: '11.6', r: '0.6' });
      add('circle', { cx: '13.8', cy: '11.6', r: '0.6' });
      add('circle', { cx: '12', cy: '15.0', r: '0.6' });
    } else if (iconType === 'phone') {
      add('rect', { x: '6', y: '2.8', width: '12', height: '18.4', rx: '2.6' });
      add('path', { d: 'M10.5 17.8h3' });
    } else if (iconType === 'menu') {
      add('path', { d: 'M4.5 7.5h15M4.5 12h15M4.5 16.5h15' });
    } else if (iconType === 'pause') {
      add('circle', { cx: '12', cy: '12', r: '7.5' });
    } else {
      add('path', { d: 'M18.5 5.5C13 5.5 7.5 8.5 6 15.5c-.3 1.4-.5 2.5-.5 3 2.5 0 6.8-.3 9.8-2.6 2.9-2.2 3.7-6.1 3.2-10.4Z' });
      add('path', { d: 'M5.5 18.5c2.2-2.6 5.2-5.2 9-7.2' });
    }
    return svg;
  }

  function renderSwitcherUI() {
    if (!IS_TOP || !document.body) return;
    try {
      let host = document.getElementById(UI_HOST_ID);

      if (!prefs.showFab) {
        if (host) host.remove();
        return;
      }

      const t = THEMES[prefs.theme] || THEMES.sage;
      if (!host) {
        host = document.createElement('div');
        host.id = UI_HOST_ID;
      }
      if (host.parentElement !== document.body || document.body.lastElementChild !== host) {
        document.body.appendChild(host);
      }

      const csLock = t.mode === 'dark' ? 'only dark' : 'only light';

      host.style.cssText = [
        'position:fixed !important',
        'top:0 !important',
        'left:0 !important',
        'width:100vw !important',
        'height:100vh !important',
        'pointer-events:none !important',
        'z-index:2147483647 !important',
        'background:transparent !important',
        'border:none !important',
        'margin:0 !important',
        'padding:0 !important',
        'display:block !important',
        'visibility:visible !important',
        'opacity:1 !important',
        `color-scheme:${csLock} !important`,
        'forced-color-adjust:none !important'
      ].join(';');

      const vh = window.innerHeight || document.documentElement.clientHeight || 720;
      const clampedTop = Math.max(54, Math.min(vh - 120, prefs.fabTop || 64));
      const hideRightFab = prefs.dockMode === 'composer' && topDockActive;
      const panelTop = hideRightFab
        ? Math.max(48, Math.min(vh - 465, vh - 490))
        : Math.max(48, Math.min(vh - 465, clampedTop + 32));
      const fontStack = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei UI",system-ui,sans-serif';

      const backdrop = makeEl('div', [
        'position:fixed !important',
        'inset:0 !important',
        `pointer-events:${panelOpen ? 'auto' : 'none'} !important`,
        'background:transparent !important'
      ].join(';'), {
        onclick: () => {
          if (!panelOpen) return;
          panelOpen = false;
          renderSwitcherUI();
        }
      });

      const fabIcon = makeSvg(prefs.enabled ? t.iconType : 'pause', 13, prefs.enabled ? t.accent : t.textMuted);

      const fab = makeEl('div', [
        'position:fixed !important',
        'right:14px !important',
        `top:${clampedTop}px !important`,
        'width:28px !important',
        'height:28px !important',
        'border-radius:50% !important',
        'border:none !important',
        `background-color:${t.popover} !important`,
        `background-image:linear-gradient(${t.popover}, ${t.popover}) !important`,
        `color:${t.accent} !important`,
        'box-shadow:0 2px 8px rgba(0,0,0,0.08) !important',
        '-webkit-appearance:none !important',
        'appearance:none !important',
        `display:${hideRightFab ? 'none' : 'flex'} !important`,
        'align-items:center !important',
        'justify-content:center !important',
        'padding:0 !important',
        'margin:0 !important',
        'cursor:pointer !important',
        'pointer-events:auto !important',
        `opacity:${panelOpen ? '1' : '0.88'} !important`,
        'touch-action:none !important',
        'user-select:none !important',
        `color-scheme:${csLock} !important`,
        'forced-color-adjust:none !important',
        'z-index:2147483647 !important'
      ].join(';'), {
        id: 'agy-cream-fab',
        role: 'button',
        tabindex: '0',
        title: '点此打开皮肤面板 · 上下拖动可调位置'
      }, [fabIcon]);

      // 稳定触控交互：移动超过 18px 才算拖动，否则原生 click 零延迟秒开面板（避开安卓侧滑返回误触）
      let dragStartY = 0;
      let startTop = clampedTop;
      let dragged = false;
      let suppressNextClick = false;

      fab.addEventListener('pointerdown', e => {
        dragStartY = e.clientY;
        startTop = clampedTop;
        dragged = false;
      });

      fab.addEventListener('pointermove', e => {
        if (!dragStartY) return;
        const dy = e.clientY - dragStartY;
        if (Math.abs(dy) > 18) {
          dragged = true;
          const nextTop = Math.max(54, Math.min(vh - 120, startTop + dy));
          fab.style.setProperty('top', `${nextTop}px`, 'important');
          prefs.fabTop = Math.round(nextTop);
        }
      });

      const finishDrag = () => {
        if (dragged) {
          suppressNextClick = true;
          setTimeout(() => { suppressNextClick = false; }, 120);
          savePrefs(prefs);
          renderSwitcherUI();
        }
        dragStartY = 0;
        dragged = false;
      };

      fab.addEventListener('pointerup', finishDrag);
      fab.addEventListener('pointercancel', finishDrag);

      fab.addEventListener('click', e => {
        e.stopPropagation();
        if (suppressNextClick) return;
        panelOpen = !panelOpen;
        if (panelOpen) requestSubframeDockItems();
        renderSwitcherUI();
      });

      const secLabelStyle = `font-size:9.5px !important;color:${t.textMuted} !important;letter-spacing:0.04em !important;display:flex !important;justify-content:space-between !important;align-items:center !important;background:transparent !important;`;

      const themeList = makeEl('div', 'display:grid !important;grid-template-columns:1fr 1fr !important;gap:4px !important;background:transparent !important;', null,
        Object.values(THEMES).map(item => {
          const active = prefs.enabled && prefs.theme === item.id;
          return makeEl('button', [
            'width:100% !important',
            'border:none !important',
            `background:${active ? t.accentSoft : t.sidebarMuted} !important`,
            `color:${t.text} !important`,
            'border-radius:8px !important',
            'padding:5px 7px !important',
            'display:flex !important',
            'align-items:center !important',
            'gap:5px !important',
            'cursor:pointer !important',
            `font-family:${fontStack} !important`,
            'font-size:10.5px !important',
            `font-weight:${active ? '600' : '400'} !important`,
            'text-align:left !important'
          ].join(';'), {
            type: 'button',
            onclick: () => {
              panelOpen = false;
              updatePrefs({ enabled: true, theme: item.id });
            }
          }, [
            makeEl('span', `width:11px !important;height:11px !important;border-radius:50% !important;border:none !important;box-shadow:0 1px 3px rgba(0,0,0,0.12) !important;background:${item.swatch} !important;display:inline-flex !important;align-items:center !important;justify-content:center !important;flex-shrink:0 !important;`, null, [
              makeEl('span', `width:4.5px !important;height:4.5px !important;border-radius:50% !important;background:${item.dot} !important;display:block !important;`)
            ]),
            makeEl('span', `color:${t.text} !important;background:transparent !important;flex:1 !important;`, { text: item.name }),
            makeSvg(item.iconType, 11, active ? t.accent : t.textMuted)
          ]);
        })
      );

      const segBtnStyle = active => [
        'border:none !important',
        `background:${active ? t.accent : 'transparent'} !important`,
        `color:${active ? t.accentText : t.textSub} !important`,
        `font-family:${fontStack} !important`,
        'font-size:10px !important',
        `font-weight:${active ? '600' : '400'} !important`,
        'padding:3.5px 0 !important',
        'border-radius:6px !important',
        'cursor:pointer !important'
      ].join(';');

      const smsReplayBroadcast = () => {
        const msg = { type: 'agy-cream-sms-replay', ts: Date.now() };
        try {
          for (const win of Array.from(themeSubscribers)) {
            if (win && !win.closed) win.postMessage(msg, '*');
          }
          const iframes = collectAllIframes();
          for (let i = 0; i < iframes.length; i++) {
            const cw = iframes[i].el && iframes[i].el.contentWindow;
            if (cw && cw !== window) cw.postMessage(msg, '*');
          }
        } catch { /* ignore */ }
      };

      const smsModeSeg = makeEl('div', `display:grid !important;grid-template-columns:1fr 1fr !important;gap:3px !important;background:${t.sidebarMuted} !important;padding:2px !important;border-radius:8px !important;`, null, [
        makeEl('button', segBtnStyle(!prefs.smsBubble), {
          type: 'button',
          text: '常规阅读',
          onclick: () => updatePrefs({ smsBubble: false })
        }),
        makeEl('button', segBtnStyle(!!prefs.smsBubble), {
          type: 'button',
          text: '短信气泡',
          onclick: () => {
            bindSmsAudioUnlock();
            playSmsSfx('receive', prefs.smsSfx, 0);
            updatePrefs({ enabled: true, smsBubble: true });
          }
        })
      ]);

      const smsSfxRow = prefs.smsBubble
        ? makeEl('div', 'display:grid !important;grid-template-columns:repeat(3,1fr) !important;gap:3px !important;background:transparent !important;', null, [
            ['cute', '叮啵'],
            ['water', '水泡'],
            ['soft', '柔和'],
            ['chime', '音盒'],
            ['tap', '轻敲'],
            ['off', '静音']
          ].map(([key, label]) => {
            const active = prefs.smsSfx === key;
            return makeEl('button', [
              'border:none !important',
              `background:${active ? t.accentSoft : t.sidebarMuted} !important`,
              `color:${active ? t.text : t.textSub} !important`,
              `font-family:${fontStack} !important`,
              'font-size:9.5px !important',
              `font-weight:${active ? '600' : '400'} !important`,
              'padding:4px 0 !important',
              'border-radius:7px !important',
              'cursor:pointer !important'
            ].join(';'), {
              type: 'button',
              text: label,
              onclick: () => {
                bindSmsAudioUnlock();
                if (key !== 'off') playSmsSfx('receive', key, 0);
                updatePrefs({ smsSfx: key });
              }
            });
          }))
        : null;

      const smsSpeedRow = prefs.smsBubble
        ? makeEl('div', 'display:grid !important;grid-template-columns:1fr 1fr 1fr 1.25fr !important;gap:3px !important;background:transparent !important;', null, [
            ...[['fast', '快'], ['medium', '中'], ['slow', '慢']].map(([key, label]) => {
              const active = prefs.smsSpeed === key;
              return makeEl('button', [
                'border:none !important',
                `background:${active ? t.accentSoft : t.sidebarMuted} !important`,
                `color:${active ? t.text : t.textSub} !important`,
                `font-family:${fontStack} !important`,
                'font-size:9.5px !important',
                `font-weight:${active ? '600' : '400'} !important`,
                'padding:4px 0 !important',
                'border-radius:7px !important',
                'cursor:pointer !important'
              ].join(';'), {
                type: 'button',
                text: label,
                onclick: () => updatePrefs({ smsSpeed: key })
              });
            }),
            makeEl('button', [
              'border:none !important',
              `background:${t.accent} !important`,
              `color:${t.accentText} !important`,
              `font-family:${fontStack} !important`,
              'font-size:9.5px !important',
              'font-weight:600 !important',
              'padding:4px 0 !important',
              'border-radius:7px !important',
              'cursor:pointer !important'
            ].join(';'), {
              type: 'button',
              text: '重播本轮',
              onclick: () => {
                bindSmsAudioUnlock();
                smsReplayBroadcast();
              }
            })
          ])
        : null;

      const smsRadiusRow = prefs.smsBubble
        ? makeEl('div', 'display:grid !important;grid-template-columns:repeat(4,1fr) !important;gap:3px !important;background:transparent !important;', null, [
            [8, '小圆角'],
            [14, '中圆角'],
            [18, '标准'],
            [24, '大圆润']
          ].map(([rad, label]) => {
            const active = (prefs.smsRadius ?? 18) === rad;
            return makeEl('button', [
              'border:none !important',
              `background:${active ? t.accentSoft : t.sidebarMuted} !important`,
              `color:${active ? t.text : t.textSub} !important`,
              `font-family:${fontStack} !important`,
              'font-size:9.5px !important',
              `font-weight:${active ? '600' : '400'} !important`,
              'padding:4px 0 !important',
              'border-radius:7px !important',
              'cursor:pointer !important'
            ].join(';'), {
              type: 'button',
              text: label,
              onclick: () => updatePrefs({ smsRadius: rad })
            });
          }))
        : null;

      const isFlowerActive = isFlowerTheme(prefs.theme);
      let flowerSection = null;
      if (isFlowerActive) {
        const fId = prefs.theme;
        const fCfg = getFlowerCfg(prefs, fId);
        const fDef = FLOWER_DEFAULTS[fId] || FLOWER_DEFAULTS.morningMist;

        const flowerPillBtnStyle = (active) => [
          'border:none !important',
          `background:${active ? t.accent : t.popover} !important`,
          `color:${active ? t.accentText : t.textSub} !important`,
          `font-family:${fontStack} !important`,
          'font-size:9.5px !important',
          `font-weight:${active ? '600' : '400'} !important`,
          'padding:4px 6px !important',
          'border-radius:999px !important',
          'cursor:pointer !important',
          'white-space:nowrap !important',
          'text-align:center !important'
        ].join(';');

        const flowerSubLabelStyle = `font-size:9.5px !important;color:${t.textSub} !important;display:flex !important;justify-content:space-between !important;align-items:center !important;background:transparent !important;`;

        const bgSourceRow = makeEl('div', 'display:grid !important;grid-template-columns:repeat(3,1fr) !important;gap:4px !important;background:transparent !important;', null, [
          ['builtin', '花窗底图'],
          ['custom', '自选壁纸'],
          ['pure', '纯色柔雾']
        ].map(([key, label]) => makeEl('button', flowerPillBtnStyle(fCfg.bgSource === key), {
          type: 'button',
          'data-flower-ctrl': `bg-${key}`,
          text: label,
          onclick: () => {
            if (key === 'custom' && !customBg) {
              pickLocalImage(1600, 0.86, (dataUrl) => {
                customBg = dataUrl;
                lastAppliedSyncTs = Date.now();
                gmSet(BG_IMAGE_KEY, dataUrl);
                updateFlowerPrefs(fId, { bgSource: 'custom' });
              });
              return;
            }
            updateFlowerPrefs(fId, { bgSource: key });
          }
        })));

        const customBgOpsRow = (fCfg.bgSource === 'custom' && customBg)
          ? makeEl('div', 'display:grid !important;grid-template-columns:1fr 1fr !important;gap:4px !important;background:transparent !important;', null, [
              makeEl('button', flowerPillBtnStyle(false), {
                type: 'button',
                'data-flower-ctrl': 'custom-replace',
                text: '更换壁纸',
                onclick: () => {
                  pickLocalImage(1600, 0.86, (dataUrl) => {
                    customBg = dataUrl;
                    lastAppliedSyncTs = Date.now();
                    gmSet(BG_IMAGE_KEY, dataUrl);
                    updateFlowerPrefs(fId, { bgSource: 'custom' });
                  });
                }
              }),
              makeEl('button', flowerPillBtnStyle(false), {
                type: 'button',
                'data-flower-ctrl': 'custom-clear',
                text: '清除壁纸',
                onclick: () => {
                  customBg = '';
                  lastAppliedSyncTs = Date.now();
                  gmSet(BG_IMAGE_KEY, '');
                  updateFlowerPrefs(fId, { bgSource: 'builtin' });
                }
              })
            ])
          : null;

        const skyToneBlock = fId === 'duskRain'
          ? makeEl('div', 'display:flex !important;flex-direction:column !important;gap:4px !important;background:transparent !important;', { 'data-flower-ctrl': 'sky-section' }, [
              makeEl('div', flowerSubLabelStyle, null, [
                makeEl('span', 'background:transparent !important;', { text: '天色' }),
                makeEl('span', 'background:transparent !important;', { text: fCfg.skyTone === 'night' ? '夜雨' : '暮雨' })
              ]),
              makeEl('div', 'display:grid !important;grid-template-columns:1fr 1fr !important;gap:4px !important;background:transparent !important;', null, [
                ['dusk', '暮雨'],
                ['night', '夜雨']
              ].map(([key, label]) => makeEl('button', flowerPillBtnStyle(fCfg.skyTone === key), {
                type: 'button',
                'data-flower-ctrl': `sky-${key}`,
                text: label,
                onclick: () => updateFlowerPrefs(fId, { skyTone: key })
              })))
            ])
          : null;

        const fxRow = makeEl('div', 'display:grid !important;grid-template-columns:1fr 1fr !important;gap:4px !important;background:transparent !important;', null, [
          [true, '开启'],
          [false, '静谧']
        ].map(([val, label]) => makeEl('button', flowerPillBtnStyle(fCfg.fxEnabled === val), {
          type: 'button',
          'data-flower-ctrl': val ? 'fx-on' : 'fx-off',
          text: label,
          onclick: () => updateFlowerPrefs(fId, { fxEnabled: val })
        })));

        const makeFlowerSlider = ({ label, key, min, max, step, value, format }) => {
          const nameEl = makeEl('span', [
            'font-size:9.5px !important',
            `color:${t.text} !important`,
            'white-space:nowrap !important',
            'flex-shrink:0 !important',
            'background:transparent !important'
          ].join(';'), { text: label });

          const slider = makeEl('input', [
            'flex:1 !important',
            'min-width:0 !important',
            'height:4px !important',
            'margin:0 !important',
            'padding:0 !important',
            'border:none !important',
            'outline:none !important',
            'background:transparent !important',
            `accent-color:${t.accent} !important`,
            'cursor:pointer !important'
          ].join(';'), {
            type: 'range',
            'data-flower-ctrl': `slider-${key}`,
            min: String(min),
            max: String(max),
            step: String(step)
          });
          slider.value = String(value);

          const valEl = makeEl('span', [
            'font-size:9.5px !important',
            'font-variant-numeric:tabular-nums !important',
            `color:${t.textSub} !important`,
            'min-width:30px !important',
            'text-align:right !important',
            'flex-shrink:0 !important',
            'background:transparent !important'
          ].join(';'), { text: format(value) });

          slider.addEventListener('input', () => {
            const nextVal = Number(slider.value);
            updateFlowerPrefs(fId, { [key]: nextVal }, { preservePanel: true, save: false });
            const latest = getFlowerCfg(prefs, fId)[key];
            valEl.textContent = format(latest);
          });
          slider.addEventListener('change', () => {
            savePrefs(prefs);
          });

          return makeEl('div', 'display:flex !important;align-items:center !important;gap:6px !important;min-width:0 !important;background:transparent !important;', null, [
            nameEl,
            slider,
            valEl
          ]);
        };

        const resetSlidersBtn = makeEl('button', [
          'border:none !important',
          `background:${t.popover} !important`,
          `color:${t.textSub} !important`,
          `font-family:${fontStack} !important`,
          'font-size:9px !important',
          'font-weight:500 !important',
          'padding:2.5px 8px !important',
          'border-radius:999px !important',
          'cursor:pointer !important',
          'white-space:nowrap !important'
        ].join(';'), {
          type: 'button',
          'data-flower-ctrl': 'reset-sliders',
          text: '恢复默认',
          onclick: () => {
            updateFlowerPrefs(fId, {
              cardOpacity: fDef.cardOpacity,
              sidebarOpacity: fDef.sidebarOpacity,
              composerOpacity: fDef.composerOpacity,
              glassBlur: fDef.glassBlur
            });
          }
        });

        const flowerCard = makeEl('div', [
          `background:${t.sidebarMuted} !important`,
          'border:none !important',
          'border-radius:12px !important',
          'padding:8px !important',
          'display:flex !important',
          'flex-direction:column !important',
          'gap:6px !important'
        ].join(';'), { 'data-flower-ctrl': 'card' }, [
          makeEl('div', flowerSubLabelStyle, null, [
            makeEl('span', 'background:transparent !important;', { text: '背景来源' })
          ]),
          bgSourceRow,
          customBgOpsRow,
          skyToneBlock,
          makeEl('div', flowerSubLabelStyle, null, [
            makeEl('span', 'background:transparent !important;', { text: '窗景微动' }),
            makeEl('span', 'background:transparent !important;', { text: fCfg.fxEnabled ? '开启' : '静谧' })
          ]),
          fxRow,
          makeEl('div', flowerSubLabelStyle, null, [
            makeEl('span', 'background:transparent !important;', { text: '雾玻调节' }),
            resetSlidersBtn
          ]),
          makeFlowerSlider({
            label: '阅读卡不透明',
            key: 'cardOpacity',
            min: 0,
            max: 1,
            step: 0.01,
            value: fCfg.cardOpacity,
            format: (v) => `${Math.round(v * 100)}%`
          }),
          makeFlowerSlider({
            label: '侧栏不透明',
            key: 'sidebarOpacity',
            min: 0,
            max: 1,
            step: 0.01,
            value: fCfg.sidebarOpacity,
            format: (v) => `${Math.round(v * 100)}%`
          }),
          makeFlowerSlider({
            label: '输入框不透明',
            key: 'composerOpacity',
            min: 0,
            max: 1,
            step: 0.01,
            value: fCfg.composerOpacity,
            format: (v) => `${Math.round(v * 100)}%`
          }),
          makeFlowerSlider({
            label: '玻璃雾化',
            key: 'glassBlur',
            min: 0,
            max: 30,
            step: 1,
            value: fCfg.glassBlur,
            format: (v) => `${Math.round(v)}px`
          })
        ]);

        flowerSection = makeEl('div', 'display:flex !important;flex-direction:column !important;gap:4px !important;background:transparent !important;', { 'data-flower-ctrl': 'section' }, [
          makeEl('div', secLabelStyle, null, [
            makeEl('span', 'background:transparent !important;', { text: '花窗玻璃与背景' }),
            makeEl('span', 'background:transparent !important;', { text: t.name })
          ]),
          flowerCard
        ]);
      }

      const dockSeg = makeEl('div', `display:grid !important;grid-template-columns:1fr 1fr !important;gap:3px !important;background:${t.sidebarMuted} !important;padding:2px !important;border-radius:8px !important;`, null, [
        makeEl('button', segBtnStyle(prefs.dockMode === 'composer'), {
          type: 'button',
          text: '输入框栏',
          onclick: () => updatePrefs({ dockMode: 'composer' })
        }),
        makeEl('button', segBtnStyle(prefs.dockMode === 'fab'), {
          type: 'button',
          text: '悬浮球',
          onclick: () => updatePrefs({ dockMode: 'fab' })
        })
      ]);

      const pinnedSet = new Set(Array.isArray(prefs.dockPinnedIds) ? prefs.dockPinnedIds : []);
      const dockOptionMap = new Map();
      dockOptionMap.set('cream', { id: 'cream', name: '皮肤', order: 0 });
      for (const it of topDockItems.values()) {
        dockOptionMap.set(it.id, {
          id: it.id,
          name: getDockShortName(it.id, it.label),
          order: typeof it.order === 'number' ? it.order : 50
        });
      }
      for (const pid of pinnedSet) {
        if (!dockOptionMap.has(pid)) {
          dockOptionMap.set(pid, {
            id: pid,
            name: getDockShortName(pid, ''),
            order: pid === 'auto-compact' ? 44 : 80
          });
        }
      }
      const dockOptions = Array.from(dockOptionMap.values()).sort((a, b) => a.order - b.order);
      const selectedPinCount = dockOptions.filter((opt) => pinnedSet.has(opt.id)).length;
      const dockPinChipStyle = (active) => [
        'border:none !important',
        `background:${active ? t.accentSoft : t.sidebarMuted} !important`,
        `color:${active ? t.text : t.textSub} !important`,
        `font-family:${fontStack} !important`,
        'font-size:9.5px !important',
        `font-weight:${active ? '600' : '400'} !important`,
        'padding:4px 2px !important',
        'border-radius:7px !important',
        'cursor:pointer !important',
        'white-space:nowrap !important',
        'overflow:hidden !important',
        'text-overflow:ellipsis !important'
      ].join(';');
      const dockPinSection = prefs.dockMode === 'composer'
        ? makeEl('div', 'display:flex !important;flex-direction:column !important;gap:4px !important;background:transparent !important;', null, [
            makeEl('div', secLabelStyle, null, [
              makeEl('span', 'background:transparent !important;', { text: '收起时留在外面' }),
              makeEl('span', 'background:transparent !important;', { text: selectedPinCount > 0 ? `已选 ${selectedPinCount} 项` : '全部收纳' })
            ]),
            makeEl('div', 'display:grid !important;grid-template-columns:repeat(3,1fr) !important;gap:3px !important;background:transparent !important;', null,
              dockOptions.map((opt) => {
                const active = pinnedSet.has(opt.id);
                return makeEl('button', dockPinChipStyle(active), {
                  type: 'button',
                  text: opt.name,
                  title: active ? `「${opt.name}」收起时留在外面，点击改为收纳` : `「${opt.name}」收起时收纳进工具栏，点击改为留在外面`,
                  onclick: () => {
                    const nextSet = new Set(Array.isArray(prefs.dockPinnedIds) ? prefs.dockPinnedIds : []);
                    if (nextSet.has(opt.id)) nextSet.delete(opt.id);
                    else nextSet.add(opt.id);
                    updatePrefs({ dockPinnedIds: Array.from(nextSet) });
                  }
                });
              })
            ),
            makeEl('div', `font-size:9px !important;line-height:1.35 !important;color:${t.textMuted} !important;background:transparent !important;padding:0 1px !important;`, {
              text: '未选中的按钮会在点「−」收起后收纳起来'
            })
          ])
        : null;

      const composerSeg = makeEl('div', `display:grid !important;grid-template-columns:1fr 1fr !important;gap:3px !important;background:${t.sidebarMuted} !important;padding:2px !important;border-radius:8px !important;`, null, [
        makeEl('button', segBtnStyle(prefs.composerStyle === 'matte'), {
          type: 'button',
          text: '柔雾融纸',
          onclick: () => updatePrefs({ composerStyle: 'matte' })
        }),
        makeEl('button', segBtnStyle(prefs.composerStyle === 'stationery'), {
          type: 'button',
          text: '信纸底线',
          onclick: () => updatePrefs({ composerStyle: 'stationery' })
        })
      ]);

      const dialogueSeg = makeEl('div', `display:grid !important;grid-template-columns:1fr 1fr 1fr !important;gap:3px !important;background:${t.sidebarMuted} !important;padding:2px !important;border-radius:8px !important;`, null, [
        ['off', '关闭'],
        ['theme', '随主题'],
        ['cinnabar', '朱赭']
      ].map(([key, label]) =>
        makeEl('button', segBtnStyle(prefs.dialogueHighlight === key), {
          type: 'button',
          text: label,
          onclick: () => updatePrefs({ dialogueHighlight: key })
        })
      ));

      const indentSeg = makeEl('div', `display:grid !important;grid-template-columns:1fr 1fr !important;gap:3px !important;background:${t.sidebarMuted} !important;padding:2px !important;border-radius:8px !important;`, null, [
        makeEl('button', segBtnStyle(!prefs.paragraphIndent), {
          type: 'button',
          text: '无缩进',
          onclick: () => updatePrefs({ paragraphIndent: false })
        }),
        makeEl('button', segBtnStyle(!!prefs.paragraphIndent), {
          type: 'button',
          text: '首行 2em',
          onclick: () => updatePrefs({ paragraphIndent: true })
        })
      ]);

      // 装扮贴图（自选相册壁纸 / 顶栏横幅 + 自由透明度控制）
      const smallChipStyle = active => [
        'border:none !important',
        `background:${active ? t.accentSoft : t.sidebarMuted} !important`,
        `color:${active ? t.text : t.textSub} !important`,
        `font-family:${fontStack} !important`,
        'font-size:9.5px !important',
        `font-weight:${active ? '600' : '400'} !important`,
        'padding:4px 0 !important',
        'border-radius:7px !important',
        'cursor:pointer !important'
      ].join(';');

      const dressBtnStyle = active => [
        'border:none !important',
        `background:${active ? t.accentSoft : t.sidebarMuted} !important`,
        `color:${active ? t.text : t.textSub} !important`,
        `font-family:${fontStack} !important`,
        'font-size:9.5px !important',
        `font-weight:${active ? '600' : '400'} !important`,
        'padding:5px 0 !important',
        'border-radius:999px !important',
        'cursor:pointer !important',
        'white-space:nowrap !important'
      ].join(';');

      const dressRow = makeEl('div', 'display:grid !important;grid-template-columns:1fr 1fr !important;gap:4px !important;background:transparent !important;', null, [
        makeEl('button', dressBtnStyle(!!customBg), {
          type: 'button',
          text: customBg ? '换背景图' : '选背景图',
          onclick: () => {
            pickLocalImage(960, 0.82, dataUrl => {
              customBg = dataUrl;
              lastAppliedSyncTs = Date.now();
              gmSet(BG_IMAGE_KEY, dataUrl);
              applyTheme();
            });
          }
        }),
        makeEl('button', dressBtnStyle(!!customHeader), {
          type: 'button',
          text: customHeader ? '换顶栏图' : '选顶栏图',
          onclick: () => {
            pickLocalImage(900, 0.84, dataUrl => {
              customHeader = dataUrl;
              lastAppliedSyncTs = Date.now();
              gmSet(HEADER_IMAGE_KEY, dataUrl);
              applyTheme();
            });
          }
        })
      ]);

      const opacityCardStyle = [
        `background:${t.sidebarMuted} !important`,
        'border:none !important',
        'border-radius:10px !important',
        'padding:7px 8px !important',
        'display:flex !important',
        'flex-direction:column !important',
        'gap:6px !important'
      ].join(';');

      const veilPresetBtnStyle = active => [
        'border:none !important',
        `background:${active ? t.accent : t.popover} !important`,
        `color:${active ? t.accentText : t.textSub} !important`,
        `font-family:${fontStack} !important`,
        'font-size:9.5px !important',
        `font-weight:${active ? '600' : '400'} !important`,
        'padding:3.5px 0 !important',
        'border-radius:999px !important',
        'cursor:pointer !important',
        'white-space:nowrap !important',
        'text-align:center !important'
      ].join(';');

      const makeOpacitySliderRow = ({ label, key, min, max, step, value, onSync }) => {
        const nameEl = makeEl('span', [
          'font-size:9.5px !important',
          `color:${t.text} !important`,
          'white-space:nowrap !important',
          'flex-shrink:0 !important',
          'background:transparent !important'
        ].join(';'), { text: label });

        const slider = makeEl('input', [
          'flex:1 !important',
          'min-width:0 !important',
          'height:4px !important',
          'margin:0 !important',
          'padding:0 !important',
          'border:none !important',
          'outline:none !important',
          'background:transparent !important',
          `accent-color:${t.accent} !important`,
          'cursor:pointer !important'
        ].join(';'), {
          type: 'range',
          min: String(min),
          max: String(max),
          step: String(step)
        });
        slider.value = String(value);

        const valEl = makeEl('span', [
          'font-size:9.5px !important',
          'font-variant-numeric:tabular-nums !important',
          `color:${t.textSub} !important`,
          'min-width:28px !important',
          'text-align:right !important',
          'flex-shrink:0 !important',
          'background:transparent !important'
        ].join(';'), { text: `${Math.round(value * 100)}%` });

        slider.addEventListener('input', () => {
          const nextVal = Number(slider.value);
          prefs = normalizePrefs({ ...prefs, [key]: nextVal });
          lastAppliedSyncTs = Date.now();
          valEl.textContent = `${Math.round(prefs[key] * 100)}%`;
          if (typeof onSync === 'function') onSync(prefs[key]);
          applyTheme({ preservePanel: true });
        });
        slider.addEventListener('change', () => {
          savePrefs(prefs);
        });

        const row = makeEl('div', 'display:flex !important;align-items:center !important;gap:6px !important;min-width:0 !important;background:transparent !important;', null, [
          nameEl,
          slider,
          valEl
        ]);
        return { row, slider, valEl };
      };

      let bgOpacityCard = null;
      if (customBg) {
        const veilPresetButtons = [];
        const syncVeilPresetButtons = (curVal) => {
          for (let i = 0; i < veilPresetButtons.length; i++) {
            const item = veilPresetButtons[i];
            item.btn.style.cssText = veilPresetBtnStyle(Math.abs(curVal - item.val) < 0.015);
          }
        };

        const veilSliderCtrl = makeOpacitySliderRow({
          label: '背景遮罩',
          key: 'veilOpacity',
          min: 0,
          max: 0.95,
          step: 0.01,
          value: prefs.veilOpacity,
          onSync: syncVeilPresetButtons
        });

        const veilPresetRow = makeEl('div', 'display:grid !important;grid-template-columns:repeat(4,1fr) !important;gap:3px !important;background:transparent !important;', null, [
          [0, '原图'],
          [0.12, '轻透'],
          [0.30, '中柔'],
          [0.55, '雾感']
        ].map(([val, label]) => {
          const btn = makeEl('button', veilPresetBtnStyle(Math.abs(prefs.veilOpacity - val) < 0.015), {
            type: 'button',
            text: label,
            onclick: () => {
              prefs = normalizePrefs({ ...prefs, veilOpacity: val });
              lastAppliedSyncTs = Date.now();
              veilSliderCtrl.slider.value = String(prefs.veilOpacity);
              veilSliderCtrl.valEl.textContent = `${Math.round(prefs.veilOpacity * 100)}%`;
              syncVeilPresetButtons(prefs.veilOpacity);
              savePrefs(prefs);
              applyTheme({ preservePanel: true });
            }
          });
          veilPresetButtons.push({ val, btn });
          return btn;
        }));

        const sidebarSliderCtrl = makeOpacitySliderRow({
          label: '侧栏不透明',
          key: 'sidebarOpacity',
          min: 0,
          max: 1,
          step: 0.01,
          value: prefs.sidebarOpacity
        });

        bgOpacityCard = makeEl('div', opacityCardStyle, null, [
          veilSliderCtrl.row,
          veilPresetRow,
          sidebarSliderCtrl.row
        ]);
      }

      const headerOpacityCard = customHeader
        ? makeEl('div', opacityCardStyle, null, [
            makeOpacitySliderRow({
              label: '顶栏遮罩',
              key: 'headerVeilOpacity',
              min: 0,
              max: 0.90,
              step: 0.01,
              value: prefs.headerVeilOpacity
            }).row
          ])
        : null;

      const sizePresetRow = makeEl('div', 'display:grid !important;grid-template-columns:repeat(4,1fr) !important;gap:3px !important;background:transparent !important;', null,
        [12, 12.5, 13, 13.5].map(sz => {
          const active = Math.abs(prefs.fontSize - sz) < 0.01;
          return makeEl('button', smallChipStyle(active), {
            type: 'button',
            text: String(sz),
            onclick: () => updatePrefs({ fontSize: sz })
          });
        })
      );

      const customSizeInput = makeEl('input', [
        'width:100% !important',
        'min-width:0 !important',
        'box-sizing:border-box !important',
        'border:none !important',
        'outline:none !important',
        `background:${t.sidebarMuted} !important`,
        `color:${t.text} !important`,
        `font-family:${fontStack} !important`,
        'font-size:10px !important',
        'padding:4px 8px !important',
        'border-radius:7px !important',
        'text-align:center !important'
      ].join(';'), {
        type: 'number',
        step: '0.5',
        min: '9',
        max: '32',
        value: String(prefs.fontSize),
        placeholder: '9 ~ 32',
        title: '手填字号（px），回车生效'
      });

      const applyCustomFontSize = () => {
        const val = parseFloat(customSizeInput.value);
        if (!Number.isFinite(val)) {
          customSizeInput.value = String(prefs.fontSize);
          return;
        }
        const clamped = Math.round(Math.max(9, Math.min(32, val)) * 10) / 10;
        customSizeInput.value = String(clamped);
        if (Math.abs(clamped - prefs.fontSize) >= 0.01) {
          updatePrefs({ fontSize: clamped });
        }
      };

      customSizeInput.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          applyCustomFontSize();
        }
      });
      customSizeInput.addEventListener('change', applyCustomFontSize);

      const sizeCustomRow = makeEl('div', 'display:grid !important;grid-template-columns:1fr auto !important;gap:4px !important;align-items:center !important;background:transparent !important;', null, [
        customSizeInput,
        makeEl('button', [
          'border:none !important',
          `background:${t.accentSoft} !important`,
          `color:${t.text} !important`,
          `font-family:${fontStack} !important`,
          'font-size:9.5px !important',
          'font-weight:600 !important',
          'padding:4px 9px !important',
          'border-radius:7px !important',
          'cursor:pointer !important',
          'white-space:nowrap !important'
        ].join(';'), {
          type: 'button',
          text: '应用',
          onclick: applyCustomFontSize
        })
      ]);

      const sizeRow = makeEl('div', 'display:flex !important;flex-direction:column !important;gap:3px !important;background:transparent !important;', null, [
        sizePresetRow,
        sizeCustomRow
      ]);

      const activeFontInfo = resolveActiveFont(prefs);
      const fontPresetSeg = makeEl('div', `display:grid !important;grid-template-columns:repeat(3,1fr) !important;gap:3px !important;background:${t.sidebarMuted} !important;padding:2px !important;border-radius:8px !important;`, null, [
        ['system', '默认'],
        ['chillround', '寒蝉全圆体'],
        ['custom', '自定义']
      ].map(([key, label]) =>
        makeEl('button', segBtnStyle((prefs.fontPreset || 'system') === key), {
          type: 'button',
          text: label,
          onclick: () => updatePrefs({ fontPreset: key })
        })
      ));

      let fontCustomBox = null;
      if ((prefs.fontPreset || 'system') === 'custom') {
        const fontStatusEl = makeEl('div', `font-size:9px !important;line-height:1.35 !important;color:${t.textMuted} !important;background:transparent !important;padding:0 2px !important;`, {
          text: prefs.customFontFamily
            ? `已识别：${prefs.customFontFamily}${prefs.customFontUrl ? '' : '（本地字体）'}`
            : (prefs.customFontUrl ? '已识别链接，可补充字体名' : '直接粘贴完整字体代码，自动提取链接与字体名')
        });

        const fontSnippetInput = makeEl('textarea', [
          'width:100% !important',
          'min-height:62px !important',
          'max-height:110px !important',
          'resize:vertical !important',
          'border:none !important',
          'outline:none !important',
          'border-radius:9px !important',
          `background:${t.sidebarMuted} !important`,
          `color:${t.text} !important`,
          `font-family:${fontStack} !important`,
          'font-size:10px !important',
          'line-height:1.4 !important',
          'padding:6px 8px !important',
          'box-sizing:border-box !important'
        ].join(';'), {
          rows: '3',
          placeholder: '直接粘贴 @import url(...) 与 font-family 整段代码'
        });
        fontSnippetInput.value = prefs.customFontSnippet || '';

        const applySnippet = (rawVal, keepOpen) => {
          const parsed = parseCustomFontSnippet(rawVal);
          if (!parsed.ok) {
            fontStatusEl.textContent = '未识别到链接或字体名，请粘贴完整字体代码';
            return;
          }
          fontStatusEl.textContent = parsed.family
            ? `已识别：${parsed.family}${parsed.url ? '' : '（本地字体）'}`
            : '已识别链接，可补充字体名';
          updatePrefs({
            fontPreset: 'custom',
            customFontSnippet: String(rawVal || '').trim(),
            customFontUrl: parsed.url,
            customFontFamily: parsed.family
          }, keepOpen ? { preservePanel: true } : null);
        };

        fontSnippetInput.addEventListener('click', (e) => e.stopPropagation());
        fontSnippetInput.addEventListener('keydown', (e) => e.stopPropagation());
        fontSnippetInput.addEventListener('input', () => {
          const parsed = parseCustomFontSnippet(fontSnippetInput.value);
          if (!fontSnippetInput.value.trim()) {
            fontStatusEl.textContent = '直接粘贴完整字体代码，自动提取链接与字体名';
          } else if (parsed.ok) {
            fontStatusEl.textContent = parsed.family
              ? `已识别：${parsed.family}（点「应用」生效）`
              : '已识别链接（点「应用」生效）';
          } else {
            fontStatusEl.textContent = '未识别到链接或字体名，请粘贴完整字体代码';
          }
        });
        fontSnippetInput.addEventListener('paste', () => {
          setTimeout(() => {
            const parsed = parseCustomFontSnippet(fontSnippetInput.value);
            if (parsed.ok) applySnippet(fontSnippetInput.value, true);
          }, 20);
        });

        const fontActionRow = makeEl('div', 'display:flex !important;align-items:center !important;gap:4px !important;background:transparent !important;', null, [
          makeEl('button', [
            'flex:1 !important',
            'border:none !important',
            'border-radius:999px !important',
            `background:${t.accentSoft} !important`,
            `color:${t.text} !important`,
            `font-family:${fontStack} !important`,
            'font-size:9.5px !important',
            'font-weight:600 !important',
            'padding:4px 10px !important',
            'cursor:pointer !important'
          ].join(';'), {
            type: 'button',
            text: '应用',
            onclick: () => applySnippet(fontSnippetInput.value, false)
          }),
          makeEl('button', [
            'border:none !important',
            'border-radius:999px !important',
            `background:${t.sidebarMuted} !important`,
            `color:${t.textSub} !important`,
            `font-family:${fontStack} !important`,
            'font-size:9.5px !important',
            'padding:4px 10px !important',
            'cursor:pointer !important'
          ].join(';'), {
            type: 'button',
            text: '清空',
            onclick: () => {
              fontSnippetInput.value = '';
              updatePrefs({
                customFontSnippet: '',
                customFontUrl: '',
                customFontFamily: ''
              });
            }
          })
        ]);

        fontCustomBox = makeEl('div', 'display:flex !important;flex-direction:column !important;gap:4px !important;background:transparent !important;', null, [
          fontSnippetInput,
          fontStatusEl,
          fontActionRow
        ]);
      }

      const fontScopeSeg = makeEl('div', `display:grid !important;grid-template-columns:1fr 1fr !important;gap:3px !important;background:${t.sidebarMuted} !important;padding:2px !important;border-radius:8px !important;`, null, [
        ['global', '全局'],
        ['chat', '仅对话']
      ].map(([key, label]) =>
        makeEl('button', segBtnStyle((prefs.fontScope || 'global') === key), {
          type: 'button',
          text: label,
          onclick: () => updatePrefs({ fontScope: key })
        })
      ));

      const fontWeightRow = makeEl('div', 'display:grid !important;grid-template-columns:repeat(4,1fr) !important;gap:3px !important;background:transparent !important;', null,
        [
          [300, '细'],
          [400, '标准'],
          [500, '中等'],
          [600, '偏粗']
        ].map(([fw, label]) => {
          const active = (prefs.fontWeight || 400) === fw;
          return makeEl('button', `${smallChipStyle(active)};font-weight:${fw} !important;`, {
            type: 'button',
            text: label,
            onclick: () => updatePrefs({ fontWeight: fw })
          });
        })
      );

      const lineHeightRow = makeEl('div', 'display:grid !important;grid-template-columns:repeat(4,1fr) !important;gap:3px !important;background:transparent !important;', null,
        [1.65, 1.78, 1.92, 2.08].map(lh => {
          const active = Math.abs((prefs.lineHeight || 1.78) - lh) < 0.01;
          return makeEl('button', smallChipStyle(active), {
            type: 'button',
            text: String(lh),
            onclick: () => updatePrefs({ lineHeight: lh })
          });
        })
      );

      const paraGapRow = makeEl('div', 'display:grid !important;grid-template-columns:repeat(4,1fr) !important;gap:3px !important;background:transparent !important;', null,
        [
          [0.45, '紧'],
          [0.75, '适中'],
          [1.05, '舒展'],
          [1.4, '宽']
        ].map(([gap, label]) => {
          const active = Math.abs((prefs.paragraphGap ?? 0.75) - gap) < 0.01;
          return makeEl('button', smallChipStyle(active), {
            type: 'button',
            text: label,
            onclick: () => updatePrefs({ paragraphGap: gap })
          });
        })
      );

      const ghostStyle = `border:none !important;background:transparent !important;color:${t.textSub} !important;font-family:${fontStack} !important;font-size:10px !important;padding:2px 2px !important;cursor:pointer !important;display:inline-flex !important;align-items:center !important;gap:4px !important;`;

      const footChildren = [
        makeEl('button', ghostStyle, {
          type: 'button',
          text: prefs.enabled ? '暂停' : '开启',
          onclick: () => {
            panelOpen = false;
            updatePrefs({ enabled: !prefs.enabled });
          }
        })
      ];

      if (customBg || customHeader) {
        footChildren.push(
          makeEl('button', ghostStyle, {
            type: 'button',
            text: '清贴图',
            onclick: () => {
              customBg = '';
              customHeader = '';
              lastAppliedSyncTs = Date.now();
              gmSet(BG_IMAGE_KEY, '');
              gmSet(HEADER_IMAGE_KEY, '');
              const curDusk = getFlowerCfg(prefs, 'duskRain');
              const curMist = getFlowerCfg(prefs, 'morningMist');
              if (curDusk.bgSource === 'custom' || curMist.bgSource === 'custom') {
                prefs = normalizePrefs({
                  ...prefs,
                  flower: {
                    duskRain: { ...curDusk, bgSource: curDusk.bgSource === 'custom' ? 'builtin' : curDusk.bgSource },
                    morningMist: { ...curMist, bgSource: curMist.bgSource === 'custom' ? 'builtin' : curMist.bgSource }
                  }
                });
                savePrefs(prefs);
              }
              applyTheme();
            }
          })
        );
      } else {
        const isFlower = isFlowerTheme(prefs.theme);
        const isTrpg = prefs.theme === 'tavern' || prefs.theme === 'paperbook';
        const nextTheme = isFlower
          ? (prefs.theme === 'duskRain' ? THEMES.morningMist : THEMES.duskRain)
          : isTrpg
          ? (prefs.theme === 'tavern' ? THEMES.paperbook : THEMES.tavern)
          : (prefs.theme === 'night' ? THEMES.sage : THEMES.night);
        const quickLabel = isFlower
          ? (prefs.theme === 'duskRain' ? '切朝雾' : '切暮雨')
          : isTrpg
          ? (prefs.theme === 'tavern' ? '切纸书' : '切酒馆')
          : (prefs.theme === 'night' ? '切奶油' : '切冷灰');
        footChildren.push(
          makeEl('button', ghostStyle, {
            type: 'button',
            onclick: () => {
              panelOpen = false;
              updatePrefs({ enabled: true, theme: nextTheme.id });
            }
          }, [
            makeSvg(nextTheme.iconType, 10, t.accent),
            makeEl('span', `color:${t.textSub} !important;background:transparent !important;`, { text: quickLabel })
          ])
        );
      }

      const diagBtn = makeEl('button', ghostStyle, {
        type: 'button',
        text: '变色日志',
        onclick: () => {
          panelOpen = false;
          renderSwitcherUI();
          runThemeBridgeDiagnostic();
        }
      });
      footChildren.push(diagBtn);

      const footRow = makeEl('div', 'border:none !important;padding-top:4px !important;display:flex !important;justify-content:space-between !important;align-items:center !important;gap:4px !important;flex-wrap:wrap !important;background:transparent !important;', null, footChildren);

      const panelPosCss = hideRightFab
        ? [
            'left:50% !important',
            'transform:translateX(-50%) !important',
            'bottom:96px !important',
            'width:min(264px, calc(100vw - 28px)) !important',
            'max-height:calc(100vh - 152px) !important'
          ]
        : [
            'right:14px !important',
            `top:${Math.max(48, Math.min(vh - 380, panelTop))}px !important`,
            'width:min(236px, calc(100vw - 28px)) !important',
            'max-height:calc(100vh - 108px) !important'
          ];

      const panel = makeEl('div', [
        'position:fixed !important',
        ...panelPosCss,
        'overflow-y:auto !important',
        'scrollbar-width:none !important',
        '-ms-overflow-style:none !important',
        '-webkit-overflow-scrolling:touch !important',
        'box-sizing:border-box !important',
        'padding:9px !important',
        'border-radius:14px !important',
        'border:none !important',
        `background-color:${t.popover} !important`,
        `background-image:linear-gradient(${t.popover}, ${t.popover}) !important`,
        `color:${t.text} !important`,
        `box-shadow:${t.panelShadow} !important`,
        `font-family:${fontStack} !important`,
        'font-size:10.5px !important',
        `display:${panelOpen ? 'flex' : 'none'} !important`,
        'flex-direction:column !important',
        'gap:5px !important',
        'pointer-events:auto !important',
        `color-scheme:${csLock} !important`,
        'forced-color-adjust:none !important',
        'z-index:2147483647 !important'
      ].join(';'), { id: 'agy-cream-panel' }, [
        makeEl('div', secLabelStyle, null, [
          makeEl('span', 'background:transparent !important;', { text: '皮肤' }),
          makeEl('span', 'background:transparent !important;', { text: `v${SCRIPT_VERSION}` })
        ]),
        themeList,
        flowerSection,
        makeEl('div', secLabelStyle, null, [
          makeEl('span', 'background:transparent !important;', { text: 'IGS 短信气泡（随当前配色）' }),
          makeEl('span', 'background:transparent !important;', { text: prefs.smsBubble ? '自动弹出' : '未开启' })
        ]),
        smsModeSeg,
        smsSfxRow,
        smsSpeedRow,
        smsRadiusRow,
        makeEl('div', secLabelStyle, null, [makeEl('span', 'background:transparent !important;', { text: '台词高亮' })]),
        dialogueSeg,
        makeEl('div', secLabelStyle, null, [makeEl('span', 'background:transparent !important;', { text: '正文排版' })]),
        indentSeg,
        !isFlowerActive ? makeEl('div', secLabelStyle, null, [makeEl('span', 'background:transparent !important;', { text: '装扮贴图（相册）' })]) : null,
        !isFlowerActive ? dressRow : null,
        !isFlowerActive ? bgOpacityCard : null,
        !isFlowerActive ? headerOpacityCard : null,
        makeEl('div', secLabelStyle, null, [makeEl('span', 'background:transparent !important;', { text: '工具栏形态' })]),
        dockSeg,
        dockPinSection,
        makeEl('div', secLabelStyle, null, [makeEl('span', 'background:transparent !important;', { text: '输入框' })]),
        composerSeg,
        makeEl('div', secLabelStyle, null, [
          makeEl('span', 'background:transparent !important;', { text: '字体' }),
          makeEl('span', 'background:transparent !important;', { text: activeFontInfo.label })
        ]),
        fontPresetSeg,
        fontCustomBox,
        makeEl('div', secLabelStyle, null, [
          makeEl('span', 'background:transparent !important;', { text: '字号' }),
          makeEl('span', 'background:transparent !important;', { text: `${prefs.fontSize}px` })
        ]),
        sizeRow,
        makeEl('div', secLabelStyle, null, [makeEl('span', 'background:transparent !important;', { text: '字号范围' })]),
        fontScopeSeg,
        makeEl('div', secLabelStyle, null, [
          makeEl('span', 'background:transparent !important;', { text: '字重' }),
          makeEl('span', 'background:transparent !important;', { text: String(prefs.fontWeight || 400) })
        ]),
        fontWeightRow,
        makeEl('div', secLabelStyle, null, [
          makeEl('span', 'background:transparent !important;', { text: '行距' }),
          makeEl('span', 'background:transparent !important;', { text: String(prefs.lineHeight) })
        ]),
        lineHeightRow,
        makeEl('div', secLabelStyle, null, [
          makeEl('span', 'background:transparent !important;', { text: '段距' }),
          makeEl('span', 'background:transparent !important;', { text: `${prefs.paragraphGap}em` })
        ]),
        paraGapRow,
        footRow
      ]);

      const prevPanel = document.getElementById('agy-cream-panel');
      const prevScrollTop = prevPanel ? prevPanel.scrollTop : 0;
      host.replaceChildren(backdrop, fab, panel);
      if (panelOpen && prevScrollTop > 0) panel.scrollTop = prevScrollTop;
      lastUiError = null;
    } catch (err) {
      lastUiError = String(err && err.message ? err.message : err);
    }
  }

  function openDiagModal(title, text) {
    const MODAL_ID = 'agy-cream-diag-modal';
    const existing = document.getElementById(MODAL_ID);
    if (existing) existing.remove();

    const t = THEMES[prefs.theme] || THEMES.sage;
    const csLock = t.mode === 'dark' ? 'dark only' : 'light only';
    const fontStack = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei UI",system-ui,sans-serif';

    const statusSpan = makeEl('span', `font-size:11px !important;color:${t.accent} !important;background:transparent !important;`, { text: '已生成（不含聊天正文）' });
    const ta = makeEl('textarea', [
      'width:100% !important',
      'height:52vh !important',
      'box-sizing:border-box !important',
      'padding:8px !important',
      'border-radius:8px !important',
      `border:1px solid ${t.hairlineStrong} !important`,
      `background:${t.canvas} !important`,
      `color:${t.text} !important`,
      'font-family:ui-monospace,Menlo,Consolas,monospace !important',
      'font-size:11px !important',
      'line-height:1.45 !important',
      'resize:none !important',
      'user-select:text !important'
    ].join(';'), { readonly: 'readonly' });
    ta.value = text;

    const doCopy = () => {
      const okMsg = () => { statusSpan.textContent = '已复制，直接粘贴发给 AI 即可！'; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(okMsg).catch(() => {
          ta.focus();
          ta.select();
          try { document.execCommand('copy'); okMsg(); } catch { statusSpan.textContent = '请长按全选下方文本复制'; }
        });
      } else {
        ta.focus();
        ta.select();
        try { document.execCommand('copy'); okMsg(); } catch { statusSpan.textContent = '请长按全选下方文本复制'; }
      }
    };

    const modal = makeEl('div', [
      'position:fixed !important',
      'inset:0 !important',
      'z-index:2147483647 !important',
      `background:${t.scrim} !important`,
      'display:flex !important',
      'align-items:center !important',
      'justify-content:center !important',
      'padding:14px !important',
      'pointer-events:auto !important',
      `color-scheme:${csLock} !important`,
      'forced-color-adjust:none !important'
    ].join(';'), {
      id: MODAL_ID,
      onclick: (e) => { if (e.target === modal) modal.remove(); }
    }, [
      makeEl('div', [
        'width:min(94vw, 520px) !important',
        'max-height:82vh !important',
        'display:flex !important',
        'flex-direction:column !important',
        'gap:8px !important',
        'padding:12px !important',
        'border-radius:14px !important',
        `background:${t.popover} !important`,
        `color:${t.text} !important`,
        `border:1px solid ${t.hairlineStrong} !important`,
        `box-shadow:${t.panelShadow} !important`,
        `font-family:${fontStack} !important`
      ].join(';'), null, [
        makeEl('div', 'display:flex !important;justify-content:space-between !important;align-items:center !important;gap:8px !important;background:transparent !important;', null, [
          makeEl('span', `font-size:13px !important;font-weight:600 !important;color:${t.strong} !important;background:transparent !important;`, { text: title }),
          makeEl('button', `border:1px solid ${t.hairlineStrong} !important;background:transparent !important;color:${t.textSub} !important;border-radius:6px !important;padding:3px 9px !important;font-size:11px !important;cursor:pointer !important;`, {
            type: 'button',
            text: '关闭',
            onclick: () => modal.remove()
          })
        ]),
        statusSpan,
        ta,
        makeEl('div', 'display:flex !important;justify-content:flex-end !important;gap:8px !important;background:transparent !important;', null, [
          makeEl('button', `border:1px solid ${t.hairlineStrong} !important;background:transparent !important;color:${t.text} !important;border-radius:8px !important;padding:6px 12px !important;font-size:12px !important;cursor:pointer !important;`, {
            type: 'button',
            text: '全选',
            onclick: () => { ta.focus(); ta.select(); }
          }),
          makeEl('button', `border:none !important;background:${t.accent} !important;color:${t.accentText} !important;border-radius:8px !important;padding:6px 14px !important;font-size:12px !important;font-weight:600 !important;cursor:pointer !important;`, {
            type: 'button',
            text: '一键复制日志',
            onclick: doCopy
          })
        ])
      ])
    ]);

    document.body.appendChild(modal);
    doCopy();
  }

  function runThemeBridgeDiagnostic() {
    const reqId = `diag_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    pendingDiagReq = { reqId, frames: {}, pongs: [] };

    try {
      gmSet(DIAG_BUS_KEY, JSON.stringify({ reqId, frames: {} }));
      gmSet(DIAG_REQ_KEY, JSON.stringify({ reqId, ts: Date.now() }));
    } catch (err) {
      bridgeLog.diagErrors.push(`diagTrigger:${String(err && err.message ? err.message : err)}`);
    }

    // 同时通过 postMessage 向所有子帧（含 Shadow DOM）发诊断收集与 ping
    broadcastThemeToSubframes(reqId);
    for (const { el } of collectAllIframes(document)) {
      try {
        const cw = el.contentWindow;
        if (cw && cw !== window && cw !== PAGE_WIN) {
          cw.postMessage({ type: 'agy-cream-diag-req', reqId }, '*');
        }
      } catch { /* ignore */ }
    }

    setTimeout(() => {
      const topSnap = buildFrameDiagSnapshot(null);
      const mergedFrames = { ...(pendingDiagReq ? pendingDiagReq.frames : {}) };
      try {
        const raw = gmGet(DIAG_BUS_KEY, '{}');
        const bus = typeof raw === 'string' ? JSON.parse(raw || '{}') : (raw || {});
        if (bus && bus.reqId === reqId && bus.frames) {
          for (const [k, v] of Object.entries(bus.frames)) {
            mergedFrames[k] = v;
          }
        }
      } catch { /* ignore */ }

      const report = {
        reportType: 'oat-cream-theme-bridge-diagnostic',
        version: SCRIPT_VERSION,
        time: new Date().toISOString(),
        ua: (navigator.userAgent || '').slice(0, 120),
        viewport: { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio },
        prefs: { enabled: prefs.enabled, theme: prefs.theme, mode: (THEMES[prefs.theme] || THEMES.sage).mode },
        topFrame: topSnap,
        subFrames: Object.values(mergedFrames),
        pongs: pendingDiagReq ? pendingDiagReq.pongs : []
      };
      pendingDiagReq = null;
      const text = '```json\n' + JSON.stringify(report, null, 2) + '\n```';
      openDiagModal('跑团面板变色诊断日志', text);
    }, 650);
  }

  function runDiagnostic() {
    const host = document.getElementById(UI_HOST_ID);
    const fab = document.getElementById('agy-cream-fab');
    const r = fab ? fab.getBoundingClientRect() : null;
    const fabCS = fab ? getComputedStyle(fab) : null;
    const info = {
      version: SCRIPT_VERSION,
      frame: IS_TOP ? 'top' : 'iframe',
      hostDomain: location.host,
      prefs,
      supportsCssHighlight: SUPPORTS_CSS_HIGHLIGHT,
      hasCustomBg: !!customBg,
      hasCustomHeader: !!customHeader,
      fabMounted: !!fab,
      fabBg: fabCS ? fabCS.backgroundColor : null,
      fabColor: fabCS ? fabCS.color : null,
      fabRect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null,
      lastUiError
    };
    const text = '```json\n' + JSON.stringify(info, null, 2) + '\n```';
    openDiagModal('顶层与悬浮钮诊断', text);
  }

  // 专门在聊天 iframe 内顺着输入框往外爬 6 层，精准揪出外圈残余壳子和发送键
  function runComposerDiagnostic() {
    const ce = document.querySelector('[contenteditable="true"], textarea');
    const chain = [];
    let cur = ce;
    for (let depth = 0; cur && depth < 7; depth++, cur = cur.parentElement) {
      const cs = getComputedStyle(cur);
      const before = getComputedStyle(cur, '::before');
      const after = getComputedStyle(cur, '::after');
      const cls = (typeof cur.className === 'string' ? cur.className : '').trim();
      chain.push({
        depth,
        tag: cur.tagName.toLowerCase(),
        cls: cls.slice(0, 140),
        bg: cs.backgroundColor,
        bgImg: cs.backgroundImage !== 'none' ? cs.backgroundImage.slice(0, 80) : undefined,
        border: cs.borderWidth !== '0px' ? `${cs.borderWidth} ${cs.borderStyle} ${cs.borderColor}` : undefined,
        shadow: cs.boxShadow !== 'none' ? cs.boxShadow.slice(0, 80) : undefined,
        outline: cs.outlineWidth !== '0px' ? `${cs.outlineWidth} ${cs.outlineColor}` : undefined,
        radius: cs.borderRadius !== '0px' ? cs.borderRadius : undefined,
        pad: cs.padding !== '0px' ? cs.padding : undefined,
        before: before.content !== 'none' ? `${before.content} | bg:${before.backgroundColor} | b:${before.borderWidth}` : undefined,
        after: after.content !== 'none' ? `${after.content} | bg:${after.backgroundColor} | b:${after.borderWidth}` : undefined
      });
    }

    const btns = Array.from(document.querySelectorAll('button')).slice(-6).map(b => {
      const cs = getComputedStyle(b);
      return {
        aria: b.getAttribute('aria-label') || undefined,
        type: b.getAttribute('type') || undefined,
        disabled: b.disabled || undefined,
        cls: (typeof b.className === 'string' ? b.className : '').trim().slice(0, 90),
        bg: cs.backgroundColor,
        color: cs.color
      };
    });

    const info = { version: SCRIPT_VERSION, frame: 'iframe', host: location.host, totalNodes: document.querySelectorAll('*').length, composerChain: chain, lastButtons: btns };
    const text = '```json\n' + JSON.stringify(info, null, 2) + '\n```';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => alert('输入框外框诊断已复制（不含聊天内容），直接发给 AI 即可一刀切修干净！'))
        .catch(() => prompt('输入框外框诊断：', text));
    } else {
      prompt('输入框外框诊断：', text);
    }
  }

  function keepStyleOnTop() {
    applyTheme();
    if (IS_MCP_APP_FRAME) {
      setTimeout(pushThemeIntoCurrentMcpFrame, 120);
      setTimeout(pushThemeIntoCurrentMcpFrame, 600);
      return;
    }
    startDialogueObserver();
    startSmsBubbleObserver();
    startIframeThemeObserver();
    startQrDockObserver();

    let healTimer = null;
    const scheduleHeal = () => {
      if (healTimer) return;
      healTimer = setTimeout(() => {
        healTimer = null;
        if (!prefs.enabled) return;
        const head = document.head || document.documentElement;
        const el = document.getElementById(STYLE_ID);
        if (!el || !el.textContent) {
          applyTheme();
        } else if (head && head.lastElementChild !== el) {
          head.appendChild(el);
        }
        ensureMeta();
    syncCustomFontLink();
        if (IS_TOP && prefs.showFab && !document.getElementById(UI_HOST_ID)) {
          renderSwitcherUI();
        }
      }, 150);
    };

    if (document.head) {
      new MutationObserver(scheduleHeal).observe(document.head, { childList: true });
    }
    if (document.documentElement) {
      new MutationObserver(scheduleHeal).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'style', 'data-theme']
      });
    }
    if (document.body) {
      new MutationObserver((mutations) => {
        if (IS_TOP && prefs.showFab && !document.getElementById(UI_HOST_ID)) {
          scheduleHeal();
          return;
        }
        for (let i = 0; i < mutations.length; i++) {
          if (mutations[i].type === 'attributes') {
            scheduleHeal();
            break;
          }
        }
      }).observe(document.body, {
        childList: IS_TOP,
        attributes: true,
        attributeFilter: ['class', 'style', 'data-theme']
      });
    }

    // 拦截 SPA 路由切换（点左侧边栏切对话时 pushState 不会触发 popstate）
    try {
      const hist = PAGE_WIN.history;
      if (hist && !hist.__agyCreamHooked) {
        hist.__agyCreamHooked = true;
        ['pushState', 'replaceState'].forEach((fn) => {
          const orig = hist[fn];
          if (typeof orig === 'function') {
            hist[fn] = function (...args) {
              const ret = orig.apply(this, args);
              smsHistoryGraceUntil = Date.now() + 1400;
              flushSmsQueueNow();
              setTimeout(() => {
                syncPrefsFromStorage();
                applyTheme();
                if (IS_TOP) renderSwitcherUI();
              }, 80);
              setTimeout(() => {
                syncPrefsFromStorage();
                applyTheme();
              }, 400);
              return ret;
            };
          }
        });
      }
    } catch { /* ignore */ }
  }

  let composerMenuRegistered = false;
  function tryRegisterComposerMenu() {
    if (IS_MCP_APP_FRAME || composerMenuRegistered || typeof GM_registerMenuCommand !== 'function') return;
    if (document.querySelector('[contenteditable="true"], textarea')) {
      composerMenuRegistered = true;
      GM_registerMenuCommand('诊断输入框外壳与发送键层级', runComposerDiagnostic);
    }
  }

  function registerMenus() {
    if (typeof GM_registerMenuCommand !== 'function') return;

    if (IS_TOP) {
      GM_registerMenuCommand('轮换阅读皮肤（14 套）', () => {
        const order = Object.keys(THEMES);
        const nextId = order[(order.indexOf(prefs.theme) + 1) % order.length];
        updatePrefs({ enabled: true, theme: nextId });
      });

      GM_registerMenuCommand(`IGS 短信气泡皮肤：当前${prefs.smsBubble ? '已开启' : '已关闭'}（点此切换）`, () => {
        updatePrefs({ enabled: true, smsBubble: !prefs.smsBubble });
      });

      GM_registerMenuCommand('切换台词高亮：随主题 / 朱赭 / 关闭', () => {
        const order = ['theme', 'cinnabar', 'off'];
        const nextMode = order[(order.indexOf(prefs.dialogueHighlight) + 1) % order.length];
        updatePrefs({ dialogueHighlight: nextMode });
      });

      GM_registerMenuCommand(`首行缩进：当前${prefs.paragraphIndent ? '已开启 (2em)' : '已关闭'}（点此切换）`, () => {
        updatePrefs({ paragraphIndent: !prefs.paragraphIndent });
      });

      GM_registerMenuCommand(`工具栏形态：当前${prefs.dockMode === 'composer' ? '输入框顶栏 (QR风)' : '右侧悬浮球'}（点此切换）`, () => {
        updatePrefs({ dockMode: prefs.dockMode === 'composer' ? 'fab' : 'composer' });
      });

      GM_registerMenuCommand(`悬浮圆钮：当前${prefs.showFab ? '已显示' : '已隐藏'}（点此切换）`, () => {
        updatePrefs({ showFab: !prefs.showFab });
      });

      GM_registerMenuCommand('暂停 / 开启皮肤', () => {
        updatePrefs({ enabled: !prefs.enabled });
      });

      GM_registerMenuCommand('导出跑团面板变色诊断日志', runThemeBridgeDiagnostic);
      GM_registerMenuCommand('诊断顶层与悬浮钮状态', runDiagnostic);
    }
    tryRegisterComposerMenu();
    const poll = setInterval(() => {
      tryRegisterComposerMenu();
      if (composerMenuRegistered) clearInterval(poll);
    }, 600);
    setTimeout(() => clearInterval(poll), 15000);
  }

  if (typeof GM_addValueChangeListener === 'function') {
    GM_addValueChangeListener(STORAGE_KEY, (_name, _oldVal, newVal) => {
      try {
        const latestRaw = gmGet(STORAGE_KEY, newVal);
        const nextPrefs = normalizePrefs(latestRaw);
        const changed = !prefsEqual(prefs, nextPrefs);
        prefs = nextPrefs;
        lastAppliedSyncTs = Date.now();
        if (changed || IS_MCP_APP_FRAME || !document.getElementById(STYLE_ID)) {
          applyTheme();
        }
      } catch { /* ignore */ }
    });

    GM_addValueChangeListener(BG_IMAGE_KEY, (_name, _oldVal, newVal) => {
      const next = newVal || '';
      if (next !== customBg) {
        customBg = next;
        lastAppliedSyncTs = Date.now();
        applyTheme();
      }
    });

    GM_addValueChangeListener(HEADER_IMAGE_KEY, (_name, _oldVal, newVal) => {
      const next = newVal || '';
      if (next !== customHeader) {
        customHeader = next;
        lastAppliedSyncTs = Date.now();
        applyTheme();
      }
    });

    GM_addValueChangeListener(PAPERBOOK_BG_KEY, (_name, _oldVal, newVal) => {
      const next = newVal || '';
      if (next !== paperbookBg) {
        paperbookBg = next;
        if (prefs.theme === 'paperbook') applyTheme();
      }
    });

    for (const fThemeId of Object.keys(FLOWER_ASSETS)) {
      for (const fOri of ['desktop', 'mobile']) {
        const fKey = getFlowerBgCacheKey(fThemeId, fOri);
        GM_addValueChangeListener(FLOWER_BG_CACHE_PREFIX + fKey, (_name, _oldVal, newVal) => {
          const next = newVal || '';
          if (next !== (flowerBgCache[fKey] || '')) {
            flowerBgCache[fKey] = next;
            if (prefs.enabled && prefs.theme === fThemeId && getFlowerOrient() === fOri) {
              applyTheme({ preservePanel: true });
            }
          }
        });
      }
    }

    GM_addValueChangeListener(DIAG_REQ_KEY, (_name, _oldVal, newVal) => {
      if (IS_TOP || !newVal) return;
      try {
        const parsed = typeof newVal === 'string' ? JSON.parse(newVal) : newVal;
        if (parsed && parsed.reqId) {
          reportSubframeDiag(parsed.reqId, null);
        }
      } catch { /* ignore */ }
    });
  }

  applyTheme();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', keepStyleOnTop, { once: true });
  } else {
    keepStyleOnTop();
  }
  window.addEventListener('load', () => {
    applyTheme();
    if (IS_MCP_APP_FRAME) {
      setTimeout(pushThemeIntoCurrentMcpFrame, 200);
      return;
    }
    startDialogueObserver();
    startSmsBubbleObserver();
    startIframeThemeObserver();
    startQrDockObserver();
    setTimeout(() => {
      renderBgLayer();
      renderFlowerFxLayer();
      if (prefs.enabled && isFlowerTheme(prefs.theme)) {
        syncFlowerLayoutMarks();
        startFlowerLayoutObserver();
      }
      startIframeThemeObserver();
      if (!IS_TOP) refreshDialogueHighlights();
      if (IS_TOP) renderSwitcherUI();
    }, 800);
  }, { once: true });

  // 监听窗口横竖屏切换，花窗内置底图模式下平滑切换横竖屏高清底图（防抖 200ms）
  if (!IS_MCP_APP_FRAME) {
    let flowerOrientTimer = null;
    const onFlowerOrientMaybeChange = () => {
      if (flowerOrientTimer) clearTimeout(flowerOrientTimer);
      flowerOrientTimer = setTimeout(() => {
        flowerOrientTimer = null;
        if (!prefs.enabled || !isFlowerTheme(prefs.theme)) return;
        scheduleFlowerLayoutSync(180);
        const nextOri = getFlowerOrient();
        if (nextOri === lastFlowerOrient) return;
        lastFlowerOrient = nextOri;
        const fState = resolveFlowerBgState(prefs, THEMES[prefs.theme]);
        if (fState.effectiveBgMode === 'builtin') {
          if (!fState.imageDataUrl) ensureFlowerBgCached(prefs.theme, nextOri);
          applyTheme({ preservePanel: true });
        }
      }, 200);
    };
    window.addEventListener('resize', onFlowerOrientMaybeChange, { passive: true });
    window.addEventListener('orientationchange', onFlowerOrientMaybeChange, { passive: true });
  }

  // 切标签页 / 切对话 / 手机切后台回来时自动重新拉齐最新配置并锁色，防切页回退变黑或卡旧色
  const onPageWake = (ev) => {
    if (document.hidden) return;
    const changed = syncPrefsFromStorage();
    const preservePanel = Boolean(IS_TOP && panelOpen && !changed && (!ev || ev.type === 'focus'));
    applyTheme(preservePanel ? { preservePanel: true } : null);
    if (IS_MCP_APP_FRAME) {
      setTimeout(() => {
        syncPrefsFromStorage();
        pushThemeIntoCurrentMcpFrame();
      }, 150);
    } else {
      setTimeout(() => {
        if (syncPrefsFromStorage()) applyTheme();
      }, 220);
    }
  };
  document.addEventListener('visibilitychange', onPageWake);
  window.addEventListener('pageshow', onPageWake);
  window.addEventListener('focus', onPageWake);
  window.addEventListener('popstate', onPageWake);
  if (!IS_MCP_APP_FRAME) registerMenus();
})();
