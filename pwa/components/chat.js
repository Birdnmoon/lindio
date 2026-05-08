// pwa/components/chat.js — 聊天消息列表 Web Component
// 聊天 UI 主要在 app.js 中以命令式操作，此组件提供辅助方法

class LindioChat extends HTMLElement {
  constructor() {
    super();
    this._messages = [];
  }

  connectedCallback() {
    this.innerHTML = `
      <div class="chat-wrapper">
        <div class="chat-messages" id="componentChatMessages"></div>
      </div>
    `;
  }

  addMessage(role, text, meta = {}) {
    this._messages.push({ role, text, meta, ts: Date.now() });

    const container = this.querySelector('#componentChatMessages');
    if (!container) return;

    const div = document.createElement('div');
    div.className = `chat-msg ${role}`;
    div.textContent = text;

    if (meta.tracks && meta.tracks.length > 0) {
      const trackDiv = document.createElement('div');
      trackDiv.className = 'msg-track';
      trackDiv.textContent = meta.tracks.map(t => `♪ ${t.title} — ${t.artist}`).join('\n');
      div.appendChild(trackDiv);
    }

    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
  }

  get messages() {
    return [...this._messages];
  }

  clear() {
    this._messages = [];
    const container = this.querySelector('#componentChatMessages');
    if (container) container.innerHTML = '';
  }
}

customElements.define('lindio-chat', LindioChat);
export default LindioChat;
