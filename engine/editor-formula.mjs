import katex from 'katex';

export function renderFormula(source) {
  if (typeof source !== 'string' || !source.trim() || source.length > 1000) return '';
  try {
    return katex.renderToString(source, {
      output: 'mathml', displayMode: true, trust: false, maxExpand: 500, maxSize: 15
    });
  } catch {
    return '';
  }
}
