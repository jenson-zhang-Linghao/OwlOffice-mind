import MindMap from './index.js';
import Drag from './src/plugins/Drag.js';
import KeyboardNavigation from './src/plugins/KeyboardNavigation.js';
import Select from './src/plugins/Select.js';
import TouchEvent from './src/plugins/TouchEvent.js';
import AssociativeLine from './src/plugins/AssociativeLine.js';

MindMap.usePlugin(Drag)
  .usePlugin(KeyboardNavigation)
  .usePlugin(Select)
  .usePlugin(TouchEvent)
  .usePlugin(AssociativeLine);

export default MindMap;
export { extraMarkerGroups, markerGroups, markersById, xmindMarkerByIcon } from './editor-markers.mjs';
export { renderFormula } from './editor-formula.mjs';
export { getSelectedSiblingRanges } from './src/utils/index.js';
