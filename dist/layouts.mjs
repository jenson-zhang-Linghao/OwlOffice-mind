export const layoutGroups = [
  { label: '逻辑结构图', layouts: [
    {
      id: 'logicalStructure', label: '向右展开', structure: 'org.xmind.ui.logic.right',
      nodes: [[42, 44], [151, 18], [151, 44], [151, 70]],
      edges: [[0, 1], [0, 2], [0, 3]]
    },
    {
      id: 'logicalStructureLeft', label: '向左展开', structure: 'org.xmind.ui.logic.left',
      nodes: [[158, 44], [49, 18], [49, 44], [49, 70]],
      edges: [[0, 1], [0, 2], [0, 3]]
    }
  ] },
  { label: '思维导图', layouts: [
    {
      id: 'mindMap', label: '双向脑图', structure: 'org.xmind.ui.map.unbalanced',
      nodes: [[100, 44], [38, 23], [38, 65], [162, 23], [162, 65]],
      edges: [[0, 1], [0, 2], [0, 3], [0, 4]]
    }
  ] },
  { label: '组织结构图', layouts: [
    {
      id: 'organizationStructure', label: '自上而下', structure: 'org.xmind.ui.org-chart.down',
      nodes: [[100, 14], [56, 45], [144, 45], [32, 74, 26], [78, 74, 26], [122, 74, 26], [168, 74, 26]],
      edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]], vertical: true
    }
  ] },
  { label: '目录组织图', layouts: [
    {
      id: 'catalogOrganization', label: '分层目录', structure: 'org.xmind.ui.org-chart.down', variant: true,
      nodes: [[100, 14], [42, 44], [100, 44], [158, 44], [130, 65, 26], [130, 82, 26]],
      edges: [[0, 1], [0, 2], [0, 3], [2, 4, 'directory'], [2, 5, 'directory']], vertical: true
    }
  ] },
  { label: '时间轴', layouts: [
    {
      id: 'timeline', label: '横向时间轴', structure: 'org.xmind.ui.timeline.horizontal', variant: true,
      nodes: [[29, 25], [80, 25], [126, 25], [172, 25], [88, 53, 22], [88, 72, 22], [134, 53, 22], [134, 72, 22], [180, 53, 22], [180, 72, 22]],
      edges: [[0, 1], [1, 2], [2, 3], [1, 4, 'directory'], [1, 5, 'directory'], [2, 6, 'directory'], [2, 7, 'directory'], [3, 8, 'directory'], [3, 9, 'directory']]
    },
    {
      id: 'timeline2', label: '交替时间轴', structure: 'org.xmind.ui.timeline.horizontal',
      nodes: [[29, 44], [80, 44], [126, 44], [172, 44], [88, 65, 22], [88, 82, 22], [134, 7, 22], [134, 23, 22], [180, 65, 22], [180, 82, 22]],
      edges: [[0, 1], [1, 2], [2, 3], [1, 4, 'directory'], [1, 5, 'directory'], [2, 6, 'directory'], [2, 7, 'directory'], [3, 8, 'directory'], [3, 9, 'directory']]
    },
    {
      id: 'verticalTimeline', label: '竖向时间轴', structure: 'org.xmind.ui.timeline.vertical',
      nodes: [[100, 13], [100, 38], [100, 60], [100, 82], [153, 32, 26], [153, 48, 26], [47, 54, 26], [47, 70, 26], [153, 74, 26]],
      edges: [[0, 1], [1, 2], [2, 3], [1, 4], [1, 5], [2, 6], [2, 7], [3, 8]]
    }
  ] }
];

export const defaultLayout = 'mindMap';
export const layoutById = new Map(layoutGroups.flatMap(group => group.layouts.map(layout => [layout.id, layout])));
const nativeLayouts = new Map(
  [...layoutById.values()].filter(layout => !layout.variant).map(layout => [layout.structure, layout.id])
);
nativeLayouts.set('org.xmind.ui.org-chart', 'organizationStructure');
nativeLayouts.set('org.xmind.ui.timeline', 'timeline2');

export function layoutForXmind(structure, variant) {
  const layout = layoutById.get(variant);
  if (layout?.variant && layout.structure === structure) return layout.id;
  return nativeLayouts.get(structure) ?? defaultLayout;
}
