# Cover Maker — 技术设计文档

> 一个由 Agent 调用、人在浏览器中操作的封面图编辑 CLI 工具。

---

## 1. 产品定位

一个 Node.js CLI 工具。Agent（如 Claude）通过 bash 调用它，它启动一个本地服务并自动唤起浏览器，人类用户在浏览器中完成图片排版与文字编辑，点击"导出并完成"后进程退出，Agent 通过 stdout 拿到产出文件路径。

**核心特征：**

- **CLI 调用者是 Agent，UI 使用者是人**
- **CLI 进程阻塞，直到用户完成或放弃**
- **进程退出时通过结构化 stdout 与 exit code 与 Agent 通信**
- **每次调用一个独立进程、独立端口，互不干扰**

---

## 2. 使用方式

### 基本调用

```bash
cover-maker <input_dir> <output_dir> [options]
```

**参数：**

- `input_dir`（必需）：图片素材文件夹，工具会递归读取其中的图片
- `output_dir`（必需）：导出图片的目标文件夹，不存在则自动创建

**选项：**

- `--json`：以 JSON 格式输出 stdout，供 Agent 解析（默认为人类可读格式）
- `--port <n>`：指定端口，默认自动分配
- `--no-open`：不自动打开浏览器（远程/SSH 场景）
- `--timeout <minutes>`：用户无操作超时时间，默认 30 分钟
- `--preset <name>`：可选，启动时预设布局模板名

### Agent 调用示例

```bash
cover-maker ./photos ./out --json
```

### 人类调用示例

```bash
cover-maker ./photos ./out
🎨 Cover Maker Editor
   Server: http://localhost:5173
   Input:  ./photos (12 images)
   Output: ./out
   
   Waiting for you to design and export...
   Press Ctrl+C to cancel.
```

---

## 3. Agent 通信契约

### 3.1 stdout 输出协议

**人类模式（默认）：** 多行文本，带 emoji 和颜色，方便用户在终端看进度。

**JSON 模式（`--json`）：** 每行一个 JSON 对象（NDJSON），Agent 按行解析。

#### JSON 事件类型

启动就绪：
```json
{"event":"ready","url":"http://localhost:5173","port":5173,"input_dir":"./photos","output_dir":"./out","image_count":12}
```

心跳（每 30 秒，供 Agent 判断进程仍活着）：
```json
{"event":"heartbeat","ts":1735000000}
```

用户开始编辑（可选，前端通过 API 触发）：
```json
{"event":"editing_started","ts":1735000010}
```

完成导出，进程即将退出：
```json
{"event":"completed","outputs":["./out/cover-1.png","./out/cover-1.meta.json"],"duration_seconds":143}
```

用户取消或关闭浏览器：
```json
{"event":"cancelled","reason":"browser_closed","ts":1735000200}
```

超时：
```json
{"event":"timeout","ts":1735001800}
```

错误：
```json
{"event":"error","code":"INPUT_DIR_NOT_FOUND","message":"./photos does not exist"}
```

### 3.2 Exit Code 约定

| Code | 含义 | 触发场景 |
|------|------|----------|
| 0 | 成功 | 用户点击"导出并完成"，文件已写入 |
| 1 | 通用错误 | 内部异常 |
| 2 | 参数错误 | CLI 参数解析失败 |
| 3 | 输入错误 | 输入文件夹不存在或无图片 |
| 4 | 输出错误 | 输出文件夹无法创建或无写权限 |
| 124 | 超时 | 用户长时间无操作 |
| 125 | 用户取消（浏览器关闭） | 心跳超时判定为用户放弃 |
| 130 | Ctrl+C | 进程被用户从终端中断 |

### 3.3 SKILL.md 提示文本（供 Agent 集成时使用）

```markdown
cover-maker skill

cover-maker <input_dir> <output_dir> --json` 启动封面编辑器。

**重要：此命令会阻塞等待人类用户完成操作，通常耗时 1-10 分钟。**

调用后流程：
1. 读取 stdout 第一行 `{"event":"ready",...}`，拿到 URL
2. 立即告知用户编辑器地址，让用户在浏览器中操作
3. 继续读取 stdout，忽略 heartbeat 事件
4. 收到 `completed` / `cancelled` / `timeout` / `error` 事件后，进程会退出
5. 根据 exit code 与最后一个事件，判断后续动作

