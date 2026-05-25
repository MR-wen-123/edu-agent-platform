# 🎓 教育智能体平台 - 开发历史记录

---

## 📅 项目概述

**项目名称**: 智教未来 | 教育智能体平台  
**开发周期**: 2026年5月  
**核心功能**: 
- 多AI模型支持（DeepSeek、豆包、智谱GLM、文心一言）
- 智能体创建与管理（卡片单行展示关联知识库）
- 知识库工坊（页面内展示、多格式上传、扫描版 PDF OCR、原文件下载）
- 学情分析中心（班级概览、学生全表、Excel 导出）
- 教师学生账号管理（列表、重置密码、禁用/恢复、删除）
- 学生隐私与联邦学习、语音录音回听、智能体模板导入导出
- 登录/注册校园风 UI、知识库来源标识与手动 TXT 落盘
- 智能体自动图标、侧栏导航顺序与首页防闪烁、响应式布局优化
- 语音交互功能（语音输入、发音纠错、朗读；自动播报默认关闭）
- 新注册学生默认禁用、学生列表每页条数可选
- AI 生成内容标识（对话回复、发音反馈、思考中、周报摘录等）
- 学习周报 PDF 导出（中文字体自动缓存，Linux 部署可 `setup:report-font`）
- 知识库查看弹框与编辑弹框统一外围布局与滚动体验
- 学生/教师角色权限控制（密码 bcrypt 哈希存储；学生访问教师页自动重定向）
- 现代化登录/注册界面

---

## 📝 对话历史记录

### 阶段一：问题诊断与模型配置

#### 1. 模型调用失败排查
**用户问题**: 模型调用失败：Request failed with status code 404，请检查API配置。  
**解决方案**: 
- 修复了 `DEEPSEEK_API_URL` 配置（移除了不存在的 `/v2/` 路径）
- 更新文心一言API调用为v2版本，支持API Key直接认证

**相关文件**:
- [.env](.env) - API配置文件

#### 2. 测试豆包和文心一言API
**用户请求**: 帮我测试豆包和文心一言的api key调用情况  
**解决方案**: 
- 验证各模型API配置正确性
- 确保OpenAI协议兼容性

#### 3. 文心一言API升级
**用户请求**: 帮我把文心一言的api调用改成最新的v2版本推理接口，兼容OpenAI协议基于API Key认证  
**解决方案**: 
- 更新 `server.js` 中的文心一言调用逻辑
- 支持新的API认证方式

---

### 阶段二：功能开发

#### 4. 语音输入功能
**用户请求**: 在chat.html中添加语音输入功能，系统能评价英语口语、普通话等语音并纠正  
**解决方案**: 
- 集成 Web Speech API 实现语音识别
- 添加发音纠错分析功能（使用seenWords集合去重）
- 实现每5秒pause/resume保活机制解决Chrome语音合成中断问题

**相关文件**:
- [public/chat.html](public/chat.html)

#### 5. 学生/教师登录系统
**用户请求**: 增加一个登录界面，分为学生和教师身份登录  
**解决方案**: 
- 创建 [public/login.html](public/login.html) 登录页面
- 实现基于Cookie的会话管理
- 角色权限控制（学生只读，教师可编辑）

**相关文件**:
- [public/login.html](public/login.html)
- [server.js](server.js) - 用户认证API

#### 6. 登录状态修复
**用户问题**: 学生身份登录后，角色信息不显示，消息发送失败  
**解决方案**: 
- 将 localStorage 替换为 Cookie 存储用户信息（解决浏览器跟踪保护阻止问题）
- 修复前端事件绑定问题
- 修复教师chat页面退出按钮改为返回按钮

---

### 阶段三：智能体管理优化

#### 7. 操作提示完善
**用户请求**: 创建、编辑、删除智能体应有成功或失败提示  
**解决方案**: 
- 添加 Toast 通知系统
- 所有操作添加成功/失败反馈

**相关文件**:
- [public/index.html](public/index.html) - Toast组件

#### 8. 自定义模型调用问题
**用户问题**: 使用自定义模型失败的原因是什么  
**解决方案**: 
- 修复协同模型选择逻辑，仅允许选择有效模型
- 完善错误处理和提示信息

---

### 阶段四：知识库工坊完善

#### 9. 知识库功能完善
**用户请求**: 知识库工坊的功能完善一下  
**解决方案**: 

**后端增强**:
- 添加 `PUT /api/knowledge/:id` - 更新知识库
- 添加 `POST /api/knowledge/create` - 手动创建知识库
- 添加 `GET /api/knowledge/:id` - 获取单个知识库详情
- 支持PDF、Word文件解析（安装 `pdf-parse`、`mammoth` 库）
- 添加元数据（字数统计、创建时间、创建者、关联智能体）

**前端增强**:
- 重新设计知识库工坊UI（卡片式布局）
- 添加搜索功能
- 添加内容查看弹窗
- 添加编辑功能
- 添加删除确认对话框
- 学生角色只读权限

**相关文件**:
- [server.js](server.js) - 知识库API
- [public/index.html](public/index.html) - 知识库UI
- [public/js/app.js](public/js/app.js) - JavaScript逻辑

#### 10. PDF和Word支持
**用户请求**: 知识库的内容可以支持pdf和word吗  
**解决方案**: 
- 安装 `pdf-parse` 和 `mammoth` 库
- 后端实现PDF和Word文件解析
- 前端更新文件选择器支持

