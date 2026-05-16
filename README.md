智教未来 (EduAgent Platform) — 教育智能体平台
基于国产大模型（DeepSeek、智谱 GLM-4、豆包、文心一言等）的教育智能体低代码平台。教师无需编程，通过可视化配置即可创建学科导师、模拟仿真角色、教学辅助工具等智能体，赋能教学、科研、管理与服务。

功能特性
多模型支持：一键切换 DeepSeek、智谱 GLM-4、豆包、文心一言等国产模型，API 密钥独立配置。

智能体可视化创建：设置角色提示词、选择场景分类、关联知识库、配置工作流（标准问答/反思教学/角色扮演等）、多模型协同。

智能体个性化图标：每个智能体可设置独立 emoji 图标，便于在侧边栏和卡片中快速识别。

侧边栏智能体切换：对话页面左侧提供智能体列表侧边栏，支持一键切换不同智能体，无需关闭当前对话窗口。

知识库管理：支持上传 TXT、MD、CSV、PDF、DOCX 格式文档，自动解析并构建检索增强内容（RAG），提升回答准确性。扫描版 PDF 在文本层过少时自动 OCR（默认前 20 页，可配置），上传过程显示进度条，失败可在查看时「重新识别 PDF」。原始文件保存在 data/knowledge-files/，支持下载。知识库支持关联智能体，AI 回答时优先参考关联的知识库内容。

智能体卡片关联展示：首页智能体卡片以单行紧凑展示已关联的知识库文件名（最多 2 个前缀 +「+N」），悬停可查看完整列表，避免多标签占满卡片高度。

独立对话测试：每个智能体拥有独立的对话窗口，支持 Markdown 渲染、对话历史记忆（上下文学习）。

语音播报与回听：每条 AI 回复附带独立朗读按钮，支持中英混合分段朗读；语音输入的消息支持回听真实录音（WebM 格式），便于口语练习和发音纠正。

语音输入：底部输入框旁提供麦克风图标按钮，点击可开始/停止语音录入，支持普通话和英语切换。

自动播报：每条 AI 回复默认自动朗读（开），可通过顶部开关一键关闭。

学生自助注册：学生可通过注册页面自行创建账号（用户名、密码验证），账号数据持久化存储到 data/users.json，登录时从文件读取校验。

数据持久化：智能体、知识库、用户账号、图标映射数据存储于本地 JSON 文件，便于备份与迁移。

用户认证：支持教师/学生双角色登录，教师管理智能体和知识库，学生通过对话页使用智能体。支持学生自助注册 + 账号校验。

无代码/低代码设计：教师通过表单即可完成智能体开发，无需编写任何代码。

技术栈
后端：Node.js + Express

存储：本地 JSON 文件（可轻松替换为数据库）

前端：原生 HTML/CSS/JS + marked（Markdown 渲染）

语音：Web Speech API + MediaRecorder API（录音回放）

大模型接入：RESTful API（支持 OpenAI 兼容格式）

文档解析：pdf-parse（PDF 文本层）、pdfjs-dist + tesseract.js（扫描版 OCR）、mammoth（DOCX）

环境要求
Node.js >= 16.x

npm 或 yarn

（可选）各模型的有效 API 密钥（至少一个）

快速部署
1. 进入项目目录
   cd edu-agent-platform

2. 安装依赖
   npm install

3. 配置环境变量
   编辑 .env 文件添加密钥：

   DEEPSEEK_API_URL=https://api.deepseek.com/v1/chat/completions
   DEEPSEEK_API_KEY=sk-你的真实密钥
   DEEPSEEK_MODEL=deepseek-chat

   其他模型（智谱、豆包、文心）同理，若暂时不用可留空，前端选择时会提示未配置。

4. 启动服务
   npm start

   服务默认运行在 http://localhost:3000。

5. 访问平台
   打开浏览器访问 http://localhost:3000 即可进入登录页面。
   默认账号：
   - 教师：teacher / 123456
   - 学生：student / 123456

使用指南
登录
访问首页后，在登录页面选择身份（教师 / 学生），输入用户名和密码完成登录。教师登录后进入管理后台，学生登录后进入对话页面。

默认账号：
- 教师：teacher / 123456
- 学生：student / 123456

学生注册
没有账号的学生可点击登录页面的「立即注册」链接，填写用户名、密码等信息完成自助注册。注册成功后自动跳转登录页面，即可使用新账号登录。所有注册账号在服务器重启后不会丢失。

创建智能体（教师）
点击右上角「创建智能体」按钮。

