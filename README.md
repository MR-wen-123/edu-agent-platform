# 智教未来 | 教育智能体平台

**当前版本：v2.0**

基于国产大模型（DeepSeek、智谱 GLM、豆包、文心一言等）的教育智能体低代码平台。教师无需编程，通过可视化配置即可创建学科导师、模拟仿真角色、教学辅助工具等智能体，赋能教学、科研、管理与服务。

---

## 功能特性

### 智能体与工作台

- **多模型支持**：一键切换 DeepSeek、智谱 GLM-4、豆包、文心一言等，API 密钥独立配置。
- **可视化创建**：角色提示词、场景分类、知识库关联、工作流（标准问答 / 反思教学 / 角色扮演）、多模型协同。
- **个性化图标**：创建或导入时按场景分类、工作流与名称/学科关键词**自动分配 emoji** 并保存；对话侧栏与工作台卡片同步展示（`data/agent-icons.json`）。
- **模板导入导出**：智能体可导出 JSON 模板；支持一键导入并尽量按名称关联本地知识库。
- **知识库关联展示**：卡片单行展示关联文件名（最多 2 个 +「+N」），悬停查看完整列表。

### 知识库工坊

- **多格式上传**：TXT、MD、CSV、PDF、DOCX；自动解析构建 RAG 上下文。
- **扫描版 PDF**：正文过少时自动 OCR（可配置页数），上传与处理进度可见，支持「重新识别 PDF」。
- **原始文件**：保存在 `data/knowledge-files/`，支持下载。
- **手动创建**：表单录入内容；成功后会同步保存为 TXT 文件，同样可下载。
- **来源标识**：列表区分 **上传** / **手动** 创建，左侧色条与标签一目了然。
- **查看 / 编辑弹框**：固定页眉页脚、内容区圆角滚动条；查看与编辑弹框**外围布局一致**。
- **页面内管理**：与智能体中心同页 Tab 切换，非全屏弹窗。

### 学生对话

- **独立对话页**：Markdown 渲染、多轮上下文、左侧智能体侧边栏切换。
- **语音输入**：麦克风录入，支持普通话 / 英语；口语类智能体可发音评分与纠正建议。
- **语音回听**：语音消息保存 WebM 录音，支持真实录音回放（非 TTS 合成）。
- **朗读与自动播报**：每条 AI 回复可朗读；顶部可手动开启自动播报（**默认关闭**）；针对 Edge/Chromium 优化句首不被吞字。
- **AI 生成标识**：智能体文字回复、发音反馈、思考中状态等展示 **「AI生成」** 小标签（系统错误提示不标识；朗读按钮旁不重复标识）。
- **题目拍照**（教学辅助类）：图床上传 + 视觉模型解题（智谱 GLM-4V / Flash）。
- **隐私保护**（可配置）：学生对话本地存储；外传仅脱敏推理；可选联邦学习仅上传匿名梯度。

### 学情分析（教师）

- **数据概览**：学生总数、活跃度、班级趋势、学情分布（优秀 / 良好 / 一般 / 需关注）。
- **学生全表**：搜索、排序、分页（含页码跳转与**每页条数** 10/15/20/30/50）、行悬浮详情、批量统计、Excel 导出。
- **学生详情**：学习趋势、热情指数、智能体使用次数（图表刻度为整数）等。

### 学生管理（教师）

- **注册学生列表**：搜索、分页（含页码跳转与每页条数选择）。
- **账号操作**：重置密码、禁用 / 恢复、**删除账号**（同步清理学习记录、对话会话、语音文件）。
- **新注册默认禁用**：学生自助注册后需教师在「学生管理」中 **恢复** 方可登录。

### 账号与安全

- **双角色登录**：教师 / 学生；Cookie 会话；**页面按角色隔离**（学生打开教师工作台地址会自动跳转到对话页）。
- **学生自助注册**：`register.html`，条款与隐私政策弹窗；注册成功账号默认为**未启用**状态。
- **密码安全**：bcrypt 哈希存储，启动时自动迁移遗留明文密码。