#### 11. 文件上传修复
**用户问题**: 上传文件出现500错误  
**解决方案**: 
- 修复 `pdf-parse` 版本兼容性问题（降级到1.1.1）
- 修复前端文件处理逻辑（二进制文件直接上传，不转换为文本）
- 修复文件名中文编码问题（前端encodeURIComponent，后端decodeURIComponent）

---

### 阶段五：界面优化

#### 12. 登录界面优化
**用户请求**: 优化登录界面  
**解决方案**: 
- 重新设计为两列布局（品牌展示区 + 登录表单区）
- 添加渐变背景和浮动装饰动画
- 响应式适配（大屏两列，小屏单列）
- 精致的悬停交互效果

**相关文件**:
- [public/login.html](public/login.html)

---

### 阶段六：知识库与智能体关联

#### 13. 知识库关联智能体
**用户请求**: 智能体关联知识库，AI回答时参考关联知识  
**解决方案**: 
- 智能体可关联知识库中的文档，AI回答时参考关联知识
- 后端在系统提示词中注入关联知识库内容（8000字截断限制）
- 前端智能体编辑页面添加知识库多选列表（agentKbList）

**相关文件**:
- [server.js](server.js) - 系统提示词注入逻辑
- [public/index.html](public/index.html) - 知识库多选UI

#### 14. 欢迎语处理
**用户请求**: 去掉默认通用欢迎语，只显示用户设置的专属欢迎语  
**解决方案**: 
- 去掉默认通用欢迎语，只显示用户设置的专属欢迎语
- 后端添加模型回复问候语正则过滤（最后防线防止模型输出问候语）

**相关文件**:
- [server.js](server.js) - 问候语过滤逻辑
- [public/chat.html](public/chat.html) - 欢迎语展示逻辑

#### 15. 多模型协同UI优化
**用户请求**: 优化多模型协同配置界面  
**解决方案**: 
- 多模型协同复选框与协同模型下拉框合并为一行（coop-row）
- 协同模型默认选"智谱GLM-4"，移除"请选择"选项
- 文字对齐优化（flex + align-items: center）

**相关文件**:
- [public/index.html](public/index.html) - 协同UI优化

#### 16. 按钮图标优化
**用户请求**: 操作按钮添加图标和颜色区分  
**解决方案**: 
- "测试"改为"💬 体验对话"
- "编辑"改为"✏️ 编辑配置"
- "删除"改为"🗑 删除"
- 三种按钮使用不同配色区分（绿色/蓝色/红色）

**相关文件**:
- [public/index.html](public/index.html) - 按钮样式

---

### 阶段七：聊天交互增强

#### 17. 侧边栏智能体切换
**用户请求**: 学生可在侧边栏切换不同智能体对话  
**解决方案**: 
- chat.html添加左侧侧边栏，支持学生切换不同智能体对话
- 修复 currentAgentId 赋值顺序问题（导致高亮不匹配）
- 切换智能体时清空对话历史、URL同步
- 移动端响应式适配（侧边栏折叠/展开）

**相关文件**:
- [public/chat.html](public/chat.html) - 侧边栏UI
- [public/js/chat.js](public/js/chat.js) - 切换逻辑

#### 18. 语音功能增强
**用户请求**: 优化语音播报和语音输入体验  
**解决方案**: 
- 语音播报默认开启（autoVoice = true）
- 语音输入按钮从文字"Mic"改为SVG麦克风图标
- 中英混合文本正确分段朗读（splitTextByLanguage函数）
- 修复重新点击朗读按钮不生效的问题
- 修复停止朗读按钮不起作用的问题
- 语音消息添加"语音输入"标记（麦克风图标+灰色文字）

**相关文件**:
- [public/js/chat.js](public/js/chat.js) - 语音功能逻辑

#### 19. 真实录音回放
**用户请求**: 语音消息支持回听真实录音  
**解决方案**: 
- 语音消息支持"回听"按钮，播放用户真实录音
- MediaRecorder录制原始音频流，生成Blob URL
- 有音频URL时播放录音，无则TTS合成

**相关文件**:
- [public/js/chat.js](public/js/chat.js) - 录音回放逻辑

#### 20. 智能体图标个性化
**用户请求**: 每个智能体配置独立图标  
**解决方案**: 
- 每个智能体配置独立图标（文言文📜、孔子🎓、英语🗣️、批改✏️）
- 创建 data/agent-icons.json 图标映射文件
- 侧边栏展示对应图标

**相关文件**:
- [data/agent-icons.json](data/agent-icons.json) - 图标映射
- [public/chat.html](public/chat.html) - 图标展示

#### 21. 网站图标（Favicon）
**用户请求**: 添加网站图标  
**解决方案**: 
- 创建 public/favicon.svg（绿色圆角方形+白色书本+AI火花）

**相关文件**:
- [public/favicon.svg](public/favicon.svg)

#### 22. 知识库弹窗交互优化（已由 v1.5.0 内嵌页替代）
**用户请求**: 优化知识库弹窗关闭后的交互体验  
**解决方案**（历史）: 
- 关闭知识库弹窗后侧边栏高亮自动切回「智能体中心」
- 移除点击遮罩关闭知识库弹窗的功能  
**后续**: v1.5.0 起知识库改为工作台页面内 Tab 展示，见阶段十二 §35

