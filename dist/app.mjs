import { language, translate as t } from './i18n.mjs?v=bilingual-1';
import MindMap, { extraMarkerGroups, getSelectedSiblingRanges, markerGroups, markersById, renderFormula } from './engine/mind-map.mjs?v=canvas-gestures-1';
import { exportXmind, importXmind, newId, webLink } from './xmind.mjs?v=bilingual-1';
import { loadWorkspace, saveWorkspace } from './storage.mjs?v=bilingual-1';
import { defaultDiagramTheme, diagramThemeGroups, diagramThemeId, diagramThemes, fontFamily } from './themes.mjs?v=theme-defaults-1';
import { defaultLayout, layoutById, layoutGroups } from './layouts.mjs';
import { frameSpan } from './annotations.mjs';

const $ = id => document.getElementById(id);
const demoMode = new URLSearchParams(location.search).get('demo') === '1';
const canvas = $('map-canvas');
const outline = $('outline');
const stage = canvas.parentElement;
const shell = document.querySelector('.workspace');
const dropOverlay = document.querySelector('.drop-overlay');
const colorInputs = [...document.querySelectorAll('[data-color-style]')];
const nodeStyleInputs = [...document.querySelectorAll('[data-node-style]')];
const nodeStyleToggles = [...document.querySelectorAll('[data-style-toggle]')];
const nodeStylePositions = [...document.querySelectorAll('[data-style-position]')];
const nodeStyleDefaults = {
  textAlign: 'left', borderDasharray: 'none', lineDasharray: 'none',
  lineArrow: 'none', imagePosition: 'top', tagPosition: 'right'
};
const nodeStyleToggleValues = { fontWeight: ['normal', 'bold'], fontStyle: ['normal', 'italic'], textDecoration: ['none', 'underline'] };
const tagSeparators = /[,，;；\r\n]/u;
const xmindPicker = {
  id: 'xmind',
  types: [{ description: t('XMind 脑图'), accept: { 'application/vnd.xmind.workbook': ['.xmind'] } }],
  excludeAcceptAllOption: true
};

const swatches = [
  ['默认', null], ['松绿', '#246951'], ['深蓝', '#3d609a'], ['紫藤', '#76579e'],
  ['陶橙', '#a45b36'], ['玫瑰', '#9f4d69'], ['石墨', '#465c66']
];
const nodeThemeColors = ['fillColor', 'color', 'lineColor', 'borderColor'];
const fontGroups = [
  ['中文字体', [
    ['pingfang', '苹方', 'PingFang SC'],
    ['yahei', '微软雅黑', 'Microsoft YaHei'],
    ['dengxian', '等线', 'DengXian'],
    ['serif', '宋体', '"Songti SC", SimSun, serif'],
    ['nsimsun', '新宋体', 'NSimSun'],
    ['sans', '黑体', '"Heiti SC", SimHei, sans-serif'],
    ['kaiti', '楷体', 'KaiTi'],
    ['kaiti-sc', '楷体-简', 'Kaiti SC'],
    ['fangsong', '仿宋', 'FangSong'],
    ['stsong', '华文宋体', 'STSong'],
    ['stfangsong', '华文仿宋', 'STFangsong'],
    ['stxihei', '华文细黑', 'STXihei'],
    ['stkaiti', '华文楷体', 'STKaiti'],
    ['lishu', '隶书', 'LiSu'],
    ['youyuan', '幼圆', 'YouYuan'],
    ['source-han-sans', '思源黑体', 'Source Han Sans SC'],
    ['source-han-serif', '思源宋体', 'Source Han Serif SC'],
    ['noto-sans-cjk', 'Noto Sans CJK SC', 'Noto Sans CJK SC'],
    ['noto-serif-cjk', 'Noto Serif CJK SC', 'Noto Serif CJK SC']
  ]],
  ['西文字体', [
    ['arial', 'Arial', 'Arial'],
    ['aptos', 'Aptos', 'Aptos'],
    ['calibri', 'Calibri', 'Calibri'],
    ['helvetica-neue', 'Helvetica Neue', 'Helvetica Neue'],
    ['verdana', 'Verdana', 'Verdana'],
    ['trebuchet', 'Trebuchet MS', 'Trebuchet MS'],
    ['times', 'Times New Roman', 'Times New Roman'],
    ['georgia', 'Georgia', 'Georgia'],
    ['cambria', 'Cambria', 'Cambria'],
    ['palatino', 'Palatino', 'Palatino']
  ]],
  ['等宽字体', [
    ['mono', '系统等宽', '"SFMono-Regular", Consolas, monospace'],
    ['menlo', 'Menlo', 'Menlo'],
    ['consolas', 'Consolas', 'Consolas'],
    ['courier-new', 'Courier New', 'Courier New'],
    ['jetbrains-mono', 'JetBrains Mono', 'JetBrains Mono']
  ]]
];
const fontChoices = fontGroups.flatMap(([, options]) => options);
const fontFamilies = new Map([['system', fontFamily], ...fontChoices.map(([id, , family]) => [id, family])]);
const fontPresets = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 26, 28, 30, 32, 36, 40, 42, 48, 54, 60, 66, 72, 80, 96, 112, 128, 144];
const fontSizeLabel = new Intl.NumberFormat(language, { maximumFractionDigits: 2 });
const fontFamilySelectors = [$('font-family'), $('node-font-family')];
const fontSizeSelectors = [$('font-size'), $('node-font-size')];

