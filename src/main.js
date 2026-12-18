import './style.css';
import JSZip from 'jszip';
import { TRANSLATIONS } from './i18n.js';
import { computeDimensions } from './cad/trayCad.js';
import { TrayViewer } from './viewer.js';

const STORAGE_KEY = 'stackable_tray_web_v4';

const DEFAULT_MODEL_COLORS = {
  box: '#d5dbe3',
  lid: '#9aa5b5',
  clip: '#889ec7',
};

const PRESETS = {
  'preset-25': {
    grid_x: 3, grid_y: 3, sample_w: 26, sample_h: 26, clearance: 0.8,
    notch_w: 8, slope_depth: 0.4, pocket_depth: 2, floor_th: 1.6,
    step_h: 2, step_w: 4, stack_gap: 0.6, margin_h: 0,
    snap_enabled: true, snap_hook_h: 0.35, snap_groove_h: 0.5, snap_tab_w: 4,
    snap_beam_len: 6, snap_slit_w: 0.8, snap_spacing: 45,
    clip_groove_enabled: true, clip_groove_w: 1.4, clip_groove_d: 0.4,
    clip_stack_count: 2, clip_include_lid: false, clip_length: 20,
    clip_wall_th: 2.0, clip_clearance: 0.2,
  },
  'preset-26-4x4': {
    grid_x: 4, grid_y: 4, sample_w: 26, sample_h: 26, clearance: 0.8,
    notch_w: 8, slope_depth: 0.4, pocket_depth: 2, floor_th: 1.6,
    step_h: 2, step_w: 4, stack_gap: 0.6, margin_h: 0,
    snap_enabled: true, snap_hook_h: 0.35, snap_groove_h: 0.5, snap_tab_w: 4,
    snap_beam_len: 6, snap_slit_w: 0.8, snap_spacing: 45,
    clip_groove_enabled: true, clip_groove_w: 1.4, clip_groove_d: 0.4,
    clip_stack_count: 2, clip_include_lid: false, clip_length: 20,
    clip_wall_th: 2.0, clip_clearance: 0.2,
  },
  'preset-20-4x4': {
    grid_x: 4, grid_y: 4, sample_w: 20, sample_h: 20, clearance: 0.8,
    notch_w: 8, slope_depth: 0.4, pocket_depth: 2, floor_th: 1.6,
    step_h: 2, step_w: 4, stack_gap: 0.6, margin_h: 0,
    snap_enabled: true, snap_hook_h: 0.35, snap_groove_h: 0.5, snap_tab_w: 4,
    snap_beam_len: 6, snap_slit_w: 0.8, snap_spacing: 45,
    clip_groove_enabled: true, clip_groove_w: 1.4, clip_groove_d: 0.4,
    clip_stack_count: 2, clip_include_lid: false, clip_length: 20,
    clip_wall_th: 2.0, clip_clearance: 0.2,
  },
  'preset-35-2x2': {
    grid_x: 2, grid_y: 2, sample_w: 35, sample_h: 35, clearance: 0.8,
    notch_w: 8, slope_depth: 0.4, pocket_depth: 3, floor_th: 1.6,
    step_h: 2, step_w: 4, stack_gap: 0.6, margin_h: 0,
    snap_enabled: true, snap_hook_h: 0.35, snap_groove_h: 0.5, snap_tab_w: 4,
    snap_beam_len: 6, snap_slit_w: 0.8, snap_spacing: 40,
    clip_groove_enabled: true, clip_groove_w: 1.4, clip_groove_d: 0.4,
    clip_stack_count: 2, clip_include_lid: false, clip_length: 20,
    clip_wall_th: 2.0, clip_clearance: 0.2,
  },
  'preset-custom': {
    grid_x: 2, grid_y: 2, sample_w: 30, sample_h: 30, clearance: 0.8,
    notch_w: 8, slope_depth: 0.4, pocket_depth: 3, floor_th: 1.6,
    step_h: 2, step_w: 4, stack_gap: 0.6, margin_h: 0,
    snap_enabled: true, snap_hook_h: 0.35, snap_groove_h: 0.5, snap_tab_w: 4,
    snap_beam_len: 6, snap_slit_w: 0.8, snap_spacing: 40,
    clip_groove_enabled: true, clip_groove_w: 1.4, clip_groove_d: 0.4,
    clip_stack_count: 2, clip_include_lid: false, clip_length: 20,
    clip_wall_th: 2.0, clip_clearance: 0.2,
  },
};

