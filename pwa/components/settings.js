// pwa/components/settings.js — 设置 Web Component

class LindioSettings extends HTMLElement {
  constructor() {
    super();
    this._libraryCount = 0;
    this._loggedIn = false;
    this._qrPolling = null;
  }

  connectedCallback() {
    this.render();
    this.loadLibraryInfo();
    this.checkLoginStatus();
  }

  disconnectedCallback() {
    if (this._qrPolling) clearInterval(this._qrPolling);
  }

  async loadLibraryInfo() {
    try {
      const res = await fetch('/api/import/library');
      const data = await res.json();
      this._libraryCount = data.count || 0;
      const el = this.querySelector('#libraryCount');
      if (el) el.textContent = `${this._libraryCount} 首`;
    } catch { /* ignore */ }
  }

  async checkLoginStatus() {
    try {
      const res = await fetch('/api/login/status');
      const data = await res.json();
      this._loggedIn = data.loggedIn;
      const el = this.querySelector('#loginStatus');
      if (el) {
        el.textContent = data.loggedIn ? '已登录' : '未登录';
        el.style.color = data.loggedIn ? 'var(--green)' : 'var(--text-dim)';
      }
      const btn = this.querySelector('#loginBtn');
      if (btn) btn.textContent = data.loggedIn ? '已登录' : '扫码登录';
      if (btn && data.loggedIn) btn.disabled = true;
    } catch { /* ignore */ }
  }