function fontFamilyKey(value) {
  return String(value ?? '').replace(/["']/g, '').replace(/\s*,\s*/g, ',').trim().toLowerCase();
}

const fontIdsByFamily = new Map([
  ...fontChoices.map(([id, label]) => [fontFamilyKey(label), id]),
  ['simsun', 'serif'], ['songti sc', 'serif'], ['simhei', 'sans'], ['heiti sc', 'sans'],
  ...Array.from(fontFamilies, ([id, family]) => [fontFamilyKey(family), id])
]);

function renderFontFamily(select, value) {
  const id = fontIdsByFamily.get(fontFamilyKey(value));
  const imported = select.querySelector('[data-imported-font]');
  imported.textContent = value;
  imported.hidden = !!id;
  select.value = id ?? 'imported';
}

function renderFontSize(select, value) {
  const size = Number(value);
  if (!Number.isFinite(size) || size <= 0 || select.value === String(size)) return;
  select.querySelector('[data-current-size]')?.remove();
  if (!fontPresets.includes(size)) {
    const current = new Option(fontSizeLabel.format(size), String(size));
    current.dataset.currentSize = '';
    const next = Array.from(select.options).find(option => Number(option.value) > size);
    select.add(current, next ?? select.lastElementChild);
  }
  select.value = String(size);
}

function bindFontControls() {
  for (const select of fontFamilySelectors) {
    const imported = new Option(t('文件字体'), 'imported');
    imported.dataset.importedFont = '';
    imported.disabled = true;
    imported.hidden = true;
    const groups = fontGroups.map(([label, options]) => {
      const group = document.createElement('optgroup');
      group.label = t(label);
      group.append(...options.map(([id, name]) => new Option(t(name), id)));
      return group;
    });
    select.append(new Option(t('系统字体'), 'system'), ...groups, imported);
    select.addEventListener('change', () => {
      const family = fontFamilies.get(select.value);
      if (selected && !switching && family) {
        mindMap.execCommand('SET_NODE_STYLES', selected, { fontFamily: family });
      }
    });
  }

  const dialog = $('font-size-dialog');
  const field = $('custom-font-size');
  let request;
  function applySize(node, size) {
    if (size >= Number(field.min) && size <= Number(field.max)) {
      mindMap.execCommand('SET_NODE_STYLES', node, { fontSize: size });
    }
  }

  for (const select of fontSizeSelectors) {
    select.append(...fontPresets.map(size => new Option(String(size), String(size))), new Option(t('自定义…'), 'custom'));
    select.addEventListener('change', () => {
      if (!selected || switching) return;
      if (select.value !== 'custom') {
        applySize(selected, Number(select.value));
        return;
      }
      const size = selected.getStyle('fontSize');
      renderFontSize(select, size);
      request = { node: selected, select };
      field.value = size;
      dialog.showModal();
      field.select();
    });
  }

  $('cancel-font-size').addEventListener('click', () => dialog.close());
  $('font-size-form').addEventListener('submit', event => {
    event.preventDefault();
    if (request && selected === request.node && !switching) applySize(selected, field.valueAsNumber);
    dialog.close();
  });
  dialog.addEventListener('close', () => {
    const select = request?.select;
    request = undefined;
    if (!select || switching) return;
    if (select.id === 'node-font-size' && !$('node-style-trigger').disabled && !$('node-style-menu').matches(':popover-open')) {
      $('node-style-menu').showPopover({ source: $('node-style-trigger') });
    }
    select.focus({ preventScroll: true });
  });
}

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', '#i-' + name);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

function topic(text, children = [], style = {}) {
  return { data: { uid: newId(), text, expand: true, ...style }, children };
}

function sheet(title, root = topic(title)) {
  const id = newId();
  return { id, xmindId: id, title, layout: defaultLayout, layoutChanged: true, root };
}

function blankDocument(title, root) {
  const first = sheet(t('画布 {count}', { count: 1 }), root ?? topic(title));
  return { title, sheets: [first], activeSheetId: first.id, source: 'new' };
}

function exampleDocument() {
  const branch = (name, names, fillColor, color, lineColor) =>
    topic(t(name), names.map(text => topic(t(text))), { fillColor, color, lineColor });
  return blankDocument(t('新产品发布'), topic(t('新产品发布'), [
    branch('产品准备', ['需求确认', '发布版本', '验收测试'], '#dcece3', '#235b45', '#78a88c'),
    branch('发布策略', ['目标用户', '核心卖点', '渠道规划'], '#eae3f5', '#5d4081', '#a389bf'),
    branch('传播计划', ['上线公告', '社交媒体', '内容素材'], '#f6e8d9', '#7e4927', '#c9976a'),
    branch('效果复盘', ['关键指标', '用户反馈', '后续迭代'], '#e0eaf8', '#325587', '#84a4cc')
  ]));
}

let workspace;
let originalArchive = null;
let activeFile = null;
let activeFileDirty = false;
let mindMap;
let selected;
let tagInputTopic;
let switching = false;
let filePending = false;
let archiveDirty = false;
let saveRevision = 0;
let editRevision = 0;
let writingFile = false;
let toastTimer;
let preserveWarning = false;
const compact = matchMedia('(max-width: 900px)');
const canvasPopoverPositions = new WeakMap();

function currentSheet() {
  return workspace.sheets.find(item => item.id === workspace.activeSheetId);
}

function saveStatus(state, message) {
  const status = $('save-status');
  status.dataset.state = state;
  status.title = activeFile?.handle.name ?? '';
  status.querySelector('span').textContent = message;
}

function renderFileStatus() {
  if (writingFile) saveStatus('saving', t('正在写入文件'));
  else if (workspace.fileSaved) saveStatus('saved', t('已保存到文件'));
  else if (demoMode) saveStatus('demo', t('演示模式'));
  else saveStatus('unsaved', t('未保存到文件'));
}

function markEdited() {
  editRevision++;
  workspace.fileSaved = false;
  preserveWarning = true;
  renderFileStatus();
}

function toast(message, error = false) {
  const box = $('toast');
  box.textContent = message;
  box.dataset.error = String(error);
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, error ? 6400 : 4200);
}

async function persist(archiveChanged = false) {
  if (demoMode) return;
  archiveDirty ||= archiveChanged;
  const revision = ++saveRevision;
  try {
    await saveWorkspace(structuredClone(workspace), {
      archive: archiveDirty ? originalArchive : undefined,
      file: activeFileDirty ? activeFile : undefined
    });
    if (revision === saveRevision) {
      archiveDirty = false;
      activeFileDirty = false;
    }
    return true;
  } catch {
    if (revision === 1) toast(t('浏览器草稿不可用，请保存 XMind 文件。'), true);
    return false;
  }
}

function commitCanvasText() {
  mindMap.renderer.textEdit.hideEditTextBox();
  mindMap.associativeLine.hideEditTextBox();
}

function syncRoot() {
  if (!switching) currentSheet().root = mindMap.getData();
}

function renderOutline() {
  const root = currentSheet().root;
  const search = $('search').value.trim().toLocaleLowerCase();
  const selectedIds = new Set(mindMap.renderer.activeNodeList.map(node => node.getData('uid')));
  const list = document.createDocumentFragment();
  let count = 0;
  function visit(node, depth, visible, branchColor) {
    count++;
    const color = node.data.lineColor || node.data.fillColor || branchColor;
    const title = node.data.text.trim() || t('未命名主题');
    if ((visible && !search) || (search && title.toLocaleLowerCase().includes(search))) {
      const row = document.createElement('div');
      row.className = 'tree-row';
      row.dataset.selected = String(selectedIds.has(node.data.uid));
      row.dataset.root = String(depth === 0);
      row.style.setProperty('--depth', search ? 0 : depth);
      if (color) row.style.setProperty('--branch-color', color);
      if (node.children.length && !search) {
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'tree-fold';
        const expanded = node.data.expand !== false;
        toggle.setAttribute('aria-expanded', String(expanded));
        toggle.setAttribute('aria-label', t(expanded ? '折叠 {title}' : '展开 {title}', { title }));
        toggle.append(icon('chevron'));
        toggle.addEventListener('click', () => {
          const rendered = mindMap.renderer.findNodeByUid(node.data.uid);
          if (rendered) mindMap.execCommand('SET_NODE_EXPAND', rendered, !expanded);
        });
        row.append(toggle);
      } else {
        const space = document.createElement('span');
        space.className = 'tree-placeholder';
        row.append(space);
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tree-name';
      button.title = title;
      const dot = document.createElement('span');
      dot.className = 'tree-dot';
      const label = document.createElement('span');
      label.textContent = title;
      button.setAttribute('aria-current', row.dataset.selected);
      button.append(dot, label);
      button.addEventListener('mousedown', event => {
        if (event.button === 0 && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          selectTopic(node.data.uid, true);
        }
      });
      button.addEventListener('click', event => {
        if (!event.ctrlKey && !event.metaKey) selectTopic(node.data.uid);
      });
      row.append(button);
      list.append(row);
    }
    node.children.forEach(child => visit(child, depth + 1, visible && node.data.expand !== false, color));
  }
  visit(root, 0, true);
  $('total-nodes').textContent = t('{count} 个', { count });
  $('status-topic-count').textContent = t('{count} 个主题', { count });
  if (!list.childNodes.length) {
    const empty = document.createElement('p');
    empty.className = 'no-results';
    empty.textContent = t('没有匹配的主题。');
    list.append(empty);
  }
  outline.replaceChildren(list);
}

function selectTopic(uid, additive = false) {
  if (switching) return;
  if (compact.matches && !additive) setOutline(false);
  mindMap.renderer.expandToNodeUid(uid, () => {
    const node = mindMap.renderer.findNodeByUid(uid);
    if (!node) return;
    if (additive) {
      node.toggleActive();
      return;
    }
    node.active();
    const box = node.group.node.getBoundingClientRect();
    const area = canvas.getBoundingClientRect();
    if (box.left < area.left || box.right > area.right || box.top < area.top || box.bottom > area.bottom) {
      mindMap.view.translateXY(area.left + (area.width - box.width) / 2 - box.left,
        area.top + (area.height - box.height) / 2 - box.top);
    }
    mindMap.command.addHistory();
  });
}

function nodeTags(data) {
  return Array.isArray(data?.tag) ? data.tag.filter(tag => typeof tag === 'string') : [];
}

function tagKey(tag) {
  return tag.trim().normalize('NFC').toLocaleLowerCase();
}

function insertionTargets(nodes = mindMap.renderer.activeNodeList) {
  // 普通主题重新布局时会重建概要，所以先更新选中的概要。
  return [...nodes].sort((a, b) => Number(b.isGeneralization) - Number(a.isGeneralization));
}

function renderTagSuggestions() {
  const node = selected?.getData();
  const input = $('node-tags');
  const query = tagKey(input.value.split(tagSeparators).at(-1));
  const tags = new Set(nodeTags(node).map(tagKey));
  const suggestions = [];
  if (node && !switching) {
    const pending = workspace.sheets.map(sheet => sheet.root).reverse();
    while (pending.length && suggestions.length < 5) {
      const topic = pending.pop();
      for (const tag of nodeTags(topic.data)) {
        const key = tagKey(tag);
        if (!key || tags.has(key) || !key.includes(query)) continue;
        tags.add(key);
        suggestions.push(tag);
        if (suggestions.length === 5) break;
      }
      for (let i = topic.children.length - 1; i >= 0; i--) pending.push(topic.children[i]);
    }
  }
  $('tag-suggestions').replaceChildren(...suggestions.map(tag => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tag-suggestion';
    button.setAttribute('aria-label', t('添加标签 {tag}', { tag }));
    button.append(icon('add'), tag);
    button.addEventListener('click', () => addTagsFromContent([tag]));
    return button;
  }));
  $('tag-reuse').hidden = !suggestions.length;
  $('add-tag').disabled = switching || !node || !input.value.trim();
}

function addNodeTags(values, nodes = selected ? [selected] : []) {
  if (switching) return;
  const input = values.map(value => value.trim()).filter(Boolean);
  for (const node of nodes) {
    const tags = nodeTags(node.getData());
    const known = new Set(tags.map(tagKey));
    const added = [];
    for (const tag of input) {
      const key = tagKey(tag);
      if (known.has(key)) continue;
      known.add(key);
      added.push(tag);
    }
    if (added.length) mindMap.execCommand('SET_NODE_TAG', node, [...tags, ...added]);
  }
}

function addTagsFromContent(values) {
  addNodeTags(values);
  const input = $('node-tags');
  input.value = '';
  input.focus();
  renderTagSuggestions();
}

function renderTags(node) {
  const input = $('node-tags');
  if (tagInputTopic !== node?.uid) {
    input.value = '';
    tagInputTopic = node?.uid;
  }
  const list = $('tag-chips');
  const tags = nodeTags(node);
  list.hidden = tags.length === 0;
  list.replaceChildren(...tags.map((tag, index) => {
    const item = document.createElement('li');
    item.className = 'tag-chip';
    const label = document.createElement('span');
    label.textContent = tag;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.setAttribute('aria-label', t('移除标签 {tag}', { tag }));
    remove.title = t('移除标签 {tag}', { tag });
    remove.append(icon('close'));
    remove.addEventListener('click', () => {
      if (switching || selected?.getData('uid') !== node.uid) return;
      input.focus();
      mindMap.execCommand('SET_NODE_TAG', selected, tags.filter((_, position) => position !== index));
    });
    item.append(label, remove);
    return item;
  }));
  renderTagSuggestions();
}

function updateNoteCount(input, id) {
  $(id).textContent = t('{count} 字', { count: Array.from(input.value).length });
}

function renderNoteInfo() {
  const input = $('node-note');
  updateNoteCount(input, 'node-note-count');
  $('clear-note').disabled = switching || !selected || !input.value.length;
}

function topicIcons(node) {
  return Array.isArray(node?.icon) ? node.icon.filter(id => markersById.has(id)) : [];
}

function markerButton(marker, { remove = false, batch = false } = {}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'marker-option';
  const numbered = /^(.*) (\d+)$/.exec(marker.label);
  const name = numbered ? t(numbered[1]) + ' ' + numbered[2] : t(marker.label);
  const label = remove ? t('移除{item}', { item: name }) : name;
  button.title = label;
  button.setAttribute('aria-label', label);
  let graphic;
  if (marker.icon.startsWith('<svg')) {
    const template = document.createElement('template');
    template.innerHTML = marker.icon;
    graphic = template.content.firstElementChild;
  } else {
    graphic = document.createElement('img');
    graphic.src = marker.icon;
    graphic.alt = '';
  }
  graphic.classList.add('mark-art');
  graphic.setAttribute('aria-hidden', 'true');
  button.append(graphic);
  if (remove) {
    const close = document.createElement('span');
    close.className = 'marker-remove';
    close.textContent = '×';
    close.setAttribute('aria-hidden', 'true');
    button.append(close);
  } else {
    button.dataset.markerId = marker.id;
    button.setAttribute('aria-pressed', 'false');
  }
  button.addEventListener('click', () => {
    if (switching) return;
    const nodes = batch ? insertionTargets() : selected ? [selected] : [];
    const states = nodes.map(node => ({ node, icons: topicIcons(node.getData()) }));
    const removeFromAll = remove || states.every(({ icons }) => icons.includes(marker.id));
    const family = id => id.split('_', 1)[0].replace(/^colorflag$/, 'flag');
    for (const { node, icons } of states) {
      if (icons.includes(marker.id) !== removeFromAll) continue;
      const updated = removeFromAll
        ? icons.filter(id => id !== marker.id)
        : [...icons.filter(id => family(id) !== family(marker.id)), marker.id];
      mindMap.execCommand('SET_NODE_ICON', node, updated);
    }
    if (remove) $('more-markers').focus();
  });
  return button;
}

function renderMarkers(node) {
  const active = topicIcons(node);
  const selection = mindMap.renderer.activeNodeList;
  const counts = new Map();
  for (const item of selection) {
    for (const id of new Set(topicIcons(item.getData()))) counts.set(id, (counts.get(id) || 0) + 1);
  }
  document.querySelectorAll('[data-marker-id]').forEach(button => {
    const id = button.dataset.markerId;
    const count = counts.get(id) || 0;
    const pressed = button.closest('#node-icon-menu')
      ? count === 0 ? 'false' : count === selection.length ? 'true' : 'mixed'
      : String(active.includes(id));
    button.setAttribute('aria-pressed', pressed);
  });
  const chips = $('selected-markers');
  chips.hidden = active.length === 0;
  chips.replaceChildren(...active.map(id => {
    const item = document.createElement('li');
    item.append(markerButton(markersById.get(id), { remove: true }));
    return item;
  }));
}

function renderTopicColors(node) {
  $('reset-topic-colors').disabled = switching || !node || colorInputs.every(input => node[input.dataset.colorStyle] === undefined);
  if (!node) return;
  for (const input of colorInputs) {
    const field = input.dataset.colorStyle;
    const effective = nodeStyleValue(field);
    const hex = /^#[\da-f]{3}$/i.test(effective) ? effective.replace(/([\da-f])/gi, '$1$1') : effective;
    input.value = /^#[\da-f]{6}$/i.test(hex) ? hex : input.defaultValue;
    input.toggleAttribute('data-inherited', node[field] === undefined);
    input.title = node[field] ?? t('默认或继承色');
  }
}

function nodeStyleValue(field) {
  const value = ['lineWidth', 'lineDasharray', 'lineColor', 'lineArrow'].includes(field)
    ? selected.getSelfInhertStyle(field) ?? selected.getStyle(field, true)
    : selected.getStyle(field);
  return value === '' ? nodeStyleDefaults[field] ?? '' : value;
}

function isNodeStylePressed(field) {
  const value = nodeStyleValue(field);
  return field === 'fontWeight' ? isBold(value) : value === nodeStyleToggleValues[field][1];
}

function renderNodeStyles() {
  for (const input of nodeStyleInputs) {
    const field = input.dataset.nodeStyle;
    const value = nodeStyleValue(field);
    if (field === 'fontFamily') {
      renderFontFamily(input, value);
    } else if (field === 'fontSize') {
      renderFontSize(input, value);
    } else if (input.type === 'checkbox') {
      input.checked = value === true;
    } else if (input.tagName === 'SELECT') {
      const matching = [...input.options].find(option => option.value === String(value));
      input.value = matching?.value ?? nodeStyleDefaults[field] ?? input.options[0].value;
    } else {
      input.value = Number(value);
      if (input.type === 'range') input.nextElementSibling.value = input.value;
    }
    input.disabled = switching || (field === 'borderRadius' && selected.getShape() !== 'rectangle');
  }
  $('gradient-color').hidden = nodeStyleValue('gradient') !== true;
  for (const button of [...nodeStyleToggles, ...nodeStylePositions]) {
    const pressed = button.dataset.styleToggle
      ? isNodeStylePressed(button.dataset.styleToggle)
      : nodeStyleValue(button.dataset.stylePosition) === button.value;
    button.setAttribute('aria-pressed', String(pressed));
    button.disabled = switching;
  }
}

function renderNodeTheme(node) {
  const fill = String(node?.fillColor ?? '').toLowerCase();
  const preset = swatches.find(([, color]) => color === fill);
  const inherited = !nodeThemeColors.some(field => node?.[field] !== undefined);
  $('current-node-theme').textContent = t(preset?.[0] ?? (inherited ? '默认' : '自定义'));
  $('node-theme-trigger').style.setProperty('--theme-line', preset?.[1] ?? '#527184');
  for (const button of $('palette').children) {
    button.setAttribute('aria-pressed', String(button.dataset.color ? button.dataset.color === fill : inherited));
  }
}

function canInsertSummary(nodes = mindMap.renderer.activeNodeList) {
  return !switching && nodes.some(node =>
    !node.isRoot && !node.isGeneralization && !node.checkHasSelfGeneralization());
}

function frameSelection() {
  const groups = getSelectedSiblingRanges(mindMap.renderer.activeNodeList).map(({ parent, ranges }) => {
    const ids = parent.children.map(child => child.uid);
    const frames = [];
    const bySpan = new Map();
    for (const frame of parent.getData('frames') || []) {
      const span = frameSpan(frame, ids);
      if (!span) continue;
      frames.push(frame);
      bySpan.set(span.join(','), frame);
    }
    const selections = ranges.map(([start, end]) => ({
      existing: bySpan.get([start, end].join(',')),
      targets: ids.slice(start, end + 1)
    }));
    return { parent, frames, selections };
  });
  return {
    groups,
    removeExisting: groups.length > 0 && groups.every(group => group.selections.every(item => item.existing))
  };
}

function renderNodeControls() {
  const node = selected?.getData();
  const activeNodes = mindMap.renderer.activeNodeList;
  const noteInput = $('node-note');
  if (document.activeElement === noteInput && noteInput.dataset.topic !== node?.uid) noteInput.blur();
  const canDelete = activeNodes.some(item => !item.isRoot);
  $('delete-node').disabled = switching || !canDelete;
  $('add-sibling').disabled = switching || !activeNodes.some(item => !item.isRoot && !item.isGeneralization);
  $('add-child').disabled = switching || (activeNodes.length > 0 && activeNodes.every(item => item.isGeneralization));
  $('insert-summary').disabled = !canInsertSummary();
  if ($('insert-summary').disabled) $('quick-summary-menu').hidePopover();
  const frame = frameSelection();
  $('insert-boundary').disabled = switching || !frame.groups.length;
  $('insert-boundary').setAttribute('aria-pressed', String(frame.removeExisting));
  $('insert-association').disabled = switching || (!mindMap.associativeLine.isCreatingLine && activeNodes.every(item => item.isGeneralization));
  $('insert-formula').disabled = switching || !activeNodes.length;
  if ($('insert-formula').disabled) $('formula-menu').hidePopover();
  for (const id of ['edit-topic', 'edit-note', 'edit-tag', 'edit-link', 'insert-node-image', 'insert-node-icons', 'font-group', 'copy-topic', 'node-style-trigger', 'node-content-trigger', 'node-theme-trigger']) {
    $(id).disabled = switching || !node;
  }
  $('cut-topic').disabled = switching || !canDelete;
  $('paste-topic').disabled = switching || !node || !mindMap.renderer.beingCopyData?.length;
  renderTags(node);
  renderMarkers(node);
  renderTopicColors(node);
  renderNodeTheme(node);
  if (!node || switching) {
    $('node-style-menu').hidePopover();
    $('node-content-menu').hidePopover();
    $('node-theme-menu').hidePopover();
    $('node-icon-menu').hidePopover();
    $('quick-tag-menu').hidePopover();
    $('quick-note-menu').hidePopover();
    $('quick-link-menu').hidePopover();
    return;
  }
  renderNodeStyles();
  $('pick-node-image').textContent = t(node.image ? '更换图片' : '添加图片');
  $('remove-node-image').hidden = !node.image;
  for (const [id, value] of [['node-title', node.text], ['node-note', node.note], ['node-link', node.hyperlink]]) {
    const field = $(id);
    if (document.activeElement !== field) field.value = value || '';
  }
  noteInput.dataset.topic = node.uid;
  renderNoteInfo();
  const link = webLink(node.hyperlink);
  const openLink = $('open-node-link');
  openLink.hidden = !link;
  if (link) openLink.href = link;
  else openLink.removeAttribute('href');
  renderFontSize($('font-size'), selected.getStyle('fontSize'));
  renderFontFamily($('font-family'), selected.getStyle('fontFamily'));
  $('bold-topic').setAttribute('aria-pressed', String(isBold(selected.getStyle('fontWeight'))));
  $('italic-topic').setAttribute('aria-pressed', String(selected.getStyle('fontStyle') === 'italic'));
}

function addSheet(after = null) {
  if (switching || filePending) return;
  const index = after ? workspace.sheets.indexOf(after) + 1 : workspace.sheets.length;
  if (after && !index) return;
  commitCanvasText();
  syncRoot();
  const titles = new Set(workspace.sheets.map(item => item.title));
  let number = workspace.sheets.length + 1;
  while (titles.has(t('画布 {count}', { count: number }))) number++;
  const newSheet = sheet(t('画布 {count}', { count: number }), topic(t('中心主题')));
  workspace.sheets.splice(index, 0, newSheet);
  workspace.activeSheetId = newSheet.id;
  markEdited();
  showSheet();
  return newSheet;
}

function sheetTab(item) {
  return $('sheets').querySelector(`[data-sheet-id="${CSS.escape(item.id)}"]`);
}

function renderSheets() {
  const activeIndex = workspace.sheets.findIndex(item => item.id === workspace.activeSheetId);
  const count = $('status-sheet-count');
  count.textContent = t('画布 {index} / {total}', { index: activeIndex + 1, total: workspace.sheets.length });
  count.title = currentSheet().title;
  const list = $('sheets');
  list.replaceChildren(...workspace.sheets.map(item => {
    const button = document.createElement('button');
    button.className = 'sheet';
    button.type = 'button';
    button.dataset.sheetId = item.id;
    button.setAttribute('aria-current', String(item.id === workspace.activeSheetId));
    button.setAttribute('aria-haspopup', 'menu');
    button.setAttribute('aria-controls', 'sheet-context-menu');
    button.setAttribute('aria-expanded', 'false');
    button.title = item.title;
    const name = document.createElement('span');
    name.textContent = item.title;
    button.append(icon('grid'), name);
    button.addEventListener('click', () => {
      if (workspace.activeSheetId === item.id || switching || filePending) return;
      commitCanvasText();
      syncRoot();
      workspace.activeSheetId = item.id;
      showSheet();
    });
    return button;
  }));
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'icon-button';
  add.title = t('添加画布');
  add.setAttribute('aria-label', t('添加画布'));
  add.append(icon('add'));
  add.addEventListener('click', () => addSheet());
  list.append(add);
}

function renderLayout() {
  const layout = layoutById.get(currentSheet().layout) ?? layoutById.get(defaultLayout);
  $('current-layout').textContent = t(layout.label);
  $('layout-trigger').disabled = switching;
  for (const button of $('layout-options').querySelectorAll('[data-layout]')) {
    button.setAttribute('aria-pressed', String(button.dataset.layout === layout.id));
  }
}

function layoutPreview({ nodes, edges, vertical }) {
  const preview = document.createElement('canvas');
  preview.width = 400;
  preview.height = 180;
  preview.setAttribute('aria-hidden', 'true');
  const brush = preview.getContext('2d');
  brush.scale(2, 2);
  brush.lineWidth = 1.2;
  brush.strokeStyle = '#718796';
  for (const [from, to, routing] of edges) {
    const [x, y] = nodes[from];
    const [endX, endY] = nodes[to];
    brush.beginPath();
    brush.moveTo(x, y);
    if (routing === 'directory') {
      brush.lineTo(x, endY);
    } else if (vertical) {
      const middle = (y + endY) / 2;
      brush.lineTo(x, middle);
      brush.lineTo(endX, middle);
    } else {
      const middle = (x + endX) / 2;
      brush.lineTo(middle, y);
      brush.lineTo(middle, endY);
    }
    brush.lineTo(endX, endY);
    brush.stroke();
  }
  for (const [index, [x, y, width = index === 0 ? 43 : 34]] of nodes.entries()) {
    const height = index === 0 ? 19 : width < 30 ? 11 : 14;
    brush.beginPath();
    brush.roundRect(x - width / 2, y - height / 2, width, height, 2.5);
    brush.fillStyle = index === 0 ? '#9bc9ed' : '#fff';
    brush.strokeStyle = index === 0 ? '#4d7d9d' : '#8597a4';
    brush.fill();
    brush.stroke();
  }
  return preview;
}

function bindLayoutPicker() {
  const trigger = $('layout-trigger');
  const menu = $('layout-menu');
  const options = $('layout-options');
  for (const { label, layouts } of layoutGroups) {
    const group = document.createElement('section');
    group.className = 'layout-option-group';
    const heading = document.createElement('h3');
    heading.textContent = t(label);
    const grid = document.createElement('div');
    grid.className = 'layout-option-grid';
    for (const layout of layouts) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'layout-option';
      button.dataset.layout = layout.id;
      button.append(layoutPreview(layout), t(layout.label));
      grid.append(button);
    }
    group.append(heading, grid);
    options.append(group);
  }

  bindRibbonPopover(trigger, menu, 440);
  options.addEventListener('click', event => {
    const layout = event.target.closest('[data-layout]')?.dataset.layout;
    if (!layout || switching) return;
    menu.hidePopover();
    trigger.focus({ preventScroll: true });
    const sheet = currentSheet();
    if (sheet.layout === layout) return;
    commitCanvasText();
    syncRoot();
    sheet.layout = layout;
    sheet.layoutChanged = true;
    markEdited();
    function fitOnce() {
      mindMap.off('node_tree_render_end', fitOnce);
      fitCanvas();
    }
    mindMap.on('node_tree_render_end', fitOnce);
    mindMap.setLayout(layout);
    renderLayout();
    persist();
  });
}