---

### 阶段八：代码结构优化

#### 23. 代码文件分离
**用户请求**: 将HTML内联CSS/JS提取到独立文件  
**解决方案**: 
- 将各HTML页面的内联CSS提取到独立CSS文件：
  - public/css/chat.css（对话页面样式）
  - public/css/styles.css（管理后台样式，合并原有内容）
  - public/css/login.css（登录页面样式，合并原有内容）
- 将各HTML页面的内联JS提取到独立JS文件：
  - public/js/chat.js（对话交互逻辑）
  - public/js/app.js（管理后台逻辑，合并原有内容）
  - public/js/login.js（登录认证逻辑，合并原有内容）
- 每个CSS/JS文件添加详细的中文注释说明每段代码的用途
- HTML文件大幅精简（chat.html: 713→55行, index.html: 997→252行, login.html: 360→69行）

**相关文件**:
- [public/css/chat.css](public/css/chat.css)
- [public/css/styles.css](public/css/styles.css)
- [public/css/login.css](public/css/login.css)
- [public/js/chat.js](public/js/chat.js)
- [public/js/app.js](public/js/app.js)
- [public/js/login.js](public/js/login.js)

#### 24. 文件命名规范化
**用户请求**: 中文目录和文件重命名为英文规范命名  
**解决方案**: 
- 中文目录 `历史/` 重命名为 `docs/`
- 中文文件 `项目开发历史记录.md` 重命名为 `dev-history.md`

---

### 阶段九：知识库增强与界面体验优化

#### 25. 扫描版 PDF OCR 识别
**用户请求**: 知识库支持扫描版 PDF，上传后能自动识别文字  
**解决方案**: 
- 新增 `lib/pdf-extract.js`：先 `pdf-parse` 提取文本层，字数不足时自动切换 Tesseract OCR（`pdfjs-dist` 渲染页面 + `tesseract.js`）
- 新增 `lib/kb-pdf-process.js`、`lib/ocr-progress.js`：统一处理进度与结果文案
- PDF 上传改为异步处理（202 + 轮询 `GET /api/knowledge/:id/process-status`），前端展示进度条
- 支持 `POST /api/knowledge/:id/reextract` 重新识别；查看弹窗提供「重新识别 PDF」按钮
- 原始文件持久化至 `data/knowledge-files/`，支持 `GET /api/knowledge/:id/download` 下载
- 环境变量：`PDF_OCR_ENABLED`、`PDF_OCR_MAX_PAGES`、`PDF_MIN_TEXT_CHARS`（见 `.env.example`）

**相关文件**:
- [lib/pdf-extract.js](lib/pdf-extract.js) - PDF 文本提取与 OCR
- [lib/kb-pdf-process.js](lib/kb-pdf-process.js) - 知识库 PDF 处理封装
- [server.js](server.js) - 上传、轮询、重识别、下载 API
- [public/js/app.js](public/js/app.js) - 上传轮询与进度 UI

#### 26. 知识库工坊界面优化
**用户请求**: 折叠文件上传说明的显示，优化滚动条的显示  
**解决方案**: 
- 文件上传说明改为 `<details>` 折叠面板，默认收起，点击展开/收起
- 消除知识库弹窗双重滚动：仅列表区域（`kb-grid`）滚动，工具栏与说明固定
- 统一细滚动条样式（6px 圆角），应用于知识库列表、内容查看、智能体关联知识库多选区

**相关文件**:
- [public/index.html](public/index.html) - 折叠说明结构
- [public/css/styles.css](public/css/styles.css) - 布局与滚动条样式

#### 27. 智能体卡片关联知识库紧凑展示
**用户请求**: 智能体卡片关联文件占太多空间，希望单行显示文件名开头并折叠其余  
**解决方案**: 
- 新增 `buildAgentKbLineHtml()`：最多展示 2 个文件名前缀（各 10 字），其余折叠为 `+N`
- 单行 `ellipsis` 布局，悬停 `title` 显示完整文件名列表

**相关文件**:
- [public/js/app.js](public/js/app.js) - 卡片关联知识库渲染
- [public/css/styles.css](public/css/styles.css) - `.agent-kb-line` 样式

---

## 📁 项目文件结构