const FIELD_MAP = [
  ['grid-x', 'grid_x', 'int'],
  ['grid-y', 'grid_y', 'int'],
  ['sample-w', 'sample_w', 'float'],
  ['sample-h', 'sample_h', 'float'],
  ['clearance', 'clearance', 'float'],
  ['notch-w', 'notch_w', 'float'],
  ['slope-depth', 'slope_depth', 'float'],
  ['pocket-depth', 'pocket_depth', 'float'],
  ['floor-th', 'floor_th', 'float'],
  ['step-h', 'step_h', 'float'],
  ['step-w', 'step_w', 'float'],
  ['stack-gap', 'stack_gap', 'float'],
  ['margin-h', 'margin_h', 'float'],
  ['snap-enabled', 'snap_enabled', 'bool'],
  ['snap-hook-h', 'snap_hook_h', 'float'],
  ['snap-groove-h', 'snap_groove_h', 'float'],
  ['snap-tab-w', 'snap_tab_w', 'float'],
  ['snap-beam-len', 'snap_beam_len', 'float'],
  ['snap-slit-w', 'snap_slit_w', 'float'],
  ['snap-spacing', 'snap_spacing', 'float'],
  ['clip-groove-enabled', 'clip_groove_enabled', 'bool'],
  ['clip-groove-w', 'clip_groove_w', 'float'],
  ['clip-groove-d', 'clip_groove_d', 'float'],
  ['clip-stack-count', 'clip_stack_count', 'int'],
  ['clip-include-lid', 'clip_include_lid', 'bool'],
  ['clip-length', 'clip_length', 'float'],
  ['clip-wall-th', 'clip_wall_th', 'float'],
  ['clip-clearance', 'clip_clearance', 'float'],
];

let lang = 'en';
let currentType = 'box';
let activePreset = 'preset-25';
let modelColors = { ...DEFAULT_MODEL_COLORS };
let viewer = null;
let worker = null;
let workerReqId = 0;
const workerPending = new Map();
let latestPreviewSeq = 0;
let previewDebounce = null;
let toastTimer = null;

function t(key, ...args) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const val = dict[key] ?? TRANSLATIONS.en[key] ?? key;
  return typeof val === 'function' ? val(...args) : val;
}