function renderDiagramTheme() {
  const id = diagramThemeId(currentSheet().theme);
  const theme = diagramThemes[id];
  stage.style.setProperty('--diagram-canvas', theme.canvas);
  stage.style.setProperty('--diagram-dots', theme.dots);
  stage.style.setProperty('--diagram-selection', theme.selection);
  const trigger = $('diagram-theme-trigger');
  trigger.style.setProperty('--theme-canvas', theme.canvas);
  trigger.style.setProperty('--theme-line', theme.config.lineColor);
  trigger.disabled = switching;
  $('current-diagram-theme').textContent = t(theme.label);
  for (const card of $('diagram-theme-picker').querySelectorAll('[data-diagram-theme]')) {
    card.setAttribute('aria-pressed', String(card.dataset.diagramTheme === id));
  }
}

function bindDiagramThemes() {
  const picker = $('diagram-theme-picker');
  const trigger = $('diagram-theme-trigger');
  const tabList = $('diagram-theme-tabs');
  const panels = $('diagram-theme-panels');
  const tabs = [];
  const themes = Object.entries(diagramThemes);
  const thumbnail = $('diagram-theme-thumbnail');
  const defaultButton = $('default-diagram-theme');
  defaultButton.dataset.diagramTheme = defaultDiagramTheme;
  defaultButton.title = t('恢复为{theme}', { theme: t(diagramThemes[defaultDiagramTheme].label) });

  for (const { id: group, label } of diagramThemeGroups) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = 'diagram-theme-tab-' + group;
    tab.dataset.group = group;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', 'false');
    tab.tabIndex = -1;
    tab.textContent = t(label);
    tabs.push(tab);
    tabList.append(tab);

    const panel = document.createElement('div');
    panel.id = 'diagram-theme-panel-' + group;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.className = 'diagram-theme-grid';
    panel.hidden = true;
    panels.append(panel);
    tab.setAttribute('aria-controls', panel.id);

    for (const [id, theme] of themes) {
      if (theme.group !== group) continue;
      const { config } = theme;
      const card = document.createElement('button');
      card.type = 'button';
      card.dataset.diagramTheme = id;
      card.className = 'diagram-theme-card';
      const preview = thumbnail.content.firstElementChild.cloneNode(true);
      const colors = {
        canvas: theme.canvas,
        line: config.lineColor,
        root: config.root.fillColor,
        'root-text': config.root.color,
        branch: config.second.fillColor,
        'branch-text': config.second.color,
        node: config.node.fillColor,
        'node-text': config.node.color,
        'node-border': config.node.borderColor,
        radius: `${config.node.borderRadius / 2}px`
      };
      for (const [name, value] of Object.entries(colors)) {
        preview.style.setProperty('--theme-' + name, value);
      }
      const caption = document.createElement('span');
      caption.className = 'diagram-theme-card-label';
      caption.append(icon('check'), t(theme.label));
      card.append(preview, caption);
      panel.append(card);
    }
  }

  function selectCategory(active) {
    for (const tab of tabs) {
      const current = tab === active;
      tab.setAttribute('aria-selected', String(current));
      tab.tabIndex = current ? 0 : -1;
      $(tab.getAttribute('aria-controls')).hidden = !current;
    }
    panels.scrollTop = 0;
  }

  tabList.addEventListener('click', event => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) selectCategory(tab);
  });
  tabList.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index === -1) return;
    const next = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectCategory(tabs[next]);
    tabs[next].focus();
  });

  bindRibbonPopover(trigger, picker, 548);
  picker.addEventListener('beforetoggle', event => {
    if (event.newState === 'open') {
      const group = diagramThemes[diagramThemeId(currentSheet().theme)].group;
      selectCategory(tabs.find(tab => tab.dataset.group === group));
    }
  });
  picker.addEventListener('toggle', event => {
    if (event.newState === 'open') tabList.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
  });

  picker.addEventListener('click', event => {
    const id = event.target.closest('[data-diagram-theme]')?.dataset.diagramTheme;
    if (!id || switching || filePending) return;
    picker.hidePopover();
    trigger.focus({ preventScroll: true });
    const sheet = currentSheet();
    if (id === sheet.theme) return;
    commitCanvasText();
    sheet.theme = id;
    markEdited();
    renderDiagramTheme();
    mindMap.setThemeConfig(diagramThemes[id].config);
    function refreshInspector() {
      mindMap.off('node_tree_render_end', refreshInspector);
      renderNodeControls();
    }
    mindMap.on('node_tree_render_end', refreshInspector);
    persist();
  });
  renderDiagramTheme();
}

