# Gloss Pop

<p align="left">
  <img src="assets/gloss-pop.png" alt="Gloss Pop" width="64" height="64">
</p>

**Gloss Pop** 是一款面向 [Orca](https://github.com/stablyai/orca) 的全局划词翻译插件与原生编辑器增强方案。与工作区无关，支持在编辑器选区旁快速展示高可读性的中文译文，并可在 Orca 右下角底部栏一键切换或新增多款翻译引擎（包括本机/局域网自托管大模型与 OpenAI 兼容 API）。

---

## 核心特点

- **全局与工作区无关**：不依赖当前是否打开工作区，不申请工作区读写权限，所有配置与密钥全局生效。
- **右下角底部栏直达**：在 Orca 右下角状态栏常驻显示当前翻译引擎，点击即可打开面板/弹窗进行**引擎切换**、**新增/编辑/删除自定义引擎**与**即时测试翻译**。
- **多引擎自由扩展**：
  - 内置 **LibreTranslate**（免费可自托管）与 **MyMemory**（免密钥在线）。
  - 支持添加多个 **OpenAI 兼容大模型**（如 OpenAI、DeepSeek、Qwen、本地 vLLM / Ollama / SGLang 等）及多个自定义 LibreTranslate 端点。
  - 支持局域网私网 HTTP 地址（如 `http://127.0.0.1:8000/v1` 或内网服务）、**免 API Key 模式**，以及针对 Qwen3 等推理模型的**关闭思考模式**（`chat_template_kwargs.enable_thinking: false`）。
- **高可读性阅读体验**：
  - 专为中文阅读优化的行间距（`1.9x`）与换行保留，原文与译文清晰分区。
  - 内置**一键复制译文**、**内存翻译缓存**、**连续触发取消旧请求**与卡片内快捷换引擎。
- **多种触发方式**：
  - 默认快捷键 **`Ctrl+Alt+F`** 使用当前选中引擎立即翻译（支持自定义改键）。
  - **划词悬浮快捷栏**（选中文本即浮现「翻译 / 切换引擎 / 设置」）与可选的**划词后自动翻译**。
  - **右键菜单**按次选用任意已配置引擎（不修改默认引擎）。
- **安全与隐私**：
  - 仅发送当前选中文本与语言代码，不自动上传整个文件，翻译记录默认不落盘。
  - API Key 均通过操作系统密钥库加密存储（Orca `secrets:own` / Electron `safeStorage`），绝不以明文存入设置文件。

---

## 快速安装

### 方式一：通过 Orca 插件目录 / CLI 直接安装（推荐）

- **在 Orca 中一键打开**：[Open in Orca (Community Catalog)](https://orca.dev/plugins/gzw-creator.gloss-pop?catalog=community) · [查看插件页](https://www.onorca.dev/plugins/gzw-creator/gloss-pop)

```bash
# 1. 从 GitHub 仓库安装（首次执行会输出权限说明与校验指纹）
orca plugin install gzw-creator/gloss-pop

# 2. 按终端提示带上指纹确认授权
orca plugin install gzw-creator/gloss-pop --approve <fingerprint>
```

也可以固定到指定 Release 版本：

```bash
orca plugin install gzw-creator/gloss-pop@v0.5.0
```

### 方式二：下载 Release 安装包离线安装

1. 前往 [Releases](https://github.com/gzw-creator/gloss-pop/releases) 页面下载最新的 `gloss-pop-v*.zip` 安装包并解压。
2. 在解压目录运行快捷安装脚本：
   - **Windows (PowerShell)**：
     ```powershell
     powershell -NoProfile -File .\install.ps1
     ```
     按提示确认权限指纹后重新执行 `.\install.ps1 -Approve <fingerprint>` 即可完成安装。
   - **macOS / Linux**：
     ```sh
     sh ./install.sh
     ```
   - 或在 Orca 桌面端打开 **设置 → 插件 → 开发目录**，直接添加解压后的目录并批准权限。

### 方式三：原生 Source 编辑器补丁模式（支持全部可编辑文件无感划词）

> **说明**：原版 Orca 1.4.290 的插件 API 暂未向外部插件开放内置 Monaco（Source）编辑器的实时选区与浮层接口，因此插件模式需在文件视图切换为 **Gloss Pop**（覆盖 36 种常见代码/文档扩展名与 6 种无后缀文件名）。
> 如需在 **Orca 原生 Source 编辑区**中对**任意可编辑文件**直接划词翻译，可使用本仓库提供的源码补丁：

```powershell
# 在 Orca v1.4.290 源码目录上应用补丁后重新构建 Orca
node native/apply.mjs "/path/to/orca-source"
```

---

## 配置翻译引擎

### 1. 打开配置入口
- **原版 Orca 插件模式**：点击右下角底部栏的 `Gloss Pop · <当前引擎>`，或直接点击右侧活动栏的 **Gloss Pop** 面板图标。
- **原生 Source 补丁模式**：点击右下角底部栏的 `Gloss Pop · <当前引擎>`，或在任意编辑区右键选择 **Gloss Pop · 翻译与引擎配置**。

### 2. 添加自定义大模型（云端或本地部署）
点击 **「+ 新增翻译引擎」**，选择 **OpenAI 兼容大模型**：
- **引擎显示名称**：自定义展示名（如 `DeepSeek`、`GPT-4o-mini`、`Local-Qwen`）。
- **模型 ID**：服务方返回的模型名称（如 `gpt-4o-mini`、`deepseek-chat`、`Qwen3-32B`）。
- **服务 URL**：OpenAI 兼容根地址（如 `https://api.openai.com/v1` 或本机/局域网 `http://127.0.0.1:8000/v1`），自动拼接 `/chat/completions`。
- **API Key**：云端服务填写密钥（加密保存）；本机/局域网免鉴权服务（如 vLLM / Ollama）可**留空**。
- **关闭思考模式**：如使用 Qwen3 等推理模型，建议勾选此项（自动附带 `chat_template_kwargs: { enable_thinking: false }`），直接输出干净译文。

例如，局域网的 Qwen 服务可以填写显示名称 `本地 Qwen`、服务端模型 ID、`http://<服务器地址>:<端口>/v1`，然后勾选 **关闭思考模式**。服务未启用鉴权时，API Key 留空。点 **保存引擎并设为默认**，再在配置页面试翻。

在 **通用设置** 的两个下拉菜单中可以分别选择源语言和目标语言。首次使用默认为 **英语（en）→ 简体中文（zh）**。可用组合取决于当前引擎和服务端已加载的语言模型。

**通用设置 → 界面语言** 可在中文和 English 之间即时切换。界面语言与翻译语言独立保存。

在 OpenAI 兼容引擎表单内，填好 URL 后点 **获取模型 / Fetch models**，从 `GET /models` 返回的列表选择模型，也可以手填 ID。点 **测试连接 / Test connection** 会用当前 URL、模型和 Key 发出一条简短的 `POST /chat/completions` 请求。两项操作都可在保存前执行。编辑已配置的引擎时，Key 留空会沿用同一地址的已保存密钥。

### 3. 启动本机免费 LibreTranslate（可选）

```powershell
powershell -NoProfile -File .\start-libretranslate.ps1
```

默认监听 `http://127.0.0.1:5000` 并仅加载中英文模型（`en,zh`）。

---

## 使用流程

1. 在右下角底部栏确认或切换当前默认引擎。
2. 在编辑器中拖选、双击或键盘选中需要翻译的文本：
   - 按 **`Ctrl+Alt+F`** 直接使用当前选中引擎翻译；
   - 或点击选区旁浮现的 **「翻译」** 快捷按钮；
   - 或在选区内右键，按次选择任意引擎进行翻译。
3. 在译文卡片中可点击 **「复制译文」** 或切换其他引擎重译，按 `Esc`、滚动或点击空白处即可关闭卡片。

---

## 项目结构

```text
gloss-pop/
├── orca-plugin.json          # Orca 插件清单（v2）
├── assets/gloss-pop.png      # 插件图标（256×256）
├── src/
│   ├── translation.mjs       # 核心翻译、安全校验、缓存与超时取消逻辑
│   ├── worker.mjs            # 插件后台 worker（加密密钥、多引擎存储与状态栏同步）
│   ├── panel.html/.css/.js   # 右侧边栏引擎切换、多引擎配置与测试面板
│   └── editor.html/.css/.js  # 自定义编辑器视图（划词工具栏、右键菜单与译文卡片）
├── native/
│   ├── apply.mjs             # Orca 1.4.290 原生 Source 与底部栏补丁脚本
│   ├── gloss-pop-store.ts    # 原生版全局配置、多引擎管理弹窗与试翻模块
│   ├── gloss-pop-status-bar.tsx # 原生版右下角状态栏入口组件
│   ├── gloss-pop-selection.ts   # Monaco 编辑器划词工具栏、快捷键与译文卡片
│   └── gloss-pop-secrets.ts  # 主进程 Electron safeStorage 加密密钥 IPC
├── install.ps1 / install.sh  # 离线安装包快捷安装脚本
└── start-libretranslate.ps1  # 本机 LibreTranslate 快速启动脚本
```

## License

[MIT](LICENSE)
