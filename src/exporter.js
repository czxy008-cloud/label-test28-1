class Exporter {
  toMarkdown(clip) {
    let md = `# ${clip.title || '未命名剪藏'}\n\n`;
    md += `> 来源: [${clip.url}](${clip.url})\n\n`;
    md += `> 剪藏时间: ${new Date(clip.createdAt).toLocaleString()}\n\n`;
    
    if (clip.tags && clip.tags.length > 0) {
      md += `**标签**: ${clip.tags.map(t => `\`${t}\``).join(' ')}\n\n`;
    }
    
    md += '---\n\n';
    md += this.htmlToMarkdown(clip.content || '');
    
    return md;
  }

  htmlToMarkdown(html) {
    if (!html) return '';
    
    const doc = new DOMParser().parseFromString(html, 'text/html');
    let md = '';
    
    const processNode = (node, indent = '') => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent.trim();
        if (text) md += text;
        return;
      }
      
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      
      switch (node.tagName.toLowerCase()) {
        case 'h1':
          md += '\n\n# ';
          this.processChildren(node, indent);
          md += '\n\n';
          break;
        case 'h2':
          md += '\n\n## ';
          this.processChildren(node, indent);
          md += '\n\n';
          break;
        case 'h3':
          md += '\n\n### ';
          this.processChildren(node, indent);
          md += '\n\n';
          break;
        case 'h4':
          md += '\n\n#### ';
          this.processChildren(node, indent);
          md += '\n\n';
          break;
        case 'h5':
          md += '\n\n##### ';
          this.processChildren(node, indent);
          md += '\n\n';
          break;
        case 'h6':
          md += '\n\n###### ';
          this.processChildren(node, indent);
          md += '\n\n';
          break;
        case 'p':
          md += '\n\n';
          this.processChildren(node, indent);
          md += '\n\n';
          break;
        case 'strong':
        case 'b':
          md += '**';
          this.processChildren(node, indent);
          md += '**';
          break;
        case 'em':
        case 'i':
          md += '*';
          this.processChildren(node, indent);
          md += '*';
          break;
        case 'code':
          md += '`';
          this.processChildren(node, indent);
          md += '`';
          break;
        case 'pre':
          md += '\n\n```\n';
          md += node.textContent;
          md += '\n```\n\n';
          break;
        case 'a':
          md += `[`;
          this.processChildren(node, indent);
          md += `](${node.getAttribute('href') || '#'})`;
          break;
        case 'img':
          const src = node.getAttribute('src') || '';
          const alt = node.getAttribute('alt') || '图片';
          md += `![${alt}](${src})`;
          break;
        case 'ul':
        case 'ol':
          md += '\n';
          this.processList(node, indent);
          md += '\n';
          break;
        case 'li':
          break;
        case 'blockquote':
          md += '\n\n> ';
          this.processChildren(node, indent);
          md += '\n\n';
          break;
        case 'hr':
          md += '\n\n---\n\n';
          break;
        case 'br':
          md += '  \n';
          break;
        case 'div':
        case 'section':
        case 'article':
        case 'span':
          this.processChildren(node, indent);
          break;
        default:
          this.processChildren(node, indent);
      }
    };
    
    this.processChildren = (node, indent) => {
      Array.from(node.childNodes).forEach(child => {
        processNode(child, indent);
      });
    };
    
    this.processList = (node, indent) => {
      const isOrdered = node.tagName.toLowerCase() === 'ol';
      Array.from(node.children).forEach((li, index) => {
        const prefix = isOrdered ? `${index + 1}. ` : '- ';
        md += indent + prefix;
        this.processChildren(li, indent + '  ');
        md += '\n';
      });
    };
    
    Array.from(doc.body.children).forEach(child => {
      processNode(child);
    });
    
    return md.replace(/\n{3,}/g, '\n\n').trim();
  }

  toPDF(clip) {
    return new Promise((resolve) => {
      const content = this.clipToHTML(clip);
      const printWindow = window.open('', '_blank');
      printWindow.document.write(content);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        resolve();
      }, 250);
    });
  }

  clipToHTML(clip) {
    const tags = clip.tags ? clip.tags.map(t => 
      `<span style="background:#E8F0FE;color:#1967D2;padding:4px 8px;border-radius:4px;margin-right:6px;font-size:12px;">${t}</span>`
    ).join('') : '';
    
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${clip.title || '剪藏内容'}</title>
<style>
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    max-width: 800px;
    margin: 0 auto;
    padding: 40px;
    color: #333;
    line-height: 1.6;
  }
  .header {
    border-bottom: 2px solid #4285F4;
    padding-bottom: 20px;
    margin-bottom: 30px;
  }
  .title {
    font-size: 24px;
    font-weight: 600;
    margin-bottom: 10px;
  }
  .meta {
    color: #666;
    font-size: 14px;
  }
  .meta a {
    color: #4285F4;
    text-decoration: none;
  }
  .tags {
    margin-top: 10px;
  }
  .content {
    font-size: 16px;
  }
  .content img {
    max-width: 100%;
    height: auto;
  }
  @media print {
    body { padding: 20px; }
  }
</style>
</head>
<body>
  <div class="header">
    <div class="title">${clip.title || '未命名剪藏'}</div>
    <div class="meta">
      来源: <a href="${clip.url}">${clip.url}</a><br>
      剪藏时间: ${new Date(clip.createdAt).toLocaleString()}
    </div>
    <div class="tags">${tags}</div>
  </div>
  <div class="content">
    ${clip.content || ''}
  </div>
</body>
</html>`;
  }

  downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  downloadAsMarkdown(clip) {
    const md = this.toMarkdown(clip);
    const filename = `${clip.title || 'clip'}.md`;
    this.downloadFile(md, filename, 'text/markdown');
  }

  downloadAsPDF(clip) {
    return this.toPDF(clip);
  }

  downloadAsJSON(clips) {
    const data = JSON.stringify(clips, null, 2);
    this.downloadFile(data, 'clips.json', 'application/json');
  }
}

export default Exporter;