填写名称、角色设定（系统提示词）、欢迎语，选择场景分类、基础模型和 emoji 图标。

可选：关联知识库（需提前上传）、选择工作流模式、开启多模型协同。

保存后，智能体将出现在首页卡片中。

测试对话
教师端：点击智能体卡片上的「测试」按钮，在新窗口打开独立对话页。

学生端：登录后直接进入对话页面，可通过左侧侧边栏切换不同智能体。

对话页面会保留上下文历史，支持 Markdown 渲染。

侧边栏切换：左侧显示所有可用智能体列表（带图标和场景分类），点击即可切换，当前对话自动清空并加载新智能体的欢迎语。移动端可通过左上角 ☰ 按钮展开/收起侧边栏。

语音功能
发送消息：输入框右侧有麦克风图标按钮，点击开始语音录入，再次点击停止并自动发送。支持普通话 / 英语语言切换。

AI 回复朗读：每条 AI 回复下方有「朗读」按钮，点击播放语音，再次点击停止。支持中英混合文本自动分段朗读，中文用中文语音引擎，英文用英文语音引擎。

自动播报：顶部「自动播报」开关默认开启，新 AI 回复将自动朗读。可点击关闭。

语音回听：通过语音输入发送的消息下方会显示「回听」按钮，可回放真实的原始录音，而非语音合成。

口语练习：英语口语陪练等智能体会自动将语音语言设置为英语，并对语音输入进行发音评分和纠正建议。

知识库管理（教师）
点击侧边栏「知识库工坊」进入知识库管理页面。

上传说明：顶部「文件上传说明」默认折叠，点击可展开查看格式、DOCX 要求、PDF OCR 说明等。

上传文档：支持 TXT（UTF-8 编码）、MD、CSV、PDF、DOCX 格式文件。PDF、DOCX 自动解析为纯文本；扫描版 PDF 在正文过少时后台 OCR（约 1～3 分钟），底部显示处理进度。

原始文件：上传文件保存在 data/knowledge-files/，在知识库详情中可「下载原始文件」。

手动创建：也可手动输入文本内容创建知识库。

关联智能体：创建 / 编辑智能体时，可勾选需要关联的知识库。知识库管理页面会显示每个知识库关联了哪些智能体；智能体卡片上以单行显示关联文件名摘要。

知识库作用：关联后，AI 回答时会自动将知识库内容注入上下文，提升回答的准确性和针对性。

场景案例
平台预设了以下场景示例，教师可基于模板修改或从零创建：

学科导师 / 学伴：
  - 文言文阅读助教：精通高中文言文，擅长逐句翻译和文化常识解析，知识库注入了《论语》等经典文本，欢迎语："师者，所以传道受业解惑也，有何疑难？"
  - 英语口语陪练：耐心口语教练，纠正发音和语法，模拟真实对话场景，支持语音评分和纠正建议，欢迎语："Hi! Let's practice English."

模拟仿真角色：
  - 孔子对话·教育家：扮演孔子，语气儒雅，引用《论语》解惑，适合历史人文教学场景，欢迎语："有何疑惑？"

教学辅助工具：
  - 老师作业批改：模拟教师批改学生作业，提供针对性的学习反馈和指导，欢迎语："同学你好！今天的作业完成了吗？"

教师还可扩展更多场景，如科研文献分析、管理问答、心理辅导等。

配置说明
环境变量完整列表

变量名            说明                   示例值
DEEPSEEK_API_URL  DeepSeek API 地址       https://api.deepseek.com/v1/chat/completions
DEEPSEEK_API_KEY  DeepSeek API 密钥       sk-xxxx
DEEPSEEK_MODEL    DeepSeek 模型名         deepseek-chat
ZHIPU_API_URL     智谱 API 地址           https://open.bigmodel.cn/api/paas/v4/chat/completions
ZHIPU_API_KEY     智谱 API 密钥           xxxx.yyyy
ZHIPU_MODEL       智谱模型名              glm-4
DOUBAO_API_URL    豆包 API 地址（火山引擎）https://ark.cn-beijing.volces.com/api/v3/chat/completions
DOUBAO_API_KEY    豆包 API 密钥           xxxx
DOUBAO_MODEL      豆包模型名              doubao-lite-32k
WENXIN_API_URL    文心一言 API 地址       https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/chat/completions
WENXIN_API_KEY    文心一言 API 密钥       xxxx
WENXIN_MODEL      文心一言模型名          ernie-4.0-8k
PORT              服务端口                3000（默认）
PDF_OCR_ENABLED   是否启用扫描版 OCR      true（设 false 关闭）
PDF_OCR_MAX_PAGES PDF OCR 最大页数        20（默认）
PDF_MIN_TEXT_CHARS 触发 OCR 的最小正文字数 80（默认）

