import { translate as t } from './i18n.mjs?v=bilingual-1';
// Simple Mind Map's XMind adapter defines the JSON/XML containers and topic mapping.
// Retain the original modern archive so editing a topic need not rebuild its other fields.
import { markersById, xmindMarkerByIcon } from './engine/mind-map.mjs?v=canvas-gestures-1';
import { diagramThemeId, diagramThemes } from './themes.mjs?v=theme-defaults-1';
import { defaultLayout, layoutById, layoutForXmind } from './layouts.mjs';
import { frameSpan } from './annotations.mjs';

const MAX_ARCHIVE = 25 * 1024 * 1024;
const MAX_EXPANDED = 100 * 1024 * 1024;
const MAX_TOPICS = 6000;
const ARCHIVE_MIME = 'application/vnd.xmind.workbook';
const imageTypes = { jpg: 'jpeg', jpeg: 'jpeg', png: 'png', gif: 'gif', webp: 'webp' };
const fontProperties = { fontSize: 'fo:font-size', fontWeight: 'fo:font-weight', fontStyle: 'fo:font-style', fontFamily: 'fo:font-family' };
const colorProperties = { fillColor: 'svg:fill', color: 'fo:color', borderColor: 'border-line-color', lineColor: 'line-color' };
const iconByXmindMarker = new Map(Array.from(xmindMarkerByIcon, ([icon, marker]) => [marker, icon]));
const ICONS_PROVIDER = 'org.zhitu.topic-markers';
const NODE_STYLE_PROVIDER = 'org.zhitu.node-style';
const DIAGRAM_THEME_PROVIDER = 'org.zhitu.diagram-theme';
const LAYOUT_VARIANT_PROVIDER = 'org.zhitu.layout-variant';
const FORMULA_PROVIDER = 'org.zhitu.topic-formula';
const nativeStyleProperties = {
  textAlign: 'fo:text-align', textDecoration: 'fo:text-decoration',
  borderWidth: 'border-line-width', lineWidth: 'line-width'
};
const customStyleFields = {
  borderRadius: value => boundedLength(value, 80),
  paddingX: value => boundedLength(value, 80),
  paddingY: value => boundedLength(value, 60),
  borderDasharray: readDash,
  lineDasharray: readDash,
  gradient: value => typeof value === 'boolean' ? value : undefined,
  gradientColor: value => plainColor(value),
  lineArrow: value => choice(value, ['none', 'start', 'end', 'both']),
  imagePosition: value => choice(value, ['top', 'bottom', 'left', 'right']),
  tagPosition: value => choice(value, ['right', 'bottom']),
  shape: value => choice(value, [
    'rectangle', 'roundedRectangle', 'diamond', 'parallelogram', 'octagonalRectangle',
    'outerTriangularRectangle', 'innerTriangularRectangle', 'ellipse', 'circle'
  ])
};

export function newId() {
  return crypto.randomUUID();
}

const text = value => typeof value === 'string' ? value : '';
const plainColor = value => /^#[a-f\d]{6}$/i.test(text(value)) ? value : undefined;
const asList = value => Array.isArray(value) ? value : [];
const topicList = topic => asList(topic.children?.attached);