```
edu-agent-platform/
├── server.js                    # 后端服务主文件
├── .env                         # 环境变量配置
├── .env.example                 # 环境变量模板（含 PDF OCR 配置）
├── package.json                 # 依赖配置
├── README.md                    # 项目说明
├── lib/                         # 后端功能模块
│   ├── pdf-extract.js           # PDF 文本提取与 OCR
│   ├── kb-pdf-process.js        # 知识库 PDF 处理封装
│   ├── ocr-progress.js          # OCR 进度状态
│   ├── learning-analytics.js    # 学情统计与事件分析
│   ├── agent-prompt.js          # 智能体系统提示词构建
│   ├── password.js              # bcrypt 密码哈希
│   └── user-admin.js            # 教师端学生账号管理
├── docs/                        # 项目文档
│   └── dev-history.md           # 开发历史记录
├── public/                      # 前端静态资源
│   ├── favicon.svg              # 网站图标
│   ├── chat.html                # 聊天界面
│   ├── index.html               # 智能体工作台（含知识库内嵌视图）
│   ├── login.html               # 登录界面
│   ├── register.html            # 学生注册
│   ├── analytics.html           # 学情分析（教师）
│   ├── students.html            # 学生账号管理（教师）
│   ├── css/
│   │   ├── chat.css             # 对话页面样式
│   │   ├── login.css            # 登录/注册样式
│   │   ├── styles.css           # 工作台通用样式
│   │   ├── analytics.css        # 学情分析样式
│   │   └── students.css         # 学生管理样式
│   └── js/
│       ├── app.js               # 工作台逻辑
│       ├── chat.js              # 对话交互逻辑
│       ├── login.js             # 登录逻辑
│       ├── register.js          # 注册逻辑
│       ├── analytics.js         # 学情分析逻辑
│       ├── students.js          # 学生管理逻辑
│       └── sidebar.js           # 侧栏滚动与导航辅助
├── data/                        # 数据存储
│   ├── agents.json              # 智能体数据
│   ├── knowledge.json           # 知识库数据
│   ├── knowledge-files/         # 知识库原始上传文件
│   ├── users.json               # 用户账号（bcrypt 密码）
│   ├── learning-events.json     # 学习行为事件
│   └── agent-icons.json         # 智能体图标映射
└── uploads/                     # 文件上传临时目录
```

---

## ✅ 已完成功能清单

| 功能模块 | 状态 | 描述 |
|----------|------|------|
| 多模型支持 | ✅ | DeepSeek、豆包、智谱GLM、文心一言 |
| 智能体管理 | ✅ | 创建、编辑、删除、测试、Toast提示 |
| 知识库工坊 | ✅ | 上传、查看、编辑、删除、搜索、元数据 |
| 文件格式支持 | ✅ | TXT、MD、CSV、PDF、DOCX |
| 用户认证 | ✅ | 学生/教师角色登录 |
| 权限控制 | ✅ | 教师可编辑，学生只读 |
| 语音交互 | ✅ | 语音输入、发音纠错、朗读保活 |
| 操作提示 | ✅ | Toast通知系统 |
| 多模型协同 | ✅ | 基础模型+协同模型增强 |
| 登录界面 | ✅ | 两列布局、动画效果、响应式 |
| 知识库关联 | ✅ | 智能体可关联知识库文档辅助回答 |
| 欢迎语处理 | ✅ | 专属欢迎语 + 后端问候语过滤 |
| 协同UI优化 | ✅ | 协同模型配置合并优化 |
| 侧边栏切换 | ✅ | 学生可在侧边栏切换不同智能体对话 |
| 语音录制回放 | ✅ | 语音消息支持回听真实录音 |
| 中英混合朗读 | ✅ | 智能分段中英文分别朗读 |
| 智能体图标 | ✅ | 每个智能体配置个性化图标 |
| 网站图标 | ✅ | SVG矢量Favicon |
| 代码结构优化 | ✅ | CSS/JS独立文件，中文注释 |
| 按钮图标化 | ✅ | 操作按钮添加图标和颜色区分 |
| PDF OCR 识别 | ✅ | 扫描版 PDF 自动 OCR，进度轮询与重识别 |
| 原始文件存储 | ✅ | 上传文件保存至 data/knowledge-files/ 可下载 |
| 知识库 UI 优化 | ✅ | 上传说明折叠、单区域滚动、细滚动条 |
| 卡片关联展示 | ✅ | 智能体卡片单行展示关联知识库（截断 +N） |
| 学情分析中心 | ✅ | 班级概览、趋势图、学生全表、详情抽屉 |
| 学情全表导出 | ✅ | Excel 多工作表（明细/分类/概览） |
| 学情全表分页 | ✅ | 分页、搜索、行悬浮信息、表头全选 |
| 学生账号管理 | ✅ | 教师查看列表、重置密码、禁用/恢复 |
| 密码安全 | ✅ | bcrypt 哈希存储与启动迁移 |
| 知识库内嵌页 | ✅ | 与智能体中心 Tab 切换，非全屏弹窗 |
| 侧栏响应式 | ✅ | 窄屏仅图标；防导航滚到底部 |
| 登录表单规范 | ✅ | autocomplete、密码字段语义化 |

---

## 🔧 技术栈

- **后端**: Node.js + Express
- **前端**: HTML5 + JavaScript (ES6+)
- **数据库**: JSON 文件存储
- **AI 模型**: DeepSeek、豆包、智谱 GLM、文心一言
- **语音处理**: Web Speech API
- **文件解析**: pdf-parse、mammoth、pdfjs-dist、tesseract.js
- **图表/导出**: Chart.js、SheetJS (xlsx)
- **安全**: bcrypt 密码哈希
- **样式**: CSS3（动画、渐变、响应式、Flex/Grid 布局）

---

## 🚀 启动方式

```bash
# 安装依赖
npm install

# 配置环境变量
# 在 .env 文件中添加各模型的API密钥

# 启动服务
npm start

# 访问地址
# http://localhost:3000
```

---

### 阶段十：学生注册系统

#### 28. 学生注册页面
**用户请求**: 增加学生注册账号页面  
**解决方案**: 
- 创建 public/register.html 注册页面，复用 login.css 样式
- 注册字段：用户名（3-20字符）、邮箱（选填）、密码（至少6位）、确认密码
- 前端表单实时校验（长度、一致性、条款同意）
- 创建 public/js/register.js 注册交互逻辑
- 模态弹窗展示《服务条款》和《隐私政策》，ESC键关闭
- 注册成功后自动跳转到登录页面
- 登录页面底部添加"立即注册"链接

