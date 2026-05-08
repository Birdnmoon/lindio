# Lindio GitHub 发布指南

## 方式一：使用 GitHub CLI（推荐）

### 1. 安装 GitHub CLI

```bash
# 使用 Homebrew
brew install gh

# 或者下载安装
# https://github.com/cli/cli/releases
```

### 2. 登录 GitHub

```bash
gh auth login
```

按提示选择：
- GitHub.com
- HTTPS
- Login with a web browser
- 在浏览器中授权

### 3. 运行发布脚本

```bash
cd /Users/xiulin/Desktop/codetest/lindio
./deploy-to-github.sh
```

脚本会自动：
- ✅ 创建 .gitignore
- ✅ 创建 .env.example
- ✅ 初始化 Git 仓库
- ✅ 创建 GitHub 仓库
- ✅ 提交代码
- ✅ 创建 Release
- ✅ 上传发布包

---

## 方式二：手动发布

### 1. 准备发布包

```bash
cd /Users/xiulin/Desktop/codetest/lindio

# 创建发布包（排除敏感文件）
zip -r ../lindio-v0.1.0.zip . \
    -x "*.git*" \
    -x "node_modules/*" \
    -x ".env" \
    -x "data/*" \
    -x "cache/*" \
    -x "user/.netease-cookie" \
    -x "*.log"
```

### 2. 创建 GitHub 仓库

1. 访问 https://github.com/new
2. 填写仓库信息：
   - **Repository name**: `lindio`
   - **Description**: `Lindio — 个人 AI 电台 | 懂音乐，更懂你`
   - **Public**
   - 不要勾选 "Add a README file"
3. 点击 "Create repository"

### 3. 推送代码

```bash
cd /Users/xiulin/Desktop/codetest/lindio

# 初始化 Git
git init
git add .
git commit -m "feat: 发布 Lindio v0.1.0 - 个人 AI 电台"

# 关联远程仓库（替换 YOUR_USERNAME）
git remote add origin https://github.com/YOUR_USERNAME/lindio.git
git branch -M main
git push -u origin main
```

### 4. 创建 Release

1. 访问 https://github.com/YOUR_USERNAME/lindio/releases/new
2. 填写：
   - **Tag version**: `v0.1.0`
   - **Release title**: `Lindio v0.1.0 - 初始发布`
   - **Description**: 复制下面的发布说明
3. 上传 `lindio-v0.1.0.zip`
4. 点击 "Publish release"

---

## 发布说明模板

```markdown
## 🎵 Lindio v0.1.0

### 新功能
- ✨ AI 智能音乐推荐（情绪感知）
- 🎙️ DJ 语音播报（TTS）
- 📅 场景化播放（天气/日历/定时任务）
- 🎨 零框架前端（原生 JS + Web Components）
- 🎶 网易云音乐集成
- 📱 PWA 支持

### 技术栈
- Node.js 22+
- Claude AI
- WebSocket
- better-sqlite3
- 原生 JavaScript

### 快速开始
```bash
npm install
npm start
```

访问 http://localhost:3456

### 文档
- README.md - 完整使用说明
- STATEMENT_SHORT.md - 作品说明

---
🎵 懂音乐，更懂你
```

---

## 方式三：使用 Git 图形化工具

### 使用 GitHub Desktop

1. 下载 https://desktop.github.com
2. 添加项目：File > Add Local Repository
3. 选择 lindio 文件夹
4. 提交更改
5. 点击 "Publish repository"

### 使用 SourceTree

1. 下载 https://www.sourcetreeapp.com
2. 创建新仓库
3. 推送到 GitHub

---

## 发布后配置

### 1. 添加 Topics

在仓库页面，点击 "Manage topics"，添加：
- `music`
- `ai`
- `radio`
- `nodejs`
- `recommendation-system`
- `music-player`

### 2. 配置 GitHub Pages（可选）

如果要部署演示页面：

1. Settings > Pages
2. Source: Deploy from branch
3. Branch: main / folder: /pwa
4. Save

### 3. 添加徽章

在 README.md 顶部添加：

```markdown
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node](https://img.shields.io/badge/Node.js-22+-green.svg)](https://nodejs.org/)
[![Stars](https://img.shields.io/github/stars/YOUR_USERNAME/lindio.svg)](https://github.com/YOUR_USERNAME/lindio/stargazers)
```

---

## 安全提醒

发布前请确认：

- ✅ `.env` 文件已排除（包含 API Keys）
- ✅ `user/.netease-cookie` 已排除（包含登录凭证）
- ✅ `data/*.db` 已排除（包含用户数据）
- ✅ `node_modules/` 已排除（体积大）

**永远不要将敏感信息提交到公开仓库！**

---

## 后续步骤

发布后：

1. **分享链接**：将仓库链接分享给朋友/同事
2. **收集反馈**：通过 Issues 收集用户反馈
3. **持续迭代**：根据反馈改进功能
4. **文档完善**：添加更多使用示例
5. **社区建设**：欢迎贡献者参与

---

**祝你发布顺利！** 🎉