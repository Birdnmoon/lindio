# Lindio Chrome 插件安装指南

## 方式一：开发者模式安装（推荐）

### 步骤

1. **打开 Chrome 扩展管理页面**
   
   在 Chrome 浏览器地址栏输入：
   ```
   chrome://extensions/
   ```
   
   或者：菜单 → 更多工具 → 扩展程序

2. **启用开发者模式**
   
   点击右上角的 "开发者模式" 开关

3. **加载扩展**
   
   点击 "加载已解压的扩展程序" 按钮
   
   选择文件夹：`/Users/xiulin/Desktop/codetest/lindio/chrome-extension`

4. **安装完成**
   
   - 浏览器工具栏会出现 Lindio 图标
   - 点击图标可以打开控制面板
   - 右键图标 → 在侧边栏中打开，可以使用侧边栏模式

---

## 方式二：打包成 CRX 文件安装

### 打包步骤

1. 打开 `chrome://extensions/`
2. 启用开发者模式
3. 点击 "打包扩展程序"
4. 选择扩展程序目录：`/Users/xiulin/Desktop/codetest/lindio/chrome-extension`
5. 点击 "打包扩展程序"
6. 生成 `.crx` 文件

### 安装 CRX

1. 将生成的 `.crx` 文件拖拽到 `chrome://extensions/` 页面
2. 确认安装

---

## 功能说明

### 主面板（Popup）

- 快速控制播放/暂停
- 查看当前播放歌曲
- 发送消息给 DJ
- 快捷操作按钮

### 侧边栏（Side Panel）

- 完整的 Lindio 界面
- 可以边工作边控制
- 右键图标 → 在侧边栏中打开

### 内容脚本

- 在所有网页中运行
- 可以与 Lindio 服务通信
- 提供快捷控制

---

## 配置连接

插件默认连接到 `http://localhost:3456`

如果 Lindio 服务在其他地址，需要修改：

1. 打开 `chrome-extension/manifest.json`
2. 修改 `host_permissions` 中的地址
3. 重新加载扩展

---

## 常见问题

### Q: 图标不显示？

A: 确保 Lindio 服务正在运行（`npm start`）

### Q: 无法连接到服务？

A: 检查：
- Lindio 服务是否启动
- 端口是否为 3456
- 防火墙设置

### Q: 如何卸载？

A: 
1. 打开 `chrome://extensions/`
2. 找到 Lindio
3. 点击 "移除"

---

## 更新插件

当代码更新后：

1. 打开 `chrome://extensions/`
2. 找到 Lindio
3. 点击刷新按钮 🔄
4. 重新加载扩展

---

**祝你使用愉快！** 🎵