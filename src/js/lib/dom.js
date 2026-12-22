const SVG_NS = 'http://www.w3.org/2000/svg';

// Create a DOM element safely using textContent and explicit attributes.
export const h = (tag, props = null, ...children) => {
  const el = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value == null || value === false) continue;
      if (key === 'className') {
        el.className = String(value);
      } else if (key === 'text') {
        el.textContent = String(value);
      } else if (key === 'dataset' && typeof value === 'object') {
        for (const [dataKey, dataVal] of Object.entries(value)) {
          if (dataVal != null) el.dataset[dataKey] = String(dataVal);
        }
      } else if (key === 'style' && typeof value === 'object') {
        for (const [cssKey, cssVal] of Object.entries(value)) {
          if (cssVal != null) el.style.setProperty(cssKey, String(cssVal));
        }
      } else if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (value === true) {
        el.setAttribute(key, '');
      } else if (key === 'value' && ('value' in el)) {
        el.value = String(value);
      } else if (key === 'checked' && ('checked' in el)) {
        el.checked = Boolean(value);
      } else {
        el.setAttribute(key, String(value));
      }
    }
  }

  for (const child of children) {
    appendChildSafe(el, child);
  }
  return el;
};

const appendChildSafe = (parent, child) => {
  if (child == null || child === false || child === true) return;
  if (Array.isArray(child)) {
    for (const item of child) {
      appendChildSafe(parent, item);
    }
    return;
  }
  if (child instanceof Node) {
    parent.appendChild(child);
    return;
  }
  parent.appendChild(document.createTextNode(String(child)));
};

export const svgIcon = (paths, { size = 20, label = '' } = {}) => {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  if (label) {
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
  } else {
    svg.setAttribute('aria-hidden', 'true');
  }

  for (const d of paths) {
    const pathEl = document.createElementNS(SVG_NS, 'path');
    pathEl.setAttribute('d', d);
    svg.appendChild(pathEl);
  }
  return svg;
};