function readFont(properties = {}) {
  const font = {};
  const match = /^(\d+(?:\.\d+)?)(px|pt)?$/i.exec(String(properties['fo:font-size'] ?? '').trim());
  if (match) {
    const size = Number(match[1]) * (match[2]?.toLowerCase() === 'pt' ? 4 / 3 : 1);
    if (size > 0 && size <= 144) font.fontSize = size;
  }
  const weight = String(properties['fo:font-weight'] ?? '').toLowerCase();
  if (/^(normal|bold|[1-9]00)$/.test(weight)) font.fontWeight = weight;
  const style = text(properties['fo:font-style']).toLowerCase();
  if (style === 'normal' || style === 'italic') font.fontStyle = style;
  const family = text(properties['fo:font-family']).trim();
  if (/^[\p{L}\p{N} ,.'"_-]{1,120}$/u.test(family)) font.fontFamily = family;
  return font;
}

function readTopicColors(properties) {
  const colors = {};
  for (const [field, key] of Object.entries(colorProperties)) {
    const color = plainColor(properties[key]);
    if (color) colors[field] = color;
  }
  return colors;
}

function choice(value, options) {
  return options.includes(value) ? value : undefined;
}

function boundedLength(value, max) {
  return typeof value === 'number' && value >= 0 && value <= max ? value : undefined;
}

function readDash(value) {
  return choice(value, ['none', '6,4', '2,3', '8,3,2,3']);
}

function readWidth(value) {
  const units = /^(\d+(?:\.\d+)?)(px|pt)?$/i.exec(String(value ?? '').trim());
  return units ? boundedLength(Number(units[1]) * (units[2]?.toLowerCase() === 'pt' ? 4 / 3 : 1), 24) : undefined;
}

function nativeNodeStyle(properties) {
  const style = {
    textAlign: choice(text(properties['fo:text-align']).trim(), ['left', 'center', 'right']),
    textDecoration: choice(text(properties['fo:text-decoration']).trim(), ['none', 'underline', 'line-through']),
    borderWidth: readWidth(properties['border-line-width']),
    lineWidth: readWidth(properties['line-width'])
  };
  if (properties['border-line-width'] === undefined && plainColor(properties['border-line-color'])) style.borderWidth = 1;
  return Object.fromEntries(Object.entries(style).filter(([, value]) => value !== undefined));
}

function customNodeStyle(data) {
  const style = {};
  if (!object(data)) return style;
  for (const [field, parse] of Object.entries(customStyleFields)) {
    const value = parse(data[field]);
    if (value !== undefined) style[field] = value;
  }
  return style;
}

function readCustomNodeStyle(topic) {
  const extension = asList(topic.extensions).find(item => item?.provider === NODE_STYLE_PROVIDER);
  if (typeof extension?.content !== 'string') return {};
  try {
    return customNodeStyle(JSON.parse(extension.content));
  } catch {
    return {};
  }
}

function writeCustomNodeStyle(topic, data) {
  const style = customNodeStyle(data);
  const extensions = asList(topic.extensions).filter(item => item?.provider !== NODE_STYLE_PROVIDER);
  if (Object.keys(style).length) extensions.push({ provider: NODE_STYLE_PROVIDER, content: JSON.stringify(style) });
  if (extensions.length) topic.extensions = extensions;
  else delete topic.extensions;
}

function readTopicIcons(topic) {
  const icons = new Set(asList(topic.markers).map(marker => iconByXmindMarker.get(marker?.markerId)).filter(Boolean));
  const custom = asList(topic.extensions).find(item => item?.provider === ICONS_PROVIDER);
  if (typeof custom?.content === 'string') {
    try {
      for (const id of asList(JSON.parse(custom.content))) {
        if (markersById.has(id)) icons.add(id);
      }
    } catch {
      // Ignore malformed marker metadata without dropping unrelated extensions.
    }
  }
  return [...icons];
}

function writeTopicIcons(topic, icons) {
  if (!Array.isArray(icons)) return;
  const nativeIds = new Set(icons.map(id => xmindMarkerByIcon.get(id)).filter(Boolean));
  const markers = asList(topic.markers).filter(marker => !iconByXmindMarker.has(marker?.markerId) || nativeIds.has(marker.markerId));
  const existingIds = new Set(markers.map(marker => marker?.markerId));
  for (const markerId of nativeIds) {
    if (!existingIds.has(markerId)) markers.push({ markerId });
  }
  if (markers.length) topic.markers = markers;
  else delete topic.markers;

  const custom = icons.filter(id => markersById.has(id) && !xmindMarkerByIcon.has(id));
  const extensions = asList(topic.extensions).filter(item => item?.provider !== ICONS_PROVIDER);
  if (custom.length) extensions.push({ provider: ICONS_PROVIDER, content: JSON.stringify(custom) });
  if (extensions.length) topic.extensions = extensions;
  else delete topic.extensions;
}

export function webLink(value) {
  if (!/^https?:\/\//i.test(text(value))) return '';
  try {
    return new URL(value).href ? value : '';
  } catch {
    return '';
  }
}

function object(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

async function readZip(input) {
  const size = input.byteLength ?? input.size;
  if (size > MAX_ARCHIVE) throw new Error(t('文件超过 25 MB，无法打开。'));
  let zip;
  try {
    zip = await globalThis.JSZip.loadAsync(input);
  } catch {
    throw new Error(t('文件不是有效的 XMind 压缩包。'));
  }

  const files = Object.values(zip.files);
  // JSZip exposes the central-directory sizes on loaded entries before decompression.
  const expanded = files.reduce((size, file) => size + (file._data?.uncompressedSize ?? 0), 0);
  if (files.length > 5000 || expanded > MAX_EXPANDED) {
    throw new Error(t('文件解压后过大，无法打开。'));
  }
  return zip;
}

async function readJson(zip, name, fallback) {
  const entry = zip.file(name);
  if (!entry) return fallback;
  try {
    return JSON.parse(await entry.async('string'));
  } catch {
    if (fallback !== undefined) return fallback;
    throw new Error(t('XMind 文件内容已损坏。'));
  }
}

function htmlText(value) {
  if (!value) return '';
  // Template content stays inert and is never attached to the document.
  const template = document.createElement('template');
  template.innerHTML = value;
  template.content.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  return template.content.textContent;
}

function topicNote(topic) {
  return text(topic.notes?.plain?.content) || htmlText(text(topic.notes?.realHTML?.content));
}

function readZipImage(topic, zip, data, tasks, imageCache) {
  const source = text(topic.image?.src).replace(/^xap:/, '').replace(/^\/+/, '');
  const ext = source.split('.').pop()?.toLowerCase();
  if (!Object.hasOwn(imageTypes, ext)) return;

  const entry = zip.file(source);
  if (!entry || entry._data?.uncompressedSize > 3 * 1024 * 1024) return;
  if (!imageCache.has(source)) {
    imageCache.set(source, entry.async('base64').catch(() => null));
  }
  tasks.push(imageCache.get(source).then(encoded => {
    if (!encoded) return;
    const width = Number(topic.image.width);
    const height = Number(topic.image.height);
    data.image = 'data:image/' + imageTypes[ext] + ';base64,' + encoded;
    data.imageSize = Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0
      ? { width, height }
      : { width: 100, height: 100 };
  }));
}

function readSummaries(topic) {
  const children = topicList(topic);
  const subjects = new Map(asList(topic.children?.summary).filter(object).map(item => [item.id, item]));
  return asList(topic.summaries).flatMap(record => {
    const subject = subjects.get(record?.topicId);
    const interval = /^\(\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(text(record?.range));
    if (!subject || !interval || typeof subject.id !== 'string' || !subject.id) return [];
    const start = Number(interval[1]);
    const end = Number(interval[2]);
    return start <= end && end < children.length ? [{ record, subject, start, end }] : [];
  });
}

function readBoundaries(topic) {
  const count = topicList(topic).length;
  return asList(topic.boundaries).flatMap(record => {
    const match = /^\(\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(text(record?.range));
    if (!match || !text(record.id)) return [];
    const start = Number(match[1]);
    const end = Number(match[2]);
    return start <= end && end < count ? [{ record, start, end }] : [];
  });
}

function readTopicInsertions(topic, data, zip, tasks, imageCache) {
  const note = topicNote(topic);
  const link = webLink(topic.href);
  const tags = asList(topic.labels).filter(item => typeof item === 'string');
  const icons = readTopicIcons(topic);
  if (note) data.note = note;
  if (link) data.hyperlink = link;
  if (tags.length) data.tag = tags;
  if (icons.length) data.icon = icons;
  const formula = asList(topic.extensions).find(item => item?.provider === FORMULA_PROVIDER)?.content;
  if (typeof formula === 'string' && formula.length <= 1000 && formula.trim()) data.formula = formula;
  readZipImage(topic, zip, data, tasks, imageCache);
}

function readSheetTopics(sheet, zip, tasks, imageCache, count) {
  function readTopic(topic, depth) {
    if (++count.total > MAX_TOPICS || depth > 100) throw new Error(t('主题数量或嵌套层数超过可编辑范围。'));
    if (!object(topic)) throw new Error(t('XMind 文件含有无效的主题。'));
    const uid = newId();
    const properties = topic.style?.properties ?? {};
    const data = {
      uid,
      xmindId: text(topic.id) || uid,
      xmindSourceUid: uid,
      text: text(topic.title),
      expand: topic.folded !== true,
      ...readFont(properties),
      ...readTopicColors(properties),
      ...nativeNodeStyle(properties),
      ...readCustomNodeStyle(topic),
    };
    readTopicInsertions(topic, data, zip, tasks, imageCache);
    const children = topicList(topic).map(child => readTopic(child, depth + 1));
    const boundaries = readBoundaries(topic);
    if (boundaries.length) {
      data.frames = boundaries.map(({ record, start, end }) => ({
        id: record.id,
        targets: children.slice(start, end + 1).map(child => child.data.uid)
      }));
    }
    for (const { subject, start, end } of readSummaries(topic)) {
      const single = start === end;
      const target = single ? children[start].data : data;
      const summary = {
        text: text(subject.title),
        expand: true,
        range: single ? null : [start, end],
        xmindSummaryTopicId: subject.id
      };
      readTopicInsertions(subject, summary, zip, tasks, imageCache);
      (target.generalization ??= []).push(summary);
    }
    return { data, children };
  }
  const root = readTopic(sheet.rootTopic, 0);
  const nodes = new Map();
  visitEditorNodes(root, node => nodes.set(node.data.xmindId, node.data));
  for (const item of asList(sheet.relationships)) {
    const from = nodes.get(item?.end1Id);
    const to = nodes.get(item?.end2Id);
    if (!from || !to || from === to) continue;
    const targets = from.associativeLineTargets ??= [];
    if (targets.includes(to.uid)) continue;
    targets.push(to.uid);
    if (text(item.title)) (from.associativeLineText ??= {})[to.uid] = item.title;
  }
  return root;
}

function visitEditorNodes(node, visit) {
  visit(node);
  node.children.forEach(child => visitEditorNodes(child, visit));
}

const elements = (element, name) => Array.from(element.children).filter(child => child.localName === name);
const first = (element, name) => elements(element, name)[0];
const xlink = (element, name) => element.getAttributeNS('http://www.w3.org/1999/xlink', name)
  || element.getAttribute('xlink:' + name);

function parseLegacy(xmlSource) {
  if (/<!DOCTYPE/i.test(xmlSource)) throw new Error(t('此 XMind 8 文件包含不支持的 XML 声明。'));
  const xml = new DOMParser().parseFromString(xmlSource, 'application/xml');
  if (xml.documentElement.localName !== 'xmap-content') throw new Error(t('XMind 8 文件内容已损坏。'));

  function topic(element, depth) {
    if (depth > 100) throw new Error(t('主题嵌套层数超过可编辑范围。'));
    const groups = first(element, 'children');
    const subtopics = groups ? elements(groups, 'topics') : [];
    const attached = subtopics.filter(group => group.getAttribute('type') === 'attached');
    const summary = subtopics.filter(group => group.getAttribute('type') === 'summary')
      .flatMap(group => elements(group, 'topic').map(subject => ({
        id: subject.getAttribute('id'),
        title: first(subject, 'title')?.textContent ?? ''
      })));
    const summaries = first(element, 'summaries');
    const labels = first(element, 'labels');
    const notes = first(element, 'notes');
    const image = first(element, 'img');
    const markerRefs = first(element, 'marker-refs');
    return {
      id: element.getAttribute('id') || newId(),
      title: first(element, 'title')?.textContent ?? '',
      href: xlink(element, 'href') || undefined,
      labels: labels ? elements(labels, 'label').map(label => label.textContent) : undefined,
      notes: notes ? { plain: { content: first(notes, 'plain')?.textContent ?? notes.textContent } } : undefined,
      markers: markerRefs ? elements(markerRefs, 'marker-ref').map(item => ({ markerId: item.getAttribute('marker-id') })) : undefined,
      image: image ? { src: xlink(image, 'href'), width: image.getAttribute('width'), height: image.getAttribute('height') } : undefined,
      structureClass: element.getAttribute('structure-class') || undefined,
      summaries: summaries ? elements(summaries, 'summary').map(record => ({
        id: record.getAttribute('id'),
        range: record.getAttribute('range'),
        topicId: record.getAttribute('topic-id')
      })) : undefined,
      children: {
        attached: attached.flatMap(group => elements(group, 'topic').map(child => topic(child, depth + 1))),
        summary
      }
    };
  }

  return elements(xml.documentElement, 'sheet').flatMap(sheet => {
    const root = first(sheet, 'topic');
    if (!root) return [];
    return [{
      id: sheet.getAttribute('id') || newId(),
      title: first(sheet, 'title')?.textContent ?? '',
      rootTopic: topic(root, 0)
    }];
  });
}

export async function importXmind(input, filename) {
  if ((input.size ?? input.byteLength) > MAX_ARCHIVE) throw new Error(t('文件超过 25 MB，无法打开。'));
  const archive = input instanceof ArrayBuffer ? input : await input.arrayBuffer();
  const zip = await readZip(archive);
  const legacy = !zip.file('content.json');
  const xml = zip.file('content.xml') ?? zip.file('/content.xml');
  if (legacy && !xml) throw new Error(t('文件缺少 XMind 主题数据。'));

  const source = legacy ? parseLegacy(await xml.async('string')) : await readJson(zip, 'content.json');
  if (!Array.isArray(source) || !source.length || source.length > 60) {
    throw new Error(t('文件没有可用的画布，或画布数量过多。'));
  }

  const tasks = [];
  const imageCache = new Map();
  const count = { total: 0 };
  const metadata = legacy ? {} : await readJson(zip, 'metadata.json', {});
  const sheets = source.map((sheet, index) => {
    if (!object(sheet) || !object(sheet.rootTopic)) throw new Error(t('文件中存在缺少中心主题的画布。'));
    const storedTheme = asList(sheet.extensions).find(item => item?.provider === DIAGRAM_THEME_PROVIDER);
    const variant = asList(sheet.rootTopic.extensions).find(item => item?.provider === LAYOUT_VARIANT_PROVIDER);
    return {
      id: newId(),
      xmindId: text(sheet.id) || newId(),
      title: text(sheet.title) || t('画布 {count}', { count: index + 1 }),
      layout: layoutForXmind(sheet.rootTopic.structureClass, variant?.content),
      layoutChanged: false,
      theme: storedTheme ? diagramThemeId(storedTheme.content) : undefined,
      root: readSheetTopics(sheet, zip, tasks, imageCache, count)
    };
  });

  await Promise.all(tasks);
  const active = sheets.find(sheet => sheet.xmindId === metadata?.activeSheetId) ?? sheets[0];
  const title = (filename || '').replace(/\.xmind$/i, '').trim() || active.title;
  return { document: { title, sheets, activeSheetId: active.id, source: legacy ? 'legacy' : 'modern' }, archive };
}

function indexTopics(topic, index = new Map()) {
  if (!object(topic)) return index;
  if (typeof topic.id === 'string') index.set(topic.id, topic);
  topicList(topic).forEach(child => indexTopics(child, index));
  return index;
}

function mergeChildren(topic, attached) {
  const previous = topicList(topic);
  const children = { ...topic.children };
  if (attached.length || Array.isArray(children.attached)) children.attached = attached;
  if (Object.keys(children).length) topic.children = children;
  const positions = new Map(attached.map((child, index) => [child.id, index]));
  const removedSummaries = new Set();
  if (Array.isArray(topic.summaries)) {
    topic.summaries = topic.summaries.flatMap(summary => {
      const interval = /^\(\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(text(summary?.range));
      if (!interval) return [summary];
      const start = Number(interval[1]);
      const end = Number(interval[2]);
      const surviving = previous.slice(start, end + 1).map(child => positions.get(child.id)).filter(Number.isInteger);
      if (!surviving.length) {
        removedSummaries.add(summary.topicId);
        return [];
      }
      return [{ ...summary, range: '(' + Math.min(...surviving) + ',' + Math.max(...surviving) + ')' }];
    });
    if (Array.isArray(children.summary) && removedSummaries.size) {
      children.summary = children.summary.filter(item => !removedSummaries.has(item.id));
    }
  }
}

function generalizations(data) {
  const value = data.generalization;
  return Array.isArray(value) ? value.filter(object) : object(value) ? [value] : [];
}

function mergeSummaries(topic, node, originalSummaries, resources, usedIds) {
  const original = new Map(originalSummaries.map(summary => [summary.subject.id, summary]));
  const remapped = new Map(asList(topic.summaries).filter(object).map(record => [record.topicId, record]));
  const records = asList(topic.summaries).filter(record => !original.has(record?.topicId));
  const subjects = asList(topic.children?.summary).filter(subject => !original.has(subject?.id));
  const added = [];
  for (const item of generalizations(node.data)) {
    const [start, end] = asList(item.range);
    if (Number.isInteger(start) && Number.isInteger(end) && start >= 0 && start <= end && end < node.children.length) {
      added.push({ item, start, end });
    }
  }
  node.children.forEach((child, index) => {
    for (const item of generalizations(child.data)) {
      if (!asList(item.range).length) added.push({ item, start: index, end: index });
    }
  });
  if (!added.length && !original.size) return;

  for (const { item, start, end } of added) {
    const old = original.get(item.xmindSummaryTopicId);
    const reuse = old && !usedIds.has(old.subject.id);
    const id = reuse ? old.subject.id : newId();
    const title = text(item.text);
    const range = reuse && old.start === start && old.end === end
      ? remapped.get(id)?.range ?? '(' + start + ',' + end + ')'
      : '(' + start + ',' + end + ')';
    usedIds.add(id);
    const subject = { ...(reuse ? old.subject : {}), id, title };
    if (!reuse || title !== old.subject.title) subject.attributedTitle = [{ text: title }];
    writeTopicInsertions(subject, item, resources);
    subjects.push(subject);
    records.push({ ...(reuse ? old.record : {}), id: reuse && old.record.id ? old.record.id : newId(), range, topicId: id });
  }
  if (records.length) topic.summaries = records;
  else delete topic.summaries;
  if (subjects.length) (topic.children ??= {}).summary = subjects;
  else if (topic.children) delete topic.children.summary;
}

function writeTopicInsertions(topic, data, resources) {
  if (data.note !== undefined && text(data.note) !== topicNote(topic)) {
    if (data.note) topic.notes = { plain: { content: data.note } };
    else delete topic.notes;
  }
  if (data.hyperlink !== undefined && text(data.hyperlink) !== webLink(topic.href)) {
    if (data.hyperlink) topic.href = data.hyperlink;
    else delete topic.href;
  }
  if (Array.isArray(data.tag)) {
    if (data.tag.length) topic.labels = data.tag;
    else delete topic.labels;
  }
  writeTopicIcons(topic, data.icon);
  if (data.formula !== undefined) {
    const extensions = asList(topic.extensions).filter(item => item?.provider !== FORMULA_PROVIDER);
    if (data.formula) extensions.push({ provider: FORMULA_PROVIDER, content: data.formula });
    if (extensions.length) topic.extensions = extensions;
    else delete topic.extensions;
  }
  if (data._imageChanged && !data.image) delete topic.image;
  if (data.image && (!topic.image || data._imageChanged)) {
    let path = resources.imagePaths.get(data.image);
    if (!path) {
      const image = /^data:image\/(png|jpeg|gif|webp);base64,(.+)$/.exec(data.image);
      if (!image) return;
      path = 'resources/' + newId() + '.' + image[1];
      resources.imagePaths.set(data.image, path);
      resources.files.set(path, image[2]);
    }
    topic.image = { src: 'xap:' + path, width: data.imageSize.width, height: data.imageSize.height };
  }
}

function mergeTopic(node, originalTopics, rootStructure, resources, usedIds, topicIds) {
  const data = node.data;
  const originalId = data.xmindSourceUid === data.uid ? data.xmindId : undefined;
  const id = originalId && !usedIds.has(originalId) ? originalId : data.uid;
  usedIds.add(id);
  topicIds.set(data.uid, id);
  const original = originalTopics.get(id);
  const topic = { ...original, id, title: text(data.text) };
  const originalTitle = text(original?.title);
  if (topic.title !== originalTitle) delete topic.attributedTitle;
  if (rootStructure) {
    topic.class = 'topic';
    topic.structureClass = rootStructure;
  }
  writeTopicInsertions(topic, data, resources);
  writeCustomNodeStyle(topic, data);
  if (data.expand === false) topic.folded = true;
  else if (topic.folded === true) delete topic.folded;

  const properties = topic.style?.properties ?? {};
  const updatedStyle = { ...properties };
  const resets = new Set(asList(data.resetXmindColors));
  for (const [field, key] of Object.entries(colorProperties)) {
    const color = plainColor(data[field]);
    if (color) updatedStyle[key] = color;
    else if (resets.has(field)) delete updatedStyle[key];
  }
  const originalStyle = nativeNodeStyle(properties);
  for (const [field, key] of Object.entries(nativeStyleProperties)) {
    if (data[field] !== undefined && (data[field] !== originalStyle[field] || properties[key] === undefined)) {
      updatedStyle[key] = String(data[field]);
    } else if (field === 'borderWidth' && data[field] === undefined && resets.has('borderColor')) {
      delete updatedStyle[key];
    }
  }
  const originalFont = readFont(properties);
  for (const [field, key] of Object.entries(fontProperties)) {
    if (data[field] !== undefined && data[field] !== originalFont[field]) updatedStyle[key] = data[field];
  }
  if (JSON.stringify(updatedStyle) !== JSON.stringify(properties)) {
    topic.style = {
      ...topic.style,
      properties: updatedStyle
    };
  }

  const attached = node.children.map(child => mergeTopic(child, originalTopics, undefined, resources, usedIds, topicIds));
  const originalSummaries = readSummaries(topic);
  const boundaries = new Map(readBoundaries(topic).map(({ record }) => [record.id, record]));
  mergeChildren(topic, attached);
  mergeSummaries(topic, node, originalSummaries, resources, usedIds);
  if (boundaries.size || Array.isArray(data.frames)) {
    const childIds = node.children.map(child => child.data.uid);
    const preserved = asList(topic.boundaries).filter(record => !boundaries.has(record?.id));
    const frames = asList(data.frames).flatMap(frame => {
      const span = frameSpan(frame, childIds);
      return span ? [{
        class: 'boundary', ...boundaries.get(frame.id), id: frame.id,
        range: '(' + span[0] + ',' + span[1] + ')'
      }] : [];
    });
    if (preserved.length || frames.length) topic.boundaries = [...preserved, ...frames];
    else delete topic.boundaries;
  }
  return topic;
}

function mergeRelationships(previous, root, topicIds, originalTopics, currentTopics) {
  const original = new Map();
  const relationships = [];
  const key = (from, to) => JSON.stringify([from, to]);
  const removed = id => originalTopics.has(id) && !currentTopics.has(id);
  for (const item of asList(previous)) {
    if (!object(item)) continue;
    const { end1Id, end2Id } = item;
    if (removed(end1Id) || removed(end2Id)) continue;
    if (end1Id !== end2Id && originalTopics.has(end1Id) && originalTopics.has(end2Id)) {
      const pair = key(end1Id, end2Id);
      if (!original.has(pair)) original.set(pair, item);
    } else {
      relationships.push(item);
    }
  }
  visitEditorNodes(root, ({ data }) => {
    const end1Id = topicIds.get(data.uid);
    for (const uid of new Set(asList(data.associativeLineTargets))) {
      const end2Id = topicIds.get(uid);
      if (!end2Id || end1Id === end2Id) continue;
      const old = original.get(key(end1Id, end2Id));
      const item = { class: 'relationship', ...old, id: old?.id || newId(), end1Id, end2Id };
      const title = text(data.associativeLineText?.[uid]);
      if (title) item.title = title;
      else delete item.title;
      relationships.push(item);
    }
  });
  return relationships;
}

function writeDiagramTheme(sheet, themeId) {
  const id = diagramThemeId(themeId);
  const { label, canvas, config } = diagramThemes[id];
  sheet.extensions = asList(sheet.extensions).filter(item => item?.provider !== DIAGRAM_THEME_PROVIDER);
  sheet.extensions.push({ provider: DIAGRAM_THEME_PROVIDER, content: id });

  const theme = { id: newId(), ...sheet.theme, title: label };
  function updateStyle(key, type, properties) {
    theme[key] = {
      styleId: newId(), ...theme[key], type,
      properties: { ...theme[key]?.properties, ...properties }
    };
  }
  updateStyle('map', 'map', { 'svg:fill': canvas });
  for (const [key, style] of [['centralTopic', config.root], ['mainTopic', config.second], ['subTopic', config.node]]) {
    updateStyle(key, 'topic', {
      'svg:fill': style.fillColor,
      'fo:color': style.color.replace(/^#fff$/, '#ffffff'),
      'fo:font-size': `${style.fontSize * 0.75}pt`,
      'fo:font-weight': style.fontWeight ?? 'normal',
      'border-line-width': String(style.borderWidth ?? 0),
      'border-line-color': style.borderColor ?? style.fillColor,
      'line-width': String(config.lineWidth),
      'line-color': config.lineColor
    });
  }
  sheet.theme = theme;
}

export async function exportXmind(document, archive) {
  const modern = document.source === 'modern' && archive;
  const zip = modern ? await readZip(archive) : new globalThis.JSZip();
  const original = modern ? await readJson(zip, 'content.json') : [];
  const metadata = modern ? await readJson(zip, 'metadata.json', {}) : {};
  const manifest = modern ? await readJson(zip, 'manifest.json', {}) : {};
  const resources = { files: new Map(), imagePaths: new Map() };
  const sheets = document.sheets.map(sheet => {
    const base = original.find(item => item.id === sheet.xmindId) || {};
    const originalTopics = indexTopics(base.rootTopic);
    const layout = layoutById.get(sheet.layout) ?? layoutById.get(defaultLayout);
    const rootStructure = (!sheet.layoutChanged && base.rootTopic?.structureClass) || layout.structure;
    const topicIds = new Map();
    const rootTopic = mergeTopic(sheet.root, originalTopics, rootStructure, resources, new Set(), topicIds);
    if (sheet.layoutChanged || layout.variant) {
      const extensions = asList(rootTopic.extensions).filter(item => item?.provider !== LAYOUT_VARIANT_PROVIDER);
      if (layout.variant) extensions.push({ provider: LAYOUT_VARIANT_PROVIDER, content: layout.id });
      if (extensions.length) rootTopic.extensions = extensions;
      else delete rootTopic.extensions;
    }
    const currentTopics = indexTopics(rootTopic);
    const result = {
      class: 'sheet', extensions: [], topicPositioning: 'fixed', topicOverlapping: 'overlap', coreVersion: '2.100.0',
      ...base, id: sheet.xmindId || sheet.id, title: sheet.title, rootTopic
    };
    if (sheet.theme) writeDiagramTheme(result, sheet.theme);
    const relationships = mergeRelationships(base.relationships, sheet.root, topicIds, originalTopics, currentTopics);
    if (relationships.length || Array.isArray(base.relationships)) result.relationships = relationships;
    return result;
  });
  const activeIndex = document.sheets.findIndex(sheet => sheet.id === document.activeSheetId);
  zip.file('content.json', JSON.stringify(sheets));
  zip.file('metadata.json', JSON.stringify({
    dataStructureVersion: '2', layoutEngineVersion: '3', creator: { name: t('脑图编辑器') },
    ...metadata, activeSheetId: sheets[Math.max(0, activeIndex)].id
  }));
  const entries = { ...manifest?.['file-entries'], 'content.json': {}, 'metadata.json': {} };
  for (const [path, base64] of resources.files) {
    zip.file(path, base64, { base64: true });
    entries[path] = {};
  }
  zip.file('manifest.json', JSON.stringify({ ...manifest, 'file-entries': entries }));
  return zip.generateAsync({ type: 'blob', mimeType: ARCHIVE_MIME, compression: 'DEFLATE' });
}