**相关文件**:
- [public/register.html](public/register.html) - 注册页面
- [public/js/register.js](public/js/register.js) - 注册逻辑
- [public/login.html](public/login.html) - 添加注册链接
- [public/css/login.css](public/css/login.css) - 添加模态框样式

#### 29. 用户账号持久化存储
**用户请求**: 学生注册的账号保存到文件中，每次登录都要进行校验  
**解决方案**: 
- 新增 data/users.json 用户数据存储文件
- 默认预设三个初始用户（teacher/student/admin）
- 改写 server.js 中所有用户认证相关代码：
  - 引入 `getUsers()` 函数统一从文件读取用户列表
  - 注册 API（POST /api/register）将新用户写入文件
  - 登录 API（POST /api/login）从文件读取用户数据校验
  - Token 验证中间件（verifyToken）从文件读取用户数据验证
  - 用户信息 API（GET /api/user）从文件读取用户数据
- 新增 defaultUsers 数组用于首次初始化

**相关文件**:
- [server.js](server.js) - 用户认证逻辑全面改写
- [data/users.json](data/users.json) - 用户数据存储文件

#### 30. 项目创新点分析
**用户请求**: 分析成果创新点、问题及改进思路  
**解决方案**: 
- 全面分析项目架构特点与创新功能
- 梳理开发过程中遇到的关键问题及解决方案
- 制定短期/中期/长期改进规划
- 输出为 Word 文档（docs/innovation-analysis.docx）供评审参考

**相关文件**:
- [docs/innovation-analysis.docx](docs/innovation-analysis.docx) - 创新点分析文档

---

### 阶段十一：学情分析与学生管理

#### 31. 学情分析中心
**用户请求**: 教师端学情分析、学习行为统计与可视化  
**解决方案**: 
- 新增 `lib/learning-analytics.js`：基于 `data/learning-events.json` 记录登录、对话、学习会话，计算热情指数、学习时长、学情等级（优秀/良好/一般/需关注）
- 后端 API：`POST /api/analytics/session`、`GET /api/analytics/overview`、`GET /api/analytics/students/:id`、`POST /api/analytics/batch`（仅教师）
- 前端 `public/analytics.html` + `analytics.js` + `analytics.css`：数据概览（汇总卡片、班级趋势、学情分布）与学生学情全表两个视图
- 工作台侧栏教师可见「学情分析」入口；学生详情抽屉、批量统计、Chart.js 图表

**相关文件**:
- [lib/learning-analytics.js](lib/learning-analytics.js)
- [data/learning-events.json](data/learning-events.json)
- [public/analytics.html](public/analytics.html)
- [public/js/analytics.js](public/js/analytics.js)
- [server.js](server.js) - 学情 API 与静态路由顺序

#### 32. 学生学情全表增强
**用户请求**: 搜索学生、分页、悬浮详情、导出 Excel、表头全选  
**解决方案**: 
- 搜索改为前端即时筛选（用户名/邮箱/ID），与统计周期联动
- 分页（每页 15 条，可翻页）、行悬浮信息卡（热情、时长、常用智能体等）
- 集成 SheetJS（CDN）导出 Excel：工作表「学生明细」「学情分类」「统计概览」
- 表头复选框全选当前页；`table-layout: fixed` + `colgroup` 修复表头与列内容错位

**相关文件**:
- [public/js/analytics.js](public/js/analytics.js)
- [public/analytics.html](public/analytics.html)

#### 33. 教师学生账号管理
**用户请求**: 教师可查看/管理注册学生列表，重置密码、禁用账号  
**解决方案**: 
- 新增 `lib/user-admin.js` 与教师专用 API：`GET /api/admin/students`、`PATCH /api/admin/students/:id`（禁用/恢复）、`POST /api/admin/students/:id/reset-password`
- 前端 `public/students.html` + `students.js` + `students.css`：列表、搜索、分页、重置密码与禁用确认弹窗
- 禁用账号无法登录；`verifyToken` 对已禁用学生返回 403
- 工作台侧栏教师可见「学生管理」入口

**相关文件**:
- [lib/user-admin.js](lib/user-admin.js)
- [public/students.html](public/students.html)
- [public/js/students.js](public/js/students.js)

#### 34. 密码 bcrypt 哈希存储
**用户请求**: 明文存储密码改为 bcrypt 哈希  
**解决方案**: 
- 新增 `lib/password.js`：`hashPassword`、`verifyPassword`、`migrateUserPasswords`
- 注册写入哈希；登录使用 `bcrypt.compare`；服务启动时自动将 `users.json` 中遗留明文密码迁移为哈希
- 依赖：`bcrypt`

**相关文件**:
- [lib/password.js](lib/password.js)
- [server.js](server.js)
- [data/users.json](data/users.json)

---

### 阶段十二：工作台与导航体验

