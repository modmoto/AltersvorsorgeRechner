const NS = 'http://www.w3.org/2000/svg';

function element(name, attributes = {}, parent) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent?.append(node);
  return node;
}

function niceStep(max) {
  const raw = max / 5 || 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].find((m) => m * power >= raw) * power;
}

export function lineChart(container, { series, formatY, formatAxis, label }) {
  container.replaceChildren();
  const legend = document.createElement('ul');
  legend.className = 'legend';
  for (const line of series) {
    const item = document.createElement('li');
    const key = document.createElement('i');
    key.style.borderTop = `3px ${line.dashed ? 'dashed' : 'solid'} ${line.color}`;
    item.append(key, line.name);
    legend.append(item);
  }
  const plot = document.createElement('div');
  plot.className = 'plot';
  const tooltip = document.createElement('div');
  tooltip.className = 'tooltip';
  tooltip.hidden = true;
  container.append(legend, plot);

  const width = Math.max(280, plot.clientWidth);
  const height = width < 500 ? 260 : 320;
  const pad = { left: 52, right: 12, top: 12, bottom: 36 };
  const points = series.flatMap((line) => line.points);
  const minX = Math.min(...points.map((p) => p.x));
  const maxX = Math.max(...points.map((p) => p.x));
  const step = niceStep(Math.max(...points.map((p) => p.y)));
  const maxY = Math.ceil(Math.max(...points.map((p) => p.y)) / step) * step || step;
  const x = (v) => pad.left + (v - minX) / (maxX - minX) * (width - pad.left - pad.right);
  const y = (v) => height - pad.bottom - v / maxY * (height - pad.top - pad.bottom);

  const svg = element('svg', { width, height, role: 'img', 'aria-label': label }, plot);
  for (let v = 0; v <= maxY + step / 2; v += step) {
    element('line', { x1: pad.left, x2: width - pad.right, y1: y(v), y2: y(v), class: v ? 'grid' : 'axis' }, svg);
    element('text', { x: pad.left - 6, y: y(v) + 4, 'text-anchor': 'end' }, svg).textContent = formatAxis(v);
  }
  for (let v = Math.ceil(minX / 5) * 5; v <= maxX; v += 5) {
    element('text', { x: x(v), y: height - 20, 'text-anchor': 'middle' }, svg).textContent = v;
  }
  element('text', { x: (pad.left + width) / 2, y: height - 4, 'text-anchor': 'middle' }, svg).textContent = 'Alter';
  for (const line of series) {
    element('path', {
      d: line.points.map((p, i) => `${i ? 'L' : 'M'}${x(p.x)},${y(p.y)}`).join(''),
      fill: 'none',
      stroke: line.color,
      'stroke-width': 2,
      'stroke-dasharray': line.dashed ? '6 4' : 'none',
    }, svg);
  }

  const cursor = element('line', { y1: pad.top, y2: height - pad.bottom, class: 'cursor', visibility: 'hidden' }, svg);
  plot.append(tooltip);
  const show = (event) => {
    const offset = event.clientX - svg.getBoundingClientRect().left;
    const raw = minX + (offset - pad.left) / (width - pad.left - pad.right) * (maxX - minX);
    const age = Math.round(Math.min(maxX, Math.max(minX, raw)));
    cursor.setAttribute('x1', x(age));
    cursor.setAttribute('x2', x(age));
    cursor.setAttribute('visibility', 'visible');
    const title = document.createElement('b');
    title.textContent = `Mit ${age} Jahren`;
    tooltip.replaceChildren(title);
    for (const line of series) {
      const point = line.points.find((p) => p.x === age);
      if (!point) continue;
      const row = document.createElement('div');
      const key = document.createElement('i');
      key.style.background = line.color;
      row.append(key, `${line.name}: ${formatY(point.y)}`);
      tooltip.append(row);
    }
    tooltip.hidden = false;
    const left = x(age) + 12;
    tooltip.style.left = `${left + tooltip.offsetWidth > width ? Math.max(0, x(age) - 12 - tooltip.offsetWidth) : left}px`;
  };
  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', () => {
    tooltip.hidden = true;
    cursor.setAttribute('visibility', 'hidden');
  });
}
