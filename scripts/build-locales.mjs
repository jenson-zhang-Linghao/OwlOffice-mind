import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { translate } from '../dist/i18n.mjs';

const dist = new URL('../dist/', import.meta.url);
const baseUrl = 'https://jenson-zhang-linghao.github.io/OwlOffice-mind/';
const screenshots = 'https://raw.githubusercontent.com/jenson-zhang-Linghao/OwlOffice-mind/main/docs/screenshots/';
const pages = [
  {
    locale: 'zh-CN',
    ogLocale: 'zh_CN',
    path: '',
    description: '开源在线脑图编辑器。支持打开、编辑和保存 XMind 文件，提供多画布、主题样式、时间轴和批量节点编辑。',
    title: 'OwlOffice Mind · 脑图编辑器 · 在线编辑 XMind 文件',
    image: 'editor.png'
  },
  {
    locale: 'en',
    ogLocale: 'en_US',
    path: 'en/',
    description: 'An open-source online mind map editor for XMind files. Open, edit, and save .xmind workbooks with multiple sheets, themes, timelines, and batch editing.',
    title: 'OwlOffice Mind · Mind Map Editor · Edit XMind Files Online',
    image: 'editor-en.png'
  }
];
const alternates = [...pages, { locale: 'x-default', path: '' }];
const searchBlock = /  <!-- BEGIN SEARCH METADATA -->[\s\S]*?  <!-- END SEARCH METADATA -->/;
const han = /\p{Script=Han}/u;
const escapeHtml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function searchMetadata(page) {
  const url = baseUrl + page.path;
  return [
    '  <!-- BEGIN SEARCH METADATA -->',
    `  <title>${escapeHtml(page.title)}</title>`,
    `  <meta name="description" content="${escapeHtml(page.description)}">`,
    `  <link rel="canonical" href="${url}">`,
    ...alternates.map(({ locale, path }) =>
      `  <link rel="alternate" hreflang="${locale}" href="${baseUrl + path}">`
    ),
    '  <meta property="og:type" content="website">',
    '  <meta property="og:site_name" content="OwlOffice Mind">',
    `  <meta property="og:title" content="${escapeHtml(page.title)}">`,
    `  <meta property="og:description" content="${escapeHtml(page.description)}">`,
    `  <meta property="og:url" content="${url}">`,
    `  <meta property="og:locale" content="${page.ogLocale}">`,
    ...pages.filter(other => other !== page).map(other =>
      `  <meta property="og:locale:alternate" content="${other.ogLocale}">`
    ),
    `  <meta property="og:image" content="${screenshots + page.image}">`,
    '  <meta name="twitter:card" content="summary_large_image">',
    '  <!-- END SEARCH METADATA -->'
  ].join('\n');
}

const untranslated = new Set();
function englishText(raw) {
  const label = raw.trim();
  if (!han.test(label)) return raw;
  const result = translate(label, {}, 'en');
  if (result === label) untranslated.add(label);
  return raw.replace(label, () => escapeHtml(result));
}

function englishMarkup(source) {
  return source.replace(searchBlock, '')
    .replace('<html lang="zh-CN">', '<html lang="en">')
    .replace(/\b(aria-label|title|placeholder|value)="([^"]*)"/gu, (_, attr, value) =>
      `${attr}="${englishText(value)}"`
    )
    .replace(/>([^<>]+)</gu, (_, value) => `>${englishText(value)}<`)
    .replace(/\b(src|href)="\.\/(?!en\/)/g, '$1="../')
    .replace(
      /<a id="language-switch"[^>]*>English<\/a>/,
      '<a id="language-switch" class="language-switch" href="../" hreflang="zh-CN" lang="zh-CN" title="切换到中文">中文</a>'
    );
}

const index = new URL('index.html', dist);
const chineseSource = await readFile(index, 'utf8');
if (!searchBlock.test(chineseSource)) throw new Error('Search metadata block is missing from dist/index.html.');
const chinese = chineseSource.replace(searchBlock, searchMetadata(pages[0]));
const english = englishMarkup(chineseSource).replace('</head>', `${searchMetadata(pages[1])}\n</head>`);
if (untranslated.size) throw new Error(`Missing English HTML strings:\n${[...untranslated].join('\n')}`);

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ...pages.flatMap(({ path }) => [
    '  <url>',
    `    <loc>${baseUrl + path}</loc>`,
    ...alternates.map(page => `    <xhtml:link rel="alternate" hreflang="${page.locale}" href="${baseUrl + page.path}" />`),
    '  </url>'
  ]),
  '</urlset>',
  ''
].join('\n');

await mkdir(new URL('en/', dist), { recursive: true });
await Promise.all([
  writeFile(index, chinese),
  writeFile(new URL('en/index.html', dist), english),
  writeFile(new URL('sitemap.xml', dist), sitemap)
]);