#### 35. 知识库工坊改为页面内展示
**用户请求**: 知识库工坊像智能体中心一样在页面中显示，不再用弹出框  
**解决方案**: 
- 主内容区拆分为 `viewAgents`（智能体网格）与 `viewKnowledge`（知识库面板），侧栏 `data-tab` 切换显示
- 移除知识库全屏弹窗（`knowledgeModal`）；保留查看/编辑/创建/删除等子操作小弹窗
- 顶栏标题随 Tab 切换（智能体工作台 / 知识库工坊）；知识库 Tab 时隐藏「创建智能体」按钮
- 外链 `index.html?tab=knowledge` 与内联脚本支持直达知识库视图

**相关文件**:
- [public/index.html](public/index.html)
- [public/js/app.js](public/js/app.js) - `setTabUI` / `switchToTab`
- [public/css/styles.css](public/css/styles.css) - `.kb-panel`、`.main-view`

#### 36. 侧栏响应式与导航修复
**用户请求**: 页面缩小时隐藏侧栏介绍文字；从学情分析点知识库不要先闪智能体再高亮知识库；点学情分析/学生管理时侧栏不要滚到底部  
**解决方案**: 
- 导航拆分为 `nav-emoji` + `nav-label`；宽度 ≤1100px 时仅显示图标（工作台、学情分析、学生管理页统一）
- `index.html?tab=knowledge`：导航后内联脚本与 `setTabUI` 同步切换视图，避免先亮「智能体中心」
- 学情分析页移除「返回工作台」按钮；各子页侧栏增加「学生管理」「学情分析」互链
- 侧栏固定 `100vh`，菜单区独立滚动；新增 `public/js/sidebar.js` 防止焦点滚动导致侧栏跳底；`body.app-layout` 禁止整页滚动

**相关文件**:
- [public/css/styles.css](public/css/styles.css)
- [public/js/sidebar.js](public/js/sidebar.js)
- [public/analytics.html](public/analytics.html)
- [public/students.html](public/students.html)

#### 37. 学情分析图表与登录表单
**用户请求**: 学情分布与班级趋势同一行且左侧为学情分布；登录 autocomplete；图表不超出屏幕  
**解决方案**: 
- 图表行：学情分布在左、班级趋势在右；`minmax` 列宽与 `overflow` 约束，窄屏下再堆叠
- 登录页补充 `autocomplete="username"` / `current-password` 及 `name` 属性

**相关文件**:
- [public/css/analytics.css](public/css/analytics.css)
- [public/analytics.html](public/analytics.html)
- [public/login.html](public/login.html)

#### 38. 场景分类与工作流注入（对话质量）
**说明**: 与学情模块同期完善，智能体对话系统提示词注入场景分类、工作流；协同润色后过滤「当然！以下是润色后的回复」等套话（`cleanAssistantReply`）  
**相关文件**:
- `lib/agent-prompt.js`
- `server.js`
- `public/js/chat.js` — 学习会话上报、TTS 优化

---

### 阶段十三：体验优化与合规增强

#### 39. 登录 / 注册页校园风 UI
**用户请求**: 缩小登录卡片、错误提示同屏可见、防止快速滑动露白、校园风动态背景  
**解决方案**:
- `login-page-bg` 固定渐变与漂移动画；主区 `login-page-main` 内滚动并隐藏滚动条（注册页）
- 品牌区恢复图标特性列表；表单区 `form-alerts` 预留错误高度
- 注册页复用背景；勾选条款横排修复；注册卡片高度约压缩 20%

**相关文件**: `public/login.html`、`public/register.html`、`public/css/login.css`

#### 40. 学生隐私与联邦学习
**用户请求**: 学生对话本地存储，外传脱敏，联邦梯度不上传原文  
**解决方案**:
- `lib/student-privacy.js`：`STUDENT_PRIVACY_MODE=strict`，出站消息脱敏
- `recordFederatedGradient` 仅匿名梯度；`GET /api/privacy/status`
- 对话页「隐私保护」徽章；注册页隐私政策文案更新

**相关文件**: `lib/student-privacy.js`、`server.js`、`public/js/chat.js`、`.env.example`

#### 41. 语音录音持久化与发音反馈
**用户请求**: 保存语音输入、发音评分、历史回听；发送时未点停止也能结束录音  
**解决方案**:
- `lib/voice-recordings.js`：WebM 存 `data/voice-recordings/{userId}/`
- `POST /api/chat/voice-upload`、`GET /api/chat/voice/:id`
- 对话展示 `audioId` 与发音反馈卡片；`finalizeVoiceRecording` 于发送时收尾

**相关文件**: `lib/voice-recordings.js`、`lib/chat-display.js`、`public/js/chat.js`、`public/css/chat.css`

#### 42. 智能体模板导入导出
**用户请求**: 教师导出 / 导入智能体 JSON 模板  
**解决方案**:
- `GET /api/agents/:id/export-template`、`POST /api/agents/import-template`
- `lib/agent-template.js`；工作台卡片「导出模板」、顶栏「导入模板」

**相关文件**: `lib/agent-template.js`、`public/js/app.js`、`public/index.html`

#### 43. 知识库手动创建 TXT 与来源标识
**用户请求**: 手动创建落盘 TXT 可下载；上传与手动来源区分  
**解决方案**:
- 手动创建写入 `data/knowledge-files/`，字段 `sourceType: manual | upload`
- 列表标签 **上传** / **手动** 与左侧色条；编辑时同步更新 TXT
- 下载接口统一支持有 `sourceFile` 的记录

**相关文件**: `server.js`、`public/js/app.js`、`public/css/styles.css`

