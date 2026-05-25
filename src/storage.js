const STORAGE_KEYS = {
  CLIPS: 'clips',
  FOLDERS: 'folders',
  TAGS: 'tags',
  SETTINGS: 'settings'
};

const DEFAULT_FOLDERS = [
  { id: 'default', name: '默认文件夹', color: '#4285F4', createdAt: Date.now() }
];

const DEFAULT_SETTINGS = {
  theme: 'light',
  showPreview: true,
  autoTag: false
};

class StorageManager {
  async getClips() {
    const result = await chrome.storage.local.get(STORAGE_KEYS.CLIPS);
    return result[STORAGE_KEYS.CLIPS] || [];
  }

  async saveClip(clip) {
    const clips = await this.getClips();
    clip.id = clip.id || this.generateId();
    clip.createdAt = clip.createdAt || Date.now();
    clip.updatedAt = Date.now();
    clips.unshift(clip);
    await chrome.storage.local.set({ [STORAGE_KEYS.CLIPS]: clips });
    return clip;
  }

  async updateClip(id, updates) {
    const clips = await this.getClips();
    const index = clips.findIndex(c => c.id === id);
    if (index > -1) {
      clips[index] = { ...clips[index], ...updates, updatedAt: Date.now() };
      await chrome.storage.local.set({ [STORAGE_KEYS.CLIPS]: clips });
      return clips[index];
    }
    return null;
  }

  async deleteClip(id) {
    const clips = await this.getClips();
    const filtered = clips.filter(c => c.id !== id);
    await chrome.storage.local.set({ [STORAGE_KEYS.CLIPS]: filtered });
    return filtered.length !== clips.length;
  }

  async getClipById(id) {
    const clips = await this.getClips();
    return clips.find(c => c.id === id) || null;
  }

  async getFolders() {
    const result = await chrome.storage.local.get(STORAGE_KEYS.FOLDERS);
    return result[STORAGE_KEYS.FOLDERS] || DEFAULT_FOLDERS;
  }

  async saveFolder(folder) {
    const folders = await this.getFolders();
    folder.id = folder.id || this.generateId();
    folder.createdAt = folder.createdAt || Date.now();
    folders.push(folder);
    await chrome.storage.local.set({ [STORAGE_KEYS.FOLDERS]: folders });
    return folder;
  }

  async updateFolder(id, updates) {
    const folders = await this.getFolders();
    const index = folders.findIndex(f => f.id === id);
    if (index > -1) {
      folders[index] = { ...folders[index], ...updates };
      await chrome.storage.local.set({ [STORAGE_KEYS.FOLDERS]: folders });
      return folders[index];
    }
    return null;
  }

  async deleteFolder(id) {
    const folders = await this.getFolders();
    if (id === 'default') return false;
    const filtered = folders.filter(f => f.id !== id);
    await chrome.storage.local.set({ [STORAGE_KEYS.FOLDERS]: filtered });
    
    const clips = await this.getClips();
    const updatedClips = clips.map(c => 
      c.folderId === id ? { ...c, folderId: 'default' } : c
    );
    await chrome.storage.local.set({ [STORAGE_KEYS.CLIPS]: updatedClips });
    
    return true;
  }

  async getTags() {
    const result = await chrome.storage.local.get(STORAGE_KEYS.TAGS);
    return result[STORAGE_KEYS.TAGS] || [];
  }

  async saveTag(tag) {
    const tags = await this.getTags();
    tag.id = tag.id || this.generateId();
    tag.createdAt = tag.createdAt || Date.now();
    tags.push(tag);
    await chrome.storage.local.set({ [STORAGE_KEYS.TAGS]: tags });
    return tag;
  }

  async deleteTag(id) {
    const tags = await this.getTags();
    const filtered = tags.filter(t => t.id !== id);
    await chrome.storage.local.set({ [STORAGE_KEYS.TAGS]: filtered });
    
    const clips = await this.getClips();
    const updatedClips = clips.map(c => ({
      ...c,
      tags: c.tags ? c.tags.filter(t => t !== id) : []
    }));
    await chrome.storage.local.set({ [STORAGE_KEYS.CLIPS]: updatedClips });
    
    return true;
  }

  async getSettings() {
    const result = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
    return { ...DEFAULT_SETTINGS, ...(result[STORAGE_KEYS.SETTINGS] || {}) };
  }

  async updateSettings(updates) {
    const settings = await this.getSettings();
    const newSettings = { ...settings, ...updates };
    await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: newSettings });
    return newSettings;
  }

  async searchClips(query) {
    const clips = await this.getClips();
    if (!query) return clips;
    
    const lowerQuery = query.toLowerCase();
    return clips.filter(clip => {
      const inTitle = clip.title?.toLowerCase().includes(lowerQuery);
      const inContent = clip.content?.toLowerCase().includes(lowerQuery);
      const inUrl = clip.url?.toLowerCase().includes(lowerQuery);
      const inTags = clip.tags?.some(tagId => {
        return false;
      });
      return inTitle || inContent || inUrl || inTags;
    });
  }

  async getClipsByFolder(folderId) {
    const clips = await this.getClips();
    return clips.filter(c => c.folderId === folderId);
  }

  async getClipsByTag(tagId) {
    const clips = await this.getClips();
    return clips.filter(c => c.tags?.includes(tagId));
  }

  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  async exportData() {
    const clips = await this.getClips();
    const folders = await this.getFolders();
    const tags = await this.getTags();
    const settings = await this.getSettings();
    
    return { clips, folders, tags, settings, exportedAt: Date.now() };
  }

  async importData(data) {
    if (data.clips) {
      await chrome.storage.local.set({ [STORAGE_KEYS.CLIPS]: data.clips });
    }
    if (data.folders) {
      await chrome.storage.local.set({ [STORAGE_KEYS.FOLDERS]: data.folders });
    }
    if (data.tags) {
      await chrome.storage.local.set({ [STORAGE_KEYS.TAGS]: data.tags });
    }
    if (data.settings) {
      await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: data.settings });
    }
    return true;
  }

  async clearAll() {
    await chrome.storage.local.clear();
    return true;
  }
}

export default StorageManager;
