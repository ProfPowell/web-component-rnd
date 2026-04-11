/**
 * <page-measure> Web Component
 * A lightweight measurement and alignment overlay tool for any web page.
 * Inspired by mesurer (https://github.com/ibelick/mesurer)
 *
 * Features:
 * - Select mode: Click elements to measure their bounds
 * - Guides mode: Add vertical or horizontal guides
 * - Distance overlays: Hold Alt to show spacing between elements
 * - Keyboard shortcuts for quick access
 * - Persists guides in localStorage (optional)
 *
 * @example
 * <page-measure></page-measure>
 * <page-measure highlight-color="#3b82f6" guide-color="#f97316" persist></page-measure>
 */

class PageMeasure extends HTMLElement {
  static get observedAttributes() {
    return ['highlight-color', 'guide-color', 'persist', 'disabled', 'position', 'hide-fab'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });

    // State
    this._enabled = false;
    this._mode = 'select'; // 'select' | 'guides'
    this._guideOrientation = 'horizontal'; // 'horizontal' | 'vertical'
    this._selectedElement = null;
    this._hoveredElement = null;
    this._guides = [];
    this._history = [];
    this._historyIndex = -1;
    this._showDistances = false;
    this._isDraggingGuide = false;
    this._dragGuideIndex = -1;

