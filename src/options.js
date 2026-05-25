import './options.css';
import Exporter from './exporter.js';

class OptionsApp {
  constructor() {
    this.clips = [];
    this.folders = [];
    this.tags = [];
    this.settings = {};
    this.currentSection = 'clips';
    this.searchQuery = '';
    this.folderFilter = '';
    this.tagFilter = '';
    this.sortOrder = 'newest';
    this.exporter = new Exporter();
    
    this.init();
  }
  
  async init() {
    this.bindEvents();
    await this.loadData();
  }
  
  bindEvents() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => this.switchSection(btn.dataset.section));
    });
    
    document.getElementById('search-input').addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      this.renderClips();
    });
    
    document.getElementById('folder-filter').addEventListener('change', (e) => {
      this.folderFilter = e.target.value;
      this.renderClips();
    });
    
    document.getElementById('tag-filter').addEventListener('change', (e) => {
      this.tagFilter = e.target.value;
      this.renderClips();
    });
    
    document.getElementById('sort-select').addEventListener('change', (e) => {
      this.sortOrder = e.target.value;
      this.renderClips();
    });
    
    document.getElementById('export-btn').addEventListener('click', () => this.exportAll());
    document.getElementById('add-folder-btn').addEventListener('click', () => this.showFolderModal());
    document.getElementById('add-tag-btn').addEventListener('click', () => this.showTagModal());
    
    document.getElementById('modal-close').addEventListener('click', () => this.closeModal());
    document.getElementById('modal').addEventListener('click', (e) => {
      if (e.target.id === 'modal') this.closeModal();
    });
    
    document.getElementById('export-data-btn').addEventListener('click', () => this.exportData());
    document.getElementById('import-data-btn').addEventListener('click', () => this.importData());
    document.getElementById('clear-data-btn').addEventListener('click', () => this.clearData());
    document.getElementById('setting-preview').addEventListener('change', (e) => {
      this.updateSettings({ showPreview: e.target.checked });
    });
  }
  
  async loadData() {
    try {
      const [clips, folders, tags, settings] = await Promise.all([
        this.sendMessage({ type: 'get-clips' }),
        this.sendMessage({ type: 'get-folders' }),
        this.sendMessage({ type: 'get-tags' }),
        this.sendMessage({ type: 'get-settings' })
      ]);
      
      this.clips = clips?.clips || [];
      this.folders = folders?.folders || [];
      this.tags = tags?.tags || [];
      this.settings = settings?.settings || {};
      
      this.updateFilters();
      this.renderClips();
      this.renderFolders();
      this.renderTags();
      this.applySettings();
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
  
  switchSection(section) {
    this.currentSection = section;
    
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.section === section);
    });
    
    document.querySelectorAll('.section').forEach(sec => {
      sec.classList.toggle('active', sec.id === `section-${section}`);
    });
  }
  
  updateFilters() {
    const folderSelect = document.getElementById('folder-filter');
    const tagSelect = document.getElementById('tag-filter');
    
    folderSelect.innerHTML = '<option value="">所有文件夹</option>' +
      this.folders.map(f => `<option value="${f.id}">${this.escapeHtml(f.name)}</option>`).join('');
    
    tagSelect.innerHTML = '<option value="">所有标签</option>' +
      this.tags.map(t => `<option value="${t.id}">${this.escapeHtml(t.name)}</option>`).join('');
  }
  
  renderClips() {
    const container = document.getElementById('clips-grid');
    
    let filtered = [...this.clips];
    
    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase();
      filtered = filtered.filter(clip => 
        clip.title?.toLowerCase().includes(query) ||
        clip.plainText?.toLowerCase().includes(query) ||
        clip.url?.toLowerCase().includes(query)
      );
    }
    
    if (this.folderFilter) {
      filtered = filtered.filter(c => c.folderId === this.folderFilter);
    }
    
    if (this.tagFilter) {
      filtered = filtered.filter(c => c.tags?.includes(this.tagFilter));
    }
    
    if (this.sortOrder === 'newest') {
      filtered.sort((a, b) => b.createdAt - a.createdAt);
    } else {
      filtered.sort((a, b) => a.createdAt - b.createdAt);
    }
    
    if (filtered.length === 0) {
      container.innerHTML = this.getEmptyState('没有找到剪藏内容', '尝试调整搜索条件或筛选器');
      return;
    }
    
    container.innerHTML = filtered.map(clip => this.createClipCard(clip)).join('');
    
    container.querySelectorAll('.clip-card').forEach(card => {
      card.querySelector('.clip-title').addEventListener('click', () => {
        this.viewClip(card.dataset.id);
      });
      
      card.querySelector('.edit-btn').addEventListener('click', () => {
        this.showEditClipModal(card.dataset.id);
      });
      
      card.querySelector('.delete-btn').addEventListener('click', () => {
        this.deleteClip(card.dataset.id);
      });
      
      card.querySelector('.export-md-btn').addEventListener('click', () => {
        const clip = this.clips.find(c => c.id === card.dataset.id);
        if (clip) this.exporter.downloadAsMarkdown(clip);
      });
      
      card.querySelector('.export-pdf-btn').addEventListener('click', () => {
        const clip = this.clips.find(c => c.id === card.dataset.id);
        if (clip) this.exporter.downloadAsPDF(clip);
      });
    });
  }
  
  createClipCard(clip) {
    const folder = this.folders.find(f => f.id === clip.folderId);
    const clipTags = clip.tags?.map(tagId => {
      const tag = this.tags.find(t => t.id === tagId);
      return tag ? `<span class="tag-chip" style="background:${tag.color || '#E8F0FE'}; color:${tag.textColor || '#1967D2'}">${this.escapeHtml(tag.name)}</span>` : '';
    }).join('') || '';
    
    const hasImage = clip.images && clip.images.length > 0;
    const preview = this.settings.showPreview ? 
      `<div class="clip-preview">${this.escapeHtml(this.getPreview(clip.plainText || clip.content))}</div>` : '';
    
    return `
      <div class="clip-card" data-id="${clip.id}">
        ${hasImage ? `<div class="clip-image"><img src="${clip.images[0].src}" alt=""></div>` : ''}
        <div class="clip-body">
          <div class="clip-header">
            <h3 class="clip-title">${this.escapeHtml(clip.title || '未命名剪藏')}</h3>
            <div class="clip-actions">
              <button class="action-btn edit-btn" title="编辑">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" fill="#5F6368"/>
                </svg>
              </button>
              <button class="action-btn export-md-btn" title="导出 Markdown">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" fill="#5F6368"/>
                </svg>
              </button>
              <button class="action-btn export-pdf-btn" title="导出 PDF">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" fill="#5F6368"/>
                </svg>
              </button>
              <button class="action-btn delete-btn" title="删除">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" fill="#5F6368"/>
                </svg>
              </button>
            </div>
          </div>
          ${preview}
          <div class="clip-footer">
            ${folder ? `<span class="clip-folder" style="color:${folder.color}">${this.escapeHtml(folder.name)}</span>` : ''}
            ${clipTags}
            <span class="clip-time">${this.getTimeAgo(clip.createdAt)}</span>
          </div>
        </div>
      </div>
    `;
  }
  
  renderFolders() {
    const container = document.getElementById('folders-list');
    
    if (this.folders.length === 0) {
      container.innerHTML = this.getEmptyState('还没有文件夹', '点击"新建文件夹"创建');
      return;
    }
    
    container.innerHTML = this.folders.map(folder => {
      const count = this.clips.filter(c => c.folderId === folder.id).length;
      return `
        <div class="folder-card" data-id="${folder.id}" style="border-left: 4px solid ${folder.color}">
          <div class="folder-info">
            <div class="folder-name">${this.escapeHtml(folder.name)}</div>
            <div class="folder-count">${count} 条剪藏</div>
          </div>
          <div class="folder-actions">
            <button class="action-btn" data-action="edit" title="编辑">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" fill="#5F6368"/>
              </svg>
            </button>
            ${folder.id !== 'default' ? `<button class="action-btn" data-action="delete" title="删除">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" fill="#5F6368"/>
              </svg>
            </button>` : ''}
          </div>
        </div>
      `;
    }).join('');
    
    container.querySelectorAll('.folder-card').forEach(card => {
      const id = card.dataset.id;
      
      card.querySelector('[data-action="edit"]')?.addEventListener('click', () => {
        const folder = this.folders.find(f => f.id === id);
        if (folder) this.showFolderModal(folder);
      });
      
      card.querySelector('[data-action="delete"]')?.addEventListener('click', () => {
        this.deleteFolder(id);
      });
    });
  }
  
  renderTags() {
    const container = document.getElementById('tags-grid');
    
    if (this.tags.length === 0) {
      container.innerHTML = this.getEmptyState('还没有标签', '点击"新建标签"创建');
      return;
    }
    
    container.innerHTML = `<div class="tags-container">${
      this.tags.map(tag => {
        const count = this.clips.filter(c => c.tags?.includes(tag.id)).length;
        return `
          <div class="tag-card" data-id="${tag.id}" style="background:${tag.color || '#E8F0FE'}">
            <div class="tag-info">
              <span class="tag-name" style="color:${tag.textColor || '#1967D2'}">${this.escapeHtml(tag.name)}</span>
              <span class="tag-count">${count}</span>
            </div>
            <div class="tag-actions">
              <button class="tag-action-btn" data-action="edit">✏️</button>
              <button class="tag-action-btn" data-action="delete">🗑️</button>
            </div>
          </div>
        `;
      }).join('')
    }</div>`;
    
    container.querySelectorAll('.tag-card').forEach(card => {
      const id = card.dataset.id;
      
      card.querySelector('[data-action="edit"]')?.addEventListener('click', () => {
        const tag = this.tags.find(t => t.id === id);
        if (tag) this.showTagModal(tag);
      });
      
      card.querySelector('[data-action="delete"]')?.addEventListener('click', () => {
        this.deleteTag(id);
      });
    });
  }
  
  applySettings() {
    document.getElementById('setting-preview').checked = this.settings.showPreview !== false;
  }
  
  async updateSettings(updates) {
    try {
      const response = await this.sendMessage({ type: 'update-settings', updates });
      if (response?.success) {
        this.settings = { ...this.settings, ...updates };
        this.renderClips();
      }
    } catch (error) {
      console.error('Failed to update settings:', error);
    }
  }
  
  viewClip(id) {
    const clip = this.clips.find(c => c.id === id);
    if (!clip) return;
    
    const w = window.open('', '_blank');
    w.document.write(this.getClipDetailHTML(clip));
    w.document.close();
  }
  
  getClipDetailHTML(clip) {
    const folder = this.folders.find(f => f.id === clip.folderId);
    const tags = clip.tags?.map(tagId => {
      const tag = this.tags.find(t => t.id === tagId);
      return tag ? `<span class="tag-chip" style="background:${tag.color || '#E8F0FE'}; color:${tag.textColor || '#1967D2'}">${this.escapeHtml(tag.name)}</span>` : '';
    }).join('') || '';
    
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${this.escapeHtml(clip.title || '剪藏内容')}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; color: #333; line-height: 1.6; }
  .header { border-bottom: 2px solid #4285F4; padding-bottom: 20px; margin-bottom: 30px; }
  .title { font-size: 24px; font-weight: 600; margin-bottom: 10px; }
  .meta { color: #666; font-size: 14px; }
  .meta a { color: #4285F4; text-decoration: none; }
  .tags { margin-top: 10px; }
  .tag-chip { display: inline-block; padding: 4px 8px; border-radius: 4px; margin-right: 6px; font-size: 12px; }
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
      ${folder ? `<br>文件夹: ${this.escapeHtml(folder.name)}` : ''}
    </div>
    <div class="tags">${tags}</div>
  </div>
  <div class="content">${clip.content || ''}</div>
</body>
</html>`;
  }
  
  showEditClipModal(clipId) {
    const clip = this.clips.find(c => c.id === clipId);
    if (!clip) return;
    
    this.showModal('编辑剪藏', `
      <div class="form-group">
        <label>标题</label>
        <input type="text" id="edit-title" value="${this.escapeHtml(clip.title || '')}">
      </div>
      <div class="form-group">
        <label>文件夹</label>
        <select id="edit-folder">
          ${this.folders.map(f => `<option value="${f.id}" ${f.id === clip.folderId ? 'selected' : ''}>${this.escapeHtml(f.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>标签</label>
        <div class="tags-select">
          ${this.tags.map(t => `
            <label class="tag-option">
              <input type="checkbox" value="${t.id}" ${clip.tags?.includes(t.id) ? 'checked' : ''}>
              <span style="background:${t.color || '#E8F0FE'}; color:${t.textColor || '#1967D2'}">${this.escapeHtml(t.name)}</span>
            </label>
          `).join('')}
        </div>
      </div>
    `, [
      { text: '取消', class: 'btn-secondary', action: () => this.closeModal() },
      { text: '保存', class: 'btn-primary', action: () => this.saveClipChanges(clipId) }
    ]);
  }
  
  async saveClipChanges(clipId) {
    const title = document.getElementById('edit-title').value;
    const folderId = document.getElementById('edit-folder').value;
    const tags = Array.from(document.querySelectorAll('#modal-body input[type="checkbox"]:checked'))
      .map(cb => cb.value);
    
    try {
      const response = await this.sendMessage({
        type: 'update-clip',
        id: clipId,
        updates: { title, folderId, tags }
      });
      
      if (response?.success) {
        const index = this.clips.findIndex(c => c.id === clipId);
        if (index > -1) {
          this.clips[index] = { ...this.clips[index], title, folderId, tags };
        }
        this.renderClips();
        this.closeModal();
      }
    } catch (error) {
      console.error('Failed to update clip:', error);
    }
  }
  
  showFolderModal(folder = null) {
    const colors = ['#4285F4', '#EA4335', '#FBBC04', '#34A853', '#F09300', '#46BDC6', '#7B1FA2'];
    const isEdit = !!folder;
    
    this.showModal(isEdit ? '编辑文件夹' : '新建文件夹', `
      <div class="form-group">
        <label>名称</label>
        <input type="text" id="folder-name" value="${folder?.name || ''}" placeholder="文件夹名称">
      </div>
      <div class="form-group">
        <label>颜色</label>
        <div class="color-picker">
          ${colors.map(c => `
            <div class="color-option ${folder?.color === c ? 'selected' : ''}" style="background:${c}" data-color="${c}"></div>
          `).join('')}
        </div>
      </div>
    `, [
      { text: '取消', class: 'btn-secondary', action: () => this.closeModal() },
      { text: isEdit ? '保存' : '创建', class: 'btn-primary', action: () => this.saveFolder(folder?.id) }
    ]);
    
    document.querySelectorAll('.color-option').forEach(option => {
      option.addEventListener('click', () => {
        document.querySelectorAll('.color-option').forEach(o => o.classList.remove('selected'));
        option.classList.add('selected');
      });
    });
  }
  
  async saveFolder(folderId) {
    const name = document.getElementById('folder-name').value.trim();
    const color = document.querySelector('.color-option.selected')?.dataset.color || '#4285F4';
    
    if (!name) {
      alert('请输入文件夹名称');
      return;
    }
    
    try {
      if (folderId) {
        const response = await this.sendMessage({
          type: 'update-folder',
          id: folderId,
          updates: { name, color }
        });
        
        if (response?.success) {
          const index = this.folders.findIndex(f => f.id === folderId);
          if (index > -1) {
            this.folders[index] = { ...this.folders[index], name, color };
          }
        }
      } else {
        const response = await this.sendMessage({
          type: 'save-folder',
          folder: { name, color }
        });
        
        if (response?.folder) {
          this.folders.push(response.folder);
        }
      }
      
      this.updateFilters();
      this.renderFolders();
      this.closeModal();
    } catch (error) {
      console.error('Failed to save folder:', error);
    }
  }
  
  async deleteFolder(id) {
    if (!confirm('确定要删除此文件夹吗？该文件夹下的剪藏将移至"默认文件夹"。')) return;
    
    try {
      const response = await this.sendMessage({ type: 'delete-folder', id });
      
      if (response?.success) {
        this.folders = this.folders.filter(f => f.id !== id);
        this.clips = this.clips.map(c => c.folderId === id ? { ...c, folderId: 'default' } : c);
        this.updateFilters();
        this.renderFolders();
        this.renderClips();
      }
    } catch (error) {
      console.error('Failed to delete folder:', error);
    }
  }
  
  showTagModal(tag = null) {
    const colors = [
      { bg: '#E8F0FE', text: '#1967D2' },
      { bg: '#FCE8E6', text: '#C5221F' },
      { bg: '#FEF7E0', text: '#B06000' },
      { bg: '#E6F4EA', text: '#137333' },
      { bg: '#FEE9D3', text: '#A14200' },
      { bg: '#E0F7FA', text: '#00838F' },
      { bg: '#F3E8FD', text: '#6B21A8' }
    ];
    const isEdit = !!tag;
    
    this.showModal(isEdit ? '编辑标签' : '新建标签', `
      <div class="form-group">
        <label>名称</label>
        <input type="text" id="tag-name" value="${tag?.name || ''}" placeholder="标签名称">
      </div>
      <div class="form-group">
        <label>颜色</label>
        <div class="color-picker">
          ${colors.map(c => `
            <div class="color-option ${tag?.color === c.bg ? 'selected' : ''}" 
                 style="background:${c.bg}" 
                 data-bg="${c.bg}" 
                 data-text="${c.text}">
              <span style="color:${c.text}">A</span>
            </div>
          `).join('')}
        </div>
      </div>
    `, [
      { text: '取消', class: 'btn-secondary', action: () => this.closeModal() },
      { text: isEdit ? '保存' : '创建', class: 'btn-primary', action: () => this.saveTag(tag?.id) }
    ]);
    
    document.querySelectorAll('.color-option').forEach(option => {
      option.addEventListener('click', () => {
        document.querySelectorAll('.color-option').forEach(o => o.classList.remove('selected'));
        option.classList.add('selected');
      });
    });
  }
  
  async saveTag(tagId) {
    const name = document.getElementById('tag-name').value.trim();
    const selected = document.querySelector('.color-option.selected');
    const color = selected?.dataset.bg || '#E8F0FE';
    const textColor = selected?.dataset.text || '#1967D2';
    
    if (!name) {
      alert('请输入标签名称');
      return;
    }
    
    try {
      if (tagId) {
        const response = await this.sendMessage({
          type: 'save-tag',
          tag: { id: tagId, name, color, textColor }
        });
        
        const index = this.tags.findIndex(t => t.id === tagId);
        if (index > -1) {
          this.tags[index] = { ...this.tags[index], name, color, textColor };
        }
      } else {
        const response = await this.sendMessage({
          type: 'save-tag',
          tag: { name, color, textColor }
        });
        
        if (response?.tag) {
          this.tags.push(response.tag);
        }
      }
      
      this.updateFilters();
      this.renderTags();
      this.closeModal();
    } catch (error) {
      console.error('Failed to save tag:', error);
    }
  }
  
  async deleteTag(id) {
    if (!confirm('确定要删除此标签吗？')) return;
    
    try {
      const response = await this.sendMessage({ type: 'delete-tag', id });
      
      if (response?.success) {
        this.tags = this.tags.filter(t => t.id !== id);
        this.clips = this.clips.map(c => ({
          ...c,
          tags: c.tags?.filter(t => t !== id) || []
        }));
        this.updateFilters();
        this.renderTags();
        this.renderClips();
      }
    } catch (error) {
      console.error('Failed to delete tag:', error);
    }
  }
  
  async deleteClip(id) {
    if (!confirm('确定要删除这条剪藏吗？')) return;
    
    try {
      const response = await this.sendMessage({ type: 'delete-clip', id });
      
      if (response?.success) {
        this.clips = this.clips.filter(c => c.id !== id);
        this.renderClips();
      }
    } catch (error) {
      console.error('Failed to delete clip:', error);
    }
  }
  
  async exportAll() {
    const data = { clips: this.clips, folders: this.folders, tags: this.tags, exportedAt: Date.now() };
    this.exporter.downloadAsJSON(data);
  }
  
  async exportData() {
    try {
      const response = await this.sendMessage({ type: 'export-data' });
      
      if (response?.data) {
        const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `web-clipper-backup-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error('Failed to export data:', error);
    }
  }
  
  importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const data = JSON.parse(event.target.result);
          if (!confirm('确定要导入数据吗？这将覆盖现有数据。')) return;
          
          const response = await this.sendMessage({ type: 'import-data', data });
          
          if (response?.success) {
            alert('数据导入成功！');
            await this.loadData();
          }
        } catch (error) {
          alert('导入失败：无效的 JSON 文件');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }
  
  async clearData() {
    if (!confirm('确定要清除所有数据吗？此操作不可恢复！')) return;
    if (!confirm('再次确认：真的要清除所有数据吗？')) return;
    
    try {
      const response = await this.sendMessage({ type: 'clear-all' });
      
      if (response?.success) {
        alert('数据已清除');
        await this.loadData();
      }
    } catch (error) {
      console.error('Failed to clear data:', error);
    }
  }
  
  showModal(title, content, buttons = []) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = content;
    
    const footer = document.getElementById('modal-footer');
    footer.innerHTML = buttons.map(btn => 
      `<button class="btn ${btn.class}">${btn.text}</button>`
    ).join('');
    
    footer.querySelectorAll('.btn').forEach((btn, index) => {
      btn.addEventListener('click', buttons[index].action);
    });
    
    document.getElementById('modal').classList.add('active');
  }
  
  closeModal() {
    document.getElementById('modal').classList.remove('active');
  }
  
  getEmptyState(title, subtitle) {
    return `
      <div class="empty-state">
        <div class="empty-icon">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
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
    return text.length > 150 ? text.substring(0, 150) + '...' : text;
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
}

document.addEventListener('DOMContentLoaded', () => {
  new OptionsApp();
});
