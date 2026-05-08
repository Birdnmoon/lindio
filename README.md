# Lindio — 个人 AI 电台

> **懂音乐，更懂你**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node](https://img.shields.io/badge/Node.js-22+-green.svg)](https://nodejs.org/)
[![GitHub stars](https://img.shields.io/github/stars/YOUR_USERNAME/lindio.svg?style=social)](https://github.com/YOUR_USERNAME/lindio/stargazers)

Lindio 是一款智能音乐电台应用，它不仅仅是一个音乐播放器，更是一位懂你的私人 DJ。通过 AI 技术理解你的情绪、场景和音乐品味，自动为你推荐并播放合适的音乐。

![Lindio Cover](https://raw.githubusercontent.com/YOUR_USERNAME/lindio/main/cover-variant-a.png)

## ✨ 特性

- 🧠 **AI 智能推荐** - 理解你的情绪和场景，推荐合适的音乐
- 🎙️ **DJ 语音播报** - AI DJ 用自然语言与你交流
- 📅 **场景化播放** - 结合天气、时间、日历的智能推荐
- 🎶 **网易云音乐** - 接入海量正版曲库
- 🌤️ **天气联动** - 根据天气调整音乐风格
- 📆 **日历集成** - 读取 macOS 日历，了解你的日程
- ⏰ **定时任务** - 根据作息时间自动播放
- 📱 **PWA 支持** - 可安装为桌面应用

## 🚀 快速开始

### 环境要求

- Node.js >= 22
- macOS（支持 Apple Calendar 集成）

### 安装

```bash
# 克隆仓库
git clone https://github.com/YOUR_USERNAME/lindio.git
cd lindio

# 安装依赖
npm install

# 配置环境变量
cp .env.example .env
# 编辑 .env 文件，选择需要的服务

# 启动服务
npm start
```

访问 http://localhost:3456

## 📖 文档

- [README.md](README.md) - 使用说明
- [STATEMENT_SHORT.md](STATEMENT_SHORT.md) - 作品说明
- [PUBLISH_TO_GITHUB.md](PUBLISH_TO_GITHUB.md) - 发布指南

## 🎵 使用示例

### 与 DJ 对话

在"对话"页面输入：

```
用户：今天心情不太好
DJ：雨夜的灯光微弱，来点柔和的爵士与轻电子，让心慢慢放松。
   （播放 Norah Jones - Lonestar）
```

### 导入歌单

1. 打开网易云音乐，找到喜欢的歌单
2. 复制歌单 ID（如：12345678）
3. 在"设置"页面粘贴并导入

### 自定义配置

编辑 `user/taste.md` 描述你的音乐品味：

```markdown
## 偏好流派
- 独立摇滚 / Indie Rock
- 电子 / Lo-fi
- 爵士 / Neo-Soul

## 喜爱的艺术家
- Radiohead, Tame Impala
- 陈绮贞，落日飞车
- Khruangbin, Nujabes
```

## 🛠️ 技术栈

### 后端

- Node.js 22+ (ES Modules)
- WebSocket (实时通信)
- better-sqlite3 (本地数据库)
- node-cron (定时任务)

### AI & 服务

- Claude AI (情绪理解与推荐)
- 网易云音乐 API (音乐库)
- Edge TTS / Fish Audio (语音合成)
- 和风天气 API (天气数据)
- Apple Calendar (日程集成)

### 前端

- 原生 JavaScript (零框架)
- Web Components (组件化)
- WebSocket (实时通信)
- Web Audio API (音频播放)
- PWA (离线支持)

## 📦 项目结构

```
lindio/
├── server.js              # HTTP+WebSocket 服务器
├── src/
│   ├── pipeline.js        # DJ 核心管线
│   ├── claude.js          # Claude AI 集成
│   ├── context.js         # 上下文组装
│   ├── adapters/          # 外部服务适配器
│   └── ...
├── pwa/
│   ├── index.html         # 主页面
│   ├── app.js             # 主控脚本
│   └── components/        # Web Components
├── user/
│   ├── taste.md           # 音乐品味
│   └── routines.md        # 作息时间
└── data/
    └── lindio.db          # SQLite 数据库
```

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

MIT License

## 🙏 致谢

- [Claude AI](https://claude.ai) - AI 对话引擎
- [网易云音乐](https://music.163.com) - 音乐库支持
- [Edge TTS](https://github.com/microsoft/cognitive-services-speech-sdk-js) - 语音合成

---

**🎵 懂音乐，更懂你**