### 界面与导航

- **统一侧栏顺序**：智能体中心 → 知识库工坊 → 学情分析 → 学生管理（各页一致，避免切换时菜单“跳位”）。
- **首页防闪烁与角色拦截**：`index-boot.js` 在样式加载前根据 URL Tab 预置 Tab 状态；已登录**教师**预置侧栏；已登录**学生**访问 `index.html` 时立即重定向至 `chat.html`。
- **响应式**：智能体卡片同行等高且内容可滚动；知识库工坊整体滚动；顶栏窄屏自动换行。

### 其他

- **学习周报**：学生端查看周报，支持导出 PDF（启动时自动缓存本机中文字体）；对话摘要中 AI 回复摘录带 **「AI生成」** 标识。
- **数据持久化**：智能体、知识库、用户、学情事件、对话会话等存于本地 JSON / 文件目录。

---

## 技术栈

| 层级 | 技术 |
|------|------|
| 后端 | Node.js + Express |
| 存储 | 本地 JSON 文件（可替换为数据库） |
| 前端 | 原生 HTML / CSS / JS + marked（Markdown） |
| 图表 | Chart.js（学情分析） |
| 表格导出 | SheetJS（学情 Excel） |
| 语音 | Web Speech API + MediaRecorder |
| 文档 | pdf-parse、pdfjs-dist、tesseract.js、mammoth、pdfkit（学习周报 PDF） |
| 安全 | bcrypt |

---

## 环境要求

- Node.js >= 16.x
- npm 或 yarn
- （可选）各模型有效 API 密钥（至少配置一个常用模型）
- 线上地址只配置了免费可用的智谱模型，其他的处于无API-key的状态

---

## 快速开始

```bash
# 1. 进入项目目录
cd edu-agent-platform

# 2. 安装依赖
npm install

# 3. 配置环境变量（复制模板后填写密钥）
cp .env.example .env

# 4.（推荐）配置学习周报 PDF 中文字体
npm run setup:report-font

# 5. 启动服务
npm start
```

浏览器访问：**http://localhost:3000**

**默认账号**

| 角色 | 用户名 | 密码 |
|------|--------|------|
| 教师 | `teacher` | `123456` |
| 学生 | `student` | `123456` |

---

## 使用指南

### 登录与注册

1. 打开登录页，选择 **学生** 或 **教师** 身份。
2. 学生无账号可点击「立即注册」，填写用户名与密码（注册数据写入 `data/users.json`，**默认禁用**）。
3. 教师登录后进入 **智能体工作台**（`index.html`）；学生在账号被教师 **恢复** 后方可登录并进入 **对话页**（`chat.html`）。
4. 各角色默认入口不同；学生即使手动输入教师页地址，也会被自动带回对话页。

### 教师：智能体与知识库

1. 侧栏 **智能体中心**：创建 / 编辑 / 测试 / 删除智能体；卡片可 **导出模板**；顶栏可 **导入模板**。
2. 侧栏 **知识库工坊**：上传或手动创建知识库；查看、编辑、下载原文件 / TXT；关联到智能体。
3. 创建智能体时勾选知识库，对话将注入相关知识内容。

### 学生：对话与学习

1. 左侧切换智能体，输入文字或语音提问。
2. 语音消息可 **回听**；AI 回复可 **朗读**。
3. 可选进入 **学习周报** 查看或 **导出 PDF 学习报告**（需服务器已配置中文字体，见下方「学习周报 PDF 字体」）。

### 教师：学情与学生管理

1. **学情分析**：概览 + 学生全表；筛选周期、搜索、导出 Excel。
2. **学生管理**：查看注册列表；重置密码、禁用或删除账号。

---

## 配置说明

主要环境变量见 `.env.example`，常用项如下：

