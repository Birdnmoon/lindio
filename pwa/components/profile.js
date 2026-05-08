// pwa/components/profile.js — 个人档案/统计 Web Component

class LindioProfile extends HTMLElement {
  constructor() {
    super();
    this._data = { plays: [], messages: [] };
  }

  connectedCallback() {
    this.render();
    this.loadData();
  }

  async loadData() {
    try {
      const [playsRes, msgsRes] = await Promise.all([
        fetch('/api/history?type=plays&limit=10'),
        fetch('/api/history?type=messages&limit=10'),
      ]);
      const plays = await playsRes.json();
      const msgs = await msgsRes.json();
      this._data.plays = plays.history || [];
      this._data.messages = msgs.history || [];
      this.render();
    } catch (err) {
      console.warn('[profile] failed to load data:', err);
    }
  }

  render() {
    const plays = this._data.plays;
    const msgs = this._data.messages;

    this.innerHTML = `
      <div class="profile-section">
        <h3>收听统计</h3>
        <div class="stat-grid">
          <div class="stat-card">
            <div class="stat-value">${plays.length}</div>
            <div class="stat-label">已播放歌曲</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${msgs.length}</div>
            <div class="stat-label">对话消息</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${this._uniqueArtists(plays)}</div>
            <div class="stat-label">不同艺术家</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${this._todayCount(plays)}</div>
            <div class="stat-label">今日播放</div>
          </div>
        </div>
      </div>

      <div class="profile-section">
        <h3>最近播放</h3>
        ${plays.length > 0 ? `
          <ul class="history-list">
            ${plays.map(p => `
              <li class="history-item">
                <span>${this._escape(p.title)} — ${this._escape(p.artist)}</span>
                <span class="history-time">${this._formatTime(p.played_at)}</span>
              </li>
            `).join('')}
          </ul>
        ` : '<p style="color: var(--text-muted); font-size: 13px;">暂无播放记录</p>'}
      </div>
    `;
  }

  _uniqueArtists(plays) {
    return new Set(plays.map(p => p.artist)).size;
  }

  _todayCount(plays) {
    const today = new Date().toISOString().slice(0, 10);
    return plays.filter(p => (p.played_at || '').startsWith(today)).length;
  }

  _formatTime(ts) {
    if (!ts) return '';
    try {
      const d = new Date(ts + 'Z');
      return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return ts;
    }
  }

  _escape(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }
}

customElements.define('lindio-profile', LindioProfile);
export default LindioProfile;