    // Bound handlers
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onClick = this._onClick.bind(this);
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
    this._onTouchStart = this._onTouchStart.bind(this);
    this._onTouchMove = this._onTouchMove.bind(this);
    this._onTouchEnd = this._onTouchEnd.bind(this);
  }

  connectedCallback() {
    this._render();
    this._loadGuides();
    document.addEventListener('keydown', this._onKeyDown);
    document.addEventListener('keyup', this._onKeyUp);
  }

  disconnectedCallback() {
    this._disable();
    document.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('keyup', this._onKeyUp);
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue !== newValue) {
      if (name === 'disabled') {
        if (this.hasAttribute('disabled')) {
          this._disable();
        }
      } else {
        this._render();
      }
    }
  }

  // Attribute getters
  get highlightColor() {
    return this.getAttribute('highlight-color') || '#3b82f6';
  }

  get guideColor() {
    return this.getAttribute('guide-color') || '#f97316';
  }

  get persist() {
    return this.hasAttribute('persist');
  }

  get position() {
    return this.getAttribute('position') || 'bottom-right';
  }

  get hideFab() {
    return this.hasAttribute('hide-fab');
  }

  // Public API
  toggle() {
    this._enabled ? this._disable() : this._enable();
  }

  enable() {
    this._enable();
  }

  disable() {
    this._disable();
  }

  clearGuides() {
    this._saveHistory();
    this._guides = [];
    this._saveGuides();
    this._render();
  }

  // Private methods
  _enable() {
    this._enabled = true;
    document.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('click', this._onClick, true);
    document.addEventListener('mousedown', this._onMouseDown);
    document.addEventListener('mouseup', this._onMouseUp);
    // Touch support for mobile
    document.addEventListener('touchstart', this._onTouchStart, { passive: false });
    document.addEventListener('touchmove', this._onTouchMove, { passive: false });
    document.addEventListener('touchend', this._onTouchEnd);
    document.body.style.cursor = 'crosshair';
    this._render();
    this.dispatchEvent(new CustomEvent('measure-enabled', { bubbles: true, composed: true }));
  }

  _disable() {
    this._enabled = false;
    this._selectedElement = null;
    this._hoveredElement = null;
    this._showDistances = false;
    document.removeEventListener('mousemove', this._onMouseMove);
    document.removeEventListener('click', this._onClick, true);
    document.removeEventListener('mousedown', this._onMouseDown);
    document.removeEventListener('mouseup', this._onMouseUp);
    document.removeEventListener('touchstart', this._onTouchStart);
    document.removeEventListener('touchmove', this._onTouchMove);
    document.removeEventListener('touchend', this._onTouchEnd);
    document.body.style.cursor = '';
    this._render();
    this.dispatchEvent(new CustomEvent('measure-disabled', { bubbles: true, composed: true }));
  }

  _onKeyDown(e) {
    // Don't capture if typing in an input
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) {
      return;
    }

    switch (e.key.toLowerCase()) {
      case 'm':
        e.preventDefault();
        this.toggle();
        break;
      case 's':
        if (this._enabled) {
          e.preventDefault();
          this._mode = 'select';
          this._render();
        }
        break;
      case 'g':
        if (this._enabled) {
          e.preventDefault();
          this._mode = 'guides';
          this._render();
        }
        break;
      case 'h':
        if (this._enabled && this._mode === 'guides') {
          e.preventDefault();
          this._guideOrientation = 'horizontal';
          this._render();
        }
        break;
      case 'v':
        if (this._enabled && this._mode === 'guides') {
          e.preventDefault();
          this._guideOrientation = 'vertical';
          this._render();
        }
        break;
      case 'escape':
        if (this._enabled) {
          e.preventDefault();
          this._selectedElement = null;
          this._render();
        }
        break;
      case 'backspace':
      case 'delete':
        if (this._enabled && this._guides.length > 0) {
          e.preventDefault();
          this._saveHistory();
          this._guides.pop();
          this._saveGuides();
          this._render();
        }
        break;
      case 'z':
        if (this._enabled && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          if (e.shiftKey) {
            this._redo();
          } else {
            this._undo();
          }
        }
        break;
      case 'alt':
        if (this._enabled) {
          this._showDistances = true;
          this._render();
        }
        break;
    }
  }

  _onKeyUp(e) {
    if (e.key === 'Alt' && this._enabled) {
      this._showDistances = false;
      this._render();
    }
  }

  _onMouseMove(e) {
    if (!this._enabled) return;

    if (this._isDraggingGuide && this._dragGuideIndex >= 0) {
      const guide = this._guides[this._dragGuideIndex];
      if (guide.orientation === 'horizontal') {
        guide.position = e.clientY + window.scrollY;
      } else {
        guide.position = e.clientX + window.scrollX;
      }
      this._render();
      return;
    }

    if (this._mode === 'select') {
      const el = this._getElementAtPoint(e.clientX, e.clientY);
      if (el !== this._hoveredElement) {
        this._hoveredElement = el;
        this._render();
      }
    }

    // Update guide preview position
    if (this._mode === 'guides') {
      this._mouseX = e.clientX;
      this._mouseY = e.clientY;
      this._render();
    }
  }

  _onClick(e) {
    if (!this._enabled) return;

    // Don't capture clicks on our own overlay
    if (e.target.closest('page-measure')) return;

    if (this._mode === 'select') {
      e.preventDefault();
      e.stopPropagation();
      const el = this._getElementAtPoint(e.clientX, e.clientY);
      this._selectedElement = el;
      this._render();
    } else if (this._mode === 'guides') {
      e.preventDefault();
      e.stopPropagation();
      this._saveHistory();
      const position = this._guideOrientation === 'horizontal'
        ? e.clientY + window.scrollY
        : e.clientX + window.scrollX;
      this._guides.push({
        orientation: this._guideOrientation,
        position: position
      });
      this._saveGuides();
      this._render();
    }
  }

  _onMouseDown(e) {
    if (!this._enabled) return;

    // Check if clicking on a guide
    const guideIndex = this._getGuideAtPoint(e.clientX, e.clientY);
    if (guideIndex >= 0) {
      e.preventDefault();
      this._isDraggingGuide = true;
      this._dragGuideIndex = guideIndex;
      this._saveHistory();
    }
  }

  _onMouseUp(e) {
    if (this._isDraggingGuide) {
      this._isDraggingGuide = false;
      this._dragGuideIndex = -1;
      this._saveGuides();
    }
  }

  _onTouchStart(e) {
    if (!this._enabled) return;

    const touch = e.touches[0];
    if (!touch) return;

    // Check if touching our toolbar
    const toolbar = this.shadowRoot.querySelector('.toolbar');
    if (toolbar && toolbar.contains(e.target)) return;

    // Check if touching a guide
    const guideIndex = this._getGuideAtPoint(touch.clientX, touch.clientY);
    if (guideIndex >= 0) {
      e.preventDefault();
      this._isDraggingGuide = true;
      this._dragGuideIndex = guideIndex;
      this._saveHistory();
      return;
    }

    // Update hover position for guide preview
    if (this._mode === 'guides') {
      this._mouseX = touch.clientX;
      this._mouseY = touch.clientY;
      this._render();
    }
  }

  _onTouchMove(e) {
    if (!this._enabled) return;

    const touch = e.touches[0];
    if (!touch) return;

    if (this._isDraggingGuide && this._dragGuideIndex >= 0) {
      e.preventDefault();
      const guide = this._guides[this._dragGuideIndex];
      if (guide.orientation === 'horizontal') {
        guide.position = touch.clientY + window.scrollY;
      } else {
        guide.position = touch.clientX + window.scrollX;
      }
      this._render();
      return;
    }

    // Update position for guide preview or hover
    this._mouseX = touch.clientX;
    this._mouseY = touch.clientY;

    if (this._mode === 'select') {
      const el = this._getElementAtPoint(touch.clientX, touch.clientY);
      if (el !== this._hoveredElement) {
        this._hoveredElement = el;
        this._render();
      }
    } else {
      this._render();
    }
  }

  _onTouchEnd(e) {
    if (!this._enabled) return;

    if (this._isDraggingGuide) {
      this._isDraggingGuide = false;
      this._dragGuideIndex = -1;
      this._saveGuides();
      return;
    }

    // Treat touch end as a click/tap
    const touch = e.changedTouches[0];
    if (!touch) return;

    // Don't capture taps on our own overlay elements
    if (e.target.closest('page-measure')) return;

    if (this._mode === 'select') {
      const el = this._getElementAtPoint(touch.clientX, touch.clientY);
      this._selectedElement = el;
      this._render();
    } else if (this._mode === 'guides') {
      this._saveHistory();
      const position = this._guideOrientation === 'horizontal'
        ? touch.clientY + window.scrollY
        : touch.clientX + window.scrollX;
      this._guides.push({
        orientation: this._guideOrientation,
        position: position
      });
      this._saveGuides();
      this._render();
    }
  }

  _getElementAtPoint(x, y) {
    // Temporarily hide overlay to get element underneath
    const overlay = this.shadowRoot.querySelector('.overlay');
    if (overlay) overlay.style.pointerEvents = 'none';

    const el = document.elementFromPoint(x, y);

    if (overlay) overlay.style.pointerEvents = '';

    // Skip our own component and body/html
    if (el === this || el === document.body || el === document.documentElement) {
      return null;
    }
    return el;
  }

  _getGuideAtPoint(x, y) {
    const threshold = 5;
    for (let i = this._guides.length - 1; i >= 0; i--) {
      const guide = this._guides[i];
      if (guide.orientation === 'horizontal') {
        const guideY = guide.position - window.scrollY;
        if (Math.abs(y - guideY) < threshold) return i;
      } else {
        const guideX = guide.position - window.scrollX;
        if (Math.abs(x - guideX) < threshold) return i;
      }
    }
    return -1;
  }

  _saveHistory() {
    // Remove any redo history
    this._history = this._history.slice(0, this._historyIndex + 1);
    this._history.push(JSON.stringify(this._guides));
    this._historyIndex = this._history.length - 1;
    // Limit history size
    if (this._history.length > 50) {
      this._history.shift();
      this._historyIndex--;
    }
  }

  _undo() {
    if (this._historyIndex > 0) {
      this._historyIndex--;
      this._guides = JSON.parse(this._history[this._historyIndex]);
      this._saveGuides();
      this._render();
    }
  }

  _redo() {
    if (this._historyIndex < this._history.length - 1) {
      this._historyIndex++;
      this._guides = JSON.parse(this._history[this._historyIndex]);
      this._saveGuides();
      this._render();
    }
  }

  _saveGuides() {
    if (this.persist) {
      localStorage.setItem('page-measure-guides', JSON.stringify(this._guides));
    }
  }

  _loadGuides() {
    if (this.persist) {
      try {
        const saved = localStorage.getItem('page-measure-guides');
        if (saved) {
          this._guides = JSON.parse(saved);
          this._history = [JSON.stringify(this._guides)];
          this._historyIndex = 0;
        }
      } catch (e) {
        console.warn('Failed to load guides:', e);
      }
    }
  }

  _getElementRect(el) {
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left + window.scrollX,
      y: rect.top + window.scrollY,
      width: rect.width,
      height: rect.height,
      top: rect.top,
      left: rect.left,
      right: rect.right,
      bottom: rect.bottom
    };
  }

  _renderBoundingBox(rect, color, isSelected = false) {
    if (!rect) return '';

    const opacity = isSelected ? 0.3 : 0.15;
    const borderWidth = isSelected ? 2 : 1;

    return `
      <div class="bounding-box" style="
        position: absolute;
        left: ${rect.left}px;
        top: ${rect.top}px;
        width: ${rect.width}px;
        height: ${rect.height}px;
        background: ${color}${Math.round(opacity * 255).toString(16).padStart(2, '0')};
        border: ${borderWidth}px solid ${color};
        pointer-events: none;
        box-sizing: border-box;
      "></div>
      ${isSelected ? this._renderDimensions(rect, color) : ''}
    `;
  }

  _renderDimensions(rect, color) {
    const width = Math.round(rect.width);
    const height = Math.round(rect.height);

    return `
      <!-- Width label -->
      <div class="dimension-label" style="
        position: absolute;
        left: ${rect.left + rect.width / 2}px;
        top: ${rect.top - 24}px;
        transform: translateX(-50%);
        background: ${color};
        color: white;
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
        pointer-events: none;
      ">${width}px</div>

      <!-- Height label -->
      <div class="dimension-label" style="
        position: absolute;
        left: ${rect.left - 8}px;
        top: ${rect.top + rect.height / 2}px;
        transform: translate(-100%, -50%);
        background: ${color};
        color: white;
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
        pointer-events: none;
      ">${height}px</div>

      <!-- Position info -->
      <div class="position-label" style="
        position: absolute;
        left: ${rect.left}px;
        top: ${rect.bottom + 8}px;
        background: rgba(0,0,0,0.8);
        color: white;
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 10px;
        font-family: monospace;
        white-space: nowrap;
        pointer-events: none;
      ">x: ${Math.round(rect.x)}  y: ${Math.round(rect.y)}</div>
    `;
  }

  _renderGuides() {
    return this._guides.map((guide, i) => {
      const isHorizontal = guide.orientation === 'horizontal';
      const pos = guide.position - (isHorizontal ? window.scrollY : window.scrollX);

      return `
        <div class="guide ${guide.orientation}" data-index="${i}" style="
          position: fixed;
          ${isHorizontal ? `
            left: 0;
            right: 0;
            top: ${pos}px;
            height: 1px;
            cursor: ns-resize;
          ` : `
            top: 0;
            bottom: 0;
            left: ${pos}px;
            width: 1px;
            cursor: ew-resize;
          `}
          background: ${this.guideColor};
          pointer-events: auto;
          z-index: 99998;
        ">
          <div class="guide-label" style="
            position: absolute;
            ${isHorizontal ? 'left: 8px; top: 4px;' : 'top: 8px; left: 4px;'}
            background: ${this.guideColor};
            color: white;
            padding: 2px 6px;
            border-radius: 3px;
            font-size: 10px;
            font-weight: 600;
            pointer-events: none;
          ">${Math.round(guide.position)}px</div>
        </div>
      `;
    }).join('');
  }

  _renderGuidePreview() {
    if (this._mode !== 'guides' || this._mouseX === undefined) return '';

    const isHorizontal = this._guideOrientation === 'horizontal';

    return `
      <div class="guide-preview" style="
        position: fixed;
        ${isHorizontal ? `
          left: 0;
          right: 0;
          top: ${this._mouseY}px;
          height: 1px;
        ` : `
          top: 0;
          bottom: 0;
          left: ${this._mouseX}px;
          width: 1px;
        `}
        background: ${this.guideColor};
        opacity: 0.5;
        pointer-events: none;
        z-index: 99997;
      "></div>
    `;
  }

  _renderDistanceOverlays() {
    if (!this._showDistances || !this._selectedElement) return '';

    const selectedRect = this._getElementRect(this._selectedElement);
    if (!selectedRect) return '';

    let html = '';

    // Distance to viewport edges
    const distances = [
      { label: 'top', value: selectedRect.top, x: selectedRect.left + selectedRect.width / 2, y: selectedRect.top / 2, orient: 'v' },
      { label: 'left', value: selectedRect.left, x: selectedRect.left / 2, y: selectedRect.top + selectedRect.height / 2, orient: 'h' },
      { label: 'right', value: window.innerWidth - selectedRect.right, x: selectedRect.right + (window.innerWidth - selectedRect.right) / 2, y: selectedRect.top + selectedRect.height / 2, orient: 'h' },
      { label: 'bottom', value: window.innerHeight - selectedRect.bottom, x: selectedRect.left + selectedRect.width / 2, y: selectedRect.bottom + (window.innerHeight - selectedRect.bottom) / 2, orient: 'v' },
    ];

    distances.forEach(d => {
      if (d.value > 10) {
        // Draw line
        if (d.orient === 'v') {
          html += `
            <div style="
              position: fixed;
              left: ${d.x}px;
              top: ${d.label === 'top' ? 0 : selectedRect.bottom}px;
              width: 1px;
              height: ${d.value}px;
              background: ${this.highlightColor};
              opacity: 0.6;
              pointer-events: none;
            "></div>
          `;
        } else {
          html += `
            <div style="
              position: fixed;
              left: ${d.label === 'left' ? 0 : selectedRect.right}px;
              top: ${d.y}px;
              width: ${d.value}px;
              height: 1px;
              background: ${this.highlightColor};
              opacity: 0.6;
              pointer-events: none;
            "></div>
          `;
        }

        // Draw label
        html += `
          <div style="
            position: fixed;
            left: ${d.x}px;
            top: ${d.y}px;
            transform: translate(-50%, -50%);
            background: ${this.highlightColor};
            color: white;
            padding: 2px 6px;
            border-radius: 3px;
            font-size: 10px;
            font-weight: 600;
            pointer-events: none;
          ">${Math.round(d.value)}px</div>
        `;
      }
    });

    return html;
  }

  _render() {
    const highlightColor = this.highlightColor;
    const guideColor = this.guideColor;

    let content = '';

    if (this._enabled) {
      const hoveredRect = this._hoveredElement ? this._getElementRect(this._hoveredElement) : null;
      const selectedRect = this._selectedElement ? this._getElementRect(this._selectedElement) : null;

      content = `
        <div class="overlay" style="
          position: fixed;
          inset: 0;
          pointer-events: none;
          z-index: 99999;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        ">
          <!-- Hovered element -->
          ${hoveredRect && hoveredRect !== selectedRect ? this._renderBoundingBox(hoveredRect, highlightColor, false) : ''}

          <!-- Selected element -->
          ${selectedRect ? this._renderBoundingBox(selectedRect, highlightColor, true) : ''}

          <!-- Distance overlays -->
          ${this._renderDistanceOverlays()}

          <!-- Guides -->
          ${this._renderGuides()}

          <!-- Guide preview -->
          ${this._renderGuidePreview()}

          <!-- Toolbar -->
          <div class="toolbar" style="
            position: fixed;
            top: 16px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(0, 0, 0, 0.9);
            padding: 8px 16px;
            border-radius: 8px;
            display: flex;
            align-items: center;
            gap: 16px;
            pointer-events: auto;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
          ">
            <div style="display: flex; gap: 8px;">
              <button class="mode-btn ${this._mode === 'select' ? 'active' : ''}" data-mode="select" style="
                background: ${this._mode === 'select' ? highlightColor : 'rgba(255,255,255,0.1)'};
                border: none;
                color: white;
                padding: 6px 12px;
                border-radius: 4px;
                font-size: 12px;
                font-weight: 500;
                cursor: pointer;
                display: flex;
                align-items: center;
                gap: 6px;
              ">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/>
                </svg>
                Select <span style="opacity: 0.6; font-size: 10px;">S</span>
              </button>
              <button class="mode-btn ${this._mode === 'guides' ? 'active' : ''}" data-mode="guides" style="
                background: ${this._mode === 'guides' ? guideColor : 'rgba(255,255,255,0.1)'};
                border: none;
                color: white;
                padding: 6px 12px;
                border-radius: 4px;
                font-size: 12px;
                font-weight: 500;
                cursor: pointer;
                display: flex;
                align-items: center;
                gap: 6px;
              ">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="12" y1="2" x2="12" y2="22"/>
                  <line x1="2" y1="12" x2="22" y2="12"/>
                </svg>
                Guides <span style="opacity: 0.6; font-size: 10px;">G</span>
              </button>
            </div>

            ${this._mode === 'guides' ? `
              <div style="display: flex; gap: 4px; padding-left: 8px; border-left: 1px solid rgba(255,255,255,0.2);">
                <button class="orient-btn ${this._guideOrientation === 'horizontal' ? 'active' : ''}" data-orient="horizontal" style="
                  background: ${this._guideOrientation === 'horizontal' ? guideColor : 'transparent'};
                  border: 1px solid ${this._guideOrientation === 'horizontal' ? guideColor : 'rgba(255,255,255,0.3)'};
                  color: white;
                  width: 28px;
                  height: 28px;
                  border-radius: 4px;
                  cursor: pointer;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                " title="Horizontal (H)">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="2" y1="12" x2="22" y2="12"/>
                  </svg>
                </button>
                <button class="orient-btn ${this._guideOrientation === 'vertical' ? 'active' : ''}" data-orient="vertical" style="
                  background: ${this._guideOrientation === 'vertical' ? guideColor : 'transparent'};
                  border: 1px solid ${this._guideOrientation === 'vertical' ? guideColor : 'rgba(255,255,255,0.3)'};
                  color: white;
                  width: 28px;
                  height: 28px;
                  border-radius: 4px;
                  cursor: pointer;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                " title="Vertical (V)">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="12" y1="2" x2="12" y2="22"/>
                  </svg>
                </button>
              </div>
            ` : ''}

            <button class="distances-btn" style="
              background: ${this._showDistances ? highlightColor : 'rgba(255,255,255,0.1)'};
              border: none;
              color: white;
              padding: 6px 10px;
              border-radius: 4px;
              font-size: 11px;
              font-weight: 500;
              cursor: pointer;
              display: flex;
              align-items: center;
              gap: 4px;
              margin-left: 8px;
              border-left: 1px solid rgba(255,255,255,0.2);
              padding-left: 16px;
            " title="Toggle distance overlays (Alt)">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M17 3v18"/>
                <path d="M7 3v18"/>
                <path d="M7 12h10"/>
                <path d="M11 9l-4 3 4 3"/>
                <path d="M13 9l4 3-4 3"/>
              </svg>
              ${this._showDistances ? 'On' : 'Off'}
            </button>

            <div style="color: rgba(255,255,255,0.5); font-size: 11px; padding-left: 8px; border-left: 1px solid rgba(255,255,255,0.2);">
              ${this._guides.length} guide${this._guides.length !== 1 ? 's' : ''}
            </div>

            <button class="clear-btn" style="
              background: transparent;
              border: none;
              color: rgba(255,255,255,0.6);
              padding: 4px 8px;
              cursor: pointer;
              display: flex;
              align-items: center;
              justify-content: center;
              border-radius: 4px;
              font-size: 10px;
            " title="Clear all guides">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 6h18"/>
                <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              </svg>
            </button>

            <button class="close-btn" style="
              background: transparent;
              border: none;
              color: rgba(255,255,255,0.6);
              width: 24px;
              height: 24px;
              cursor: pointer;
              display: flex;
              align-items: center;
              justify-content: center;
              border-radius: 4px;
              margin-left: 8px;
            " title="Close (M)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <!-- Help tooltip -->
          <div class="help" style="
            position: fixed;
            bottom: 16px;
            right: 16px;
            background: rgba(0, 0, 0, 0.85);
            padding: 12px 16px;
            border-radius: 8px;
            font-size: 11px;
            color: rgba(255,255,255,0.8);
            pointer-events: none;
            max-width: 200px;
            line-height: 1.6;
          ">
            <div style="margin-bottom: 8px; font-weight: 600; color: white;">Shortcuts</div>
            <div><kbd style="background: rgba(255,255,255,0.1); padding: 2px 5px; border-radius: 3px; font-family: inherit;">Alt</kbd> Show distances</div>
            <div><kbd style="background: rgba(255,255,255,0.1); padding: 2px 5px; border-radius: 3px; font-family: inherit;">Esc</kbd> Clear selection</div>
            <div><kbd style="background: rgba(255,255,255,0.1); padding: 2px 5px; border-radius: 3px; font-family: inherit;">Del</kbd> Remove last guide</div>
            <div><kbd style="background: rgba(255,255,255,0.1); padding: 2px 5px; border-radius: 3px; font-family: inherit;">Cmd+Z</kbd> Undo</div>
          </div>
        </div>
      `;
    }

    // Position mapping for FAB
    const positions = {
      'bottom-right': 'bottom: 20px; right: 20px;',
      'bottom-left': 'bottom: 20px; left: 20px;',
      'top-right': 'top: 20px; right: 20px;',
      'top-left': 'top: 20px; left: 20px;'
    };
    const fabPosition = positions[this.position] || positions['bottom-right'];

    // Floating Action Button (FAB) - always visible when not enabled
    const fabHtml = !this._enabled && !this.hideFab ? `
      <button class="fab" part="fab" aria-label="Toggle measurement tool" title="Measure (M)" style="
        position: fixed;
        ${fabPosition}
        width: 56px;
        height: 56px;
        border-radius: 50%;
        border: none;
        background: linear-gradient(135deg, ${this.highlightColor}, ${this.guideColor});
        color: white;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25), 0 2px 4px rgba(0, 0, 0, 0.1);
        transition: transform 0.2s ease, box-shadow 0.2s ease;
        z-index: 99998;
        pointer-events: auto;
      ">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 12h4"/>
          <path d="M18 12h4"/>
          <path d="M12 2v4"/>
          <path d="M12 18v4"/>
          <circle cx="12" cy="12" r="3"/>
          <path d="M12 8v1"/>
          <path d="M12 15v1"/>
          <path d="M8 12h1"/>
          <path d="M15 12h1"/>
        </svg>
      </button>
    ` : '';

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          position: fixed;
          z-index: 99999;
        }

        .fab:hover {
          transform: scale(1.05);
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3), 0 4px 8px rgba(0, 0, 0, 0.15);
        }

        .fab:active {
          transform: scale(0.95);
        }

        .mode-btn:hover, .orient-btn:hover, .close-btn:hover {
          filter: brightness(1.1);
        }

        kbd {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }

        @media (prefers-reduced-motion: reduce) {
          .fab {
            transition: none;
          }
        }
      </style>
      ${fabHtml}
      ${content}
    `;

    // FAB click handler
    const fab = this.shadowRoot.querySelector('.fab');
    if (fab) {
      fab.addEventListener('click', (e) => {
        e.stopPropagation();
        this._enable();
      });
    }

    // Attach event listeners to buttons
    if (this._enabled) {
      this.shadowRoot.querySelectorAll('.mode-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._mode = btn.dataset.mode;
          this._render();
        });
      });

      this.shadowRoot.querySelectorAll('.orient-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._guideOrientation = btn.dataset.orient;
          this._render();
        });
      });

      const closeBtn = this.shadowRoot.querySelector('.close-btn');
      if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._disable();
        });
      }

      const distancesBtn = this.shadowRoot.querySelector('.distances-btn');
      if (distancesBtn) {
        distancesBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._showDistances = !this._showDistances;
          this._render();
        });
      }

      const clearBtn = this.shadowRoot.querySelector('.clear-btn');
      if (clearBtn) {
        clearBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this._guides.length > 0) {
            this._saveHistory();
            this._guides = [];
            this._saveGuides();
            this._render();
          }
        });
      }
    }
  }
}

customElements.define('page-measure', PageMeasure);

export { PageMeasure };