不要因为命令长时间无新输出而 kill 它——这是正常的人机交互等待。
```

---

## 4. 系统架构

```
┌─────────────────────────────────────────────────────────┐
│  CLI Process (Node.js)                                  │
│                                                         │
│  ┌───────────────┐    ┌─────────────────────────────┐   │
│  │  CLI Entry    │───▶│  HTTP Server (Fastify)      │   │
│  │  bin/cli.js   │    │  - REST API                 │   │
│  └───────────────┘    │  - Static file serving      │   │
│         │             │  - SSE for heartbeat        │   │
│         │             └─────────────────────────────┘   │
│         ▼                          │                    │
│  ┌───────────────┐                 │                    │
│  │  Lifecycle    │                 │                    │
│  │  Manager      │◀────────────────┘                    │
│  │  (heartbeat,  │                                      │
│  │   timeout,    │                                      │
│  │   shutdown)   │                                      │
│  └───────────────┘                                      │
└─────────────────────────────────────────────────────────┘
              │                            ▲
              │ stdout (NDJSON)            │ HTTP
              ▼                            │
        ┌──────────┐              ┌────────────────┐
        │  Agent   │              │  Browser       │
        │ (Claude) │              │  React + Konva │
        └──────────┘              └────────────────┘
```

### 4.1 技术栈

**CLI / Server：**
- Node.js ≥ 20
- `commander` — CLI 参数解析
- `fastify` — HTTP server（比 Express 快、API 更现代）
- `get-port` — 自动端口分配
- `open` — 跨平台打开浏览器
- `chokidar` — 监听输入文件夹变化（可选）
- `sharp` — 服务端图片处理（缩略图、最终导出兜底）

**前端：**
- Vite + React + TypeScript
- `konva` + `react-konva` — Canvas 编辑核心
- `zustand` — 状态管理
- `react-arborist` — 文件树
- Tailwind CSS — 样式

**打包分发：**
- 前端构建产物嵌入到 npm 包中
cover-maker` 或全局安装使用

---

## 5. 关键设计决策

### 5.1 进程生命周期

进程在以下任一条件下退出：

1. **用户点击"导出并完成"** → 后端 `POST /api/export` 处理完成 → 写 stdout → `exit(0)`
2. **浏览器心跳超时**（30 秒无心跳）→ 视为用户关闭 tab → `exit(125)`
3. **用户无操作超时**（默认 30 分钟）→ `exit(124)`
4. **Ctrl+C** → SIGINT handler → `exit(130)`
5. **致命错误** → `exit(1)`

#### 心跳机制

前端每 10 秒向 `POST /api/heartbeat` 发送一次。后端记录 `lastHeartbeat`，每 5 秒检查一次：
- 如果距离上次心跳 > 30 秒，则判定浏览器已断开，触发关闭流程
- 关闭前给前端 2 秒优雅断开时间

#### 优雅关闭流程

```
触发关闭
  ↓
停止接受新 HTTP 请求
  ↓
通知前端（SSE 推送 shutdown 事件，前端可显示"已完成"）
  ↓
关闭 HTTP server
  ↓
写最终 stdout 事件
  ↓
process.exit(code)
```

### 5.2 端口分配

- 默认范围 5173-5273（避开常用开发端口冲突的起点）
- 用 `get-port` 自动找可用端口
- 如果用户指定 `--port` 但被占用，报错退出（不静默换端口）

### 5.3 多实例并发

每次 CLI 调用独立进程、独立端口、独立浏览器 tab，互不感知。无需共享状态。

如果同一个 `output_dir` 被两个实例同时使用：
- 文件名冲突时追加 `-1`, `-2` 等后缀
- 不做跨进程锁，简单粗暴

### 5.4 前端资源服务

前端构建产物作为静态文件由 Fastify 提供：
- `/` → `index.html`
- `/assets/*` → JS/CSS bundles
- 所有 SPA 路由 fallback 到 `index.html`

构建产物嵌在 npm 包内，发布前需要 `pnpm build` 生成。

---

## 6. REST API 设计

所有 API 前缀 `/api`。

### 6.1 文件相关

#### `GET /api/tree`
返回输入文件夹的树状结构。

响应：
```json
{
  "root": "./photos",
  "tree": [
    {
      "type": "dir",
      "name": "2024",
      "path": "2024",
      "children": [
        { "type": "file", "name": "IMG_001.jpg", "path": "2024/IMG_001.jpg", "size": 2048000 }
      ]
    },
    { "type": "file", "name": "cover.png", "path": "cover.png", "size": 512000 }
  ]
}
```