#### 44. 弹框内层滚动与圆角滚动条
**用户请求**: 创建智能体、知识库创建/编辑弹框滚动条不破坏圆角  
**解决方案**:
- `#agentModal`、`#kbCreateModal`、`#kbEditModal`：外层 `overflow: hidden`，`.modal-content` 内滚动
- WebKit 圆角细滚动条样式统一

**相关文件**: `public/css/styles.css`

#### 45. 学生删除与注册列表分页跳转
**用户请求**: 教师可删除学生；列表分页支持输入页码跳转  
**解决方案**:
- `DELETE /api/admin/students/:id`；清理学情事件、对话会话、语音目录
- `students.html` 删除确认弹窗；分页「跳至 N 页」

**相关文件**: `lib/user-admin.js`、`lib/learning-analytics.js`、`public/js/students.js`

#### 46. 学情全表分页跳转与图表整数刻度
**用户请求**: 学生学情全表页码跳转；智能体使用次数为整数  
**解决方案**:
- `analytics.html` 分页区增加页码输入与跳转
- 智能体使用柱状图 X 轴 `stepSize: 1`、`precision: 0`

**相关文件**: `public/js/analytics.js`、`public/analytics.html`

#### 47. 学习周报 PDF 布局
**用户请求**: PDF「进步趋势」等区域挤压错位  
**解决方案**:
- `lib/weekly-report-pdf.js`：`statRow` 后 `resetX()`；章节改用流式 margin

**相关文件**: `lib/weekly-report-pdf.js`

#### 48. 对话语种约束
**用户请求**: 学生端回复偶现越南语等非目标语种  
**解决方案**:
- `lib/reply-language.js` 检测与重写；`agent-prompt` 中文约束；`finalizeAssistantReply` 统一后处理

**相关文件**: `lib/reply-language.js`、`lib/agent-prompt.js`、`server.js`

#### 49. 页面滚动与 UI 细节
**说明**: 对话页 / 周报页防橡皮筋露白；角色徽章长用户名省略；协同回复语种过滤  
**相关文件**: `public/css/chat.css`、`public/css/report.css`、`public/css/profile.css`

---

### 阶段十四：布局体验、语音播报与学生账号（2026-05-17）

#### 50. 智能体卡片与知识库工坊布局
**用户问题**: 视口变矮时卡片按钮被裁切；知识库列表被工具栏挡住；窄屏顶栏错位  
**解决方案**:
- 智能体卡片：`agent-card-body` 分区、去掉 `height:100%` + `overflow:hidden` 裁切；`grid-auto-rows: max-content`
- 知识库：`.kb-panel` 整体滚动，列表不再被压成 0 高度；顶栏 `flex-wrap` 与 `min-width:0`
- 学情分析：移除工具栏 `position: sticky`，矮窗口下可滚到底部

**相关文件**: `public/css/styles.css`、`public/js/app.js`

#### 51. 侧栏导航顺序与跨页闪烁
**用户问题**: 点击学情分析/学生管理后当前项“跳到底部”；从子页回首页侧栏与主区闪烁  
**解决方案**:
- 四页统一顺序：智能体中心 → 知识库工坊 → 学情分析 → 学生管理；修正 `analytics.html` DOM 顺序
- `data-nav` + CSS `order` 固定视觉顺序
- `public/js/index-boot.js` 在首屏前设置 `tab-agents` / `tab-knowledge` 与 `teacher-user`，避免教师菜单迟显与 Tab 错页
- 精简 `sidebar.js`，移除易引发闪烁的 `mousedown preventDefault`

**相关文件**: `public/js/index-boot.js`、`public/js/sidebar.js`、`public/index.html`、`public/analytics.html`、`public/students.html`

#### 52. 学生管理增强
**用户请求**: 列表支持每页条数；新注册学生默认禁用  
**解决方案**:
- 分页区「每页 10/15/20/30/50」下拉
- 注册 API `disabled: true`；`isStudentDisabled()` 统一判定（仅显式 `false` 为启用），修复列表误显示「禁用」无「恢复」
- 删除学生时同步清理 `agent-icons.json` 条目

**相关文件**: `lib/user-admin.js`、`server.js`、`public/js/students.js`、`public/students.html`

#### 53. 对话页语音朗读与自动播报
**用户问题**: Edge 句首被吞、自动播报开启后重复句首、发消息后再开自动播报仍吞字  
**解决方案**:
- 取消句首重复垫字；`cancel` 仅在确有播放时调用；自动播报 `scheduleAutoVoiceSpeak` 等待冷却后再 `speak`
- Chromium 单次 `pause/resume` 与启动延迟；朗读文本优先取自消息气泡
- **自动播报默认关闭**（`autoVoice = false`，按钮初始「自动播报(关)」）

**相关文件**: `public/js/chat.js`、`public/chat.html`

#### 54. 智能体创建自动分配图标
**用户请求**: 新建智能体不要默认机器人，按类别与风格自动图标并保存  
**解决方案**:
- `lib/agent-icon.js`：按场景分类、工作流、名称/提示词关键词匹配 emoji，写入 `data/agent-icons.json`
- `POST /api/agents`、模板导入无图标时自动生成；`GET /api/agent-icons` 为无图标旧数据补全
- 工作台卡片展示 `agent-card-icon`