function showToast(msg, isError = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.toggle('error', isError);
  el.classList.add('visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('visible'), 3000);
}

function setLoader(visible, text = '') {
  const el = document.getElementById('loader');
  const txt = document.getElementById('loader-text');
  if (text) txt.textContent = text;
  el.style.display = visible ? 'flex' : 'none';
}

function initWorker() {
  worker = new Worker(new URL('./cad/cadWorker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (ev) => {
    const { id, ok, error, ...rest } = ev.data;
    const entry = workerPending.get(id);
    if (!entry) return;
    workerPending.delete(id);
    if (ok) entry.resolve(rest);
    else entry.reject(new Error(error || 'CAD Worker error'));
  };
  worker.onerror = (err) => {
    console.error('Worker error:', err);
  };
}

function callWorker(payload) {
  return new Promise((resolve, reject) => {
    const id = ++workerReqId;
    workerPending.set(id, { resolve, reject });
    worker.postMessage({ id, ...payload });
  });
}

function readParamsFromUI() {
  const p = {};
  for (const [elId, key, kind] of FIELD_MAP) {
    const el = document.getElementById(elId);
    if (!el) continue;
    if (kind === 'bool') p[key] = el.checked;
    else if (kind === 'int') p[key] = parseInt(el.value, 10) || 1;
    else p[key] = parseFloat(el.value) || 0;
  }
  return p;
}

function writeParamsToUI(p) {
  for (const [elId, key, kind] of FIELD_MAP) {
    const el = document.getElementById(elId);
    if (!el || p[key] === undefined) continue;
    if (kind === 'bool') el.checked = Boolean(p[key]);
    else el.value = String(p[key]);
  }
  syncSubPanels();
}

function syncSubPanels() {
  const snapDetails = document.getElementById('snap-details');
  if (snapDetails) {
    snapDetails.style.display = document.getElementById('snap-enabled').checked ? 'block' : 'none';
  }
  const clipDetails = document.getElementById('clip-details');
  const clipOn = document.getElementById('clip-groove-enabled').checked;
  if (clipDetails) {
    clipDetails.style.display = clipOn ? 'block' : 'none';
  }
  const btn3mf = document.getElementById('btn-export-3mf');
  if (btn3mf) {
    btn3mf.textContent = clipOn ? t('btnExport3mf') : t('btnExport3mfNoClip');
  }
}

function syncBoxOnlyFields() {
  const isBox = currentType === 'box';
  document.querySelectorAll('.box-only-field').forEach((group) => {
    group.classList.toggle('is-disabled', !isBox);
    const input = group.querySelector('input');
    if (input) input.disabled = !isBox;
  });
  const titleEl = document.getElementById('summary-title');
  if (titleEl) {
    titleEl.textContent =
      currentType === 'lid'
        ? t('summaryLid')
        : currentType === 'clip'
        ? t('summaryClip')
        : t('summaryBox');
  }
}

function syncColorPicker() {
  const picker = document.getElementById('model-color-picker');
  if (picker) {
    picker.value = modelColors[currentType] || DEFAULT_MODEL_COLORS[currentType];
  }
}

function syncClipStackChips() {
  const val = parseInt(document.getElementById('clip-stack-count')?.value, 10) || 2;
  document.querySelectorAll('.chip-btn[data-stack]').forEach((btn) => {
    const n = parseInt(btn.dataset.stack, 10);
    btn.classList.toggle('active', n === val);
    btn.textContent = t('chipStack', n);
  });
}

function saveStateToStorage() {
  try {
    const state = {
      lang,
      activePreset,
      modelColors,
      params: readParamsFromUI(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota issues
  }
}

function loadStateFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const state = JSON.parse(raw);
    if (state.lang === 'en' || state.lang === 'ja') lang = state.lang;
    if (state.activePreset && PRESETS[state.activePreset]) activePreset = state.activePreset;
    if (state.modelColors && typeof state.modelColors === 'object') {
      modelColors = { ...DEFAULT_MODEL_COLORS, ...state.modelColors };
    }
    if (state.params && typeof state.params === 'object') {
      writeParamsToUI({ ...PRESETS[activePreset], ...state.params });
    }
  } catch {
    // ignore malformed storage
  }
}

function applyTranslations() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  });
  const langBtn = document.getElementById('btn-lang');
  if (langBtn) langBtn.textContent = t('langSwitch');

  const colorWrap = document.getElementById('color-picker-wrap');
  if (colorWrap) colorWrap.title = t('colorTooltip');

  // SVG diagram labels
  document.getElementById('svg-lbl-stack-gap').textContent = t('svgStackGap');
  document.getElementById('svg-lbl-step-h').textContent = t('svgStepH');
  document.getElementById('svg-lbl-top-step-h').textContent = t('svgTopStepH');
  document.getElementById('svg-lbl-clearance').textContent = t('svgClearance');
  document.getElementById('svg-lbl-pocket-depth').textContent = t('svgPocketDepth');
  document.getElementById('svg-lbl-floor-th').textContent = t('svgFloorTh');
  document.getElementById('svg-lbl-step-w').textContent = t('svgStepW');

  syncSubPanels();
  syncBoxOnlyFields();
  updateSummaryAndDiagram();
  if (viewer) viewer.refreshDimensionLabels(t('dimPocketPrefix'));
}