function fitCanvas() {
  const area = canvas.getBoundingClientRect();
  const bounds = mindMap.draw.node.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const padding = Math.min(compact.matches ? 25 : 45, area.width / 6, area.height / 6);
  const scale = Math.min(1,
    (area.width - padding * 2) * mindMap.view.scale / bounds.width,
    (area.height - padding * 2) * mindMap.view.scale / bounds.height);
  mindMap.view.setScale(scale);
  const scaled = mindMap.draw.node.getBoundingClientRect();
  mindMap.view.translateXY(area.left + (area.width - scaled.width) / 2 - scaled.left,
    area.top + (area.height - scaled.height) / 2 - scaled.top);
}

const zoomLimits = { min: 10, max: 300 };
const zoomButtonStep = 5;
const zoomSliderStops = [
  { position: 0, percent: zoomLimits.min },
  { position: 180, percent: 70 },
  { position: 820, percent: 130 },
  { position: 1000, percent: zoomLimits.max }
];

function interpolateZoom(value, input) {
  const output = input === 'position' ? 'percent' : 'position';
  const next = zoomSliderStops.findIndex((stop, index) => index > 0 && value <= stop[input]);
  const index = next === -1 ? zoomSliderStops.length - 1 : next;
  const lower = zoomSliderStops[index - 1];
  const upper = zoomSliderStops[index];
  const fraction = Math.min(1, Math.max(0, (value - lower[input]) / (upper[input] - lower[input])));
  return lower[output] + fraction * (upper[output] - lower[output]);
}

function setZoomPercent(percent, center) {
  const scale = percent / 100;
  if (scale === mindMap.view.scale) return;
  mindMap.view.setScale(scale, center?.x ?? canvas.clientWidth / 2, center?.y ?? canvas.clientHeight / 2);
}

function adjustZoomPercent(change, center) {
  const percent = mindMap.view.scale * 100;
  const min = zoomSliderStops[0].percent;
  const max = zoomSliderStops[zoomSliderStops.length - 1].percent;
  setZoomPercent(Math.max(min, Math.min(max, percent + change)), center);
}

function zoomFromWheel(event) {
  const mode = event.deltaMode;
  const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
  const unit = mode === WheelEvent.DOM_DELTA_LINE ? 16 : mode === WheelEvent.DOM_DELTA_PAGE ? 100 : 1;
  if (!delta) return;
  const step = Math.min(4, Math.abs(delta * unit) * (event.ctrlKey ? 0.2 : 0.04));
  const direction = Math.sign(delta) * (event.ctrlKey ? -1 : 1);
  adjustZoomPercent(step * direction * Math.min(1, mindMap.view.scale), mindMap.toPos(event.clientX, event.clientY));
}

function renderZoom() {
  const zoom = mindMap.view.scale * 100;
  const percent = Math.max(1, Math.round(zoom));
  // 适应画布和手势缩放可能超出默认区间，保留端点以免拖动时范围反复变化。
  const first = zoomSliderStops[0];
  const last = zoomSliderStops[zoomSliderStops.length - 1];
  first.percent = Math.min(first.percent, zoom);
  last.percent = Math.max(last.percent, zoom);
  const position = Math.round(interpolateZoom(zoom, 'percent'));
  const slider = $('zoom-slider');
  slider.value = position;
  slider.setAttribute('aria-valuetext', `${percent}%`);
  slider.style.setProperty('--zoom-progress', `${position / 10}%`);

  const menu = $('status-zoom-value');
  const preset = menu.querySelector(`option[value="${percent}"]`);
  const current = $('custom-zoom-value');
  current.textContent = `${percent}%`;
  current.hidden = !!preset;
  menu.value = preset ? String(percent) : 'current';
}

function bindZoomSlider() {
  const slider = $('zoom-slider');
  const zoomToPosition = position => setZoomPercent(interpolateZoom(position, 'position'));
  let touch;
  slider.addEventListener('input', () => zoomToPosition(slider.valueAsNumber));
  slider.addEventListener('keydown', event => {
    const steps = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    adjustZoomPercent(step);
  });
  slider.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    event.preventDefault();
    const { left, width } = slider.getBoundingClientRect();
    const thumbRadius = 6;
    const positionPerPixel = Number(slider.max) / (width - thumbRadius * 2);
    const thumbX = left + thumbRadius + slider.valueAsNumber / positionPerPixel;
    const onThumb = Math.abs(event.clientX - thumbX) <= thumbRadius + 4;
    const start = onThumb ? slider.valueAsNumber : (event.clientX - left - thumbRadius) * positionPerPixel;
    touch = { id: event.pointerId, x: event.clientX, start, positionPerPixel };
    slider.setPointerCapture(event.pointerId);
    if (!onThumb) zoomToPosition(start);
  });
  slider.addEventListener('pointermove', event => {
    if (event.pointerId !== touch?.id) return;
    zoomToPosition(touch.start + (event.clientX - touch.x) * touch.positionPerPixel);
  });
  slider.addEventListener('lostpointercapture', event => {
    if (event.pointerId === touch?.id) touch = undefined;
  });
}

function showSheet(archiveChanged = false) {
  mindMap.associativeLine.cancelCreateLine();
  closeRibbonMenus();
  switching = true;
  const active = currentSheet();
  selected = undefined;
  mindMap.setLayout(layoutById.has(active.layout) ? active.layout : defaultLayout, true);
  mindMap.setThemeConfig(diagramThemes[diagramThemeId(active.theme)].config, true);
  mindMap.setData(active.root);
  mindMap.command.clearHistory();
  mindMap.command.addHistory();
  renderLayout();
  renderDiagramTheme();
  renderSheets();
  renderOutline();
  renderNodeControls();

  function ready() {
    if (mindMap.renderer.root?.getData('uid') !== active.root.data.uid) return;
    mindMap.off('node_tree_render_end', ready);
    switching = false;
    renderDiagramTheme();
    renderLayout();
    mindMap.renderer.root?.active();
    fitCanvas();
    renderNodeControls();
    persist(archiveChanged);
  }
  mindMap.on('node_tree_render_end', ready);
}

function setOutline(open) {
  shell.dataset.outline = open ? 'open' : 'closed';
  $('toggle-outline').setAttribute('aria-expanded', String(open));
}

function bindOutlineVisibility() {
  const reset = () => setOutline(!compact.matches);
  reset();
  compact.addEventListener('change', reset);
  $('toggle-outline').addEventListener('click', () => setOutline(shell.dataset.outline !== 'open'));
}

function openNodeContent(focusId) {
  const trigger = $('node-content-trigger');
  if (trigger.disabled) return;
  $('tab-home').click();
  trigger.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $('node-content-menu').showPopover({ source: trigger });
  $(focusId).focus();
}

function showNodeContentDialog(dialog, opener) {
  dialog.showModal();
  dialog.addEventListener('close', () => openNodeContent(opener), { once: true });
}

function bindOutlineSearch() {
  const outlineSearch = $('search');
  outlineSearch.addEventListener('input', renderOutline);
  outlineSearch.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && outlineSearch.value.trim()) {
      outline.querySelector('.tree-name')?.click();
    }
  });
  $('open-topic-search').addEventListener('click', () => {
    setOutline(true);
    outlineSearch.focus();
  });
}

function placeCanvasPopover(popover, { x, y, above = false }) {
  const margin = 8;
  const { clientWidth, clientHeight } = document.documentElement;
  popover.style.maxHeight = (clientHeight - 2 * margin) + 'px';
  popover.style.left = Math.max(margin, Math.min(x, clientWidth - popover.offsetWidth - margin)) + 'px';
  const top = y - (above ? popover.offsetHeight : 0);
  popover.style.top = Math.max(margin, Math.min(top, clientHeight - popover.offsetHeight - margin)) + 'px';
}

