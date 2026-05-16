# 🎓 教育智能体平台 - 开发历史记录

---

## 📅 项目概述

**项目名称**: 智教未来 - 教育智能体平台  
**开发周期**: 2026年5月  
**核心功能**: 
- 多AI模型支持（DeepSeek、豆包、智谱GLM、文心一言）
- 智能体创建与管理（卡片单行展示关联知识库）
- 知识库工坊（多格式上传、扫描版 PDF OCR、原文件下载）
- 语音交互功能（语音输入、发音纠错、朗读）
- 学生/教师角色权限控制
- 现代化登录界面

---

## 📝 对话历史记录

### 阶段一：问题诊断与模型配置

#### 1. 模型调用失败排查
**用户问题**: 模型调用失败：Request failed with status code 404，请检查API配置。  
**解决方案**: 
- 修复了 `DEEPSEEK_API_URL` 配置（移除了不存在的 `/v2/` 路径）
- 更新文心一言API调用为v2版本，支持API Key直接认证

**相关文件**:
- [.env](file:///d:/lei/edu-agent-platform/.env) - API配置文件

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
- [public/chat.html](file:///d:/lei/edu-agent-platform/public/chat.html)

#### 5. 学生/教师登录系统
**用户请求**: 增加一个登录界面，分为学生和教师身份登录  
**解决方案**: 
- 创建 [public/login.html](file:///d:/lei/edu-agent-platform/public/login.html) 登录页面
- 实现基于Cookie的会话管理
- 角色权限控制（学生只读，教师可编辑）

**相关文件**:
- [public/login.html](file:///d:/lei/edu-agent-platform/public/login.html)
- [server.js](file:///d:/lei/edu-agent-platform/server.js) - 用户认证API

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
- [public/index.html](file:///d:/lei/edu-agent-platform/public/index.html) - Toast组件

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
- [server.js](file:///d:/lei/edu-agent-platform/server.js) - 知识库API
- [public/index.html](file:///d:/lei/edu-agent-platform/public/index.html) - 知识库UI
- [public/js/app.js](file:///d:/lei/edu-agent-platform/public/js/app.js) - JavaScript逻辑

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
- [public/login.html](file:///d:/lei/edu-agent-platform/public/login.html)

---

### 阶段六：知识库与智能体关联

#### 13. 知识库关联智能体
**用户请求**: 智能体关联知识库，AI回答时参考关联知识  
**解决方案**: 
- 智能体可关联知识库中的文档，AI回答时参考关联知识
- 后端在系统提示词中注入关联知识库内容（8000字截断限制）
- 前端智能体编辑页面添加知识库多选列表（agentKbList）

**相关文件**:
- [server.js](file:///d:/lei/edu-agent-platform/server.js) - 系统提示词注入逻辑
- [public/index.html](file:///d:/lei/edu-agent-platform/public/index.html) - 知识库多选UI

#### 14. 欢迎语处理
**用户请求**: 去掉默认通用欢迎语，只显示用户设置的专属欢迎语  
**解决方案**: 
- 去掉默认通用欢迎语，只显示用户设置的专属欢迎语
- 后端添加模型回复问候语正则过滤（最后防线防止模型输出问候语）

**相关文件**:
- [server.js](file:///d:/lei/edu-agent-platform/server.js) - 问候语过滤逻辑
- [public/chat.html](file:///d:/lei/edu-agent-platform/public/chat.html) - 欢迎语展示逻辑

#### 15. 多模型协同UI优化
**用户请求**: 优化多模型协同配置界面  
**解决方案**: 
- 多模型协同复选框与协同模型下拉框合并为一行（coop-row）
- 协同模型默认选"智谱GLM-4"，移除"请选择"选项
- 文字对齐优化（flex + align-items: center）

**相关文件**:
- [public/index.html](file:///d:/lei/edu-agent-platform/public/index.html) - 协同UI优化

#### 16. 按钮图标优化
**用户请求**: 操作按钮添加图标和颜色区分  
**解决方案**: 
- "测试"改为"💬 体验对话"
- "编辑"改为"✏️ 编辑配置"
- "删除"改为"🗑 删除"
- 三种按钮使用不同配色区分（绿色/蓝色/红色）

**相关文件**:
- [public/index.html](file:///d:/lei/edu-agent-platform/public/index.html) - 按钮样式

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
- [public/chat.html](file:///d:/lei/edu-agent-platform/public/chat.html) - 侧边栏UI
- [public/js/chat.js](file:///d:/lei/edu-agent-platform/public/js/chat.js) - 切换逻辑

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
- [public/js/chat.js](file:///d:/lei/edu-agent-platform/public/js/chat.js) - 语音功能逻辑

#### 19. 真实录音回放
**用户请求**: 语音消息支持回听真实录音  
**解决方案**: 
- 语音消息支持"回听"按钮，播放用户真实录音
- MediaRecorder录制原始音频流，生成Blob URL
- 有音频URL时播放录音，无则TTS合成

**相关文件**:
- [public/js/chat.js](file:///d:/lei/edu-agent-platform/public/js/chat.js) - 录音回放逻辑

#### 20. 智能体图标个性化
**用户请求**: 每个智能体配置独立图标  
**解决方案**: 
- 每个智能体配置独立图标（文言文📜、孔子🎓、英语🗣️、批改✏️）
- 创建 data/agent-icons.json 图标映射文件
- 侧边栏展示对应图标

**相关文件**:
- [data/agent-icons.json](file:///d:/lei/edu-agent-platform/data/agent-icons.json) - 图标映射
- [public/chat.html](file:///d:/lei/edu-agent-platform/public/chat.html) - 图标展示

#### 21. 网站图标（Favicon）
**用户请求**: 添加网站图标  
**解决方案**: 
- 创建 public/favicon.svg（绿色圆角方形+白色书本+AI火花）

**相关文件**:
- [public/favicon.svg](file:///d:/lei/edu-agent-platform/public/favicon.svg)

#### 22. 知识库弹窗交互优化
**用户请求**: 优化知识库弹窗关闭后的交互体验  
**解决方案**: 
- 关闭知识库弹窗后侧边栏高亮自动切回"智能体中心"
- 移除点击遮罩关闭知识库弹窗的功能

**相关文件**:
- [public/js/chat.js](file:///d:/lei/edu-agent-platform/public/js/chat.js) - 弹窗交互逻辑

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
- [public/css/chat.css](file:///d:/lei/edu-agent-platform/public/css/chat.css)
- [public/css/styles.css](file:///d:/lei/edu-agent-platform/public/css/styles.css)
- [public/css/login.css](file:///d:/lei/edu-agent-platform/public/css/login.css)
- [public/js/chat.js](file:///d:/lei/edu-agent-platform/public/js/chat.js)
- [public/js/app.js](file:///d:/lei/edu-agent-platform/public/js/app.js)
- [public/js/login.js](file:///d:/lei/edu-agent-platform/public/js/login.js)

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
- [lib/pdf-extract.js](file:///d:/lei/edu-agent-platform/lib/pdf-extract.js) - PDF 文本提取与 OCR
- [lib/kb-pdf-process.js](file:///d:/lei/edu-agent-platform/lib/kb-pdf-process.js) - 知识库 PDF 处理封装
- [server.js](file:///d:/lei/edu-agent-platform/server.js) - 上传、轮询、重识别、下载 API
- [public/js/app.js](file:///d:/lei/edu-agent-platform/public/js/app.js) - 上传轮询与进度 UI

#### 26. 知识库工坊界面优化
**用户请求**: 折叠文件上传说明的显示，优化滚动条的显示  
**解决方案**: 
- 文件上传说明改为 `<details>` 折叠面板，默认收起，点击展开/收起
- 消除知识库弹窗双重滚动：仅列表区域（`kb-grid`）滚动，工具栏与说明固定
- 统一细滚动条样式（6px 圆角），应用于知识库列表、内容查看、智能体关联知识库多选区

**相关文件**:
- [public/index.html](file:///d:/lei/edu-agent-platform/public/index.html) - 折叠说明结构
- [public/css/styles.css](file:///d:/lei/edu-agent-platform/public/css/styles.css) - 布局与滚动条样式

#### 27. 智能体卡片关联知识库紧凑展示
**用户请求**: 智能体卡片关联文件占太多空间，希望单行显示文件名开头并折叠其余  
**解决方案**: 
- 新增 `buildAgentKbLineHtml()`：最多展示 2 个文件名前缀（各 10 字），其余折叠为 `+N`
- 单行 `ellipsis` 布局，悬停 `title` 显示完整文件名列表

**相关文件**:
- [public/js/app.js](file:///d:/lei/edu-agent-platform/public/js/app.js) - 卡片关联知识库渲染
- [public/css/styles.css](file:///d:/lei/edu-agent-platform/public/css/styles.css) - `.agent-kb-line` 样式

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
│   └── ocr-progress.js          # OCR 进度状态
├── docs/                        # 项目文档
│   └── dev-history.md           # 开发历史记录
├── public/                      # 前端静态资源
│   ├── favicon.svg              # 网站图标
│   ├── chat.html                # 聊天界面
│   ├── index.html               # 智能体管理首页
│   ├── login.html               # 登录界面
│   ├── css/
│   │   ├── chat.css             # 对话页面样式
│   │   ├── login.css            # 登录页面样式
│   │   └── styles.css           # 管理后台样式
│   └── js/
│       ├── app.js               # 管理后台逻辑
│       ├── chat.js              # 对话交互逻辑
│       └── login.js             # 登录认证逻辑
├── data/                        # 数据存储
│   ├── agents.json              # 智能体数据
│   ├── knowledge.json           # 知识库数据
│   ├── knowledge-files/         # 知识库原始上传文件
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

---

## 🔧 技术栈

- **后端**: Node.js + Express
- **前端**: HTML5 + JavaScript (ES6+)
- **数据库**: JSON文件存储
- **AI模型**: DeepSeek、豆包、智谱GLM、文心一言
- **语音处理**: Web Speech API
- **文件解析**: pdf-parse、mammoth、pdfjs-dist、tesseract.js
- **样式**: CSS3（动画、渐变、响应式）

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
- [public/register.html](file:///d:/lei/edu-agent-platform/public/register.html) - 注册页面
- [public/js/register.js](file:///d:/lei/edu-agent-platform/public/js/register.js) - 注册逻辑
- [public/login.html](file:///d:/lei/edu-agent-platform/public/login.html) - 添加注册链接
- [public/css/login.css](file:///d:/lei/edu-agent-platform/public/css/login.css) - 添加模态框样式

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
- [server.js](file:///d:/lei/edu-agent-platform/server.js) - 用户认证逻辑全面改写
- [data/users.json](file:///d:/lei/edu-agent-platform/data/users.json) - 用户数据存储文件

#### 30. 项目创新点分析
**用户请求**: 分析成果创新点、问题及改进思路  
**解决方案**: 
- 全面分析项目架构特点与创新功能
- 梳理开发过程中遇到的关键问题及解决方案
- 制定短期/中期/长期改进规划
- 输出为 Word 文档（docs/innovation-analysis.docx）供评审参考

**相关文件**:
- [docs/innovation-analysis.docx](file:///d:/lei/edu-agent-platform/docs/innovation-analysis.docx) - 创新点分析文档

---

## 🤖 部署方案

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
| Build Command | npm install |
| Start Command | npm start |
| Disk Mount | /opt/render/project/src/data → 1GB |

---

**最后更新**: 2026年5月16日  
**版本**: v1.4.0  
**更新内容**: 学生注册系统、用户账号持久化存储、项目创新点分析、Render 部署方案