| 变量名 | 说明 |
|--------|------|
| `PORT` | 服务端口，默认 `3000` |
| `DEEPSEEK_API_*` / `ZHIPU_API_*` / `DOUBAO_API_*` / `WENXIN_API_*` | 各模型地址、密钥、模型名 |
| `STUDENT_PRIVACY_MODE` | 学生隐私模式，默认 `strict` |
| `FEDERATED_LEARNING_ENABLED` | 是否启用联邦学习梯度上报 |
| `PDF_OCR_ENABLED` / `PDF_OCR_MAX_PAGES` | 扫描版 PDF OCR |
| `REPORT_PDF_FONT` | 周报 PDF 中文字体路径（**.ttf/.otf**）；未设置时自动从系统字体缓存到 `assets/fonts/` |
| `SMMS_TOKEN` / `QUESTION_IMAGE_HOSTS` | 题目拍照图床相关 |

> 豆包、文心 API 地址请以官方文档为准。PDF OCR 首次运行需下载语言包，耗时较长属正常现象。

### 学习周报 PDF 字体

导出 PDF 使用 PDFKit，必须嵌入 **.ttf** 或 **.otf** 中文字体（**不支持 .ttc**，如 `NotoSansCJK-Regular.ttc`）。

**Windows**：安装中文字体后，启动服务会自动将系统字体复制到 `assets/fonts/NotoSansSC-Regular.ttf`。

**Linux（推荐步骤）**：

```bash
# Debian / Ubuntu：推荐文泉驿微米黑（提供 .ttf）
sudo apt update
sudo apt install -y fonts-wqy-microhei

# 进入项目目录，缓存字体并启动
cd edu-agent-platform
npm run setup:report-font
npm start
```

启动成功时控制台应出现：

```text
📄 学习周报 PDF 字体: .../assets/fonts/NotoSansSC-Regular.ttf
```

**手动指定路径**（写入 `.env` 后重启）：

```env
REPORT_PDF_FONT=/usr/share/fonts/truetype/wqy/wqy-microhei.ttf
```

查找本机可用字体：

```bash
fc-list :lang=zh file | grep -E '\.(ttf|otf)$'
```

**Docker / 无 root**：将 `.ttf` 文件放到 `assets/fonts/NotoSansSC-Regular.ttf` 后重启即可。

**CentOS / RHEL / Fedora**：`sudo yum install wqy-microhei-fonts` 或 `sudo dnf install wqy-microhei-fonts`，再执行 `npm run setup:report-font`。

> `assets/fonts/*.ttf` 已加入 `.gitignore`，部署到新机器后需执行一次 `npm run setup:report-font`，或手动复制字体文件。

---

## 数据存储

| 路径 | 内容 |
|------|------|
| `data/agents.json` | 智能体配置 |
| `data/knowledge.json` | 知识库元数据与全文 |
| `data/knowledge-files/` | 上传原文件与手动创建的 TXT |
| `data/users.json` | 用户账号（密码哈希） |
| `data/agent-icons.json` | 智能体图标映射 |
| `data/learning-events.json` | 学情行为事件 |
| `data/chat-sessions.json` | 多轮对话持久化 |
| `data/voice-recordings/` | 学生语音录音文件 |

删除上述文件后重启服务，将按代码中的默认数据重新初始化（用户文件会重建默认教师/学生账号）。

---

## 项目结构

