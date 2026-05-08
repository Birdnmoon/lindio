#!/bin/bash

# Lindio GitHub 发布脚本
# 自动创建 GitHub 仓库并推送代码

set -e

REPO_NAME="lindio"
REPO_DESC="Lindio — 个人 AI 电台 | 懂音乐，更懂你"

echo "🎵 开始部署 Lindio 到 GitHub..."

# 1. 检查是否已登录 GitHub CLI
if ! command -v gh &> /dev/null; then
    echo "❌ 未安装 GitHub CLI，请先安装："
    echo "   brew install gh"
    exit 1
fi

if ! gh auth status &> /dev/null; then
    echo "❌ 未登录 GitHub，请先登录："
    echo "   gh auth login"
    exit 1
fi

# 2. 创建 .gitignore（如果不存在）
cat > .gitignore << 'EOF'
node_modules/
.env
data/*.db
cache/tts/*.mp3
user/.netease-cookie
*.log
.DS_Store
coverage/
*.tgz
EOF

# 3. 创建敏感文件示例
if [ -f .env ]; then
    echo "⚠️  检测到 .env 文件，创建 .env.example..."
    cat > .env.example << 'EOF'
# Lindio 环境变量配置

# 服务端口
PORT=3456

# Adapter 选择（mock = 本地模拟，无需外部 API）
MUSIC_API=mock
TTS_ENGINE=mock
WEATHER_API=mock
CALENDAR_API=mock
SPEAKER_OUTPUT=browser

# Fish Audio TTS（可选）
# FISH_AUDIO_KEY=your_key_here
# FISH_AUDIO_VOICE=

# 和风天气（可选）
# QWEATHER_KEY=your_key_here
# QWEATHER_HOST=devapi.qweather.com
# WEATHER_CITY=杭州
EOF
    echo "✅ 已创建 .env.example"
fi

# 4. 初始化 Git 仓库（如果需要）
if [ ! -d .git ]; then
    echo "📦 初始化 Git 仓库..."
    git init
fi

# 5. 添加所有文件
echo "📝 添加文件到 Git..."
git add -A

# 6. 创建 GitHub 仓库
echo "🚀 创建 GitHub 仓库..."
if gh repo view "$REPO_NAME" &> /dev/null; then
    echo "⚠️  仓库已存在，跳过创建"
else
    gh repo create "$REPO_NAME" --public --description "$REPO_DESC" --source=. --remote=origin --push
    echo "✅ 仓库创建成功：https://github.com/$(gh api user | jq -r .login)/$REPO_NAME"
fi

# 7. 检查是否有更改
if git diff --cached --quiet; then
    echo "✅ 没有更改需要提交"
else
    # 8. 提交更改
    echo "💾 提交更改..."
    git commit -m "feat: 发布 Lindio v0.1.0 - 个人 AI 电台

- AI 智能音乐推荐
- DJ 语音播报
- 场景化播放（天气/日历/定时任务）
- 零框架前端（原生 JS + Web Components）
- 网易云音乐集成
- PWA 支持

🎵 懂音乐，更懂你"
    
    # 9. 推送到 GitHub
    echo "⬆️  推送到 GitHub..."
    git branch -M main
    git push -u origin main
fi

# 10. 创建 Release
echo "🏷️  创建 GitHub Release..."
if ! gh release view v0.1.0 &> /dev/null; then
    # 创建发布包（排除敏感文件）
    echo "📦 创建发布包..."
    zip -r "../lindio-v0.1.0.zip" . \
        -x "*.git*" \
        -x "node_modules/*" \
        -x ".env" \
        -x "data/*" \
        -x "cache/*" \
        -x "user/.netease-cookie" \
        -x "*.log"
    
    # 创建 Release
    gh release create v0.1.0 \
        --title "Lindio v0.1.0 - 初始发布" \
        --notes "## 🎵 Lindio v0.1.0
        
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
\`\`\`bash
npm install
npm start
\`\`\`

访问 http://localhost:3456

### 文档
- README.md - 完整使用说明
- STATEMENT_SHORT.md - 作品说明

---
🎵 懂音乐，更懂你" \
        "../lindio-v0.1.0.zip"
    
    echo "✅ Release 创建成功：https://github.com/$(gh api user | jq -r .login)/$REPO_NAME/releases/tag/v0.1.0"
else
    echo "⚠️  Release v0.1.0 已存在"
fi

echo ""
echo "🎉 部署完成！"
echo ""
echo "📦 仓库地址：https://github.com/$(gh api user | jq -r .login)/$REPO_NAME"
echo "📥 下载链接：https://github.com/$(gh api user | jq -r .login)/$REPO_NAME/releases/tag/v0.1.0"
echo ""
echo "下一步："
echo "1. 访问仓库页面"
echo "2. 添加 README 徽章（可选）"
echo "3. 配置 GitHub Pages（可选）"
echo ""