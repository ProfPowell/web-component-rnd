/**
 * <color-palette> Web Component
 * A color swatch component for demonstrating themes and color combinations
 *
 * @example
 * <color-palette colors="#ff6b6b,#4ecdc4,#45b7d1" names="Coral,Teal,Sky"></color-palette>
 * <color-palette colors="#1a1a2e,#16213e,#0f3460,#e94560" show-values></color-palette>
 */

class ColorPalette extends HTMLElement {
  static get observedAttributes() {
    return ['colors', 'names', 'show-values', 'show-names', 'orientation', 'size', 'mode'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._colors = [];
    this._names = [];
    this._copiedTimeout = null;
  }

  connectedCallback() {
    this._parseColors();
    this._render();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue !== newValue && this.shadowRoot) {
      this._parseColors();
      this._render();
    }
  }

  // Attribute getters
  get colors() {
    return this.getAttribute('colors') || '';
  }

  get names() {
    return this.getAttribute('names') || '';
  }

  get showValues() {
    return this.hasAttribute('show-values');
  }

  get showNames() {
    return this.hasAttribute('show-names') || this.names.length > 0;
  }

  get orientation() {
    return this.getAttribute('orientation') || 'horizontal';
  }

  get size() {
    return this.getAttribute('size') || 'medium';
  }

  get mode() {
    return this.getAttribute('mode') || 'auto';
  }

  _parseColors() {
    const colorStr = this.colors;
    const nameStr = this.names;

    this._colors = colorStr ? colorStr.split(',').map(c => c.trim()) : [];
    this._names = nameStr ? nameStr.split(',').map(n => n.trim()) : [];
  }