function updateSummaryAndDiagram() {
  const params = readParamsFromUI();
  const d = computeDimensions(params);

  const marginInput = document.getElementById('margin-h');
  if (marginInput) {
    marginInput.style.borderColor = d.marginClamped ? '#d97706' : '';
  }

  const dispBodyH = currentType === 'lid' ? d.lidBodyH : d.bodyH;
  const dispTotalH = currentType === 'lid' ? d.lidTotalH : d.totalH;

  document.getElementById('out-pocket-size').textContent = `${d.pocketW.toFixed(1)} × ${d.pocketH.toFixed(1)} mm`;
  document.getElementById('out-total-size').textContent = `${d.totalW.toFixed(1)} × ${d.totalL.toFixed(1)} mm`;
  document.getElementById('out-body-h').textContent = `${dispBodyH.toFixed(1)} mm`;
  document.getElementById('out-total-h').textContent = `${dispTotalH.toFixed(1)} mm`;
  document.getElementById('out-step-h').textContent = `${d.stepH.toFixed(1)} mm`;
  document.getElementById('out-top-step-h').textContent = `${d.topStepH.toFixed(1)} mm`;
  document.getElementById('out-stack-gap').textContent = `${d.stackGap.toFixed(1)} mm`;
  document.getElementById('out-step-w').textContent = `${d.stepW.toFixed(1)} mm`;

  const outClip = document.getElementById('out-clip-size');
  if (outClip) {
    outClip.textContent = `${d.actualClipLen.toFixed(1)} × ${d.clipTotalH.toFixed(1)} mm (${t('stackLbl', d.clipStackCount, d.clipIncludeLid)})`;
  }
  syncClipStackChips();

  // Cross-section SVG values
  document.getElementById('svg-val-step-h').textContent = `${d.stepH.toFixed(1)}mm`;
  document.getElementById('svg-val-top-step-h').textContent = `${d.topStepH.toFixed(1)}mm`;
  document.getElementById('svg-val-stack-gap').textContent = `${d.stackGap.toFixed(1)}mm`;
  document.getElementById('svg-val-step-w').textContent = `${d.stepW.toFixed(1)}mm`;
  document.getElementById('svg-val-pocket-depth').textContent = `${d.pocketDepth.toFixed(1)}mm`;
  document.getElementById('svg-val-floor-th').textContent = `${d.floorTh.toFixed(1)}mm`;
  document.getElementById('svg-val-clearance').textContent = `${d.stackClearance.toFixed(1)}mm`;

  const snapTabH = Math.min(0.8, Math.max(0.3, d.stepH - 0.2));
  const grooveH = snapTabH + 0.2;
  const totalHeightMm = d.totalH + d.bodyH + d.stackGap;
  const pxPerMm = Math.min(22, 280 / Math.max(totalHeightMm, 4));

  const Y_base = 340;
  const y1 = Y_base;
  const y2 = Y_base - d.stepH * pxPerMm;
  const y3 = Y_base - d.bodyH * pxPerMm;
  const y4 = Y_base - d.totalH * pxPerMm;
  const y5 = y4 + d.pocketDepth * pxPerMm;

  const yUpperLegBottom = y4 + d.stepH * pxPerMm;
  const yUpperCeiling = y4;
  const yUpperShoulder = yUpperLegBottom - d.bodyH * pxPerMm;
  const yUpperTop = yUpperLegBottom - d.totalH * pxPerMm;
  const yUpperPocketBottom = yUpperTop + d.pocketDepth * pxPerMm;

  const X_base = 30;
  const x0 = X_base;
  const x1 = X_base + d.stepW * pxPerMm;
  const x2 = X_base + (d.stepW + d.stackClearance) * pxPerMm;
  const x3 = X_base + d.wallTh * pxPerMm;
  const x4 = 340;

  let lowerD;
  if (d.snapEnabled && d.stepH >= 0.5) {
    const yc = y4 + d.stepH * pxPerMm - (snapTabH / 2) * pxPerMm;
    const yb = yc + (grooveH / 2) * pxPerMm;
    const yt = yc - (grooveH / 2) * pxPerMm;
    const xg = x2 + d.snapGrooveH * pxPerMm;
    lowerD = `M ${x0},${y1} L ${x0},${y3} L ${x2},${y3} L ${x2},${yb} L ${xg},${yb} L ${xg},${yt} L ${x2},${yt} L ${x2},${y4} L ${x3},${y4} L ${x3},${y5} L ${x4},${y5} L ${x4},${y2} L ${x1},${y2} L ${x1},${y1} Z`;
  } else {
    lowerD = `M ${x0},${y1} L ${x0},${y3} L ${x2},${y3} L ${x2},${y4} L ${x3},${y4} L ${x3},${y5} L ${x4},${y5} L ${x4},${y2} L ${x1},${y2} L ${x1},${y1} Z`;
  }
  document.getElementById('svg-path-lower').setAttribute('d', lowerD);

  const isLidDiag = currentType === 'lid';
  let upperD;
  const yLidShoulder = yUpperLegBottom - d.lidBodyH * pxPerMm;
  const yLidTop = yUpperLegBottom - d.lidTotalH * pxPerMm;
  if (!isLidDiag) {
    if (d.snapEnabled && d.stepH >= 0.5) {
      const yt = yUpperLegBottom - snapTabH * pxPerMm;
      const xt = x1 + d.snapHookH * pxPerMm;
      upperD = `M ${x0},${yUpperLegBottom} L ${x0},${yUpperShoulder} L ${x2},${yUpperShoulder} L ${x2},${yUpperTop} L ${x3},${yUpperTop} L ${x3},${yUpperPocketBottom} L ${x4},${yUpperPocketBottom} L ${x4},${yUpperCeiling} L ${x1},${yUpperCeiling} L ${x1},${yt} L ${xt},${yt} L ${xt},${yUpperLegBottom} L ${x1},${yUpperLegBottom} Z`;
    } else {
      upperD = `M ${x0},${yUpperLegBottom} L ${x0},${yUpperShoulder} L ${x2},${yUpperShoulder} L ${x2},${yUpperTop} L ${x3},${yUpperTop} L ${x3},${yUpperPocketBottom} L ${x4},${yUpperPocketBottom} L ${x4},${yUpperCeiling} L ${x1},${yUpperCeiling} L ${x1},${yUpperLegBottom} Z`;
    }
  } else {
    if (d.snapEnabled && d.stepH >= 0.5) {
      const yt = yUpperLegBottom - snapTabH * pxPerMm;
      const xt = x1 + d.snapHookH * pxPerMm;
      const yc = yLidTop + d.stepH * pxPerMm - (snapTabH / 2) * pxPerMm;
      const yb = yc + (grooveH / 2) * pxPerMm;
      const ygt = yc - (grooveH / 2) * pxPerMm;
      const xg = x2 + d.snapGrooveH * pxPerMm;
      upperD = `M ${x0},${yUpperLegBottom} L ${x0},${yLidShoulder} L ${x2},${yLidShoulder} L ${x2},${yb} L ${xg},${yb} L ${xg},${ygt} L ${x2},${ygt} L ${x2},${yLidTop} L ${x4},${yLidTop} L ${x4},${yUpperCeiling} L ${x1},${yUpperCeiling} L ${x1},${yt} L ${xt},${yt} L ${xt},${yUpperLegBottom} L ${x1},${yUpperLegBottom} Z`;
    } else {
      upperD = `M ${x0},${yUpperLegBottom} L ${x0},${yLidShoulder} L ${x2},${yLidShoulder} L ${x2},${yLidTop} L ${x4},${yLidTop} L ${x4},${yUpperCeiling} L ${x1},${yUpperCeiling} L ${x1},${yUpperLegBottom} Z`;
    }
  }
  document.getElementById('svg-path-upper').setAttribute('d', upperD);

  const showBoxOnly = !isLidDiag ? 'inline' : 'none';
  const setAttr = (id, attrs, display) => {
    const el = document.getElementById(id);
    if (!el) return;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (display !== undefined) el.style.display = display;
  };

  setAttr('svg-line-gap-top', { x1: x0, y1: yUpperLegBottom, x2: x0 - 45, y2: yUpperLegBottom }, showBoxOnly);
  setAttr('svg-line-gap-bottom', { x1: x0, y1: y3, x2: x0 - 45, y2: y3 }, showBoxOnly);
  setAttr('svg-line-gap-arrow', { x1: x0 - 35, y1: yUpperLegBottom, x2: x0 - 35, y2: y3 }, showBoxOnly);
  const yGapMid = (yUpperLegBottom + y3) / 2;
  setAttr('svg-lbl-stack-gap', { x: x0 - 42, y: yGapMid - 5 }, showBoxOnly);
  setAttr('svg-val-stack-gap', { x: x0 - 42, y: yGapMid + 15 }, showBoxOnly);

  setAttr('svg-line-step-bottom', { x1: x1, y1: Y_base, x2: x1 + 25, y2: Y_base });
  setAttr('svg-line-step-top', { x1: x1, y1: y2, x2: x1 + 25, y2: y2 });
  setAttr('svg-line-step-arrow', { x1: x1 + 17, y1: Y_base, x2: x1 + 17, y2: y2 });
  const yStepMid = (Y_base + y2) / 2;
  setAttr('svg-lbl-step-h', { x: x1 + 24, y: yStepMid - 5 });
  setAttr('svg-val-step-h', { x: x1 + 24, y: yStepMid + 15 });

  setAttr('svg-line-top-step-bottom', { x1: x2, y1: y3, x2: x2 + 60, y2: y3 }, showBoxOnly);
  setAttr('svg-line-top-step-top', { x1: x2, y1: y4, x2: x2 + 60, y2: y4 }, showBoxOnly);
  setAttr('svg-line-top-step-arrow', { x1: x2 + 52, y1: y3, x2: x2 + 52, y2: y4 }, showBoxOnly);
  const yTopStepMid = (y3 + y4) / 2;
  setAttr('svg-lbl-top-step-h', { x: x2 + 60, y: yTopStepMid - 6 }, showBoxOnly);
  setAttr('svg-val-top-step-h', { x: x2 + 60, y: yTopStepMid + 12 }, showBoxOnly);

  const xClrMid = (x1 + x2) / 2;
  const yClrMid = (yUpperLegBottom + yUpperCeiling) / 2;
  setAttr('svg-line-clearance', { d: `M ${xClrMid},${yClrMid} L ${xClrMid - 32},${yClrMid - 38} L ${xClrMid - 84},${yClrMid - 38}` });
  setAttr('svg-lbl-clearance', { x: xClrMid - 90, y: yClrMid - 42 });
  setAttr('svg-val-clearance', { x: xClrMid - 90, y: yClrMid - 22 });

  setAttr('svg-line-pocket-top', { x1: x3, y1: yUpperTop, x2: x4 - 10, y2: yUpperTop }, showBoxOnly);
  setAttr('svg-line-pocket-bottom', { x1: x3, y1: yUpperPocketBottom, x2: x4 - 10, y2: yUpperPocketBottom }, showBoxOnly);
  setAttr('svg-line-pocket-arrow', { x1: x4 - 20, y1: yUpperTop, x2: x4 - 20, y2: yUpperPocketBottom }, showBoxOnly);
  const yPktMid = (yUpperTop + yUpperPocketBottom) / 2;
  setAttr('svg-lbl-pocket-depth', { x: x4 - 25, y: yPktMid - 5 }, showBoxOnly);
  setAttr('svg-val-pocket-depth', { x: x4 - 25, y: yPktMid + 15 }, showBoxOnly);

  const yFloorTop = !isLidDiag ? yUpperPocketBottom : yLidTop;
  setAttr('svg-line-floor-top', { x1: x3, y1: yFloorTop, x2: x4 - 25, y2: yFloorTop });
  setAttr('svg-line-floor-bottom', { x1: x1, y1: yUpperCeiling, x2: x4 - 25, y2: yUpperCeiling });
  setAttr('svg-line-floor-arrow', { x1: x4 - 35, y1: yFloorTop, x2: x4 - 35, y2: yUpperCeiling });
  const yFlrMid = (yFloorTop + yUpperCeiling) / 2;
  setAttr('svg-lbl-floor-th', { x: x4 - 40, y: yFlrMid - 5 });
  setAttr('svg-val-floor-th', { x: x4 - 40, y: yFlrMid + 15 });

  setAttr('svg-line-stepw-left', { x1: x0, y1: Y_base, x2: x0, y2: Y_base + 35 });
  setAttr('svg-line-stepw-right', { x1: x1, y1: Y_base, x2: x1, y2: Y_base + 35 });
  setAttr('svg-line-stepw-arrow', { x1: x0, y1: Y_base + 20, x2: x1, y2: Y_base + 20 });
  const xStepMid = (x0 + x1) / 2;
  setAttr('svg-lbl-step-w', { x: xStepMid, y: Y_base + 34 });
  setAttr('svg-val-step-w', { x: xStepMid, y: Y_base + 52 });

  const svg = document.querySelector('.diagram-svg');
  if (svg) {
    const topY = !isLidDiag ? Math.min(yUpperTop, yClrMid - 55) : Math.min(yLidTop, yClrMid - 55);
    const vbY = Math.max(0, Math.floor(topY - 22));
    const vbH = Math.max(180, Math.ceil(Y_base + 66 - vbY));
    svg.setAttribute('viewBox', `-150 ${vbY} 510 ${vbH}`);
  }
}