  render() {
    this.innerHTML = `
      <div class="settings-group">
        <h3>网易云账号</h3>
        <div class="setting-row" style="flex-direction: column; align-items: stretch; gap: 10px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span class="setting-label">登录状态</span>
            <span class="setting-value" id="loginStatus" style="color:var(--text-dim);">检查中...</span>
          </div>
          <button id="loginBtn"
            style="background:var(--accent); color:#fff; border:none; border-radius:8px; padding:10px 16px; font-size:13px; cursor:pointer; font-family:var(--font);">
            扫码登录
          </button>
          <div id="qrContainer" style="display:none; text-align:center; padding: 10px 0;">
            <img id="qrImg" style="width:200px; height:200px; border-radius:8px; background:#fff; padding:8px;" />
            <div id="qrStatus" style="font-size:12px; color:var(--text-dim); margin-top:8px;">打开网易云 App 扫描二维码</div>
          </div>
        </div>
      </div>

      <div class="settings-group">
        <h3>歌单导入</h3>
        <div class="setting-row" style="flex-direction: column; align-items: stretch; gap: 10px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span class="setting-label">网易云歌单</span>
            <span class="setting-value" id="libraryCount">${this._libraryCount} 首</span>
          </div>
          <div style="display: flex; gap: 8px;">
            <input type="text" id="playlistIdInput"
              placeholder="歌单 ID 或链接"
              style="flex:1; background:var(--bg-input); border:1px solid var(--border); border-radius:8px; padding:8px 12px; color:var(--text); font-size:13px; font-family:var(--font); outline:none;">
            <button id="importBtn"
              style="background:var(--accent); color:#fff; border:none; border-radius:8px; padding:8px 16px; font-size:13px; cursor:pointer; font-family:var(--font); white-space:nowrap;">
              导入
            </button>
          </div>
          <div id="importStatus" style="font-size:12px; color:var(--text-dim);"></div>
        </div>
      </div>

      <div class="settings-group">
        <h3>数据源</h3>
        <div class="setting-row">
          <span class="setting-label">音乐 API</span>
          <span class="setting-value" style="color:var(--green);">netease</span>
        </div>
        <div class="setting-row">
          <span class="setting-label">TTS 引擎</span>
          <span class="setting-value" style="color:var(--green);">edge-tts</span>
        </div>
        <div class="setting-row">
          <span class="setting-label">天气 API</span>
          <span class="setting-value" style="color:var(--green);">qweather</span>
        </div>
        <div class="setting-row">
          <span class="setting-label">日历 API</span>
          <span class="setting-value" style="color:var(--green);">apple</span>
        </div>
        <div class="setting-row">
          <span class="setting-label">输出设备</span>
          <span class="setting-value">浏览器</span>
        </div>
      </div>

      <div class="settings-group">
        <h3>调度</h3>
        <div class="setting-row">
          <span class="setting-label">晨间唤醒</span>
          <span class="setting-value">07:00</span>
        </div>
        <div class="setting-row">
          <span class="setting-label">午间放松</span>
          <span class="setting-value">12:00</span>
        </div>
        <div class="setting-row">
          <span class="setting-label">下午提神</span>
          <span class="setting-value">14:30</span>
        </div>
        <div class="setting-row">
          <span class="setting-label">傍晚放松</span>
          <span class="setting-value">18:00</span>
        </div>
        <div class="setting-row">
          <span class="setting-label">晚间安眠</span>
          <span class="setting-value">22:30</span>
        </div>
      </div>

      <div class="settings-group">
        <h3>关于</h3>
        <div class="setting-row">
          <span class="setting-label">版本</span>
          <span class="setting-value">0.1.0</span>
        </div>
        <div class="setting-row">
          <span class="setting-label">引擎</span>
          <span class="setting-value">Claude CLI</span>
        </div>
      </div>
    `;

    // 绑定登录按钮
    const loginBtn = this.querySelector('#loginBtn');
    loginBtn.addEventListener('click', () => this._handleLogin());

    // 绑定导入按钮
    const importBtn = this.querySelector('#importBtn');
    const input = this.querySelector('#playlistIdInput');
    const status = this.querySelector('#importStatus');

    importBtn.addEventListener('click', () => this._handleImport(input, importBtn, status));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this._handleImport(input, importBtn, status);
    });
  }

  async _handleLogin() {
    const loginBtn = this.querySelector('#loginBtn');
    const qrContainer = this.querySelector('#qrContainer');
    const qrImg = this.querySelector('#qrImg');
    const qrStatus = this.querySelector('#qrStatus');

    loginBtn.disabled = true;
    loginBtn.textContent = '生成中...';

    try {
      // Step 1: 获取 key
      const keyRes = await fetch('/api/login/qr/key', { method: 'POST' });
      const { unikey } = await keyRes.json();
      if (!unikey) throw new Error('获取二维码 key 失败');

      // Step 2: 生成二维码
      const createRes = await fetch('/api/login/qr/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: unikey }),
      });
      const { qrimg } = await createRes.json();
      if (!qrimg) throw new Error('生成二维码失败');

      // 显示二维码
      qrImg.src = qrimg;
      qrContainer.style.display = 'block';
      qrStatus.textContent = '打开网易云 App 扫描二维码';
      qrStatus.style.color = 'var(--text-dim)';
      loginBtn.textContent = '等待扫码...';

      // Step 3: 轮询检查状态
      if (this._qrPolling) clearInterval(this._qrPolling);
      this._qrPolling = setInterval(async () => {
        try {
          const checkRes = await fetch('/api/login/qr/check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key: unikey }),
          });
          const result = await checkRes.json();

          if (result.code === 801) {
            qrStatus.textContent = '等待扫码...';
          } else if (result.code === 802) {
            qrStatus.textContent = '已扫码，请在手机上确认登录';
            qrStatus.style.color = 'var(--accent)';
          } else if (result.code === 803) {
            // 登录成功
            clearInterval(this._qrPolling);
            this._qrPolling = null;
            qrContainer.style.display = 'none';
            loginBtn.textContent = '已登录';
            loginBtn.disabled = true;
            const statusEl = this.querySelector('#loginStatus');
            if (statusEl) {
              statusEl.textContent = '已登录';
              statusEl.style.color = 'var(--green)';
            }
            qrStatus.textContent = '登录成功!';
            qrStatus.style.color = 'var(--green)';
          } else if (result.code === 800) {
            // 二维码过期
            clearInterval(this._qrPolling);
            this._qrPolling = null;
            qrStatus.textContent = '二维码已过期，请重新扫码';
            qrStatus.style.color = 'var(--red)';
            loginBtn.disabled = false;
            loginBtn.textContent = '重新扫码';
          }
        } catch (err) {
          console.error('[settings] qr check error:', err);
        }
      }, 2000); // 每 2 秒轮询

    } catch (err) {
      qrStatus.textContent = `错误: ${err.message}`;
      qrStatus.style.color = 'var(--red)';
      loginBtn.disabled = false;
      loginBtn.textContent = '重试';
    }
  }

  async _handleImport(input, btn, status) {
    let raw = input.value.trim();
    if (!raw) return;

    const idMatch = raw.match(/(?:id=|playlist\/)(\d+)/) || raw.match(/^(\d+)$/);
    if (!idMatch) {
      status.textContent = '无法识别歌单 ID，请输入纯数字 ID 或完整链接';
      status.style.color = 'var(--red)';
      return;
    }
    const playlistId = idMatch[1];

    btn.disabled = true;
    btn.textContent = '导入中...';
    status.textContent = `正在拉取歌单 ${playlistId}...`;
    status.style.color = 'var(--text-dim)';

    try {
      const res = await fetch('/api/import/playlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playlistId }),
      });
      const data = await res.json();

      if (data.success) {
        status.textContent = `导入成功: "${data.name}" — ${data.trackCount} 首歌曲`;
        status.style.color = 'var(--green)';
        input.value = '';
        this.loadLibraryInfo();
      } else {
        status.textContent = `导入失败: ${data.error}`;
        status.style.color = 'var(--red)';
      }
    } catch (err) {
      status.textContent = `网络错误: ${err.message}`;
      status.style.color = 'var(--red)';
    } finally {
      btn.disabled = false;
      btn.textContent = '导入';
    }
  }
}

customElements.define('lindio-settings', LindioSettings);
export default LindioSettings;
