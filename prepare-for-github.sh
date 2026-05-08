#!/bin/bash

# Lindio GitHub 发布准备脚本
# 准备所有需要上传的文件，排除敏感信息

set -e

echo "🎵 开始准备 Lindio GitHub 发布..."

# 1. 创建 .gitignore
echo "📝 创建 .gitignore..."
cat > .gitignore << 'EOF'
# 依赖
node_modules/
package-lock.json

# 环境变量
.env

# 数据库
data/*.db

# 缓存
cache/tts/*.mp3

# 敏感信息
user/.netease-cookie

# 日志
*.log

# 系统文件
.DS_Store
Thumbs.db

# 构建产物
dist/
build/
*.tgz
EOF

# 2. 创建 .env.example（如果不存在）
if [ ! -f .env.example ]; then
    echo "📝 创建 .env.example..."
    cat > .env.example << 'EOF'
# ── Lindio 环境变量配置 ──

# 服务端口
PORT=3456

# Adapter 选择（mock = 本地模拟，无需外部 API）
# MUSIC_API: mock | netease
# TTS_ENGINE: mock | edge-tts | fish-audio
# WEATHER_API: mock | qweather
# CALENDAR_API: mock | apple
# SPEAKER_OUTPUT: browser

MUSIC_API=mock
TTS_ENGINE=mock
WEATHER_API=mock
CALENDAR_API=mock
SPEAKER_OUTPUT=browser

# ── Fish Audio TTS ──
# 在 fish.audio 注册获取 API Key
# FISH_AUDIO_KEY=your_key_here
# FISH_AUDIO_VOICE=

# ── 和风天气 ──
# 在 dev.qweather.com 注册获取（免费版每天 1000 次）
# QWEATHER_KEY=your_key_here
# QWEATHER_HOST=devapi.qweather.com
# WEATHER_CITY=杭州

# ── Apple Calendar ──
# apple 模式通过 osascript 读取 macOS 本地日历，无需额外配置
EOF
fi

# 3. 创建用户配置示例
if [ ! -f user/taste.md.example ]; then
    echo "📝 创建用户配置示例..."
    cp user/taste.md user/taste.md.example 2>/dev/null || true
    cp user/mood-rules.md user/mood-rules.md.example 2>/dev/null || true
    cp user/routines.md user/routines.md.example 2>/dev/null || true
fi

# 4. 创建发布包
echo "📦 创建发布包..."
cd /Users/xiulin/Desktop/codetest
zip -r lindio-v0.1.0-github.zip lindio/ \
    -x "*.git*" \
    -x "lindio/node_modules/*" \
    -x "lindio/.env" \
    -x "lindio/data/*" \
    -x "lindio/cache/*" \
    -x "lindio/user/.netease-cookie" \
    -x "lindio/*.log" \
    -x "lindio/*.zip" \
    -x "lindio/.DS_Store"

echo "✅ 发布包创建成功：lindio-v0.1.0-github.zip"

# 5. 初始化 Git 仓库（如果不存在）
cd lindio
if [ ! -d .git ]; then
    echo "📦 初始化 Git 仓库..."
    git init
fi

# 6. 添加文件
echo "📝 添加文件到 Git..."
git add -A

# 7. 显示下一步提示
echo ""
echo "✅ 准备完成！"
echo ""
echo "📦 发布包位置：/Users/xiulin/Desktop/codetest/lindio-v0.1.0-github.zip"
echo ""
echo "下一步操作："
echo ""
echo "1️⃣  创建 GitHub 仓库"
echo "   访问：https://github.com/new"
echo "   仓库名：lindio"
echo "   描述：Lindio — 个人 AI 电台 | 懂音乐，更懂你"
echo ""
echo "2️⃣  推送代码到 GitHub"
echo "   在终端执行以下命令（替换 YOUR_USERNAME）："
echo ""
echo "   git remote add origin https://github.com/YOUR_USERNAME/lindio.git"
echo "   git branch -M main"
echo "   git push -u origin main"
echo ""
echo "3️⃣  创建 Release"
echo "   访问：https://github.com/YOUR_USERNAME/lindio/releases/new"
echo "   Tag: v0.1.0"
echo "   上传：lindio-v0.1.0-github.zip"
echo ""
echo "或者使用 GitHub Desktop 等图形化工具完成推送。"
echo ""
echo "📖 详细指南请查看：PUBLISH_TO_GITHUB.md"
echo ""