  _getContrastColor(hexColor) {
    // Remove # if present
    const hex = hexColor.replace('#', '');
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);
    // Calculate relative luminance
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? '#000000' : '#ffffff';
  }

  _hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (result) {
      return `rgb(${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)})`;
    }
    return hex;
  }

  _hexToHsl(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return hex;

    let r = parseInt(result[1], 16) / 255;
    let g = parseInt(result[2], 16) / 255;
    let b = parseInt(result[3], 16) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;

    if (max === min) {
      h = s = 0;
    } else {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
        case g: h = ((b - r) / d + 2) / 6; break;
        case b: h = ((r - g) / d + 4) / 6; break;
      }
    }

    return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
  }

  async _copyToClipboard(text, swatchEl) {
    try {
      await navigator.clipboard.writeText(text);
      swatchEl.classList.add('copied');
      clearTimeout(this._copiedTimeout);
      this._copiedTimeout = setTimeout(() => {
        swatchEl.classList.remove('copied');
      }, 1500);
    } catch (err) {
      console.warn('Failed to copy:', err);
    }
  }

  _render() {
    const isDark = this.mode === 'dark' ||
      (this.mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const sizeMap = {
      small: { swatch: '60px', font: '10px' },
      medium: { swatch: '100px', font: '12px' },
      large: { swatch: '150px', font: '14px' }
    };
    const sizes = sizeMap[this.size] || sizeMap.medium;

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: inline-block;
          font-family: var(--color-palette-font, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
          --cp-bg: ${isDark ? '#1e1e1e' : '#ffffff'};
          --cp-text: ${isDark ? '#e0e0e0' : '#333333'};
          --cp-border: ${isDark ? '#444444' : '#e0e0e0'};
        }

        .palette-container {
          display: flex;
          flex-direction: ${this.orientation === 'vertical' ? 'column' : 'row'};
          flex-wrap: wrap;
          gap: var(--color-palette-gap, 8px);
          padding: var(--color-palette-padding, 12px);
          background: var(--cp-bg);
          border: 1px solid var(--cp-border);
          border-radius: var(--color-palette-radius, 8px);
        }

        .swatch {
          display: flex;
          flex-direction: column;
          align-items: center;
          cursor: pointer;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          position: relative;
        }

        .swatch:hover {
          transform: translateY(-2px);
        }

        .swatch:focus {
          outline: 2px solid var(--color-palette-focus, #4a90d9);
          outline-offset: 2px;
        }

        .color-box {
          width: var(--color-palette-swatch-size, ${sizes.swatch});
          height: var(--color-palette-swatch-size, ${sizes.swatch});
          border-radius: var(--color-palette-swatch-radius, 6px);
          border: 1px solid var(--cp-border);
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: hidden;
        }

        .color-value {
          opacity: 0;
          transition: opacity 0.2s ease;
          font-size: ${sizes.font};
          font-weight: 600;
          text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
          padding: 4px;
          text-align: center;
          word-break: break-all;
        }

        .swatch:hover .color-value,
        .swatch:focus .color-value,
        :host([show-values]) .color-value {
          opacity: 1;
        }

        .color-name {
          margin-top: 6px;
          font-size: ${sizes.font};
          color: var(--cp-text);
          text-align: center;
          max-width: var(--color-palette-swatch-size, ${sizes.swatch});
        }

        .swatch.copied .color-box::after {
          content: 'Copied!';
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(0, 0, 0, 0.7);
          color: white;
          font-size: 12px;
          font-weight: 600;
          animation: fadeIn 0.2s ease;
        }

        .tooltip {
          position: absolute;
          bottom: calc(100% + 8px);
          left: 50%;
          transform: translateX(-50%);
          background: ${isDark ? '#333' : '#fff'};
          color: ${isDark ? '#fff' : '#333'};
          padding: 8px 12px;
          border-radius: 6px;
          font-size: 11px;
          white-space: nowrap;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
          opacity: 0;
          visibility: hidden;
          transition: opacity 0.2s ease, visibility 0.2s ease;
          z-index: 10;
          pointer-events: none;
        }

        .tooltip::after {
          content: '';
          position: absolute;
          top: 100%;
          left: 50%;
          transform: translateX(-50%);
          border: 6px solid transparent;
          border-top-color: ${isDark ? '#333' : '#fff'};
        }

        .swatch:hover .tooltip {
          opacity: 1;
          visibility: visible;
        }

        .tooltip-row {
          display: flex;
          justify-content: space-between;
          gap: 12px;
        }

        .tooltip-row + .tooltip-row {
          margin-top: 4px;
        }

        .tooltip-label {
          opacity: 0.7;
        }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @media (prefers-reduced-motion: reduce) {
          .swatch,
          .color-value,
          .tooltip {
            transition: none;
          }
        }
      </style>

      <div class="palette-container" part="container" role="list" aria-label="Color palette">
        ${this._colors.map((color, index) => {
          const name = this._names[index] || '';
          const contrastColor = this._getContrastColor(color);
          const rgb = this._hexToRgb(color);
          const hsl = this._hexToHsl(color);

          return `
            <div class="swatch"
                 part="swatch"
                 role="listitem"
                 tabindex="0"
                 data-color="${color}"
                 aria-label="${name || color}">
              <div class="color-box" style="background-color: ${color};">
                <span class="color-value" style="color: ${contrastColor};">${color}</span>
              </div>
              ${this.showNames && name ? `<span class="color-name" part="name">${name}</span>` : ''}
              <div class="tooltip" part="tooltip">
                <div class="tooltip-row">
                  <span class="tooltip-label">HEX:</span>
                  <span>${color}</span>
                </div>
                <div class="tooltip-row">
                  <span class="tooltip-label">RGB:</span>
                  <span>${rgb}</span>
                </div>
                <div class="tooltip-row">
                  <span class="tooltip-label">HSL:</span>
                  <span>${hsl}</span>
                </div>
                <div class="tooltip-row" style="margin-top: 8px; opacity: 0.6;">
                  Click to copy
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    // Add click handlers
    this.shadowRoot.querySelectorAll('.swatch').forEach(swatch => {
      swatch.addEventListener('click', () => {
        const color = swatch.dataset.color;
        this._copyToClipboard(color, swatch);
        this.dispatchEvent(new CustomEvent('color-selected', {
          detail: { color, name: this._names[this._colors.indexOf(color)] || '' },
          bubbles: true,
          composed: true
        }));
      });

      swatch.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          swatch.click();
        }
      });
    });
  }
}

customElements.define('color-palette', ColorPalette);

export { ColorPalette };