注意：豆包和文心的 API 地址可能因服务商更新而变化，请以官方文档为准。PDF OCR 首次运行需加载 Tesseract 语言包，耗时较长属正常现象。

数据存储
智能体数据：data/agents.json

知识库数据：data/knowledge.json（含完整文本内容）

知识库原始文件：data/knowledge-files/（上传的 PDF、DOCX 等原文件）

图标映射：data/agent-icons.json（智能体 ID → emoji 图标）

删除这些文件可重置为默认示例数据（服务重启后自动重建）。

常见问题
1. 上传文件后出现乱码？
   请确保文件编码为 UTF-8。若仍乱码，请用记事本另存为 UTF-8 格式再上传。

2. 对话时提示"模型未配置 API 密钥"？
   检查 .env 文件中对应模型的 API_KEY 是否正确填写，并重启服务。

3. 语音播报没有声音？
   浏览器需支持 Web Speech API（Chrome、Edge、Safari 均支持）。部分浏览器首次需要用户交互（点击页面任意位置）后才能启用语音权限。

4. 语音输入无法使用？
   浏览器需支持 SpeechRecognition API，并确保已授予麦克风权限。

5. PDF / DOCX 上传后内容为空？
   请确认文件未被加密或损坏，文件大小不超过 50MB。扫描版 PDF 请等待 OCR 完成；若仍失败，在查看知识库时点击「重新识别 PDF」，或改用手动创建粘贴文本。

6. PDF OCR 很慢或一直处理中？
   首次 OCR 需加载引擎，页数多时会较久；可在 .env 中调小 PDF_OCR_MAX_PAGES，或设置 PDF_OCR_ENABLED=false 仅使用文本层提取。

7. 如何更换或添加新的国产模型？
   在 server.js 的 modelConfig 对象中增加新模型的配置（URL、Key、Model），并同步更新 .env 和前端智能体创建界面的 baseModel 下拉选项。

项目结构
edu-agent-platform/
├── server.js                    # 后端主程序
├── package.json                 # 依赖配置
├── .env                         # 环境变量配置
├── .env.example                 # 环境变量模板
├── .gitignore                   # Git 忽略规则
├── README.md                    # 项目说明
├── lib/                         # 后端功能模块
│   ├── pdf-extract.js           # PDF 文本提取与 OCR
│   ├── kb-pdf-process.js        # 知识库 PDF 处理
│   ├── ocr-progress.js          # OCR 进度状态
│   ├── agent-prompt.js          # 四层提示词工程
│   └── learning-analytics.js    # 学情分析引擎
├── docs/                        # 项目文档
│   ├── dev-history.md           # 开发历史记录
│   └── innovation-analysis.docx # 创新点分析文档
├── public/                      # 前端静态文件
│   ├── favicon.svg              # 网站图标
│   ├── chat.html                # 学生对话页面
│   ├── index.html               # 教师管理后台
│   ├── login.html               # 登录页面
│   ├── register.html            # 学生注册页面
│   ├── css/
│   │   ├── chat.css             # 对话页面样式
│   │   ├── login.css            # 登录/注册页面样式
│   │   └── styles.css           # 管理后台样式
│   └── js/
│       ├── app.js               # 管理后台逻辑
│       ├── chat.js              # 对话交互逻辑
│       ├── login.js             # 登录认证逻辑
│       └── register.js          # 注册交互逻辑
├── data/                        # 数据存储（自动创建）
│   ├── agents.json              # 智能体数据
│   ├── knowledge.json           # 知识库数据
│   ├── users.json               # 用户账号数据
│   ├── learning-events.json     # 学情事件日志
│   ├── knowledge-files/         # 知识库原始上传文件
│   └── agent-icons.json         # 智能体图标映射
└── uploads/                     # 文件上传临时目录

开发扩展
数据库支持：替换 readJSON/writeJSON 为 MySQL/PostgreSQL 操作即可。

真实模型接入：server.js 中的 callLLM 函数已封装，可自由修改请求参数或添加流式输出。

前端 UI 定制：HTML / CSS / JS 已分离到独立目录（public/css/ 和 public/js/），修改方便，无构建工具限制。

新文件格式支持：在 server.js 的 allowedExt 数组中添加新扩展名，并实现对应的解析逻辑即可。

许可证
MIT