**相关文件**: `lib/agent-icon.js`、`server.js`、`public/js/app.js`、`public/css/styles.css`

---

### 阶段十五：合规标识与知识库弹框体验（2026-05-17）

#### 55. AI 生成内容标识
**用户请求**: 在 AI 生成的文字等内容旁加上「AI生成」标识，视觉合理；朗读旁不需要标识  
**解决方案**:
- 新增 `public/css/ai-generated.css`、`public/js/ai-generated.js` 统一小标签样式（悬停提示类型说明）
- 对话页：智能体回复气泡、发音反馈（含用户语音 AI 分析）、「AI 正在思考…」加载态展示标识
- 学习周报：对话摘要中「最近回复」摘录旁展示标识
- 系统错误类机器人消息不展示标识；**朗读**按钮旁不展示语音类标识
- `buildBotMessageHtml` / `AiGenerated.botBubbleHtml` 等复用构建逻辑

**相关文件**: `public/js/ai-generated.js`、`public/css/ai-generated.css`、`public/js/chat.js`、`public/chat.html`、`public/js/report.js`、`public/report.html`

#### 56. 知识库查看弹框与编辑弹框样式统一
**用户请求**: 知识库工坊「查看」弹框外围样式与「编辑」一致  
**解决方案**:
- `#kbViewModal` 纳入与 `#kbEditModal` 相同的 flex 列布局、`overflow: hidden` 外框与 `.modal-content` 圆角滚动条
- 查看弹框内 `.kb-content-view` 取消独立 `60vh` 滚动，由 `.modal-content` 统一滚动，避免双层滚动条

**相关文件**: `public/css/styles.css`、`public/index.html`

#### 57. 演示文档
**说明**: 新增 `docs/presentation-ppt-text.txt`，按 12 页结构输出可直接粘贴 PowerPoint 的标题与正文（约 8 分钟讲解节奏）

---

### 阶段十六：学习周报 PDF 中文字体（2026-05-19）

#### 58. 学习周报 PDF 中文乱码修复
**用户问题**: 学生学习周报导出 PDF 时中文乱码；Linux 服务器上尤其明显  
**原因**: PDFKit 需嵌入 **.ttf/.otf** 字体；找不到字体时回退 Helvetica，中文无法显示。Linux 常见 `fonts-noto-cjk` 仅提供 **.ttc**，与 PDFKit 不兼容  
**解决方案**:
- 新增 `lib/report-font.js`：解析系统/环境变量字体，启动时将可用字体缓存到 `assets/fonts/NotoSansSC-Regular.ttf`
- 重构 `lib/weekly-report-pdf.js`：用字体**文件路径**注册（`registerFont`），无字体时**拒绝生成**并返回明确错误，避免输出乱码 PDF
- 新增 `scripts/setup-report-font.js` 与 npm 脚本 `setup:report-font`
- `server.js` 启动时调用 `ensureBundledFont()` 并打印字体路径
- `.gitignore` 忽略 `assets/fonts/*.ttf|*.otf`，部署后需在目标机执行一次字体配置

**Linux 推荐**:
```bash
sudo apt install -y fonts-wqy-microhei   # 提供 .ttf，兼容性好
cd edu-agent-platform && npm run setup:report-font && npm start
# 或在 .env 设置 REPORT_PDF_FONT=/usr/share/fonts/truetype/wqy/wqy-microhei.ttf
```

**相关文件**: `lib/report-font.js`、`lib/weekly-report-pdf.js`、`scripts/setup-report-font.js`、`server.js`、`package.json`、`.gitignore`、`assets/fonts/.gitkeep`、`README.md`

#### 59. 学生误入教师工作台
**用户问题**: 学生已登录且未退出时，在同一浏览器新标签直接打开 `index.html`，仍能看到教师工作台（智能体中心、知识库工坊等）  
**原因**: `index.html` 仅对学生隐藏部分按钮与侧栏项，未做页面级角色拦截；与 `analytics.html`、`students.html` 行为不一致  
**解决方案**:
- `public/js/index-boot.js`：首屏读取 Cookie，若 `role === 'student'` 则 `location.replace('chat.html')`，减少教师页闪现
- `public/js/app.js`：`initPage` 在 `checkLogin` 后再次校验，学生一律重定向至对话页

**相关文件**: `public/js/index-boot.js`、`public/js/app.js`、`README.md`

---

## 🤖 部署方案
### 本项目已部署在腾讯云，下面是AI推荐方案：
### Render 免费部署

1. 推送代码到 GitHub/Gitee 仓库
2. Render 选择仓库，配置 Node.js Web Service
3. 设置环境变量（所有模型 API 密钥）
4. 挂载持久磁盘（data 目录）
5. 自动部署，获得 https 域名

### 详细配置

| 配置项 | 值 |
|--------|-----|
| Runtime | Node.js |
| Build Command | npm install && npm run setup:report-font |
| Start Command | npm start |
| Disk Mount | /opt/render/project/src/data → 1GB |

---

**最后更新**: 2026年5月19日  
**版本**: v2.0  
**更新内容**: 学习周报 PDF 中文字体自动缓存与 Linux 部署说明；学生访问 `index.html` 自动跳转对话页（角色页面隔离）；并包含 AI 生成标识、知识库弹框统一、演示 PPT 文稿、布局与语音播报等 v2.0 能力