function bindRibbonPopover(trigger, popover, maxWidth) {
  const ribbon = trigger.closest('.ribbon-panel');
  popover.style.setProperty('--popover-width', maxWidth + 'px');

  function place() {
    const { left } = trigger.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const width = Math.min(maxWidth, viewportWidth - 16);
    const top = ribbon.getBoundingClientRect().bottom + 5;
    popover.style.left = Math.max(8, Math.min(left, viewportWidth - width - 8)) + 'px';
    popover.style.top = top + 'px';
    popover.style.maxHeight = Math.max(0, window.innerHeight - top - 8) + 'px';
  }

  popover.addEventListener('beforetoggle', event => {
    const open = event.newState === 'open';
    trigger.setAttribute('aria-expanded', String(open));
    if (open) {
      if (!canvasPopoverPositions.has(popover)) place();
    } else {
      canvasPopoverPositions.delete(popover);
      if (popover.contains(document.activeElement)) document.activeElement.blur();
    }
  });

  function followTrigger() {
    if (!popover.matches(':popover-open')) return;
    const position = canvasPopoverPositions.get(popover);
    if (position) {
      placeCanvasPopover(popover, position);
      return;
    }
    const bounds = ribbon.getBoundingClientRect();
    const anchor = trigger.getBoundingClientRect();
    if (anchor.right <= bounds.left || anchor.left >= bounds.right) popover.hidePopover();
    else place();
  }

  window.addEventListener('resize', followTrigger);
  ribbon.addEventListener('scroll', followTrigger, { passive: true });
}

function bindInsertField(menu, field, property) {
  const placeholder = field.placeholder;
  const selection = { nodes: [], mixed: false, edited: false };
  menu.addEventListener('beforetoggle', event => {
    if (event.newState !== 'open') return;
    selection.nodes = insertionTargets();
    const values = property ? new Set(selection.nodes.map(node => node.getData(property) || '')) : new Set();
    selection.mixed = values.size > 1;
    selection.edited = false;
    field.value = values.size === 1 ? values.values().next().value : '';
    field.placeholder = selection.mixed ? t('所选节点内容不同，输入后统一替换') : placeholder;
    field.setCustomValidity('');
  });
  field.addEventListener('input', () => {
    selection.edited = true;
    field.setCustomValidity('');
  });
  return selection;
}

function bindQuickInsert(triggerId, { width = 278, property, apply }) {
  const trigger = $(triggerId);
  const menu = $(trigger.getAttribute('aria-controls'));
  const form = menu.querySelector('form');
  const field = form.elements.namedItem('value');
  bindRibbonPopover(trigger, menu, width);
  const selection = bindInsertField(menu, field, property);
  if (field instanceof HTMLTextAreaElement) {
    field.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.isComposing) return;
      event.preventDefault();
      form.requestSubmit();
    });
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const returnFocus = canvasPopoverPositions.has(menu) ? canvas : trigger;
    if (trigger.disabled || (selection.mixed && !selection.edited && !field.value) ||
        apply(field, selection.nodes) === false) return;
    menu.hidePopover();
    returnFocus.focus({ preventScroll: true });
  });
}

function closeRibbonMenus() {
  for (const popover of document.querySelectorAll('.ribbon-popover:popover-open')) popover.hidePopover();
}

function bindContextMenuKeys(menu, restoreFocus) {
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault();
      event.stopPropagation();
      menu.hidePopover();
      restoreFocus();
      return;
    }
    const items = [...menu.querySelectorAll('[role="menuitem"]')];
    const index = items.indexOf(event.target);
    const count = items.length;
    const next = {
      ArrowDown: (index + 1) % count,
      ArrowUp: (index + count - 1) % count,
      Home: 0,
      End: count - 1
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[next].focus();
  });
}

function bindSheetContextMenu() {
  const list = $('sheets');
  const menu = $('sheet-context-menu');
  const more = $('sheet-actions');
  const renameDialog = $('rename-sheet-dialog');
  const deleteDialog = $('delete-sheet-dialog');
  const name = $('sheet-name');
  const remove = $('delete-sheet');
  let target;
  let opener;
  let renaming;

  function focusSheet(item) {
    sheetTab(workspace.sheets.includes(item) ? item : currentSheet())?.focus();
  }

  function open(item, trigger, position) {
    if (!item || switching || filePending) return;
    if (menu.matches(':popover-open')) menu.hidePopover();
    target = item;
    opener = trigger;
    $('sheet-context-title').textContent = target.title;
    const last = workspace.sheets.length === 1;
    remove.setAttribute('aria-disabled', String(last));
    remove.title = last ? t('至少保留一个画布') : '';
    opener.focus({ preventScroll: true });
    menu.showPopover();
    opener.setAttribute('aria-expanded', 'true');
    placeCanvasPopover(menu, { ...position, above: true });
    $('rename-sheet').focus({ preventScroll: true });
  }

  function openAtTab(trigger, item) {
    const { left, top } = trigger.getBoundingClientRect();
    open(item, trigger, { x: left, y: top - 4 });
  }

  function itemForTab(tab) {
    return workspace.sheets.find(item => item.id === tab.dataset.sheetId);
  }

  list.addEventListener('contextmenu', event => {
    const tab = event.target.closest('[data-sheet-id]');
    if (!tab) return;
    event.preventDefault();
    open(itemForTab(tab), tab, { x: event.clientX, y: event.clientY - 4 });
  });
  list.addEventListener('keydown', event => {
    const tab = event.target.closest('[data-sheet-id]');
    if (!tab || (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10'))) return;
    event.preventDefault();
    openAtTab(tab, itemForTab(tab));
  });
  more.addEventListener('click', () => openAtTab(more, currentSheet()));
  list.addEventListener('scroll', () => menu.hidePopover(), { passive: true });
  window.addEventListener('resize', () => menu.hidePopover());
  menu.addEventListener('beforetoggle', event => {
    if (event.newState === 'closed') opener?.setAttribute('aria-expanded', 'false');
  });
  bindContextMenuKeys(menu, () => opener?.focus({ preventScroll: true }));

  $('rename-sheet').addEventListener('click', () => {
    if (switching || filePending || !workspace.sheets.includes(target)) return;
    menu.hidePopover();
    renaming = target;
    name.setCustomValidity('');
    name.value = renaming.title;
    renameDialog.showModal();
    name.select();
  });
  name.addEventListener('input', () => name.setCustomValidity(''));
  $('cancel-sheet-rename').addEventListener('click', () => renameDialog.close());
  $('rename-sheet-form').addEventListener('submit', event => {
    event.preventDefault();
    const title = name.value.trim();
    if (!title) {
      name.setCustomValidity(t('请输入画布名称。'));
      name.reportValidity();
      return;
    }
    if (!switching && !filePending && workspace.sheets.includes(renaming) && title !== renaming.title) {
      renaming.title = title;
      markEdited();
      renderSheets();
      persist();
    }
    renameDialog.close();
  });
  renameDialog.addEventListener('close', () => {
    focusSheet(renaming);
    renaming = undefined;
  });

  $('add-sheet-after').addEventListener('click', () => {
    menu.hidePopover();
    const added = addSheet(target);
    if (added) focusSheet(added);
  });

  remove.addEventListener('click', async () => {
    if (switching || filePending || workspace.sheets.length < 2 || !workspace.sheets.includes(target)) return;
    const item = target;
    const containingWorkspace = workspace;
    menu.hidePopover();
    $('delete-sheet-detail').textContent = t('“{title}”及其中的所有主题将被删除。', { title: item.title });
    deleteDialog.returnValue = '';
    const result = new Promise(resolve => {
      deleteDialog.addEventListener('close', () => resolve(deleteDialog.returnValue), { once: true });
    });
    deleteDialog.showModal();
    const confirmed = (await result) === 'delete';
    const index = workspace.sheets.indexOf(item);
    if (!confirmed || workspace !== containingWorkspace || index < 0 || switching || filePending || workspace.sheets.length < 2) {
      focusSheet(item);
      return;
    }
    commitCanvasText();
    syncRoot();
    const wasActive = currentSheet() === item;
    workspace.sheets.splice(index, 1);
    if (wasActive) workspace.activeSheetId = (workspace.sheets[index] ?? workspace.sheets[index - 1]).id;
    markEdited();
    if (wasActive) {
      showSheet();
    } else {
      renderSheets();
      persist();
    }
    focusSheet(currentSheet());
  });
}

function bindNodeContextMenu() {
  const menu = $('node-context-menu');
  const groups = [
    [$('add-child'), $('add-sibling')],
    ...Array.from($('ribbon-insert').querySelectorAll('.ribbon-commands'), group => group.querySelectorAll('button'))
  ];
  const pressedLabels = { 'insert-boundary': '移除外框', 'insert-association': '取消关联线' };
  const entries = [];
  let position;
  for (const group of groups) {
    if (entries.length) {
      const separator = document.createElement('div');
      separator.setAttribute('role', 'separator');
      menu.append(separator);
    }
    for (const trigger of group) {
      const item = document.createElement('button');
      item.type = 'button';
      item.tabIndex = -1;
      item.setAttribute('role', 'menuitem');
      const graphic = trigger.querySelector('svg').cloneNode(true);
      graphic.setAttribute('aria-hidden', 'true');
      const label = trigger.querySelector('span').cloneNode(true);
      const popupId = trigger.getAttribute('popovertarget');
      if (popupId) item.setAttribute('aria-haspopup', 'dialog');
      item.append(graphic, label);
      item.addEventListener('click', () => {
        if (trigger.disabled || switching) return;
        menu.hidePopover();
        canvas.focus({ preventScroll: true });
        if (!popupId) {
          trigger.click();
          return;
        }
        const popup = $(popupId);
        canvasPopoverPositions.set(popup, position);
        popup.showPopover();
        placeCanvasPopover(popup, position);
        if (!popup.contains(document.activeElement)) popup.querySelector('button')?.focus();
      });
      menu.append(item);
      entries.push({ trigger, item, label, text: label.textContent });
    }
  }

  function open(node, x, y) {
    if (!node || switching) return;
    if (menu.matches(':popover-open')) menu.hidePopover();
    selected = node;
    renderNodeControls();
    const count = mindMap.renderer.activeNodeList.length;
    const scope = $('node-context-scope');
    scope.hidden = count < 2;
    scope.textContent = t('{count} 个节点', { count });
    for (const { trigger, item, label, text } of entries) {
      item.setAttribute('aria-disabled', String(trigger.disabled));
      const pressedLabel = trigger.getAttribute('aria-pressed') === 'true' && pressedLabels[trigger.id];
      label.textContent = pressedLabel ? t(pressedLabel) : text;
    }
    position = { x, y };
    canvas.focus({ preventScroll: true });
    menu.showPopover();
    placeCanvasPopover(menu, position);
    entries.find(({ trigger }) => !trigger.disabled)?.item.focus({ preventScroll: true });
  }

  mindMap.on('node_contextmenu', (event, node) => open(node, event.clientX, event.clientY));
  mindMap.on('node_active', () => menu.hidePopover());
  canvas.addEventListener('contextmenu', event => {
    if (event.ctrlKey || event.metaKey || !event.target.closest('.smm-associative-line-container')) return;
    const { clientX, clientY } = event;
    const topic = document.elementsFromPoint(clientX, clientY)
      .map(element => element.closest('.smm-node'))
      .find(element => element && canvas.contains(element));
    if (!topic) return;
    // 关联线的点击区域覆盖节点时，右键仍交给节点处理。
    event.preventDefault();
    event.stopPropagation();
    topic.dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true, cancelable: true, clientX, clientY, button: 2
    }));
  }, true);
  window.addEventListener('resize', () => {
    if (menu.matches(':popover-open')) placeCanvasPopover(menu, position);
  });
  document.addEventListener('keydown', event => {
    if ((event.target !== canvas && event.target !== document.body) ||
        (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) ||
        !selected || mindMap.renderer.textEdit.showTextEdit) return;
    event.preventDefault();
    const bounds = selected.group.node.getBoundingClientRect();
    open(selected, bounds.left + bounds.width / 2, bounds.bottom);
  });
  bindContextMenuKeys(menu, () => canvas.focus({ preventScroll: true }));
}