```
edu-agent-platform/
├── server.js                 # 后端入口
├── package.json
├── .env.example
├── lib/                      # 后端模块
│   ├── agent-prompt.js       # 四层提示词
│   ├── agent-icon.js         # 智能体 emoji 自动分配
│   ├── agent-template.js     # 智能体模板导入导出
│   ├── learning-analytics.js # 学情统计
│   ├── user-admin.js         # 学生账号管理
│   ├── student-privacy.js    # 隐私与联邦学习
│   ├── voice-recordings.js   # 语音录音存储
│   ├── chat-sessions.js      # 对话持久化
│   ├── weekly-report.js      # 学习周报
│   ├── weekly-report-pdf.js  # 周报 PDF 生成
│   ├── report-font.js        # 周报 PDF 中文字体解析与缓存
│   ├── kb-pdf-process.js     # 知识库 PDF 后台处理
│   └── ...
├── assets/fonts/             # 周报 PDF 字体缓存（.ttf 不提交 Git）
├── scripts/
│   └── setup-report-font.js  # 配置/缓存 PDF 中文字体
├── public/
│   ├── index.html            # 教师工作台（学生访问会重定向）
│   ├── chat.html             # 学生对话（主入口）
│   ├── login.html / register.html
│   ├── analytics.html        # 学情分析
│   ├── students.html         # 学生管理
│   ├── report.html           # 学习周报
│   ├── css/
│   │   └── ai-generated.css  # AI 生成内容标识样式
│   └── js/
│       ├── index-boot.js     # 首页首屏 Tab 预置；学生访问 index 时重定向
│       ├── ai-generated.js   # 「AI生成」标签组件
│       ├── sidebar.js        # 侧栏通用脚本
│       └── ...
├── data/                     # 运行时数据（自动创建）
└── docs/
    ├── dev-history.md        # 开发历史
    ├── presentation-ppt-text.txt  # 演示 PPT 纯文本稿
    └── innovation-analysis.docx
```

---

## 常见问题

**1. 上传文件乱码？**  
请使用 UTF-8 编码保存 TXT / MD / CSV。

**2. 提示「模型未配置 API 密钥」？**  
检查 `.env` 中对应模型的 `*_API_KEY`，修改后重启服务。

**3. 语音无声音或无法录入？**  
需浏览器支持 Web Speech API / MediaRecorder，并允许麦克风权限；部分浏览器需先点击页面再播放语音。

**4. PDF / DOCX 内容为空？**  
确认文件未加密、小于 50MB；扫描版 PDF 等待 OCR 完成，或用手动创建粘贴文本。

**5. 周报 PDF 中文乱码或导出失败？**  
- **原因**：未找到 **.ttf/.otf** 中文字体；仅用 `.ttc`（如部分 Noto CJK 包）无效。  
- **处理**：执行 `npm run setup:report-font` 后重启；Linux 推荐 `sudo apt install fonts-wqy-microhei`。  
- **验证**：启动日志含 `📄 学习周报 PDF 字体: ...`；若无字体，导出会返回错误提示而非乱码 PDF。  
- 详见上文「学习周报 PDF 字体」章节。

**6. 如何新增模型？**  
在 `server.js` 的 `modelConfig` 与 `.env`、前端创建智能体下拉框中同步添加。

**7. 新注册学生无法登录？**  
学生注册后默认为禁用状态，需教师登录后在 **学生管理** 中点击 **恢复**。

**8. 从学情/学生管理回首页闪烁？**  
请强刷页面（Ctrl+F5）；若仍异常，确认已加载 `js/index-boot.js`。

**9. 学生登录后还能打开教师工作台？**  
`index.html`、`analytics.html`、`students.html` 仅教师可访问。学生登录后若手动输入上述地址，会自动跳转到 `chat.html`（学习周报 `report.html` 仅学生可访问）。若仍看到教师页，请硬刷新清除缓存。

### 页面与角色对照

| 页面 | 路径 | 教师 | 学生 |
|------|------|:----:|:----:|
| 智能体工作台 | `index.html` | ✅ | 自动跳转 `chat.html` |
| 学情分析 | `analytics.html` | ✅ | 自动跳转 `chat.html` |
| 学生管理 | `students.html` | ✅ | 自动跳转 `chat.html` |
| 对话 | `chat.html` | ✅ | ✅（主入口） |
| 学习周报 | `report.html` | 跳转登录 | ✅ |

---

## 许可证

MIT
