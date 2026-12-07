export const fontFamily = '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
export const defaultDiagramTheme = 'classic';

const classic = {
  backgroundColor: 'transparent',
  lineColor: '#8caa9b',
  lineWidth: 2,
  lineStyle: 'curve',
  paddingX: 15,
  paddingY: 7,
  root: { fillColor: '#214e40', color: '#fff', fontFamily, fontSize: 19, fontWeight: 'bold', borderRadius: 11, paddingX: 22, paddingY: 11 },
  second: { fillColor: '#e6f1eb', color: '#275245', fontFamily, fontSize: 15, fontWeight: 'bold', borderWidth: 0, borderRadius: 8, marginX: 62, marginY: 30 },
  node: { fillColor: '#ffffff', color: '#354943', fontFamily, fontSize: 13, borderColor: '#dce8e0', borderWidth: 1, borderRadius: 7, marginX: 43, marginY: 10 }
};

const baseThemes = {
  classic: { label: '松绿经典', group: 'classic', canvas: '#f6f9f7', dots: '#c6d6ce', selection: '#489477', config: classic },
  dark: {
    label: '靛蓝深夜', group: 'dark', canvas: '#171f2d', dots: '#344258', selection: '#87b7f5',
    config: {
      ...classic,
      lineColor: '#739ac9',
      root: { ...classic.root, fillColor: '#596fdf', color: '#ffffff' },
      second: { ...classic.second, fillColor: '#34446c', color: '#f0f5ff', borderColor: '#6279b1' },
      node: { ...classic.node, fillColor: '#232e43', color: '#e0eaff', borderColor: '#465977' }
    }
  },
  plain: {
    label: '石墨朴素', group: 'plain', canvas: '#ffffff', dots: 'transparent', selection: '#596774',
    config: {
      ...classic,
      lineColor: '#81858a',
      lineWidth: 1,
      root: { ...classic.root, fillColor: '#303337', color: '#ffffff', borderRadius: 4 },
      second: { ...classic.second, fillColor: '#f0f1f2', color: '#292c30', borderColor: '#c8cacf', borderWidth: 1, borderRadius: 4 },
      node: { ...classic.node, color: '#36393c', borderColor: '#d5d6d9', borderRadius: 4 }
    }
  }
};

export const diagramThemeGroups = [
  { id: 'classic', label: '经典' },
  { id: 'dark', label: '深色' },
  { id: 'plain', label: '朴素' }
];

const classicThemes = {
  ocean: { label: '海岸蓝', accent: '#235c91', tint: '#dceef8', ink: '#184e72', canvas: '#f3f8fc' },
  wisteria: { label: '紫藤', accent: '#69469a', tint: '#eee4f9', ink: '#553779', canvas: '#faf7fc' },
  amber: { label: '琥珀', accent: '#884d17', tint: '#ffebc9', ink: '#6c411a', canvas: '#fffbf2' },
  coral: { label: '珊瑚红', accent: '#a04443', tint: '#fbe4e1', ink: '#783c3a', canvas: '#fdf7f6' },
  lagoon: { label: '湖水青', accent: '#176b70', tint: '#d5eeea', ink: '#155758', canvas: '#f4faf8' },
  rose: { label: '玫瑰粉', accent: '#9b436c', tint: '#f9e3ee', ink: '#71354f', canvas: '#fdf6fa' },
  ultramarine: { label: '钴蓝', accent: '#3549a4', tint: '#e2e8ff', ink: '#2a3a7d', canvas: '#f7f8ff' }
};

const darkThemes = {
  midnight: {
    label: '午夜蓝', canvas: '#0d1929', dots: '#273b54', accent: '#1e5f9c', line: '#6eb3e6',
    branch: '#1e3854', node: '#14273d', ink: '#e5f3ff'
  },
  forest: {
    label: '夜森林', canvas: '#101e1a', dots: '#2c4338', accent: '#266e58', line: '#77b9a0',
    branch: '#254137', node: '#192f28', ink: '#e6faf0'
  },
  nebula: {
    label: '紫色星云', canvas: '#1d152a', dots: '#39294e', accent: '#7645a1', line: '#c29ae7',
    branch: '#433054', node: '#30233f', ink: '#f4e9ff'
  },
  darkAmber: {
    label: '黑金', canvas: '#201a14', dots: '#483927', accent: '#825722', line: '#d2a467',
    branch: '#493823', node: '#33281c', ink: '#fff0d8'
  },
  slate: {
    label: '深灰蓝', canvas: '#1b2228', dots: '#35414a', accent: '#526778', line: '#9bb6c6',
    branch: '#35444e', node: '#28343c', ink: '#eef6fa'
  }
};

const plainThemes = {
  paperBlue: { label: '素雅蓝', accent: '#345675', tint: '#eaf0f6', ink: '#2d465b', canvas: '#fcfdff' },
  paperGreen: { label: '素雅绿', accent: '#41634f', tint: '#edf2ed', ink: '#344d3e', canvas: '#fcfdfa' },
  paperSand: { label: '暖白', accent: '#6a5945', tint: '#f4ede2', ink: '#554531', canvas: '#fdfbf7' },
  paperLavender: { label: '浅灰紫', accent: '#675975', tint: '#f1edf4', ink: '#52465e', canvas: '#fdfbfe' },
  paperRed: { label: '淡朱', accent: '#80564f', tint: '#f7ede9', ink: '#654440', canvas: '#fffcfa' }
};

function lightTheme(group, { label, accent, tint, ink, canvas }) {
  const base = baseThemes[group];
  return {
    ...base, label, canvas, selection: accent,
    dots: group === 'plain' ? 'transparent' : tint,
    config: {
      ...base.config, lineColor: accent,
      root: { ...base.config.root, fillColor: accent },
      second: { ...base.config.second, fillColor: tint, color: ink, borderColor: accent },
      node: { ...base.config.node, color: ink, borderColor: tint }
    }
  };
}

function darkTheme({ label, canvas, dots, accent, line, branch, node, ink }) {
  const base = baseThemes.dark;
  return {
    ...base, label, canvas, dots, selection: line,
    config: {
      ...base.config, lineColor: line,
      root: { ...base.config.root, fillColor: accent },
      second: { ...base.config.second, fillColor: branch, color: ink, borderColor: line },
      node: { ...base.config.node, fillColor: node, color: ink, borderColor: branch }
    }
  };
}

export const diagramThemes = {
  classic: baseThemes.classic,
  ...Object.fromEntries(Object.entries(classicThemes).map(([id, theme]) => [id, lightTheme('classic', theme)])),
  dark: baseThemes.dark,
  ...Object.fromEntries(Object.entries(darkThemes).map(([id, theme]) => [id, darkTheme(theme)])),
  plain: baseThemes.plain,
  ...Object.fromEntries(Object.entries(plainThemes).map(([id, theme]) => [id, lightTheme('plain', theme)]))
};

export function diagramThemeId(value) {
  return typeof value === 'string' && Object.hasOwn(diagramThemes, value) ? value : defaultDiagramTheme;
}
