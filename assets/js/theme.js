// ============================================================
// AGENCY OS - THEME ENGINE
// ============================================================

const ThemeEngine = {
  init() {
    const saved = localStorage.getItem('agency_theme') || 'dark';
    this.apply(saved);
    this.bindToggle();
    this.applyAccentColor(localStorage.getItem('agency_accent') || '#6C5CE7');
  },

  apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('agency_theme', theme);
    AppState.theme = theme;
    this.updateIcons();
  },

  toggle() {
    const next = AppState.theme === 'dark' ? 'light' : 'dark';
    this.apply(next);
  },

  bindToggle() {
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) btn.addEventListener('click', () => this.toggle());
  },

  updateIcons() {
    const topbarIcon = document.getElementById('topbar-theme-icon');
    if (topbarIcon) {
      topbarIcon.innerHTML = AppState.theme === 'dark' ? Icons.sun : Icons.moon;
    }
  },

  applyAccentColor(color) {
    document.documentElement.style.setProperty('--primary', color);
    localStorage.setItem('agency_accent', color);
    // Generate lighter/darker variants
    const hsl = this.hexToHSL(color);
    if (hsl) {
      document.documentElement.style.setProperty('--primary-light', `hsl(${hsl.h}, ${hsl.s}%, ${Math.min(hsl.l + 20, 90)}%)`);
      document.documentElement.style.setProperty('--primary-dark', `hsl(${hsl.h}, ${hsl.s}%, ${Math.max(hsl.l - 10, 20)}%)`);
    }
  },

  hexToHSL(hex) {
    hex = hex.replace('#', '');
    const r = parseInt(hex.substr(0, 2), 16) / 255;
    const g = parseInt(hex.substr(2, 2), 16) / 255;
    const b = parseInt(hex.substr(4, 2), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;
    if (max === min) { h = s = 0; }
    else {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
        case g: h = ((b - r) / d + 2) / 6; break;
        case b: h = ((r - g) / d + 4) / 6; break;
      }
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
};