async function updatePreview() {
  const seq = ++latestPreviewSeq;
  const params = readParamsFromUI();
  const dims = computeDimensions(params);
  setLoader(true, t('loadingBuild'));

  try {
    const res = await callWorker({
      action: 'preview',
      modelType: currentType,
      params,
    });
    if (seq !== latestPreviewSeq) return;

    viewer.updateMesh({
      vertices: res.vertices,
      normals: res.normals,
      triangles: res.triangles,
      colorHex: modelColors[currentType] || DEFAULT_MODEL_COLORS[currentType],
      modelType: currentType,
      dims,
      pocketPrefix: t('dimPocketPrefix'),
    });

    const statsEl = document.getElementById('viewport-stats');
    if (statsEl) {
      const tris = Math.round(res.triangles.length / 3);
      statsEl.textContent = `${tris.toLocaleString()} tris · ${res.elapsedMs} ms`;
      statsEl.style.display = 'block';
    }
  } catch (err) {
    if (seq !== latestPreviewSeq) return;
    console.error(err);
    showToast(t('toastBuildError'), true);
  } finally {
    if (seq === latestPreviewSeq) setLoader(false);
  }
}

function schedulePreview() {
  saveStateToStorage();
  if (previewDebounce) clearTimeout(previewDebounce);
  previewDebounce = setTimeout(() => updatePreview(), 350);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function exportSingle(format) {
  setLoader(true, t('loadingExport', format));
  try {
    const params = readParamsFromUI();
    const res = await callWorker({
      action: 'export',
      modelType: currentType,
      params,
      format,
    });
    const blob = new Blob([res.buffer], { type: 'application/octet-stream' });
    downloadBlob(blob, res.filename);
    showToast(t('toastSaved', res.filename));
  } catch (err) {
    console.error(err);
    showToast(t('toastExportError'), true);
  } finally {
    setLoader(false);
  }
}

async function exportBundle(format) {
  setLoader(true, t('loadingBundle', format));
  try {
    const params = readParamsFromUI();
    const res = await callWorker({
      action: 'exportBundle',
      params,
      format,
    });
    const zip = new JSZip();
    for (const f of res.files) {
      zip.file(f.filename, f.buffer);
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(zipBlob, res.zipName);
    showToast(t('toastSaved', res.zipName));
  } catch (err) {
    console.error(err);
    showToast(t('toastExportError'), true);
  } finally {
    setLoader(false);
  }
}

function buildStandard3mfXml(parts) {
  const fmt = (v) => Number(v.toFixed(4)).toString();
  const objBlocks = [];
  const items = [];
  const gap = 8.0;

  const byType = Object.fromEntries(parts.map((p) => [p.type, p]));
  const boxPart = byType.box;
  const lidPart = byType.lid;
  const clipPart = byType.clip;

  const getSize = (p) => {
    const [[x0, y0, z0], [x1, y1, z1]] = p.bounds;
    return {
      dx: x1 - x0,
      dy: y1 - y0,
      dz: z1 - z0,
      cx: (x0 + x1) / 2,
      cy: (y0 + y1) / 2,
      z0,
    };
  };

  const addObject = (id, name, part) => {
    const s = getSize(part);
    const verts = part.vertices;
    const tris = part.triangles;

    // Weld vertices across CAD face boundaries so 3MF is 100% watertight (0 open edges)
    const vertMap = new Map();
    const weldedVerts = [];
    const remap = new Uint32Array(verts.length / 3);

    for (let i = 0, vi = 0; i < verts.length; i += 3, vi++) {
      const x = verts[i] - s.cx;
      const y = verts[i + 1] - s.cy;
      const z = verts[i + 2] - s.z0;
      const kx = Math.round(x * 1e4);
      const ky = Math.round(y * 1e4);
      const kz = Math.round(z * 1e4);
      const key = `${kx},${ky},${kz}`;
      let idx = vertMap.get(key);
      if (idx === undefined) {
        idx = weldedVerts.length;
        vertMap.set(key, idx);
        weldedVerts.push(
          `<vertex x="${fmt(kx / 1e4)}" y="${fmt(ky / 1e4)}" z="${fmt(kz / 1e4)}"/>`
        );
      }
      remap[vi] = idx;
    }

    const tLines = [];
    for (let i = 0; i < tris.length; i += 3) {
      const a = remap[tris[i]];
      const b = remap[tris[i + 1]];
      const c = remap[tris[i + 2]];
      if (a === b || b === c || c === a) continue;
      tLines.push(`<triangle v1="${a}" v2="${b}" v3="${c}"/>`);
    }

    objBlocks.push(
      `    <object id="${id}" name="${name}" type="model">\n      <mesh>\n        <vertices>\n          ${weldedVerts.join('\n          ')}\n        </vertices>\n        <triangles>\n          ${tLines.join('\n          ')}\n        </triangles>\n      </mesh>\n    </object>`
    );
    return s;
  };

  let boxS = null;
  if (boxPart) {
    boxS = addObject(1, 'Stackable_Tray', boxPart);
    const tx = lidPart ? -(boxS.dx + gap) / 2 : 0;
    items.push(`    <item objectid="1" transform="1 0 0 0 1 0 0 0 1 ${fmt(tx)} 0 0"/>`);
  }
  if (lidPart) {
    const lidS = addObject(2, 'Stackable_Lid', lidPart);
    const tx = boxS ? (lidS.dx + gap) / 2 : 0;
    items.push(`    <item objectid="2" transform="1 0 0 0 1 0 0 0 1 ${fmt(tx)} 0 0"/>`);
  }
  if (clipPart) {
    const clipS = addObject(3, 'C_Clip_Jig', clipPart);
    const refL = boxS ? boxS.dy : 90;
    const clipY = -(refL / 2 + gap + clipS.dy / 2);
    const clipXOff = (clipS.dx + gap) / 2;
    items.push(`    <item objectid="3" transform="1 0 0 0 1 0 0 0 1 ${fmt(-clipXOff)} ${fmt(clipY)} 0"/>`);
    items.push(`    <item objectid="3" transform="1 0 0 0 1 0 0 0 1 ${fmt(clipXOff)} ${fmt(clipY)} 0"/>`);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <metadata name="Application">Stackable Tray Generator</metadata>
  <resources>
${objBlocks.join('\n')}
  </resources>
  <build>
${items.join('\n')}
  </build>
</model>`;
}

async function exportAll3mf() {
  setLoader(true, t('loading3mf'));
  try {
    const params = readParamsFromUI();
    const res = await callWorker({
      action: 'export3mf',
      params,
    });

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
</Types>`;

    const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`;

    const modelXml = buildStandard3mfXml(res.parts);

    const zip = new JSZip();
    zip.file('[Content_Types].xml', contentTypesXml);
    zip.file('_rels/.rels', relsXml);
    zip.file('3D/3dmodel.model', modelXml);

    const blob = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
      mimeType: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml',
    });
    downloadBlob(blob, res.filename);
    showToast(t('toastSaved', res.filename));
  } catch (err) {
    console.error(err);
    showToast(t('toastExportError'), true);
  } finally {
    setLoader(false);
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  viewer = new TrayViewer(document.getElementById('canvas-holder'));
  initWorker();

  // Default preset, then overlay saved browser storage
  writeParamsToUI(PRESETS[activePreset]);
  loadStateFromStorage();

  document.querySelectorAll('.preset-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.preset === activePreset);
  });
  syncColorPicker();
  applyTranslations();

  // Model type switcher
  document.querySelectorAll('.type-btn[data-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.type;
      const prev = currentType;
      currentType = next;
      document.querySelectorAll('.type-btn[data-type]').forEach((b) => {
        b.classList.toggle('active', b.dataset.type === next);
      });
      if ((prev === 'clip') !== (next === 'clip')) {
        viewer.resetCameraFit();
      }
      syncColorPicker();
      syncBoxOnlyFields();
      updateSummaryAndDiagram();
      updatePreview();
    });
  });

  // Presets
  document.querySelectorAll('.preset-item[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.preset;
      if (!PRESETS[key]) return;
      activePreset = key;
      document.querySelectorAll('.preset-item').forEach((b) => {
        b.classList.toggle('active', b.dataset.preset === key);
      });
      writeParamsToUI(PRESETS[key]);
      viewer.resetCameraFit();
      updateSummaryAndDiagram();
      saveStateToStorage();
      updatePreview();
    });
  });

  // Stack quick chips
  document.querySelectorAll('.chip-btn[data-stack]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('clip-stack-count').value = btn.dataset.stack;
      updateSummaryAndDiagram();
      saveStateToStorage();
      updatePreview();
    });
  });

  // Inputs
  for (const [elId, , kind] of FIELD_MAP) {
    const el = document.getElementById(elId);
    if (!el) continue;
    if (kind === 'bool') {
      el.addEventListener('change', () => {
        syncSubPanels();
        updateSummaryAndDiagram();
        saveStateToStorage();
        updatePreview();
      });
    } else {
      el.addEventListener('input', () => {
        updateSummaryAndDiagram();
        schedulePreview();
      });
      el.addEventListener('change', () => {
        updateSummaryAndDiagram();
        saveStateToStorage();
        updatePreview();
      });
    }
  }

  // Camera views
  document.querySelectorAll('.view-btn[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => viewer.setCameraView(btn.dataset.view));
  });

  // Dimensions toggle
  const dimsBtn = document.getElementById('btn-toggle-dims');
  dimsBtn.addEventListener('click', () => {
    const next = !viewer.showDimensions;
    viewer.setShowDimensions(next);
    dimsBtn.classList.toggle('active', next);
  });

  // Color picker
  const colorPicker = document.getElementById('model-color-picker');
  colorPicker.addEventListener('input', (e) => {
    const hex = e.target.value;
    modelColors[currentType] = hex;
    viewer.setModelColor(hex);
    saveStateToStorage();
  });

  // Language toggle
  document.getElementById('btn-lang').addEventListener('click', () => {
    lang = lang === 'en' ? 'ja' : 'en';
    applyTranslations();
    saveStateToStorage();
  });

  // Exports
  document.getElementById('btn-export-step').addEventListener('click', () => exportSingle('step'));
  document.getElementById('btn-export-stl').addEventListener('click', () => exportSingle('stl'));
  document.getElementById('btn-export-3mf').addEventListener('click', () => exportAll3mf());
  document.getElementById('btn-bundle-step').addEventListener('click', () => exportBundle('step'));
  document.getElementById('btn-bundle-stl').addEventListener('click', () => exportBundle('stl'));

  // Expose minimal hooks for automated visual testing
  window.__trayApp = {
    viewer,
    setModelType: (type) => document.querySelector(`.type-btn[data-type="${type}"]`)?.click(),
    setLang: (l) => {
      if (lang !== l) document.getElementById('btn-lang')?.click();
    },
    isBusy: () => document.getElementById('loader').style.display !== 'none',
  };

  setLoader(true, t('loadingInit'));
  await callWorker({ action: 'init' });
  await updatePreview();
});