只列出支持的图片格式：`.jpg .jpeg .png .webp .gif .bmp`。

#### `GET /api/image/:path`
返回图片二进制内容。`:path` 是相对 `input_dir` 的路径。

需要做路径穿越防护：解析后的绝对路径必须在 `input_dir` 之内。

#### `GET /api/thumbnail/:path?w=200`
返回缩略图（sharp 实时生成 + 内存 LRU 缓存）。

### 6.2 编辑器配置

#### `GET /api/config`
返回 CLI 启动时的配置：

```json
{
  "input_dir": "./photos",
  "output_dir": "./out",
  "preset": null,
  "image_count": 12
}
```

#### `GET /api/presets`
返回可用的布局预设（内置 + 用户保存的）。

### 6.3 生命周期

#### `POST /api/heartbeat`
前端 10 秒一次。请求体可携带当前状态：

```json
{ "editing": true, "dirty": true }
```

响应：
```json
{ "ok": true }
```

#### `POST /api/editing-started`
用户开始编辑时调用一次（用于记录开始时间）。

### 6.4 导出

#### `POST /api/export`
请求体：

```json
{
  "image": "<base64 PNG data>",
  "filename": "cover-1",
  "metadata": {
    "width": 1200,
    "height": 1600,
    "layers": [...]
  }
}
```

响应：
```json
{
  "ok": true,
  "outputs": ["./out/cover-1.png", "./out/cover-1.meta.json"]
}
```

后端动作：
1. 解码 base64，写入 `output_dir/{filename}.png`
2. 写元数据 JSON（含图层信息，可供下次复用）
3. 返回成功响应
4. **触发关闭流程**（这是用户的"完成"信号）

---

## 7. 编辑器功能规格

### 7.1 整体布局

```
┌─────────────────────────────────────────────────────────┐
│  Top Bar: 画布尺寸 | 宽高比 | 预设 | 导出按钮            │
├──────────────┬──────────────────────────┬───────────────┤
│              │                          │               │
│  文件树      │      Canvas 编辑区        │   属性面板    │
│  (输入文件夹) │      (Konva Stage)        │   (选中对象)  │
│              │                          │               │
│  双击/拖拽    │      可拖、缩放、旋转     │   位置/大小/  │
│  添加到画布   │      多选、对齐辅助线     │   字体/颜色   │
│              │                          │               │
└──────────────┴──────────────────────────┴───────────────┘
```

### 7.2 画布设置

- **预设尺寸：** 1:1 (1080×1080)、4:5 (1080×1350)、9:16 (1080×1920)、16:9 (1920×1080)、3:4、4:3、自定义
- **背景：** 纯色 / 渐变 / 图片
- 画布尺寸变化时，已有元素按比例缩放或保持原大小（提供选项）

### 7.3 图片操作

- 从左侧文件树拖拽到画布，或双击添加到画布中心
- 选中后可：移动、缩放（保持比例 / 自由）、旋转、翻转、裁剪、调整透明度、置顶/置底
- 多选：Shift + 点击，或框选

### 7.4 自动布局

提供几种"一键铺满"布局：
- **网格：** 2×2、3×3、2×3、自定义
- **拼贴：** 一大多小、Polaroid 风格
- **瀑布流：** 等宽不等高
- 用户从文件树多选图片后，点击布局按钮自动排列

### 7.5 文字

- 点击工具栏"添加文字"或双击画布空白
- 支持：字体、字号、颜色、粗细、斜体、下划线、对齐、行距、字间距、描边、阴影
- 字体列表：内置常用中英文字体（思源黑体、思源宋体、Inter、Noto 系列）

### 7.6 辅助功能

- 撤销/重做（Cmd+Z / Cmd+Shift+Z）
- 智能对齐辅助线（拖拽时显示）
- 网格 / 标尺（可切换）
- 安全区域提示（可选）

### 7.7 导出

- 点击右上角"导出并完成"
- 弹出确认对话框：文件名、格式（PNG/JPG/WebP）、质量
- 确认后：前端 `stage.toDataURL()` → POST `/api/export` → 后端写文件 → 进程退出
- 前端显示"已完成，可关闭此页面"

---

## 8. 项目结构

