import StorageManager from './storage.js';

const storage = new StorageManager();

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get('initialized', (result) => {
    if (!result.initialized) {
      chrome.storage.local.set({ initialized: true });
      chrome.storage.local.set({ clips: [] });
      chrome.storage.local.set({
        folders: [
          { id: 'default', name: '默认文件夹', color: '#4285F4', createdAt: Date.now() }
        ]
      });
      chrome.storage.local.set({ tags: [] });
      chrome.storage.local.set({
        settings: { theme: 'light', showPreview: true, autoTag: false }
      });
    }
  });

  chrome.contextMenus.create({
    id: 'clip-selection',
    title: '剪藏选中内容',
    contexts: ['selection']
  });

  chrome.contextMenus.create({
    id: 'clip-page',
    title: '剪藏当前页面',
    contexts: ['page']
  });

  chrome.contextMenus.create({
    id: 'clip-image',
    title: '剪藏图片',
    contexts: ['image']
  });

  chrome.contextMenus.create({
    id: 'open-options',
    title: '打开剪藏管理',
    contexts: ['action']
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'clip-selection' && info.selectionText) {
    sendClipMessage(tab.id, {
      type: 'clip-selection',
      text: info.selectionText,
      url: tab.url,
      title: tab.title
    });
  } else if (info.menuItemId === 'clip-page') {
    sendClipMessage(tab.id, {
      type: 'clip-page',
      url: tab.url,
      title: tab.title
    });
  } else if (info.menuItemId === 'clip-image' && info.srcUrl) {
    sendClipMessage(tab.id, {
      type: 'clip-image',
      imageUrl: info.srcUrl,
      url: tab.url,
      title: tab.title
    });
  } else if (info.menuItemId === 'open-options') {
    chrome.runtime.openOptionsPage();
  }
});

function sendClipMessage(tabId, message) {
  chrome.tabs.sendMessage(tabId, message, (response) => {
    if (chrome.runtime.lastError) {
      chrome.scripting.executeScript({
        target: { tabId },
        files: ['content.js']
      }, () => {
        setTimeout(() => {
          chrome.tabs.sendMessage(tabId, message);
        }, 100);
      });
    }
  });
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  handleMessage(request, sender, sendResponse);
  return true;
});

async function handleMessage(request, sender, sendResponse) {
  try {
    switch (request.type) {
      case 'save-clip': {
        const clip = await storage.saveClip(request.clip);
        sendResponse({ success: true, clip });
        break;
      }
      case 'get-clips': {
        const clips = await storage.getClips();
        sendResponse({ success: true, clips });
        break;
      }
      case 'get-clip': {
        const clip = await storage.getClipById(request.id);
        sendResponse({ success: true, clip });
        break;
      }
      case 'update-clip': {
        const clip = await storage.updateClip(request.id, request.updates);
        sendResponse({ success: true, clip });
        break;
      }
      case 'delete-clip': {
        const result = await storage.deleteClip(request.id);
        sendResponse({ success: result });
        break;
      }
      case 'search-clips': {
        const clips = await storage.searchClips(request.query);
        sendResponse({ success: true, clips });
        break;
      }
      case 'get-folders': {
        const folders = await storage.getFolders();
        sendResponse({ success: true, folders });
        break;
      }
      case 'save-folder': {
        const folder = await storage.saveFolder(request.folder);
        sendResponse({ success: true, folder });
        break;
      }
      case 'update-folder': {
        const folder = await storage.updateFolder(request.id, request.updates);
        sendResponse({ success: true, folder });
        break;
      }
      case 'delete-folder': {
        const result = await storage.deleteFolder(request.id);
        sendResponse({ success: result });
        break;
      }
      case 'get-tags': {
        const tags = await storage.getTags();
        sendResponse({ success: true, tags });
        break;
      }
      case 'save-tag': {
        const tag = await storage.saveTag(request.tag);
        sendResponse({ success: true, tag });
        break;
      }
      case 'delete-tag': {
        const result = await storage.deleteTag(request.id);
        sendResponse({ success: result });
        break;
      }
      case 'get-settings': {
        const settings = await storage.getSettings();
        sendResponse({ success: true, settings });
        break;
      }
      case 'update-settings': {
        const settings = await storage.updateSettings(request.updates);
        sendResponse({ success: true, settings });
        break;
      }
      case 'get-clips-by-folder': {
        const clips = await storage.getClipsByFolder(request.folderId);
        sendResponse({ success: true, clips });
        break;
      }
      case 'get-clips-by-tag': {
        const clips = await storage.getClipsByTag(request.tagId);
        sendResponse({ success: true, clips });
        break;
      }
      case 'export-data': {
        const data = await storage.exportData();
        sendResponse({ success: true, data });
        break;
      }
      case 'import-data': {
        const result = await storage.importData(request.data);
        sendResponse({ success: result });
        break;
      }
      case 'clear-all': {
        const result = await storage.clearAll();
        sendResponse({ success: result });
        break;
      }
      default:
        sendResponse({ success: false, error: 'Unknown message type' });
    }
  } catch (error) {
    sendResponse({ success: false, error: error.message });
  }
}

chrome.action.onClicked.addListener(async (tab) => {
  chrome.tabs.sendMessage(tab.id, { type: 'toggle-selection-mode' }, (response) => {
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
});
