// ============================================================
// AGENCY OS - CHARTS LIBRARY (Zero-dependency SVG/Canvas Charts)
// Animated, interactive, theme-aware charts
// ============================================================

const AgencyCharts = {

  // ---- COLOR PALETTE ----
  colors: {
    primary: '#6C5CE7',
    primaryLight: '#A29BFE',
    primaryDark: '#5A4BD1',
    accent: '#00CEC9',
    accentLight: '#55EFC4',
    success: '#00B894',
    warning: '#FDCB6E',
    danger: '#E17055',
    info: '#74B9FF',
    palette: ['#6C5CE7', '#00CEC9', '#00B894', '#FDCB6E', '#E17055', '#74B9FF', '#A29BFE', '#55EFC4', '#FF6B6B', '#48DBFB'],
  },

  _getThemeColors() {
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    return {
      bg: isDark ? '#1E1E36' : '#FFFFFF',
      text: isDark ? '#EAEAFF' : '#1A1A2E',
      textMuted: isDark ? '#6B6B8D' : '#9A9AB0',
      gridLine: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
      tooltipBg: isDark ? 'rgba(15,15,26,0.95)' : 'rgba(255,255,255,0.95)',
      tooltipBorder: isDark ? 'rgba(108,92,231,0.3)' : 'rgba(0,0,0,0.1)',
    };
  },

  // ============================================================
  // LINE CHART
  // ============================================================
  lineChart(containerId, config) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const { labels = [], datasets = [], height = 250, showGrid = true, showDots = true, smooth = true, showArea = true } = config;
    const theme = this._getThemeColors();

    const padding = { top: 20, right: 20, bottom: 40, left: 60 };
    const width = container.clientWidth || 500;
    const chartW = width - padding.left - padding.right;
    const chartH = height - padding.top - padding.bottom;

    // Calculate Y range
    let allValues = datasets.flatMap(ds => ds.data);
    let yMin = Math.min(0, ...allValues);
    let yMax = Math.max(...allValues) * 1.1 || 100;
    if (yMax === yMin) yMax = yMin + 100;

    const xStep = chartW / Math.max(labels.length - 1, 1);
    const yScale = (val) => chartH - ((val - yMin) / (yMax - yMin)) * chartH;

    // Build SVG
    let gridLines = '';
    if (showGrid) {
      const gridSteps = 5;
      for (let i = 0; i <= gridSteps; i++) {
        const y = padding.top + (chartH / gridSteps) * i;
        const val = yMax - ((yMax - yMin) / gridSteps) * i;
        gridLines += `<line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" stroke="${theme.gridLine}" stroke-width="1"/>`;
        gridLines += `<text x="${padding.left - 10}" y="${y + 4}" text-anchor="end" fill="${theme.textMuted}" font-size="11" font-family="Inter">${this._formatNum(val)}</text>`;
      }
    }

    // X labels
    let xLabels = '';
    labels.forEach((label, i) => {
      const x = padding.left + i * xStep;
      xLabels += `<text x="${x}" y="${height - 8}" text-anchor="middle" fill="${theme.textMuted}" font-size="11" font-family="Inter">${label}</text>`;
    });

    // Datasets
    let linesHtml = '';
    let dotsHtml = '';
    let areasHtml = '';
    let legendHtml = '';

    datasets.forEach((ds, dsIdx) => {
      const color = ds.color || this.colors.palette[dsIdx % this.colors.palette.length];
      const points = ds.data.map((val, i) => ({
        x: padding.left + i * xStep,
        y: padding.top + yScale(val),
        val
      }));

      // Path
      let pathD;
      if (smooth && points.length > 2) {
        pathD = this._smoothPath(points);
      } else {
        pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
      }

      // Area fill
      if (showArea) {
        const baseY = padding.top + chartH;
        const areaD = `${pathD} L${points[points.length-1].x},${baseY} L${points[0].x},${baseY} Z`;
        const gradId = `grad-${containerId}-${dsIdx}`;
        areasHtml += `
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${color}" stop-opacity="0.3"/>
              <stop offset="100%" stop-color="${color}" stop-opacity="0.02"/>
            </linearGradient>
          </defs>
          <path d="${areaD}" fill="url(#${gradId})" class="chart-area" style="animation: chartFadeIn 0.8s ease-out forwards; opacity:0"/>
        `;
      }

      // Line
      linesHtml += `<path d="${pathD}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="chart-line" style="stroke-dasharray: 2000; stroke-dashoffset: 2000; animation: chartDrawLine 1.2s ease-out ${dsIdx * 0.2}s forwards"/>`;

      // Dots
      if (showDots) {
        points.forEach((p, i) => {
          dotsHtml += `
            <circle cx="${p.x}" cy="${p.y}" r="4" fill="${color}" stroke="${theme.bg}" stroke-width="2" class="chart-dot" style="opacity:0; animation: chartDotAppear 0.3s ease-out ${0.8 + i * 0.05}s forwards" data-tooltip="${labels[i]}: ${this._formatNum(p.val)}"/>
            <circle cx="${p.x}" cy="${p.y}" r="16" fill="transparent" class="chart-dot-hover" onmouseenter="AgencyCharts._showTooltip(event, '${labels[i]}', '${this._formatNum(p.val)}', '${color}')" onmouseleave="AgencyCharts._hideTooltip()"/>
          `;
        });
      }

      // Legend
      legendHtml += `<div style="display:flex;align-items:center;gap:6px"><div style="width:12px;height:3px;border-radius:2px;background:${color}"></div><span style="font-size:11px;color:${theme.textMuted}">${ds.label || `Series ${dsIdx+1}`}</span></div>`;
    });

    container.innerHTML = `
      <div style="position:relative">
        <svg width="100%" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet">
          ${gridLines}
          ${xLabels}
          ${areasHtml}
          ${linesHtml}
          ${dotsHtml}
        </svg>
        <div id="chart-tooltip" style="display:none;position:absolute;pointer-events:none;padding:8px 12px;border-radius:8px;background:${theme.tooltipBg};border:1px solid ${theme.tooltipBorder};box-shadow:0 4px 12px rgba(0,0,0,0.2);font-size:12px;z-index:100;backdrop-filter:blur(8px)"></div>
        ${datasets.length > 1 ? `<div style="display:flex;gap:16px;justify-content:center;margin-top:8px">${legendHtml}</div>` : ''}
      </div>
      <style>
        @keyframes chartDrawLine { to { stroke-dashoffset: 0; } }
        @keyframes chartFadeIn { to { opacity: 1; } }
        @keyframes chartDotAppear { to { opacity: 1; } }
        .chart-dot-hover:hover + .chart-dot, .chart-dot:hover { r: 6; filter: drop-shadow(0 0 6px currentColor); }
      </style>
    `;
  },

  // ============================================================
  // BAR CHART
  // ============================================================
  barChart(containerId, config) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const { labels = [], datasets = [], height = 250, showGrid = true, horizontal = false, stacked = false } = config;
    const theme = this._getThemeColors();

    const padding = { top: 20, right: 20, bottom: 40, left: 60 };
    const width = container.clientWidth || 500;
    const chartW = width - padding.left - padding.right;
    const chartH = height - padding.top - padding.bottom;

    const allValues = datasets.flatMap(ds => ds.data);
    let yMax = Math.max(...allValues) * 1.15 || 100;
    const barGroupWidth = chartW / labels.length;
    const barWidth = Math.min(barGroupWidth * 0.6 / datasets.length, 40);
    const barGap = (barGroupWidth - barWidth * datasets.length) / 2;

    // Grid
    let gridLines = '';
    if (showGrid) {
      const gridSteps = 5;
      for (let i = 0; i <= gridSteps; i++) {
        const y = padding.top + (chartH / gridSteps) * i;
        const val = yMax - (yMax / gridSteps) * i;
        gridLines += `<line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" stroke="${theme.gridLine}" stroke-width="1"/>`;
        gridLines += `<text x="${padding.left - 10}" y="${y + 4}" text-anchor="end" fill="${theme.textMuted}" font-size="11" font-family="Inter">${this._formatNum(val)}</text>`;
      }
    }

    // X labels
    let xLabels = '';
    labels.forEach((label, i) => {
      const x = padding.left + barGroupWidth * i + barGroupWidth / 2;
      xLabels += `<text x="${x}" y="${height - 8}" text-anchor="middle" fill="${theme.textMuted}" font-size="11" font-family="Inter">${label}</text>`;
    });

    // Bars
    let barsHtml = '';
    let legendHtml = '';
    datasets.forEach((ds, dsIdx) => {
      const color = ds.color || this.colors.palette[dsIdx % this.colors.palette.length];
      ds.data.forEach((val, i) => {
        const barH = (val / yMax) * chartH;
        const x = padding.left + barGroupWidth * i + barGap + barWidth * dsIdx;
        const y = padding.top + chartH - barH;
        const gradId = `bar-grad-${containerId}-${dsIdx}-${i}`;

        barsHtml += `
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${color}" stop-opacity="1"/>
              <stop offset="100%" stop-color="${color}" stop-opacity="0.6"/>
            </linearGradient>
          </defs>
          <rect x="${x}" y="${padding.top + chartH}" width="${barWidth}" height="0" rx="4" ry="4" fill="url(#${gradId})" class="chart-bar"
            style="animation: chartBarGrow 0.6s ease-out ${i * 0.08}s forwards"
            data-target-y="${y}" data-target-h="${barH}"
            onmouseenter="AgencyCharts._showTooltip(event, '${labels[i]}', '${this._formatNum(val)}', '${color}')"
            onmouseleave="AgencyCharts._hideTooltip()">
            <animate attributeName="y" from="${padding.top + chartH}" to="${y}" dur="0.6s" begin="${i * 0.08}s" fill="freeze"/>
            <animate attributeName="height" from="0" to="${barH}" dur="0.6s" begin="${i * 0.08}s" fill="freeze"/>
          </rect>
        `;
      });
      legendHtml += `<div style="display:flex;align-items:center;gap:6px"><div style="width:10px;height:10px;border-radius:3px;background:${color}"></div><span style="font-size:11px;color:${theme.textMuted}">${ds.label || `Series ${dsIdx+1}`}</span></div>`;
    });

    container.innerHTML = `
      <div style="position:relative">
        <svg width="100%" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet">
          ${gridLines}
          ${xLabels}
          ${barsHtml}
        </svg>
        <div id="chart-tooltip" style="display:none;position:absolute;pointer-events:none;padding:8px 12px;border-radius:8px;background:${theme.tooltipBg};border:1px solid ${theme.tooltipBorder};box-shadow:0 4px 12px rgba(0,0,0,0.2);font-size:12px;z-index:100;backdrop-filter:blur(8px)"></div>
        ${datasets.length > 1 ? `<div style="display:flex;gap:16px;justify-content:center;margin-top:8px">${legendHtml}</div>` : ''}
      </div>
    `;
  },

  // ============================================================
  // DONUT CHART
  // ============================================================
  donutChart(containerId, config) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const { data = [], size = 200, thickness = 35, centerLabel = '', centerValue = '' } = config;
    const theme = this._getThemeColors();

    const total = data.reduce((s, d) => s + d.value, 0) || 1;
    const cx = size / 2, cy = size / 2;
    const radius = (size - thickness) / 2;
    const circumference = 2 * Math.PI * radius;

    let segments = '';
    let legendHtml = '';
    let currentOffset = circumference * 0.25; // Start at top

    data.forEach((item, i) => {
      const color = item.color || this.colors.palette[i % this.colors.palette.length];
      const pct = item.value / total;
      const dash = circumference * pct;
      const gap = circumference - dash;

      segments += `
        <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${color}" stroke-width="${thickness}"
          stroke-dasharray="0 ${circumference}" stroke-dashoffset="-${currentOffset}" stroke-linecap="round"
          style="transition: stroke-dasharray 0.8s ease-out ${i * 0.15}s; filter: drop-shadow(0 2px 4px ${color}40);"
          class="donut-segment" data-dash="${dash}" data-gap="${gap}"/>
      `;

      legendHtml += `
        <div style="display:flex;align-items:center;gap:8px;padding:4px 0">
          <div style="width:10px;height:10px;border-radius:3px;background:${color};flex-shrink:0"></div>
          <span style="font-size:12px;color:${theme.text};flex:1">${item.label}</span>
          <span style="font-size:12px;font-weight:600;color:${theme.textMuted}">${Math.round(pct * 100)}%</span>
        </div>
      `;

      currentOffset += dash;
    });

    container.innerHTML = `
      <div style="display:flex;align-items:center;gap:24px;flex-wrap:wrap;justify-content:center">
        <div style="position:relative;width:${size}px;height:${size}px">
          <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
            <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${theme.gridLine}" stroke-width="${thickness - 2}"/>
            ${segments}
          </svg>
          <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none">
            <div style="font-size:${size/8}px;font-weight:800;color:${theme.text}">${centerValue}</div>
            <div style="font-size:${size/16}px;color:${theme.textMuted}">${centerLabel}</div>
          </div>
        </div>
        <div style="min-width:120px">${legendHtml}</div>
      </div>
    `;

    // Animate segments after render
    requestAnimationFrame(() => {
      container.querySelectorAll('.donut-segment').forEach(seg => {
        const dash = seg.dataset.dash;
        const gap = seg.dataset.gap;
        seg.style.strokeDasharray = `${dash} ${gap}`;
      });
    });
  },

  // ============================================================
  // SPARKLINE (Mini inline chart)
  // ============================================================
  sparkline(containerId, data = [], config = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const { width = 120, height = 36, color = this.colors.primary, showArea = true } = config;
    if (data.length < 2) { container.innerHTML = ''; return; }

    const min = Math.min(...data);
    const max = Math.max(...data) || 1;
    const range = max - min || 1;
    const step = width / (data.length - 1);

    const points = data.map((v, i) => ({
      x: i * step,
      y: height - ((v - min) / range) * (height - 4) - 2
    }));

    const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaD = `${pathD} L${width},${height} L0,${height} Z`;

    const lastPt = points[points.length - 1];
    const trend = data[data.length - 1] >= data[data.length - 2] ? 'up' : 'down';
    const dotColor = trend === 'up' ? this.colors.success : this.colors.danger;

    container.innerHTML = `
      <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
        ${showArea ? `
          <defs>
            <linearGradient id="spark-grad-${containerId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${color}" stop-opacity="0.25"/>
              <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <path d="${areaD}" fill="url(#spark-grad-${containerId})"/>
        ` : ''}
        <path d="${pathD}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="stroke-dasharray:500;stroke-dashoffset:500;animation:sparkDraw 1s ease-out forwards"/>
        <circle cx="${lastPt.x}" cy="${lastPt.y}" r="3" fill="${dotColor}" style="opacity:0;animation:sparkDot 0.3s ease-out 0.8s forwards"/>
      </svg>
      <style>
        @keyframes sparkDraw { to { stroke-dashoffset: 0; } }
        @keyframes sparkDot { to { opacity: 1; } }
      </style>
    `;
  },

  // ============================================================
  // HEATMAP
  // ============================================================
  heatmap(containerId, config) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const { data = [], cols = 7, color = this.colors.primary, labels = [] } = config;
    const theme = this._getThemeColors();

    const maxVal = Math.max(...data, 1);

    let html = '<div style="display:grid;grid-template-columns:repeat(' + cols + ', 1fr);gap:4px">';
    data.forEach((val, i) => {
      const intensity = val / maxVal;
      let bg = theme.gridLine;
      let opacity = 1;
      if (intensity > 0.75) { bg = color; opacity = 1; }
      else if (intensity > 0.5) { bg = color; opacity = 0.7; }
      else if (intensity > 0.25) { bg = color; opacity = 0.4; }
      else if (intensity > 0) { bg = color; opacity = 0.15; }

      html += `<div style="aspect-ratio:1;background:${bg};opacity:${opacity};border-radius:4px;transition:transform 0.15s,opacity 0.15s;cursor:pointer" title="${labels[i] || ''}: ${val}" onmouseenter="this.style.transform='scale(1.2)'" onmouseleave="this.style.transform='scale(1)'"></div>`;
    });
    html += '</div>';

    // Legend
    html += `
      <div style="display:flex;justify-content:flex-end;gap:4px;margin-top:8px;align-items:center">
        <span style="font-size:10px;color:${theme.textMuted}">Less</span>
        <div style="width:12px;height:12px;background:${theme.gridLine};border-radius:2px"></div>
        <div style="width:12px;height:12px;background:${color};opacity:0.2;border-radius:2px"></div>
        <div style="width:12px;height:12px;background:${color};opacity:0.5;border-radius:2px"></div>
        <div style="width:12px;height:12px;background:${color};opacity:0.8;border-radius:2px"></div>
        <div style="width:12px;height:12px;background:${color};border-radius:2px"></div>
        <span style="font-size:10px;color:${theme.textMuted}">More</span>
      </div>
    `;

    container.innerHTML = html;
  },

  // ============================================================
  // PROGRESS RING
  // ============================================================
  progressRing(containerId, value, config = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const { size = 80, thickness = 8, color = this.colors.primary, label = '' } = config;
    const theme = this._getThemeColors();
    const radius = (size - thickness) / 2;
    const circumference = 2 * Math.PI * radius;
    const pct = Math.min(Math.max(value, 0), 100);
    const dash = (pct / 100) * circumference;

    container.innerHTML = `
      <div style="position:relative;width:${size}px;height:${size}px">
        <svg width="${size}" height="${size}" style="transform:rotate(-90deg)">
          <circle cx="${size/2}" cy="${size/2}" r="${radius}" fill="none" stroke="${theme.gridLine}" stroke-width="${thickness}"/>
          <circle cx="${size/2}" cy="${size/2}" r="${radius}" fill="none" stroke="${color}" stroke-width="${thickness}" stroke-linecap="round"
            stroke-dasharray="0 ${circumference}" class="progress-ring-circle"
            style="transition: stroke-dasharray 1s ease-out; filter: drop-shadow(0 0 4px ${color}60);"/>
        </svg>
        <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center">
          <span style="font-size:${size/5}px;font-weight:700;color:${theme.text}">${pct}%</span>
          ${label ? `<span style="font-size:${size/10}px;color:${theme.textMuted}">${label}</span>` : ''}
        </div>
      </div>
    `;

    requestAnimationFrame(() => {
      const circle = container.querySelector('.progress-ring-circle');
      if (circle) circle.style.strokeDasharray = `${dash} ${circumference - dash}`;
    });
  },

  // ============================================================
  // HELPERS
  // ============================================================
  _smoothPath(points) {
    if (points.length < 2) return '';
    let d = `M${points[0].x},${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(points.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
    }
    return d;
  },

  _formatNum(val) {
    if (val >= 1000000) return (val / 1000000).toFixed(1) + 'M';
    if (val >= 1000) return (val / 1000).toFixed(1) + 'K';
    return Math.round(val).toLocaleString();
  },

  _showTooltip(event, label, value, color) {
    const svg = event.target.closest('div[style*="position:relative"]');
    if (!svg) return;
    const tooltip = svg.querySelector('#chart-tooltip');
    if (!tooltip) return;

    const rect = svg.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    tooltip.style.display = 'block';
    tooltip.style.left = (x + 12) + 'px';
    tooltip.style.top = (y - 30) + 'px';
    tooltip.innerHTML = `
      <div style="display:flex;align-items:center;gap:6px">
        <div style="width:8px;height:8px;border-radius:50%;background:${color}"></div>
        <span style="font-weight:600">${value}</span>
      </div>
      <div style="font-size:10px;color:inherit;opacity:0.7;margin-top:2px">${label}</div>
    `;
  },

  _hideTooltip() {
    document.querySelectorAll('#chart-tooltip').forEach(t => t.style.display = 'none');
  },

  // Utility: generate last N month labels
  getMonthLabels(n = 6) {
    const labels = [];
    const now = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setMonth(d.getMonth() - i);
      labels.push(d.toLocaleString('default', { month: 'short' }));
    }
    return labels;
  },

  // Utility: generate last N day labels
  getDayLabels(n = 7) {
    const labels = [];
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const now = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      labels.push(days[d.getDay()]);
    }
    return labels;
  }
};