function bindRibbon() {
  const ribbon = $('ribbon-content');
  const toggle = $('toggle-ribbon');
  const tabList = $('tab-home').parentElement;
  const tabs = [...tabList.querySelectorAll('[role="tab"]')];

  function setExpanded(expanded) {
    if (!expanded) closeRibbonMenus();
    ribbon.hidden = !expanded;
    toggle.setAttribute('aria-expanded', String(expanded));
    const label = t(expanded ? '折叠工具栏' : '展开工具栏');
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
  }

  function selectTab(current) {
    if (current.getAttribute('aria-selected') !== 'true') closeRibbonMenus();
    if (current.id !== 'tab-insert') mindMap.associativeLine.cancelCreateLine();
    for (const tab of tabs) {
      const active = tab === current;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      $(tab.getAttribute('aria-controls')).hidden = !active;
    }
    setExpanded(true);
  }

  for (const tab of tabs) tab.addEventListener('click', () => selectTab(tab));
  toggle.addEventListener('click', () => setExpanded(ribbon.hidden));
  tabList.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index === -1) return;
    const next = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectTab(tabs[next]);
    tabs[next].focus();
  });
}

function setCommandDisabled(id, disabled) {
  $(id).disabled = disabled;
  document.querySelectorAll(`[data-command="${id}"]`).forEach(button => { button.disabled = disabled; });
}

async function confirmReplace(title) {
  if (!preserveWarning || workspace.fileSaved) return true;
  const dialog = $('confirm-dialog');
  $('confirm-title').textContent = title;
  dialog.returnValue = 'cancel';
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true });
    dialog.showModal();
  });
}

function lockFiles(busy) {
  filePending = busy;
  ['new-document', 'import', 'save', 'save-as'].forEach(id => setCommandDisabled(id, busy));
}

function replaceDocument(document, archive, file = null) {
  commitCanvasText();
  workspace = document;
  originalArchive = archive;
  activeFile = file;
  activeFileDirty = true;
  $('document-title').value = workspace.title;
  $('search').value = '';
  showSheet(true);
  renderFileStatus();
}

function fileReference(handle, file) {
  return { handle, lastModified: file.lastModified, size: file.size };
}

function canPickFile(method) {
  return window === window.top && typeof window[method] === 'function';
}

async function chooseFile() {
  if (filePending || switching) return;
  if (!canPickFile('showOpenFilePicker')) {
    $('file').click();
    return;
  }
  let handle;
  let file;
  lockFiles(true);
  try {
    [handle] = await window.showOpenFilePicker(xmindPicker);
    if (handle) file = await handle.getFile();
  } catch (error) {
    if (error.name === 'SecurityError') $('file').click();
    else if (error.name !== 'AbortError') toast(t('无法读取选中的文件。'), true);
  } finally {
    lockFiles(false);
  }
  if (file) await openFile(file, handle);
}

async function openFile(file, handle) {
  if (!file || filePending || switching) return;
  lockFiles(true);
  try {
    if (!file.name.toLowerCase().endsWith('.xmind')) throw new Error(t('请选择 .xmind 文件。'));
    const loaded = await importXmind(file, file.name);
    if (!await confirmReplace(t('打开文件并替换当前脑图？'))) return;
    loaded.document.fileSaved = true;
    replaceDocument(loaded.document, loaded.archive, handle ? fileReference(handle, file) : null);
    preserveWarning = true;
    const message = loaded.document.source === 'legacy'
      ? t('已打开 XMind 8 文件，保存时会使用现代 XMind 格式。')
      : t('已打开 {count} 个画布。', { count: loaded.document.sheets.length });
    toast(message);
  } catch (error) {
    toast(error.message || t('无法打开此 XMind 文件。'), true);
  } finally {
    lockFiles(false);
  }
}

function downloadFile(blob, filename) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function saveFile(saveAs = false) {
  if (filePending || switching) return;
  if (document.activeElement?.matches('input, textarea')) document.activeElement.blur();
  commitCanvasText();
  const filename = (workspace.title.replace(/[\\/:*?"<>|]/g, '_').replace(/\.xmind$/i, '').trim() || t('未命名脑图')) + '.xmind';
  const current = saveAs ? null : activeFile;
  let handle = current?.handle;
  lockFiles(true);
  writingFile = true;
  renderFileStatus();
  try {
    if (handle) {
      const access = await handle.requestPermission({ mode: 'readwrite' });
      if (access !== 'granted') throw new Error(t('写入权限未获授权，可以使用“另存为”。'));
    } else if (canPickFile('showSaveFilePicker')) {
      try {
        handle = await window.showSaveFilePicker({ ...xmindPicker, suggestedName: filename });
      } catch (error) {
        if (error.name !== 'SecurityError') throw error;
      }
    }

    // Drain the editor's pending change event before taking the file snapshot.
    await Promise.resolve();
    syncRoot();
    const revision = editRevision;
    const blob = await exportXmind(structuredClone(workspace), originalArchive);
    if (handle) {
      if (current) {
        const disk = await handle.getFile();
        if (disk.lastModified !== current.lastModified || disk.size !== current.size) {
          throw new Error(t('磁盘上的文件已被修改，可以使用“另存为”保留当前编辑。'));
        }
      }
      await blob.stream().pipeTo(await handle.createWritable({ mode: 'exclusive' }));
      activeFile = fileReference(handle, await handle.getFile());
      activeFileDirty = true;
      if (revision === editRevision) {
        workspace.title = handle.name.replace(/\.xmind$/i, '');
        $('document-title').value = workspace.title;
      }
      toast(t('已保存 {fileName}', { fileName: handle.name }));
    } else {
      downloadFile(blob, filename);
      toast(t('已提交 XMind 文件下载。'));
    }
    if (handle && revision === editRevision) workspace.fileSaved = true;
    await persist();
  } catch (error) {
    if (error.name !== 'AbortError') {
      console.error(error);
      toast(error.name === 'NotFoundError' ? t('原文件已移动或删除，请使用“另存为”。')
        : error instanceof DOMException ? t('无法写入文件，请尝试“另存为”。')
          : error.message || t('保存失败，请重新尝试。'), true);
    }
  } finally {
    writingFile = false;
    renderFileStatus();
    lockFiles(false);
  }
}

function bindFileActions() {
  $('new-document').addEventListener('click', async () => {
    if (switching || filePending) return;
    if (!await confirmReplace(t('新建并替换当前脑图？'))) return;
    replaceDocument(blankDocument(t('未命名脑图')), null);
    preserveWarning = false;
  });
  $('import').addEventListener('click', chooseFile);
  $('file').addEventListener('change', () => {
    const [file] = $('file').files;
    $('file').value = '';
    openFile(file);
  });
  $('save').addEventListener('click', () => saveFile());
  $('save-as').addEventListener('click', () => saveFile(true));
  $('document-title').addEventListener('change', () => {
    const input = $('document-title');
    input.value = input.value.trim() || t('未命名脑图');
    if (input.value === workspace.title) return;
    workspace.title = input.value;
    markEdited();
    persist();
  });
  $('document-title').addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') event.currentTarget.value = workspace.title;
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      event.currentTarget.blur();
    }
  });
  let dragDepth = 0;
  stage.addEventListener('dragenter', event => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    dragDepth++;
    dropOverlay.hidden = false;
  });
  stage.addEventListener('dragleave', () => {
    if (dragDepth > 0 && --dragDepth === 0) dropOverlay.hidden = true;
  });
  stage.addEventListener('dragover', event => {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault();
  });
  stage.addEventListener('drop', async event => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    dragDepth = 0;
    dropOverlay.hidden = true;
    const file = event.dataTransfer.files[0];
    const item = [...event.dataTransfer.items].find(item => item.kind === 'file');
    const handle = await item?.getAsFileSystemHandle?.().catch(() => undefined);
    openFile(file, handle?.kind === 'file' ? handle : undefined);
  });
}

function isBold(weight) {
  return weight === 'bold' || Number(weight) >= 600;
}

function bindNodeClipboard() {
  const renderer = mindMap.renderer;
  function remember(data) {
    if (!data?.length) return;
    renderer.beingCopyData = data;
    navigator.clipboard?.writeText(JSON.stringify({ simpleMindMap: true, data })).catch(() => {});
    renderNodeControls();
  }

  $('copy-topic').addEventListener('click', () => {
    commitCanvasText();
    remember(renderer.copyNode());
  });
  $('cut-topic').addEventListener('click', () => {
    commitCanvasText();
    mindMap.execCommand('CUT_NODE', remember);
  });
  $('paste-topic').addEventListener('click', () => {
    commitCanvasText();
    renderer.paste();
  });
  for (const [key, button] of [['Control+c', 'copy-topic'], ['Control+x', 'cut-topic']]) {
    mindMap.keyCommand.removeShortcut(key);
    mindMap.keyCommand.addShortcut(key, () => $(button).click());
  }
}

function bindNoteEditor() {
  const input = $('node-note');
  const dialog = $('note-dialog');
  const expandedInput = $('note-dialog-text');
  const form = $('note-form');
  let targetId;

  function applyNote(node, value) {
    if (node && !switching && (node.getData('note') || '') !== value) {
      mindMap.execCommand('SET_NODE_NOTE', node, value);
    }
  }

  input.addEventListener('input', renderNoteInfo);
  input.addEventListener('change', () => applyNote(mindMap.renderer.findNodeByUid(input.dataset.topic), input.value));
  $('clear-note').addEventListener('click', () => {
    input.value = '';
    applyNote(selected, '');
    renderNoteInfo();
    input.focus();
  });
  $('expand-note').addEventListener('click', () => {
    if (!selected || switching) return;
    targetId = selected.getData('uid');
    applyNote(selected, input.value);
    $('note-dialog-topic').textContent = selected.getData('text') || t('未命名主题');
    expandedInput.value = input.value;
    updateNoteCount(expandedInput, 'note-dialog-count');
    showNodeContentDialog(dialog, 'expand-note');
  });
  expandedInput.addEventListener('input', () => updateNoteCount(expandedInput, 'note-dialog-count'));
  expandedInput.addEventListener('keydown', event => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing) {
      event.preventDefault();
      form.requestSubmit($('apply-note'));
    }
  });
  form.addEventListener('submit', event => {
    if (event.submitter?.value !== 'apply') return;
    event.preventDefault();
    applyNote(mindMap.renderer.findNodeByUid(targetId), expandedInput.value);
    dialog.close();
  });
  bindQuickInsert('edit-note', {
    width: 356,
    property: 'note',
    apply: (field, nodes) => nodes.forEach(node => applyNote(node, field.value))
  });
}

function bindTagEditor() {
  const input = $('node-tags');
  input.addEventListener('input', renderTagSuggestions);
  input.addEventListener('paste', event => {
    const value = event.clipboardData?.getData('text/plain');
    if (!value || !/[\r\n]/u.test(value)) return;
    event.preventDefault();
    input.setRangeText(value.replace(/\r\n?|\n/gu, ', '), input.selectionStart, input.selectionEnd, 'end');
    renderTagSuggestions();
  });
  $('tag-form').addEventListener('submit', event => {
    event.preventDefault();
    addTagsFromContent(input.value.split(tagSeparators));
  });

  bindQuickInsert('edit-tag', {
    apply: (field, nodes) => {
      const tags = field.value.split(tagSeparators);
      if (!tags.some(tag => tag.trim())) return false;
      addNodeTags(tags, nodes);
    }
  });
}

