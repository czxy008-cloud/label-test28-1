import './popup.css';

class PopupApp {
  constructor() {
    this.clips = [];
    this.folders = [];
    this.tags = [];
    this.currentTab = 'recent';
    this.searchQuery = '';
    
    this.init();
  }
  
  async init() {
    this.bindEvents();
    await this.loadData();
  }
  
  bindEvents() {
    document.getElementById('start-clip-btn').addEventListener('click', () => this.startClipping());
    document.getElementById('open-options-btn').addEventListener('click', () => this.openOptions());
    document.getElementById('search-input').addEventListener('input', (e) => this.handleSearch(e));
    
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
    });
  }
  
  async loadData() {
    try {
      const [clips, folders, tags] = await Promise.all([
        this.sendMessage({ type: 'get-clips' }),
        this.sendMessage({ type: 'get-folders' }),
        this.sendMessage({ type: 'get-tags' })
      ]);
      
      this.clips = clips?.clips || [];
      this.folders = folders?.folders || [];
      this.tags = tags?.tags || [];
      
      this.renderClips();
      this.renderFolders();
      this.renderTags();
    } catch (error) {
      console.error('Failed to load data:', error);
    }
  }
  
  sendMessage(message) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(message, (response) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve(response);
        }
      });
    });
  }
  
  async startClipping() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      chrome.tabs.sendMessage(tab.id, { type: 'toggle-selection-mode' }, () => {
        if (chrome.runtime.lastError) {
          chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['content.js']
          }, () => {
            setTimeout(() => {
              chrome.tabs.sendMessage(tab.id, { type: 'toggle-selection-mode' });
            }, 100);
          });
        }
      });
      
      window.close();
    } catch (error) {
      console.error('Failed to start clipping:', error);
    }
  }
  
  openOptions() {
    chrome.runtime.openOptionsPage();
    window.close();
  }
  
  switchTab(tab) {
    this.currentTab = tab;
    
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    
    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.toggle('active', content.id === `tab-${tab}`);
    });
  }
  
  handleSearch(e) {
    this.searchQuery = e.target.value;
    
    if (this.searchQuery) {
      this.searchClips(this.searchQuery);
    } else {
      this.renderClips();
    }
  }
  
  async searchClips(query) {
    try {
      const response = await this.sendMessage({
        type: 'search-clips', query
      });
      
      if (response?.clips) {
        this.renderClips(response.clips);
      }
    } catch (error) {
      console.error('Search failed:', error);
    }
  }
  
  renderClips(clipsToRender = null) {
    const container = document.getElementById('clips-list');
    const clips = clipsToRender || this.clips;
    
    if (clips.length === 0) {
      container.innerHTML = this.getEmptyState('还没有剪藏内容', '点击"开始剪藏"按钮来剪藏网页内容');
      return;
    }
    
    container.innerHTML = clips.map(clip => this.createClipCard(clip)).join('');
    
    container.querySelectorAll('.clip-card').forEach(card => {
      card.addEventListener('click', () => {
        const clipId = card.dataset.id;
        this.openClipDetail(clipId);
      });
      
      card.querySelector('.delete-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        const clipId = card.dataset.id;
        this.deleteClip(clipId, card);
      });
    });
  }
  
  createClipCard(clip) {
    const folder = this.folders.find(f => f.id === clip.folderId);
    const timeAgo = this.getTimeAgo(clip.createdAt);
    const preview = this.getPreview(clip.plainText || clip.content);
    const hasImage = clip.images && clip.images.length > 0;
    
    return `
      <div class="clip-card" data-id="${clip.id}">
        ${hasImage ? `<div class="clip-image"><img src="${clip.images[0].src}" alt=""></div>` : ''}
        <div class="clip-content">
          <div class="clip-title">${this.escapeHtml(clip.title || '未命名剪藏')}</div>
          <div class="clip-preview">${this.escapeHtml(preview)}</div>
          <div class="clip-meta">
            ${folder ? `<span class="clip-folder" style="color:${folder.color}">${this.escapeHtml(folder.name)}</span>` : ''}
            <span class="clip-time">${timeAgo}</span>
          </div>
        </div>
        <button class="delete-btn" title="删除">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" fill="#9AA0A6"/>
          </svg>
        </button>
      </div>
    `;
  }
  
  renderFolders() {
    const container = document.getElementById('folders-list');
    
    if (this.folders.length === 0) {
      container.innerHTML = this.getEmptyState('还没有文件夹', '在管理页面创建文件夹');
      return;
    }
    
    container.innerHTML = this.folders.map(folder => {
      const count = this.clips.filter(c => c.folderId === folder.id).length;
      return `
        <div class="folder-card" style="border-left: 4px solid ${folder.color}">
          <div class="folder-info">
            <div class="folder-name">${this.escapeHtml(folder.name)}</div>
            <div class="folder-count">${count} 条剪藏</div>
          </div>
        </div>
      `;
    }).join('');
  }
  
  renderTags() {
    const container = document.getElementById('tags-list');
    
    if (this.tags.length === 0) {
      container.innerHTML = this.getEmptyState('还没有标签', '在管理页面创建标签');
      return;
    }
    
    container.innerHTML = `<div class="tags-container">${
      this.tags.map(tag => {
        const count = this.clips.filter(c => c.tags?.includes(tag.id)).length;
        return `
          <div class="tag-item" style="background:${tag.color || '#E8F0FE'}; color:${tag.textColor || '#1967D2'}">
            <span>${this.escapeHtml(tag.name)}</span>
            <span class="tag-count">${count}</span>
          </div>
        `;
      }).join('')
    }</div>`;
  }
  
  getEmptyState(title, subtitle) {
    return `
      <div class="empty-state">
        <div class="empty-icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
            <path d="M9.5 3L7 5.5V21h10V5.5L14.5 3H9.5Z" fill="#E8EAED"/>
            <rect x="6" y="5" width="12" height="2" rx="1" fill="#E8EAED"/>
            <path d="M12 10v6M9 13h6" stroke="#9AA0A6" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </div>
        <div class="empty-title">${title}</div>
        <div class="empty-subtitle">${subtitle}</div>
      </div>
    `;
  }
  
  getPreview(content) {
    if (!content) return '';
    const text = content.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    return text.length > 100 ? text.substring(0, 100) + '...' : text;
  }
  
  getTimeAgo(timestamp) {
    const now = Date.now() - timestamp;
    const seconds = Math.floor(now / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (seconds < 60) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    if (hours < 24) return `${hours}小时前`;
    if (days < 7) return `${days}天前`;
    return new Date(timestamp).toLocaleDateString();
  }
  
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
  }
  
  openClipDetail(clipId) {
    const clip = this.clips.find(c => c.id === clipId);
    if (!clip) return;
    
    const w = window.open('', '_blank');
    w.document.write(this.getClipDetailHTML(clip));
    w.document.close();
  }
  
  getClipDetailHTML(clip) {
    const tags = clip.tags?.map(tagId => {
      const tag = this.tags.find(t => t.id === tagId);
      return tag ? `<span class="tag-item" style="background:${tag.color || '#E8F0FE'}; color:${tag.textColor || '#1967D2'}">${this.escapeHtml(tag.name)}</span>` : '';
    }).join('') || '';
    
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${this.escapeHtml(clip.title || '剪藏内容')}</title>
<style>
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    max-width: 800px;
    margin: 0 auto;
    padding: 40px;
    color: #333;
    line-height: 1.6;
  }
  .header { border-bottom: 2px solid #4285F4; padding-bottom: 20px; margin-bottom: 30px; }
  .title { font-size: 24px; font-weight: 600; margin-bottom: 10px; }
  .meta { color: #666; font-size: 14px; }
  .meta a { color: #4285F4; text-decoration: none; }
  .tags { margin-top: 10px; }
  .tag-item { display: inline-block; padding: 4px 8px; border-radius: 4px; margin-right: 6px; font-size: 12px; }
  .content { font-size: 16px; }
  .content img { max-width: 100%; height: auto; }
</style>
</head>
<body>
  <div class="header">
    <div class="title">${this.escapeHtml(clip.title || '未命名剪藏')}</div>
    <div class="meta">
      来源: <a href="${clip.url}">${this.escapeHtml(clip.url)}</a><br>
      剪藏时间: ${new Date(clip.createdAt).toLocaleString()}
    </div>
    <div class="tags">${tags}</div>
  </div>
  <div class="content">${clip.content || ''}</div>
</body>
</html>`;
  }
  
  async deleteClip(clipId, card) {
    if (!confirm('确定要删除这条剪藏吗？')) return;
    
    try {
      const response = await this.sendMessage({ type: 'delete-clip', id: clipId });
      
      if (response?.success) {
        card.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
          this.clips = this.clips.filter(c => c.id !== clipId);
          this.renderClips();
        }, 300);
      }
    } catch (error) {
      console.error('Delete failed:', error);
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new PopupApp();
});
