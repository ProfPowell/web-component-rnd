/**
 * <type-specimen> Web Component
 * A typography specimen component for demonstrating fonts with typographic marks
 *
 * @example
 * <type-specimen font-family="Georgia" font-size="32"></type-specimen>
 * <type-specimen font-family="Helvetica" show-metrics show-characters></type-specimen>
 */

class TypeSpecimen extends HTMLElement {
  static get observedAttributes() {
    return [
      'font-family', 'font-size', 'font-weight', 'font-style',
      'sample-text', 'show-metrics', 'show-characters', 'show-sizes',
      'show-weights', 'line-height', 'letter-spacing', 'mode'
    ];
  }

  static DEFAULT_TEXT = "The quick brown fox really wasn't quick!";

  static PANGRAMS = [
    "The quick brown fox really wasn't quick!",
    "Pack my box with five dozen liquor jugs.",
    "How vexingly quick daft zebras jump!",
    "The five boxing wizards jump quickly.",
    "Sphinx of black quartz, judge my vow."
  ];

  static CHARACTER_SET = {
    uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lowercase: 'abcdefghijklmnopqrstuvwxyz',
    numbers: '0123456789',
    punctuation: '!@#$%^&*()_+-=[]{}|;\':",.<>?/',
    special: '¿¡«»‹›""''…—–·•°§¶†‡©®™'
  };