function bindMarkerEditor() {
  const category = $('marker-category');
  const dialog = $('marker-dialog');
  category.replaceChildren(...markerGroups.map(group => new Option(t(group.name), group.type)));
  $('quick-flags').replaceChildren(...markerGroups[0].list.slice(0, 6).map(item => markerButton(markersById.get('colorflag_' + item.name))));

  function showCategory() {
    const group = markerGroups.find(item => item.type === category.value);
    $('marker-options').replaceChildren(...group.list.map(item => markerButton(markersById.get(group.type + '_' + item.name))));
    renderMarkers(selected?.getData());
  }
  category.addEventListener('change', showCategory);
  $('more-markers').addEventListener('click', () => {
    if (!selected || switching) return;
    showCategory();
    showNodeContentDialog(dialog, 'more-markers');
  });
}

function bindNodeIconPicker() {
  const menu = $('node-icon-menu');
  const groups = $('node-icon-groups');
  bindRibbonPopover($('insert-node-icons'), menu, 434);
  menu.addEventListener('beforetoggle', event => {
    if (event.newState !== 'open' || groups.hasChildNodes()) return;
    for (const type of ['sign2', 'weekday', 'avatar', 'star', 'flag', 'weather']) {
      const group = extraMarkerGroups.find(item => item.type === type);
      const section = document.createElement('section');
      const heading = document.createElement('h3');
      heading.id = 'node-icon-group-' + type;
      heading.textContent = t(type === 'flag' ? '旗帜' : group.name);
      const options = document.createElement('div');
      options.className = 'marker-options';
      options.setAttribute('role', 'group');
      options.setAttribute('aria-labelledby', heading.id);
      for (const item of group.list) {
        options.append(markerButton(markersById.get(type + '_' + item.name), { batch: true }));
      }
      section.append(heading, options);
      groups.append(section);
    }
    renderMarkers(selected?.getData());
  });
}

function resetTopicColors(topic, fields) {
  if (!topic || switching) return;
  const data = topic.getData();
  const colors = fields.filter(field => data[field] !== undefined);
  const clearBorderWidth = fields.includes('borderColor') && data.colorBorderWidthAdded;
  if (!colors.length && !clearBorderWidth) return;
  const style = Object.fromEntries(colors.map(field => [field, undefined]));
  const cleared = new Set([...(data.resetXmindColors ?? []), ...colors]);
  if (clearBorderWidth) {
    style.borderWidth = undefined;
    style.colorBorderWidthAdded = undefined;
    cleared.add('borderColor');
  }
  style.resetXmindColors = [...cleared];
  mindMap.execCommand('SET_NODE_STYLES', topic, style);
}

function bindTopicColors() {
  for (const input of colorInputs) {
    input.addEventListener('change', () => {
      if (!selected || switching) return;
      const field = input.dataset.colorStyle;
      const style = { [field]: input.value };
      if (field === 'borderColor') {
        const width = selected.getStyle('borderWidth');
        if (selected.getData('borderWidth') === undefined) {
          style.borderWidth = width || 1;
          style.colorBorderWidthAdded = true;
        }
      }
      if (field === 'fillColor' && selected.getData('color') === undefined) {
        style.color = /^#[\da-f]{6}$/i.test(selected.getStyle('color')) ? selected.getStyle('color') : undefined;
      }
      mindMap.execCommand('SET_NODE_STYLES', selected, style);
    });
  }
  $('reset-topic-colors').addEventListener('click', () => {
    resetTopicColors(selected, colorInputs.map(input => input.dataset.colorStyle));
  });
}

function bindNodeStyles() {
  function update(field, value) {
    if (!selected || switching || value === undefined || nodeStyleValue(field) === value) return;
    const style = { [field]: value };
    if (field === 'borderWidth') {
      style.colorBorderWidthAdded = undefined;
      if (value > 0 && selected.getStyle('borderColor') === 'transparent') {
        style.borderColor = document.querySelector('[data-color-style="borderColor"]').value;
      }
    }
    mindMap.execCommand('SET_NODE_STYLES', selected, style);
  }
  for (const input of nodeStyleInputs) {
    const field = input.dataset.nodeStyle;
    if (field === 'fontFamily' || field === 'fontSize') continue;
    if (input.type === 'range') input.addEventListener('input', () => {
      input.nextElementSibling.value = input.value;
    });
    input.addEventListener('change', () => {
      if (!selected || switching) return;
      if (input.type === 'number' && (!input.value || !input.validity.valid)) {
        input.value = Number(nodeStyleValue(field));
        return;
      }
      const value = input.type === 'checkbox' ? input.checked
        : input.type === 'number' || input.type === 'range' ? input.valueAsNumber
        : input.value;
      update(field, value);
    });
  }
  for (const button of nodeStyleToggles) button.addEventListener('click', () => {
    if (!selected || switching) return;
    const field = button.dataset.styleToggle;
    update(field, nodeStyleToggleValues[field][Number(!isNodeStylePressed(field))]);
  });
  for (const button of nodeStylePositions) button.addEventListener('click', () => {
    update(button.dataset.stylePosition, button.value);
  });
}

function bindNodeImage() {
  const input = $('node-image-file');
  let pending;
  function openImagePicker(nodes) {
    if (!nodes.length || switching) return;
    pending = { nodes: insertionTargets(nodes), sheet: currentSheet(), tree: mindMap.renderer.renderTree };
    input.click();
  }
  $('pick-node-image').addEventListener('click', () => openImagePicker(selected ? [selected] : []));
  $('insert-node-image').addEventListener('click', () => openImagePicker(mindMap.renderer.activeNodeList));
  $('remove-node-image').addEventListener('click', () => {
    if (selected && !switching) mindMap.execCommand('SET_NODE_IMAGE', selected);
  });
  input.addEventListener('change', async () => {
    const file = input.files[0];
    const request = pending;
    input.value = '';
    if (!file || !request || switching) return;
    if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024) {
      if (pending === request) pending = undefined;
      toast(t('请选择不超过 3 MB 的 PNG、JPEG、GIF 或 WebP 图片。'), true);
      return;
    }
    try {
      const url = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const image = new Image();
      image.src = url;
      await image.decode();
      if (pending !== request || switching || currentSheet() !== request.sheet ||
          mindMap.renderer.renderTree !== request.tree) return;
      const data = {
        url, title: file.name, width: image.naturalWidth, height: image.naturalHeight
      };
      for (const target of request.nodes) {
        if (canvas.contains(target.group?.node)) mindMap.execCommand('SET_NODE_IMAGE', target, data);
      }
    } catch {
      toast(t('无法读取这张图片。'), true);
    } finally {
      if (pending === request) pending = undefined;
    }
  });
  input.addEventListener('cancel', () => { pending = undefined; });
}

function bindAnnotations() {
  const relation = $('insert-association');
  const lines = mindMap.associativeLine;
  let hint = '';
  relation.addEventListener('click', () => {
    if (lines.isCreatingLine) {
      lines.cancelCreateLine();
      return;
    }
    const nodes = mindMap.renderer.activeNodeList.filter(node => !node.isGeneralization);
    if (nodes.length === 2) {
      mindMap.execCommand('ADD_ASSOCIATIVE_LINE', nodes[0], nodes[1]);
    } else if (nodes.length) {
      lines.createLine(nodes);
      hint = nodes.length > 1
        ? t('点击一个未选中的节点，将所选节点连接到它。按 Esc 取消。')
        : t('点击另一个节点完成关联线，按 Esc 取消。');
      relation.setAttribute('aria-pressed', 'true');
      toast(hint);
    }
  });
  mindMap.on('associative_line_create_end', () => {
    relation.setAttribute('aria-pressed', 'false');
    if ($('toast').textContent === hint) $('toast').hidden = true;
    renderNodeControls();
  });

  const frames = mindMap.draw.group().addClass('smm-boundary-container').back();
  function drawFrames() {
    frames.clear();
    function bounds(node, box) {
      box.left = Math.min(box.left, node.left);
      box.top = Math.min(box.top, node.top);
      box.right = Math.max(box.right, node.left + node.width);
      box.bottom = Math.max(box.bottom, node.top + node.height);
      node.children.forEach(child => bounds(child, box));
    }
    function visit(node) {
      const ids = node.children.map(child => child.uid);
      for (const frame of node.getData('frames') || []) {
        const span = frameSpan(frame, ids);
        if (!span) continue;
        const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
        node.children.slice(span[0], span[1] + 1).forEach(child => bounds(child, box));
        const padding = 12;
        frames.rect(box.right - box.left + 2 * padding, box.bottom - box.top + 2 * padding)
          .move(box.left - padding, box.top - padding).radius(8).addClass('smm-boundary');
      }
      node.children.forEach(visit);
    }
    if (mindMap.renderer.root) visit(mindMap.renderer.root);
  }
  mindMap.on('node_tree_render_end', drawFrames);
  mindMap.on('data_change', drawFrames);
  $('insert-boundary').addEventListener('click', () => {
    if (switching) return;
    const { groups, removeExisting } = frameSelection();
    for (const { parent, frames, selections } of groups) {
      if (removeExisting) {
        const removed = new Set(selections.map(item => item.existing));
        mindMap.execCommand('SET_NODE_DATA', parent, { frames: frames.filter(frame => !removed.has(frame)) });
      } else {
        const added = selections.filter(item => !item.existing).map(({ targets }) => ({ id: newId(), targets }));
        if (added.length) mindMap.execCommand('SET_NODE_DATA', parent, { frames: [...frames, ...added] });
      }
    }
  });
}

function bindFormulaPicker() {
  const trigger = $('insert-formula');
  const menu = $('formula-menu');
  const input = $('formula-input');
  const preview = $('formula-preview');
  const error = $('formula-error');
  const examples = [
    'a^2', 'a_2', 'a^{2+2}', 'a_{i,j}', 'x_2^3',
    String.raw`\overbrace{1+2+\cdots+100}`,
    String.raw`\sum_{k=1}^N k^2`,
    String.raw`\lim_{n\to\infty}x_n`,
    String.raw`\int_{-N}^{N} e^x\,dx`,
    String.raw`\sqrt{3}`, String.raw`\sqrt[n]{3}`, String.raw`\frac{a}{b}`
  ];
  bindRibbonPopover(trigger, menu, 424);
  const selection = bindInsertField(menu, input, 'formula');

  function updatePreview() {
    const value = input.value.trim();
    const markup = renderFormula(value);
    preview.innerHTML = markup;
    preview.hidden = !markup;
    error.hidden = !value || !!markup;
    error.textContent = error.hidden ? '' : t('请检查 LaTeX 语法。');
    const canClear = (!selection.mixed || selection.edited) && selection.nodes.some(node => node.getData('formula'));
    $('formula-submit').disabled = (!value && !canClear) || !error.hidden;
  }
  for (const value of examples) {
    const option = document.createElement('button');
    option.type = 'button';
    const math = document.createElement('span');
    math.setAttribute('aria-hidden', 'true');
    math.innerHTML = renderFormula(value);
    const source = document.createElement('code');
    source.textContent = value;
    option.append(math, source);
    option.addEventListener('click', () => {
      input.value = value;
      selection.edited = true;
      updatePreview();
      input.focus({ preventScroll: true });
    });
    $('formula-examples').append(option);
  }
  menu.addEventListener('beforetoggle', event => {
    if (event.newState !== 'open') return;
    updatePreview();
  });
  input.addEventListener('input', updatePreview);
  $('formula-form').addEventListener('submit', event => {
    event.preventDefault();
    if (trigger.disabled || $('formula-submit').disabled) return;
    const returnFocus = canvasPopoverPositions.has(menu) ? canvas : trigger;
    const formula = input.value.trim();
    for (const node of selection.nodes) {
      if (formula !== (node.getData('formula') || '')) {
        mindMap.execCommand('SET_NODE_STYLES', node, { formula });
      }
    }
    menu.hidePopover();
    returnFocus.focus({ preventScroll: true });
  });
}