```
cover-maker/
├── bin/
│   └── cli.js                  # CLI 入口，shebang #!/usr/bin/env node
├── src/
│   ├── cli/
│   │   ├── index.ts            # 参数解析、生命周期编排
│   │   ├── logger.ts           # 人类/JSON 双模式输出
│   │   └── lifecycle.ts        # 心跳、超时、信号处理
│   ├── server/
│   │   ├── index.ts            # Fastify 实例
│   │   ├── routes/
│   │   │   ├── tree.ts
│   │   │   ├── image.ts
│   │   │   ├── export.ts
│   │   │   ├── heartbeat.ts
│   │   │   └── config.ts
│   │   └── middleware/
│   │       └── path-safety.ts  # 防路径穿越
│   └── shared/
│       └── types.ts            # 前后端共享类型
├── web/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── components/
│   │   │   ├── FileTree.tsx
│   │   │   ├── Canvas.tsx      # Konva Stage 容器
│   │   │   ├── PropertyPanel.tsx
│   │   │   └── TopBar.tsx
│   │   ├── store/
│   │   │   └── editor.ts       # zustand store
│   │   ├── lib/
│   │   │   ├── api.ts          # 后端 API 封装
│   │   │   ├── heartbeat.ts    # 心跳定时器
│   │   │   └── konva-helpers.ts
│   │   └── presets/
│   │       └── layouts.ts      # 布局算法
│   ├── index.html
│   └── vite.config.ts
├── dist/                       # 前端构建产物（嵌入到 npm 包）
├── package.json
└── README.md
```

---

## 9. 开发与测试要求

### 9.1 开发模式

```bash
# 启动后端（监听代码变化）
pnpm dev:server

# 启动前端（Vite dev server）
pnpm dev:web

# 一键启动
pnpm dev
```

开发模式下，前端 Vite dev server 跑在另一个端口，通过 proxy 转发 `/api/*` 到后端，方便热重载。

### 9.2 测试用例（必须覆盖）

**CLI 行为：**
- 正常完成：启动 → mock 导出 → exit 0，stdout 含 `completed` 事件
- 浏览器心跳超时：30 秒不发心跳 → exit 125
- 超时退出：`--timeout 0.01` → 6 秒后 exit 124
- Ctrl+C：发送 SIGINT → exit 130
- 参数错误：缺少 input_dir → exit 2
- 输入文件夹不存在 → exit 3
- JSON 模式 stdout 每行都是合法 JSON

**API：**
- 路径穿越攻击：`GET /api/image/../../etc/passwd` → 403
- 大图缩略图：5MB+ 图片能正常生成缩略图
- 并发导出请求只处理第一次（防止双击）

**前端：**
- Canvas 编辑核心交互的单元测试（添加图、移动、删除、撤销）

### 9.3 跨平台

- 必须支持 macOS、Linux、Windows
- 路径处理统一用 `path.posix` 或 `node:path` 的跨平台 API
- `open` 包已经处理了浏览器唤起的跨平台差异

---

## 10. 交付清单

cover-maker ./in ./out` 能跑
- [ ] JSON 模式 stdout 完整且严格遵守契约
- [ ] 所有 exit code 按约定返回
- [ ] 心跳机制可靠，浏览器关闭后 30 秒内进程退出
- [ ] 浏览器自动打开（macOS / Linux / Windows 三个平台验证）
- [ ] 文件树展示、缩略图加载
- [ ] Canvas 基础编辑：添加图、移动、缩放、旋转、删除
- [ ] 至少 3 种自动布局（2×2 网格、3×3 网格、拼贴）
- [ ] 文字添加与基础样式
- [ ] 导出 PNG + 元数据 JSON
- [ ] SKILL.md 文档与 README
- [ ] 单元测试覆盖率 > 60%（CLI 与 API 层）
- [ ] npm 发布配置完整，`files` 字段精确

---

## 11. 非目标（明确不做）

- 不做用户系统、不做云同步
- 不做插件系统
- 不做视频编辑
- 不做 AI 生图（这是另一个产品）
- 不做协同编辑
- 不打包成 Electron / 桌面应用
- 不做后台守护进程模式

---

## 12. 后续可能的扩展（v2 考虑）

- 模板市场：导出的 meta.json 作为模板，可被 batch 命令复用
cover-maker batch` 子命令：纯 headless 批量出图，给 Agent 直接用
- 服务端 Konva 渲染（`konva-node`）：让 Agent 不开浏览器也能出图
- 国际化 UI（中英文切换）