  static FONT_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];
  static FONT_SIZES = [12, 14, 16, 18, 21, 24, 32, 48, 64, 72, 96];

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this._render();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue !== newValue && this.shadowRoot) {
      this._render();
    }
  }

  // Attribute getters
  get fontFamily() {
    return this.getAttribute('font-family') || 'system-ui';
  }

  get fontSize() {
    return parseInt(this.getAttribute('font-size')) || 48;
  }

  get fontWeight() {
    return this.getAttribute('font-weight') || '400';
  }

  get fontStyle() {
    return this.getAttribute('font-style') || 'normal';
  }

  get sampleText() {
    return this.getAttribute('sample-text') || this.textContent.trim() || TypeSpecimen.DEFAULT_TEXT;
  }

  get showMetrics() {
    return this.hasAttribute('show-metrics');
  }

  get showCharacters() {
    return this.hasAttribute('show-characters');
  }

  get showSizes() {
    return this.hasAttribute('show-sizes');
  }

  get showWeights() {
    return this.hasAttribute('show-weights');
  }

  get lineHeight() {
    return this.getAttribute('line-height') || '1.5';
  }

  get letterSpacing() {
    return this.getAttribute('letter-spacing') || 'normal';
  }

  get mode() {
    return this.getAttribute('mode') || 'auto';
  }

  _render() {
    const isDark = this.mode === 'dark' ||
      (this.mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: var(--type-specimen-ui-font, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
          --ts-bg: ${isDark ? '#1a1a1a' : '#ffffff'};
          --ts-text: ${isDark ? '#e8e8e8' : '#1a1a1a'};
          --ts-muted: ${isDark ? '#888888' : '#666666'};
          --ts-border: ${isDark ? '#333333' : '#e0e0e0'};
          --ts-accent: ${isDark ? '#6b9fff' : '#0066cc'};
          --ts-baseline: ${isDark ? 'rgba(255, 100, 100, 0.4)' : 'rgba(255, 0, 0, 0.2)'};
          --ts-xheight: ${isDark ? 'rgba(100, 200, 100, 0.4)' : 'rgba(0, 150, 0, 0.2)'};
          --ts-cap: ${isDark ? 'rgba(100, 100, 255, 0.4)' : 'rgba(0, 0, 200, 0.2)'};
        }

        .specimen-container {
          background: var(--ts-bg);
          border: 1px solid var(--ts-border);
          border-radius: var(--type-specimen-radius, 12px);
          overflow: hidden;
        }

        .specimen-header {
          padding: 16px 20px;
          border-bottom: 1px solid var(--ts-border);
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
        }

        .font-name {
          font-size: 18px;
          font-weight: 600;
          color: var(--ts-text);
        }

        .font-meta {
          display: flex;
          gap: 16px;
          font-size: 13px;
          color: var(--ts-muted);
        }

        .meta-item {
          display: flex;
          align-items: center;
          gap: 4px;
        }

        .meta-label {
          opacity: 0.7;
        }

        .specimen-main {
          padding: 40px 20px;
          position: relative;
        }

        .sample-text {
          font-family: ${this.fontFamily}, sans-serif;
          font-size: ${this.fontSize}px;
          font-weight: ${this.fontWeight};
          font-style: ${this.fontStyle};
          line-height: ${this.lineHeight};
          letter-spacing: ${this.letterSpacing};
          color: var(--ts-text);
          word-break: break-word;
          position: relative;
        }

        /* Typographic metrics overlay */
        .metrics-overlay {
          position: absolute;
          inset: 0;
          pointer-events: none;
          display: ${this.showMetrics ? 'block' : 'none'};
        }

        .metric-line {
          position: absolute;
          left: 0;
          right: 0;
          height: 1px;
          opacity: 0.8;
        }

        .metric-line.baseline {
          background: var(--ts-baseline);
          bottom: calc(50% - ${this.fontSize * 0.15}px);
        }

        .metric-line.x-height {
          background: var(--ts-xheight);
          bottom: calc(50% + ${this.fontSize * 0.25}px);
        }

        .metric-line.cap-height {
          background: var(--ts-cap);
          bottom: calc(50% + ${this.fontSize * 0.35}px);
        }

        .metric-line.descender {
          background: var(--ts-baseline);
          bottom: calc(50% - ${this.fontSize * 0.35}px);
        }

        .metric-label {
          position: absolute;
          right: 8px;
          font-size: 9px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          padding: 2px 4px;
          border-radius: 2px;
        }

        .metric-label.baseline { color: #ff6666; }
        .metric-label.x-height { color: #66cc66; }
        .metric-label.cap-height { color: #6666ff; }

        .section {
          padding: 20px;
          border-top: 1px solid var(--ts-border);
        }

        .section-title {
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 1px;
          color: var(--ts-muted);
          margin-bottom: 16px;
          font-weight: 600;
        }

        /* Character grid */
        .character-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(40px, 1fr));
          gap: 4px;
        }

        .character {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 44px;
          font-family: ${this.fontFamily}, sans-serif;
          font-size: 24px;
          font-weight: ${this.fontWeight};
          color: var(--ts-text);
          background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)'};
          border-radius: 4px;
          transition: background 0.2s ease, transform 0.2s ease;
        }

        .character:hover {
          background: ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)'};
          transform: scale(1.1);
        }

        .character-set-label {
          grid-column: 1 / -1;
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          color: var(--ts-muted);
          margin-top: 12px;
          margin-bottom: 4px;
        }

        .character-set-label:first-child {
          margin-top: 0;
        }

        /* Size scale */
        .size-scale {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .size-sample {
          display: flex;
          align-items: baseline;
          gap: 16px;
        }

        .size-label {
          min-width: 50px;
          font-size: 12px;
          color: var(--ts-muted);
          text-align: right;
        }

        .size-text {
          font-family: ${this.fontFamily}, sans-serif;
          font-weight: ${this.fontWeight};
          color: var(--ts-text);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* Weight scale */
        .weight-scale {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 16px;
        }

        .weight-sample {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .weight-label {
          font-size: 11px;
          color: var(--ts-muted);
        }

        .weight-text {
          font-family: ${this.fontFamily}, sans-serif;
          font-size: 24px;
          color: var(--ts-text);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* Editable sample */
        .sample-text[contenteditable] {
          outline: none;
          border-radius: 4px;
          padding: 8px;
          margin: -8px;
          transition: background 0.2s ease;
        }

        .sample-text[contenteditable]:hover,
        .sample-text[contenteditable]:focus {
          background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)'};
        }

        .edit-hint {
          font-size: 11px;
          color: var(--ts-muted);
          margin-top: 12px;
          text-align: center;
          opacity: 0.7;
        }

        @media (prefers-reduced-motion: reduce) {
          .character {
            transition: none;
          }
        }
      </style>

      <div class="specimen-container" part="container">
        <header class="specimen-header" part="header">
          <span class="font-name" part="font-name">${this.fontFamily}</span>
          <div class="font-meta" part="meta">
            <span class="meta-item">
              <span class="meta-label">Size:</span>
              <span>${this.fontSize}px</span>
            </span>
            <span class="meta-item">
              <span class="meta-label">Weight:</span>
              <span>${this.fontWeight}</span>
            </span>
            <span class="meta-item">
              <span class="meta-label">Style:</span>
              <span>${this.fontStyle}</span>
            </span>
            <span class="meta-item">
              <span class="meta-label">Line Height:</span>
              <span>${this.lineHeight}</span>
            </span>
          </div>
        </header>

        <div class="specimen-main" part="main">
          <div class="sample-text" part="sample" contenteditable="true" spellcheck="false">
            ${this.sampleText}
          </div>
          ${this.showMetrics ? `
            <div class="metrics-overlay" part="metrics">
              <div class="metric-line cap-height">
                <span class="metric-label cap-height">Cap</span>
              </div>
              <div class="metric-line x-height">
                <span class="metric-label x-height">x-height</span>
              </div>
              <div class="metric-line baseline">
                <span class="metric-label baseline">Baseline</span>
              </div>
              <div class="metric-line descender"></div>
            </div>
          ` : ''}
          <p class="edit-hint">Click text to edit sample</p>
        </div>

        ${this.showCharacters ? this._renderCharacterGrid() : ''}
        ${this.showSizes ? this._renderSizeScale() : ''}
        ${this.showWeights ? this._renderWeightScale() : ''}
      </div>
    `;

    // Dispatch event when sample text changes
    const sampleEl = this.shadowRoot.querySelector('.sample-text');
    if (sampleEl) {
      sampleEl.addEventListener('input', () => {
        this.dispatchEvent(new CustomEvent('sample-change', {
          detail: { text: sampleEl.textContent },
          bubbles: true,
          composed: true
        }));
      });
    }
  }

  _renderCharacterGrid() {
    return `
      <section class="section" part="characters-section">
        <h3 class="section-title">Character Set</h3>
        <div class="character-grid" part="character-grid">
          <span class="character-set-label">Uppercase</span>
          ${TypeSpecimen.CHARACTER_SET.uppercase.split('').map(c =>
            `<span class="character" part="character">${c}</span>`
          ).join('')}

          <span class="character-set-label">Lowercase</span>
          ${TypeSpecimen.CHARACTER_SET.lowercase.split('').map(c =>
            `<span class="character" part="character">${c}</span>`
          ).join('')}

          <span class="character-set-label">Numbers</span>
          ${TypeSpecimen.CHARACTER_SET.numbers.split('').map(c =>
            `<span class="character" part="character">${c}</span>`
          ).join('')}

          <span class="character-set-label">Punctuation</span>
          ${TypeSpecimen.CHARACTER_SET.punctuation.split('').map(c =>
            `<span class="character" part="character">${this._escapeHtml(c)}</span>`
          ).join('')}
        </div>
      </section>
    `;
  }

  _renderSizeScale() {
    const shortText = this.sampleText.split(' ').slice(0, 4).join(' ');
    return `
      <section class="section" part="sizes-section">
        <h3 class="section-title">Size Scale</h3>
        <div class="size-scale" part="size-scale">
          ${TypeSpecimen.FONT_SIZES.map(size => `
            <div class="size-sample">
              <span class="size-label">${size}px</span>
              <span class="size-text" style="font-size: ${size}px;">${shortText}</span>
            </div>
          `).join('')}
        </div>
      </section>
    `;
  }

  _renderWeightScale() {
    return `
      <section class="section" part="weights-section">
        <h3 class="section-title">Weight Scale</h3>
        <div class="weight-scale" part="weight-scale">
          ${TypeSpecimen.FONT_WEIGHTS.map(weight => `
            <div class="weight-sample">
              <span class="weight-label">${weight} - ${this._getWeightName(weight)}</span>
              <span class="weight-text" style="font-weight: ${weight};">
                ${this.sampleText.split(' ').slice(0, 3).join(' ')}
              </span>
            </div>
          `).join('')}
        </div>
      </section>
    `;
  }

  _getWeightName(weight) {
    const names = {
      100: 'Thin',
      200: 'Extra Light',
      300: 'Light',
      400: 'Regular',
      500: 'Medium',
      600: 'Semi Bold',
      700: 'Bold',
      800: 'Extra Bold',
      900: 'Black'
    };
    return names[weight] || 'Regular';
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

customElements.define('type-specimen', TypeSpecimen);

export { TypeSpecimen };
