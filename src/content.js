class WebClipper {
  constructor() {
    this.isSelectionMode = false;
    this.selectionBox = null;
    this.startX = 0;
    this.startY = 0;
    this.currentX = 0;
    this.currentY = 0;
    this.isSelecting = false;
    this.selectedElement = null;
    this.hoverElement = null;
    this.originalOutline = {};
    
    this.init();
  }
  
  init() {
    this.injectStyles();
    this.setupMessageListener();
  }
  
  injectStyles() {
    if (document.getElementById('web-clipper-styles')) return;
    
    const style = document.createElement('style');
    style.id = 'web-clipper-styles';
    style.textContent = `
      .web-clipper-selection-box {
        position: fixed;
        border: 2px dashed #4285F4;
        background: rgba(66, 133, 244, 0.1);
        z-index: 2147483647;
        pointer-events: none;
        box-sizing: border-box;
      }
      
      .web-clipper-hover {
        outline: 2px solid #4285F4 !important;
        outline-offset: 2px !important;
        background: rgba(66, 133, 244, 0.1) !important;
        cursor: crosshair !important;
      }
      
      .web-clipper-selected {
        outline: 3px solid #34A853 !important;
        outline-offset: 2px !important;
        background: rgba(52, 168, 83, 0.1) !important;
      }
      
      .web-clipper-toolbar {
        position: fixed;
        z-index: 2147483647;
        background: white;
        border-radius: 8px;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
        padding: 8px;
        display: flex;
        gap: 8px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }
      
      .web-clipper-toolbar button {
        padding: 6px 12px;
        border: none;
        border-radius: 6px;
        cursor: pointer;
        font-size: 13px;
        font-weight: 500;
        transition: all 0.2s;
      }
      
      .web-clipper-btn-primary {
        background: #4285F4;
        color: white;
      }
      
      .web-clipper-btn-primary:hover {
        background: #3367D6;
      }
      
      .web-clipper-btn-secondary {
        background: #F1F3F4;
        color: #5F6368;
      }
      
      .web-clipper-btn-secondary:hover {
        background: #E8EAED;
      }
      
      .web-clipper-indicator {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 2147483647;
        background: #4285F4;
        color: white;
        padding: 10px 20px;
        border-radius: 24px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 14px;
        font-weight: 500;
        box-shadow: 0 4px 12px rgba(66, 133, 244, 0.4);
        animation: web-clipper-fade-in 0.3s ease;
      }
      
      @keyframes web-clipper-fade-in {
        from { opacity: 0; transform: translateY(-10px); }
        to { opacity: 1; transform: translateY(0); }
      }
      
      body.web-clipper-active {
        cursor: crosshair !important;
        user-select: none !important;
      }
      
      body.web-clipper-active * {
        cursor: crosshair !important;
      }
    `;
    document.head.appendChild(style);
  }
  
  setupMessageListener() {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      this.handleMessage(request, sendResponse);
      return true;
    });
  }
  
  handleMessage(request, sendResponse) {
    switch (request.type) {
      case 'toggle-selection-mode':
        this.toggleSelectionMode();
        sendResponse({ success: true });
        break;
      case 'clip-selection':
        this.clipSelection(request);
        sendResponse({ success: true });
        break;
      case 'clip-page':
        this.clipPage(request);
        sendResponse({ success: true });
        break;
      case 'clip-image':
        this.clipImage(request);
        sendResponse({ success: true });
        break;
    }
  }
  
  toggleSelectionMode() {
    if (this.isSelectionMode) {
      this.deactivateSelectionMode();
    } else {
      this.activateSelectionMode();
    }
  }
  
  activateSelectionMode() {
    this.isSelectionMode = true;
    document.body.classList.add('web-clipper-active');
    
    this.showIndicator('拖动鼠标选择要剪藏的区域，或点击元素选中。按 ESC 取消。');
    
    this.mouseDownHandler = (e) => this.handleMouseDown(e);
    this.mouseMoveHandler = (e) => this.handleMouseMove(e);
    this.mouseUpHandler = (e) => this.handleMouseUp(e);
    this.keyDownHandler = (e) => this.handleKeyDown(e);
    this.clickHandler = (e) => this.handleClick(e);
    
    document.addEventListener('mousedown', this.mouseDownHandler, true);
    document.addEventListener('mousemove', this.mouseMoveHandler, true);
    document.addEventListener('mouseup', this.mouseUpHandler, true);
    document.addEventListener('keydown', this.keyDownHandler, true);
    document.addEventListener('click', this.clickHandler, true);
  }
  
  deactivateSelectionMode() {
    this.isSelectionMode = false;
    document.body.classList.remove('web-clipper-active');
    
    this.removeSelectionBox();
    this.hideIndicator();
    this.removeToolbar();
    this.clearHoverEffect();
    
    if (this.selectedElement) {
      this.selectedElement.classList.remove('web-clipper-selected');
      this.selectedElement = null;
    }
    
    document.removeEventListener('mousedown', this.mouseDownHandler, true);
    document.removeEventListener('mousemove', this.mouseMoveHandler, true);
    document.removeEventListener('mouseup', this.mouseUpHandler, true);
    document.removeEventListener('keydown', this.keyDownHandler, true);
    document.removeEventListener('click', this.clickHandler, true);
  }
  
  showIndicator(text) {
    this.hideIndicator();
    const indicator = document.createElement('div');
    indicator.className = 'web-clipper-indicator';
    indicator.id = 'web-clipper-indicator';
    indicator.textContent = text;
    document.body.appendChild(indicator);
  }
  
  hideIndicator() {
    const indicator = document.getElementById('web-clipper-indicator');
    if (indicator) indicator.remove();
  }
  
  handleMouseDown(e) {
    if (e.button !== 0) return;
    
    this.isSelecting = true;
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.currentX = e.clientX;
    this.currentY = e.clientY;
    
    this.createSelectionBox();
    
    e.preventDefault();
    e.stopPropagation();
  }
  
  handleMouseMove(e) {
    if (!this.isSelecting) {
      this.updateHoverEffect(e.target);
      return;
    }
    
    this.currentX = e.clientX;
    this.currentY = e.clientY;
    this.updateSelectionBox();
    
    e.preventDefault();
    e.stopPropagation();
  }
  
  handleMouseUp(e) {
    if (!this.isSelecting) return;
    
    this.isSelecting = false;
    
    const width = Math.abs(this.currentX - this.startX);
    const height = Math.abs(this.currentY - this.startY);
    
    if (width < 10 && height < 10) {
      this.removeSelectionBox();
      return;
    }
    
    const elements = this.getElementsInSelection();
    if (elements.length > 0) {
      this.showToolbar(elements);
    } else {
      this.removeSelectionBox();
    }
    
    e.preventDefault();
    e.stopPropagation();
  }
  
  handleKeyDown(e) {
    if (e.key === 'Escape') {
      this.deactivateSelectionMode();
    }
  }
  
  handleClick(e) {
    if (this.isSelecting) return;
    
    const element = e.target;
    if (element.closest('.web-clipper-toolbar')) return;
    
    this.clearSelectedElement();
    this.selectedElement = element;
    element.classList.add('web-clipper-selected');
    
    this.showToolbar([element]);
    
    e.preventDefault();
    e.stopPropagation();
  }
  
  createSelectionBox() {
    this.removeSelectionBox();
    this.selectionBox = document.createElement('div');
    this.selectionBox.className = 'web-clipper-selection-box';
    document.body.appendChild(this.selectionBox);
    this.updateSelectionBox();
  }
  
  updateSelectionBox() {
    if (!this.selectionBox) return;
    
    const left = Math.min(this.startX, this.currentX);
    const top = Math.min(this.startY, this.currentY);
    const width = Math.abs(this.currentX - this.startX);
    const height = Math.abs(this.currentY - this.startY);
    
    this.selectionBox.style.left = left + 'px';
    this.selectionBox.style.top = top + 'px';
    this.selectionBox.style.width = width + 'px';
    this.selectionBox.style.height = height + 'px';
  }
  
  removeSelectionBox() {
    if (this.selectionBox) {
      this.selectionBox.remove();
      this.selectionBox = null;
    }
  }
  
  updateHoverEffect(element) {
    if (this.hoverElement && this.hoverElement !== element) {
      this.hoverElement.classList.remove('web-clipper-hover');
    }
    
    if (element !== document.body && element !== document.documentElement) {
      element.classList.add('web-clipper-hover');
      this.hoverElement = element;
    }
  }
  
  clearHoverEffect() {
    if (this.hoverElement) {
      this.hoverElement.classList.remove('web-clipper-hover');
      this.hoverElement = null;
    }
  }
  
  clearSelectedElement() {
    if (this.selectedElement) {
      this.selectedElement.classList.remove('web-clipper-selected');
      this.selectedElement = null;
    }
  }
  
  getElementsInSelection() {
    const left = Math.min(this.startX, this.currentX);
    const top = Math.min(this.startY, this.currentY);
    const right = Math.max(this.startX, this.currentX);
    const bottom = Math.max(this.startY, this.currentY);
    
    const elements = [];
    const allElements = document.querySelectorAll('p, h1, h2, h3, h4, h5, h6, img, div, span, article, section, li, blockquote');
    
    allElements.forEach(el => {
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      
      if (centerX >= left && centerX <= right && centerY >= top && centerY <= bottom) {
        const parentInList = elements.some(e => e.contains(el));
        if (!parentInList) {
          elements.push(el);
        }
      }
    });
    
    return elements;
  }
  
  showToolbar(elements) {
    this.removeToolbar();
    
    const toolbar = document.createElement('div');
    toolbar.className = 'web-clipper-toolbar';
    toolbar.id = 'web-clipper-toolbar';
    
    const rect = this.selectionBox ? this.selectionBox.getBoundingClientRect() : 
                 (elements[0] ? elements[0].getBoundingClientRect() : { top: 100, left: 100 });
    
    toolbar.style.top = Math.max(10, (rect.bottom || rect.top + 50) + 10) + 'px';
    toolbar.style.left = Math.max(10, (rect.left || 100)) + 'px';
    
    const clipBtn = document.createElement('button');
    clipBtn.className = 'web-clipper-btn-primary';
    clipBtn.textContent = '✂️ 剪藏';
    clipBtn.onclick = () => this.clipElements(elements);
    
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'web-clipper-btn-secondary';
    cancelBtn.textContent = '取消';
    cancelBtn.onclick = () => {
      this.removeToolbar();
      this.removeSelectionBox();
      this.clearSelectedElement();
    };
    
    toolbar.appendChild(clipBtn);
    toolbar.appendChild(cancelBtn);
    document.body.appendChild(toolbar);
  }
  
  removeToolbar() {
    const toolbar = document.getElementById('web-clipper-toolbar');
    if (toolbar) toolbar.remove();
  }
  
  clipElements(elements) {
    const html = elements.map(el => el.outerHTML).join('\n');
    const text = elements.map(el => el.textContent.trim()).filter(t => t).join('\n\n');
    
    const clip = {
      title: document.title,
      url: window.location.href,
      content: html,
      plainText: text,
      images: this.extractImages(elements),
      folderId: 'default',
      tags: []
    };
    
    this.saveClip(clip);
    this.deactivateSelectionMode();
  }
  
  extractImages(elements) {
    const images = [];
    elements.forEach(el => {
      const imgs = el.querySelectorAll ? el.querySelectorAll('img') : [el];
      imgs.forEach(img => {
        if (img.tagName === 'IMG' && img.src) {
          images.push({
            src: img.src,
            alt: img.alt || '',
            width: img.width,
            height: img.height
          });
        }
      });
    });
    return images;
  }
  
  clipSelection(request) {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;
    
    const range = selection.getRangeAt(0);
    const container = document.createElement('div');
    container.appendChild(range.cloneContents());
    
    const clip = {
      title: request.title || document.title,
      url: request.url || window.location.href,
      content: container.innerHTML,
      plainText: selection.toString(),
      images: [],
      folderId: 'default',
      tags: []
    };
    
    this.saveClip(clip);
  }
  
  clipPage(request) {
    const mainContent = this.findMainContent();
    const clip = {
      title: request.title || document.title,
      url: request.url || window.location.href,
      content: mainContent ? mainContent.outerHTML : document.body.innerHTML,
      plainText: mainContent ? mainContent.textContent : document.body.textContent,
      images: this.extractImages(document.body),
      folderId: 'default',
      tags: []
    };
    
    this.saveClip(clip);
  }
  
  clipImage(request) {
    const clip = {
      title: request.title || document.title,
      url: request.url || window.location.href,
      content: `<img src="${request.imageUrl}" />`,
      plainText: '',
      images: [{ src: request.imageUrl, alt: '', width: 0, height: 0 }],
      folderId: 'default',
      tags: []
    };
    
    this.saveClip(clip);
  }
  
  findMainContent() {
    const selectors = [
      'article', 'main', '[role="main"]', 
      '.post-content', '.article-content', '.entry-content',
      '#content', '.content', '#main-content'
    ];
    
    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (el && el.textContent.trim().length > 100) {
        return el;
      }
    }
    
    const paragraphs = document.querySelectorAll('p');
    if (paragraphs.length > 3) {
      const container = document.createElement('div');
      paragraphs.forEach(p => container.appendChild(p.cloneNode(true)));
      return container;
    }
    
    return document.body;
  }
  
  async saveClip(clip) {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'save-clip',
        clip
      });
      
      if (response.success) {
        this.showNotification('✓ 剪藏成功！');
      } else {
        this.showNotification('✗ 剪藏失败，请重试');
      }
    } catch (error) {
      this.showNotification('✗ 剪藏失败: ' + error.message);
    }
  }
  
  showNotification(text) {
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 2147483647;
      background: ${text.includes('✓') ? '#34A853' : '#EA4335'};
      color: white;
      padding: 12px 24px;
      border-radius: 8px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      font-weight: 500;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
      animation: web-clipper-fade-in 0.3s ease;
    `;
    notification.textContent = text;
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.style.animation = 'web-clipper-fade-in 0.3s ease reverse';
      setTimeout(() => notification.remove(), 300);
    }, 2000);
  }
}

if (!window.__webClipper) {
  window.__webClipper = new WebClipper();
}
