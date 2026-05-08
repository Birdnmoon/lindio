// pwa/components/player.js — 播放器 Web Component
// 播放器的核心 UI 已在 index.html 中以普通 DOM 实现
// 此组件提供音频播放能力（Web Audio API 封装）

class LindioPlayer extends HTMLElement {
  constructor() {
    super();
    this.audio = new Audio();
    this.audio.crossOrigin = 'anonymous';
    this._queue = [];
    this._currentIndex = 0;

    this.audio.addEventListener('ended', () => this._onEnded());
    this.audio.addEventListener('error', (e) => this._onError(e));
  }

  get queue() { return this._queue; }

  set queue(tracks) {
    this._queue = tracks || [];
    this._currentIndex = 0;
  }

  play(url) {
    if (!url) {
      console.warn('[player] no URL to play');
      return;
    }
    this.audio.src = url;
    this.audio.play().catch(err => {
      console.warn('[player] autoplay blocked:', err.message);
    });
  }

  pause() {
    this.audio.pause();
  }

  resume() {
    this.audio.play().catch(() => {});
  }

  skip() {
    if (this._currentIndex < this._queue.length - 1) {
      this._currentIndex++;
      const track = this._queue[this._currentIndex];
      if (track.url) this.play(track.url);
    }
  }

  get currentTime() { return this.audio.currentTime; }
  get duration() { return this.audio.duration || 0; }
  get paused() { return this.audio.paused; }

  _onEnded() {
    this.dispatchEvent(new CustomEvent('track-ended', {
      detail: { index: this._currentIndex },
    }));
    this.skip();
  }

  _onError(e) {
    console.error('[player] audio error:', e);
    this.dispatchEvent(new CustomEvent('track-error', {
      detail: { index: this._currentIndex, error: e },
    }));
  }
}

customElements.define('lindio-player', LindioPlayer);
export default LindioPlayer;