function bindEditing() {
  function editNode(command, value) {
    if (selected && !switching) mindMap.execCommand(command, selected, value);
  }
  $('node-title').addEventListener('change', event => editNode('SET_NODE_TEXT', event.target.value));
  $('node-link').addEventListener('change', event => {
    const value = event.target.value.trim();
    if (value && !webLink(value)) {
      event.target.value = selected?.getData('hyperlink') || '';
      toast(t('请输入以 https:// 或 http:// 开头的链接。'), true);
      return;
    }
    editNode('SET_NODE_HYPERLINK', value);
  });
  bindQuickInsert('edit-link', {
    width: 338,
    property: 'hyperlink',
    apply: (field, nodes) => {
      const value = field.value.trim();
      if (value && !webLink(value)) {
        field.setCustomValidity(t('请输入以 https:// 或 http:// 开头的链接。'));
        field.reportValidity();
        return false;
      }
      for (const node of nodes) {
        if (value !== (node.getData('hyperlink') || '')) mindMap.execCommand('SET_NODE_HYPERLINK', node, value);
      }
    }
  });
  bindQuickInsert('insert-summary', {
    apply: (field, nodes) => {
      const text = field.value.trim();
      if (!text || !canInsertSummary(nodes)) return false;
      mindMap.execCommand('ADD_GENERALIZATION', { text }, nodes);
    }
  });

  document.querySelectorAll('[data-font-step]').forEach(button => {
    button.addEventListener('click', () => {
      if (!selected) return;
      const size = Math.round(selected.getStyle('fontSize')) + Number(button.dataset.fontStep);
      editNode('SET_NODE_STYLES', { fontSize: Math.min(144, Math.max(8, size)) });
    });
  });
  $('bold-topic').addEventListener('click', () => {
    if (selected) editNode('SET_NODE_STYLES', { fontWeight: isBold(selected.getStyle('fontWeight')) ? 'normal' : 'bold' });
  });
  $('italic-topic').addEventListener('click', () => {
    if (selected) editNode('SET_NODE_STYLES', { fontStyle: selected.getStyle('fontStyle') === 'italic' ? 'normal' : 'italic' });
  });

  for (const [name, color] of swatches) {
    const button = document.createElement('button');
    button.className = 'swatch';
    button.type = 'button';
    button.dataset.color = color ?? '';
    button.title = t(color ? name : '跟随当前脑图主题');
    button.setAttribute('aria-label', t(name));
    if (color) button.style.setProperty('--swatch', color);
    const preview = document.createElement('span');
    preview.className = 'swatch-preview';
    preview.textContent = t('Aa 主题');
    preview.setAttribute('aria-hidden', 'true');
    button.append(preview, t(name));
    button.addEventListener('click', () => {
      if (color) {
        editNode('SET_NODE_STYLES', { fillColor: color, color: '#ffffff', lineColor: color, borderColor: color });
      } else {
        resetTopicColors(selected, nodeThemeColors);
      }
      $('node-theme-menu').hidePopover();
      $('node-theme-trigger').focus({ preventScroll: true });
    });
    $('palette').append(button);
  }

  $('add-child').addEventListener('click', () => {
    if (!selected) mindMap.renderer.root?.active();
    mindMap.execCommand('INSERT_CHILD_NODE');
  });
  $('add-sibling').addEventListener('click', () => mindMap.execCommand('INSERT_NODE'));
  $('edit-topic').addEventListener('click', event => {
    if (!selected || switching) return;
    event.stopPropagation();
    commitCanvasText();
    mindMap.renderer.textEdit.show(selected);
  });
  $('delete-node').addEventListener('click', () => mindMap.execCommand('REMOVE_NODE'));
  $('undo-command').addEventListener('click', () => { commitCanvasText(); mindMap.execCommand('BACK'); });
  $('redo-command').addEventListener('click', () => { commitCanvasText(); mindMap.execCommand('FORWARD'); });
  $('zoom-in').addEventListener('click', () => adjustZoomPercent(zoomButtonStep));
  $('zoom-out').addEventListener('click', () => adjustZoomPercent(-zoomButtonStep));
  $('reset-zoom').addEventListener('click', () => setZoomPercent(100));
  $('fit').addEventListener('click', () => fitCanvas());
  bindZoomSlider();
  $('status-zoom-value').addEventListener('change', event => {
    if (event.currentTarget.value !== 'current') setZoomPercent(Number(event.currentTarget.value));
  });
  document.querySelectorAll('[data-command]').forEach(button => {
    button.addEventListener('click', () => $(button.dataset.command).click());
  });
  $('ribbon-add-sheet').addEventListener('click', () => addSheet());
  $('shortcuts').addEventListener('click', () => $('help-dialog').showModal());

  document.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    const modifier = event.ctrlKey || event.metaKey;
    const isDialogOpen = !!document.querySelector('dialog[open]');
    const isAppControl = event.target instanceof Element && !!event.target.closest('input, select, textarea, button, dialog, .ribbon-popover');
    const isCanvasEditing = mindMap.renderer.textEdit.showTextEdit;
    if (key === 'escape' && mindMap.associativeLine.isCreatingLine) {
      event.preventDefault();
      event.stopPropagation();
      mindMap.associativeLine.cancelCreateLine();
    } else if (!isDialogOpen && modifier && key === 's') {
      event.preventDefault();
      event.stopPropagation();
      saveFile(event.shiftKey);
    } else if (isCanvasEditing && event.target.isContentEditable && !event.isComposing
        && ((!event.shiftKey && key === 'enter') || key === 'tab' || key === 'escape')) {
      event.preventDefault();
      event.stopPropagation();
      if (key === 'escape') event.target.textContent = mindMap.renderer.textEdit.currentNode?.getData('text') ?? '';
      commitCanvasText();
    } else if (isAppControl || isDialogOpen || event.isComposing) {
      event.stopPropagation();
    } else if (!isCanvasEditing && modifier && key === 'z' && event.shiftKey) {
      event.preventDefault();
      event.stopPropagation();
      mindMap.execCommand('FORWARD');
    }
  });
}

function keepRedoAfterSelection(command) {
  const record = Object.getPrototypeOf(command).addHistory;
  let scheduled = false;
  command.addHistory = () => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      const active = command.history[command.activeHistoryIndex];
      // Selection also schedules a history update in Simple Mind Map 0.9.0.
      // Compare to the current snapshot so it does not discard the redo steps.
      if (active && JSON.stringify(active) === JSON.stringify(command.getCopyData())) return;
      if (active) command.history.length = command.activeHistoryIndex + 1;
      record.call(command);
    });
  };
}

function bindCanvasSelectionCursor() {
  const sync = event => canvas.toggleAttribute('data-selection-modifier', event.ctrlKey || event.metaKey);
  window.addEventListener('keydown', sync, true);
  window.addEventListener('keyup', sync, true);
  window.addEventListener('blur', () => canvas.removeAttribute('data-selection-modifier'));
  canvas.addEventListener('pointermove', sync);
}

function bindLanguageSwitch() {
  const link = $('language-switch');
  const target = new URL(link.href);
  if (demoMode) target.searchParams.set('demo', '1');
  link.href = target.href;
  link.addEventListener('click', async event => {
    if (demoMode || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (switching || filePending) return;
    commitCanvasText();
    syncRoot();
    if (!await persist() && !confirm(t('草稿未能保存。仍要切换语言吗？'))) return;
    location.assign(link.href);
  });
}

function initEngine() {
  const sheet = currentSheet();
  mindMap = new MindMap({
    el: canvas,
    layout: layoutById.has(sheet.layout) ? sheet.layout : defaultLayout,
    data: sheet.root,
    iconList: extraMarkerGroups,
    themeConfig: diagramThemes[diagramThemeId(currentSheet().theme)].config,
    minZoomRatio: zoomLimits.min,
    maxZoomRatio: zoomLimits.max,
    customHandleMousewheel: zoomFromWheel,
    isEndNodeTextEditOnClickOuter: true,
    selectTextOnEnterEditText: true,
    enableAutoEnterTextEditWhenKeydown: false,
    enableDblclickBackToRootNode: false,
    panFromCanvasAndRoot: true,
    useLeftKeySelectionRightKeyDrag: true,
    selectTranslateStep: 0,
    defaultAssociativeLineText: t('关联'),
    defaultGeneralizationText: t('概要'),
    defaultInsertSecondLevelNodeText: t('新主题'),
    defaultInsertBelowSecondLevelNodeText: t('新主题')
  });
  keepRedoAfterSelection(mindMap.command);

  let initialRender = true;
  mindMap.on('node_tree_render_end', () => {
    if (!initialRender) return;
    initialRender = false;
    mindMap.renderer.root.active();
    fitCanvas();
  });
  mindMap.on('node_active', (node, active) => {
    selected = node ?? active[0];
    renderNodeControls();
    if (!switching) renderOutline();
  });
  let initialHistory = true;
  mindMap.on('data_change', data => {
    if (switching) return;
    const isInitialHistory = initialHistory;
    initialHistory = false;
    const active = currentSheet();
    if (JSON.stringify(active.root) === JSON.stringify(data)) return;
    active.root = structuredClone(data);
    if (!isInitialHistory) markEdited();
    renderOutline();
    renderNodeControls();
    persist();
  });
  mindMap.on('back_forward', (index, length) => {
    setCommandDisabled('undo-command', index <= 0);
    setCommandDisabled('redo-command', index >= length - 1);
  });
  mindMap.keyCommand.removeShortcut('Control+i');
  mindMap.keyCommand.addShortcut('Control+i', fitCanvas);
  mindMap.keyCommand.removeShortcut('Control+=');
  mindMap.keyCommand.addShortcut('Control+=', () => adjustZoomPercent(zoomButtonStep));
  mindMap.keyCommand.removeShortcut('Control+-');
  mindMap.keyCommand.addShortcut('Control+-', () => adjustZoomPercent(-zoomButtonStep));
  mindMap.on('scale', renderZoom);

  new ResizeObserver(() => {
    if (canvas.clientWidth > 0 && canvas.clientHeight > 0) {
      mindMap.resize();
    }
  }).observe(canvas);
}

async function start() {
  try {
    const restored = demoMode ? {} : await loadWorkspace();
    workspace = restored.document;
    originalArchive = restored.archive ?? null;
    activeFile = restored.file ?? null;
    preserveWarning = !!workspace;
  } catch {
    toast(t('浏览器草稿不可用，请保存 XMind 文件。'), true);
  }
  workspace ??= exampleDocument();
  if (demoMode) document.title = t('OwlOffice Mind · 在线演示');
  $('document-title').value = workspace.title;
  bindOutlineVisibility();
  bindRibbon();
  bindOutlineSearch();
  bindFontControls();
  bindCanvasSelectionCursor();
  initEngine();
  bindDiagramThemes();
  bindLayoutPicker();
  bindRibbonPopover($('node-style-trigger'), $('node-style-menu'), 568);
  bindRibbonPopover($('node-content-trigger'), $('node-content-menu'), 412);
  bindRibbonPopover($('node-theme-trigger'), $('node-theme-menu'), 318);
  bindFileActions();
  bindEditing();
  bindNodeClipboard();
  bindNoteEditor();
  bindTagEditor();
  bindMarkerEditor();
  bindNodeIconPicker();
  bindTopicColors();
  bindNodeStyles();
  bindNodeImage();
  bindAnnotations();
  bindFormulaPicker();
  bindNodeContextMenu();
  bindSheetContextMenu();
  bindLanguageSwitch();
  renderOutline();
  renderNodeControls();
  renderSheets();
  renderLayout();
  renderFileStatus();
  persist();
}

start().catch(error => {
  console.error(error);
  toast(t('编辑器未能启动，请刷新页面。'), true);
});
