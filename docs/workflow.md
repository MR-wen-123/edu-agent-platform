# 智教未来平台工作流程图

## 目录
- [学生端工作流程](#学生端工作流程)
- [教师端工作流程](#教师端工作流程)
- [核心数据流](#核心数据流)

---

## 学生端工作流程

```mermaid
flowchart TD
    Start([学生端启动]) --> Login[登录系统]
    Login --> SelectAgent{选择智能体}
    SelectAgent -->|教学辅助工具| UploadImage[📷 题目拍照/上传]
    SelectAgent -->|其他场景| DirectChat[💬 直接对话]

    UploadImage --> UploadRemit{上传图床}
    UploadRemit -->|成功| GetVisionResult[👁️ 视觉理解<br/>glm-4.6v-flash]
    UploadRemit -->|失败| DirectChat

    GetVisionResult --> GenerateAnswer[🤖 生成解答]
    GenerateAnswer --> CheckCoop{启用协同润色?}

    CheckCoop -->|是| Polishing[✏️ 协同润色<br/>glm-4-flash-250414]
    CheckCoop -->|否| ShowResult[✅ 显示结果]

    Polishing --> ShowResult
    ShowResult --> LogSession[📊 记录学习会话]
    LogSession --> End([结束])

    DirectChat --> End
```

### 详细步骤

1. **登录系统**
   - 输入用户名和密码
   - 系统验证身份（学生/教师）
   - 获取认证令牌

2. **选择智能体**
   - 浏览可用智能体列表
   - 选择「教学辅助工具」或其它场景
   - 加载智能体配置和知识库

3. **题目拍照/上传**
   - 点击拍照按钮
   - 从相册选择图片
   - 支持格式：JPG、PNG、WEBP、GIF

4. **图床上传**
   - 直接上传至 img.remit.ee（优先）
   - 失败时自动降级到服务端代理上传
   - 返回 HTTPS 公网链接

5. **视觉理解**
   - OCR 识别图片文字（tesseract.js）
   - 调用 glm-4.6v-flash 视觉模型
   - 支持三层降级：
     - 主视觉模型 → 备用视觉模型 → 纯文本 + OCR

6. **生成解答**
   - 结合视觉理解和 OCR 文字
   - 生成分步骤解题思路
   - 支持协同润色（可选）

7. **学习记录**
   - 记录对话历史
   - 统计学习时长和消息数量
   - 保存到本地文件

---

## 教师端工作流程

```mermaid
flowchart TD
    Start([教师端启动]) --> Login[登录系统]
    Login --> ViewDashboard{查看首页}

    ViewDashboard --> StudentMgmt{学生管理}
    ViewDashboard --> KnowledgeMgmt{知识库管理}
    ViewDashboard --> Analytics[学情分析]

    StudentMgmt --> ListStudents[📋 查看学生列表]
    ListStudents --> ViewProfile[👤 查看学生详情]
    ViewProfile --> ResetPassword[🔑 重置密码]
    ResetPassword --> BanAccount{禁用账号?}

    BanAccount -->|是| DisableAccount[🚫 禁用学生]
    BanAccount -->|否| ManageStudents[✅ 管理学生]

    KnowledgeMgmt --> ListKnowledge[📚 查看知识库列表]
    ListKnowledge --> UploadDoc[📤 上传文档]
    UploadDoc --> PDFProcess{PDF扫描版?}

    PDFProcess -->|是| OCRProcessing[OCR识别<br/>默认前20页]
    PDFProcess -->|否| DirectIndex[直接索引]

    OCRProcessing --> ProcessStatus[⏳ 查看处理状态]
    ProcessStatus --> RetryOCR[🔄 重新识别]
    DirectIndex --> ManageKnowledge[✅ 管理知识库]

    ManageKnowledge --> UpdateKb[✏️ 更新知识库]
    ManageKnowledge --> DeleteKb[🗑️ 删除知识库]
    ManageKnowledge --> DownloadSource[⬇️ 下载源文件]

    Analytics --> Overview[📊 全局学情概览]
    Overview --> StudentDetail[👤 学生详情分析]
    StudentDetail --> LearningStats[📈 学习统计]

    LearningStats --> SessionList[💬 会话记录]
    SessionList --> ExportData[📤 导出数据]

    ManageStudents --> End([结束])
    ManageKnowledge --> End
    ExportData --> End
```

### 详细步骤

#### 1. 学生管理

**查看学生列表**
- 获取所有学生账号
- 显示用户名、角色、状态
- 支持搜索和筛选

**查看学生详情**
- 账号信息（用户名、邮箱、注册时间）
- 学习统计（对话次数、消息总数）
- 会话历史列表
- 账号状态（正常/禁用）

**重置密码**
- 为学生生成临时密码
- 发送邮件通知（模拟）
- 学生首次登录需修改密码

**禁用账号**
- 一键禁用学生访问权限
- 防止违规账号继续使用

#### 2. 知识库管理

**上传文档**
- 支持格式：.txt, .md, .csv, .pdf, .docx
- 文件大小限制：50MB
- Word 文档需使用 .docx（2007+）

**PDF 处理**
- 扫描版 PDF 自动 OCR（默认前 20 页）
- 处理时间：约 1～3 分钟
- 支持重新识别失败内容

**知识库操作**
- 查看知识库列表和统计
- 编辑知识库内容
- 删除知识库
- 下载原始文档

#### 3. 学情分析

**全局学情概览**
- 在线学生数量
- 今日对话次数
- 平均响应时间
- 知识库使用情况

**学生详情分析**
- 学习时长统计
- 对话轮次
- 消息数量
- 常用智能体
- 知识库检索频率

**会话记录**
- 查看学生历史对话
- 导出对话数据（CSV/JSON）
- 按时间范围筛选

---

## 核心数据流

### 题目图片处理流程

```mermaid
sequenceDiagram
    participant Student as 学生端
    Participant Browser as 浏览器
    Participant Server as 服务端
    Participant Remit as 图床API
    Participant Vision as 视觉模型
    Participant OCR as OCR引擎

    Student->>Browser: 点击拍照按钮
    Browser->>Browser: 选择图片文件
    Browser->>Server: POST /api/chat/question-image
    Server->>Server: Multer 文件上传
    Server->>OCR: tesseract.js 识别文字
    OCR-->>Server: 返回 OCR 文本
    Server->>Server: 读取图片为 Base64
    Server->>Vision: glm-4.6v-flash 视觉理解
    Vision-->>Server: 返回视觉分析结果
    Server->>Student: 返回完整解答
```

### 知识库索引流程

```mermaid
sequenceDiagram
    participant Teacher as 教师端
    Participant Browser as 浏览器
    Participant Server as 服务端
    Participant VectorDB as 向量数据库
    Participant Embedding as 嵌入模型

    Teacher->>Browser: 上传 PDF 文档
    Browser->>Server: POST /api/knowledge/upload
    Server->>Server: Multer 文件上传
    Server->>Server: PDF 解析（pdf-parse）
    alt PDF 扫描版
        Server->>OCR: tesseract.js OCR
        OCR-->>Server: 返回文本
    end
    Server->>Server: 文本分块
    Server->>Embedding: 生成向量嵌入
    Embedding-->>Server: 返回向量
    Server->>VectorDB: 存储到向量库
    Server-->>Browser: 返回成功
```

---

## 技术架构图

```mermaid
graph TB
    subgraph 客户端
        Student[学生端<br/>index.html]
        Teacher[教师端<br/>index.html]
        Chat[聊天界面<br/>chat.js]
    end

    subgraph 服务端
        Server[Express.js<br/>server.js]
        Middleware[中间件<br/>CORS/Multer/Token]
        Routes[路由层<br/>API Endpoints]
    end

    subgraph 核心库
        VisionLLM[lib/vision-llm.js<br/>视觉理解]
        OCR[lib/question-image.js<br/>OCR处理]
        VectorDB[lib/vector-store.js<br/>向量存储]
        Embedding[lib/embedding.js<br/>嵌入生成]
        Analytics[lib/learning-analytics.js<br/>学习分析]
    end

    subgraph 外部服务
        Remit[img.remit.ee<br/>图床]
        Zhipu[bigmodel.cn<br/>智谱API]
        DeepSeek[api.deepseek.com<br/>DeepSeek API]
        Doubao[ark.cn-beijing.volces.com<br/>豆包API]
    end

    Student -->|HTTP/HTTPS| Server
    Teacher -->|HTTP/HTTPS| Server
    Server --> Middleware
    Middleware --> Routes
    Routes --> VisionLLM
    Routes --> OCR
    Routes --> VectorDB
    Routes --> Embedding
    Routes --> Analytics

    VisionLLM -->|Base64图片| Zhipu
    VisionLLM -->|OCR文本| OCR
    VectorDB -->|文本块| Embedding
    Embedding -->|嵌入向量| VectorDB
    Analytics -->|会话数据| Data[data/learning-analytics.json]

    Server -->|图片上传| Remit
    Server -->|文本处理| VectorDB
```

---

## 安全机制

```mermaid
flowchart TD
    A[请求到达] --> B[认证检查]
    B -->|无Token| C[401 Unauthorized]
    B -->|有Token| D[Token验证]

    D -->|格式错误| C
    D -->|用户不存在| C
    D -->|用户被禁用| C
    D -->|验证通过| E[权限检查]

    E -->|角色不匹配| F[403 Forbidden]
    E -->|权限通过| G[业务逻辑处理]

    G --> H[响应返回]
```

### 认证流程

1. **Token 格式**: `user-id-role-timestamp-signature`
2. **Token 验证**:
   - 检查签名有效性
   - 验证时间戳（防重放）
   - 检查用户状态
3. **权限控制**:
   - 学生只能访问学生端 API
   - 教师只能访问教师端 API
   - 管理员可访问所有 API

---

## 数据存储结构

### 用户数据
```json
{
  "id": "user-123",
  "username": "student01",
  "password": "hashed_password",
  "email": "student01@school.edu",
  "role": "student",
  "disabled": false,
  "createdAt": "2026-01-01T00:00:00.000Z"
}
```

### 知识库数据
```json
{
  "id": "kb-456",
  "title": "高中数学知识点",
  "description": "三角函数、数列、立体几何",
  "content": "文本内容或向量索引",
  "sourceFile": "高中数学知识点.pdf",
  "chunks": 150,
  "vectorCount": 150,
  "createdAt": "2026-01-05T00:00:00.000Z"
}
```

### 学习分析数据
```json
{
  "userId": "user-123",
  "agentId": "agent-1",
  "timestamp": "2026-01-10T15:30:00.000Z",
  "userMsgLen": 256,
  "replyLen": 1024,
  "messageCount": 1,
  "isVoice": false,
  "knowledgeBaseIds": ["kb-456"]
}
```

---

## 性能优化策略

1. **前端优化**
   - 图片懒加载
   - 虚拟滚动（长列表）
   - 请求防抖/节流
   - WebSocket 实时通信

2. **后端优化**
   - Multer 文件流式上传
   - 向量数据库索引
   - 缓存热门知识库
   - 异步 PDF 处理

3. **API 优化**
   - 分页查询
   - 批量操作
   - 响应压缩
   - 超时控制

---

## 错误处理流程

```mermaid
flowchart TD
    A[请求执行] --> B{成功?}
    B -->|是| C[返回200]
    B -->|否| D{错误类型}

    D -->|认证失败| E[401 Unauthorized]
    D -->|权限不足| F[403 Forbidden]
    D -->|资源不存在| G[404 Not Found]
    D -->|服务器错误| H[500 Internal Server Error]
    D -->|客户端错误| I[400 Bad Request]

    E --> J[记录日志]
    F --> J
    G --> J
    H --> J
    I --> J

    J --> K[返回错误信息]
    K --> L[前端提示用户]
```
