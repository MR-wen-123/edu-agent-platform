
# 智教未来 - 安装部署指南

---

## 目录
1. 系统概述
2. 环境准备
3. 安装步骤
4. 配置说明
5. 启动服务
6. 验证部署
7. 常见问题

---

## 1. 系统概述

### 平台架构

智教未来是一个基于Web的教育智能体平台，采用前后端分离架构：

```
┌─────────────────────────────────────────────────────────┐
│                    前端界面 (Browser)                   │
│  ┌─────────┐  ┌──────────┐  ┌──────────┐  ┌─────────┐ │
│  │  登录页  │  │  聊天界面  │  │  智能体管理 │  │ 学情分析 │ │
│  └─────────┘  └──────────┘  └──────────┘  └─────────┘ │
└────────────────────────────┬────────────────────────────┘
                             │ HTTP/HTTPS
┌────────────────────────────▼────────────────────────────┐
│                    后端服务 (Node.js)                   │
│  ┌─────────────┐  ┌─────────────┐  ┌───────────────┐   │
│  │ 用户认证模块 │  │ 智能体引擎   │  │  视觉理解模块  │   │
│  ├─────────────┤  ├─────────────┤  ├───────────────┤   │
│  │ 知识库管理  │  │ 学情分析模块 │  │  API调用模块   │   │
│  └─────────────┘  └─────────────┘  └───────────────┘   │
└────────────────────────────┬────────────────────────────┘
                             │ 文件读写
┌────────────────────────────▼────────────────────────────┐
│                    数据存储 (JSON Files)                │
│   users.json | agents.json | learning-events.json       │
└─────────────────────────────────────────────────────────┘
```

### 核心技术栈

| 分类 | 技术 | 版本要求 |
|-----|------|---------|
| 后端框架 | Node.js | >= 18.0 |
| Web服务器 | Express | >= 4.0 |
| 数据库 | JSON文件 | - |
| 大模型API | 智谱GLM-4 | 需要API Key |

---

## 2. 环境准备

### 硬件要求

| 配置类型 | 最低配置 | 推荐配置 |
|---------|---------|---------|
| CPU | 双核 2.0GHz | 四核 2.5GHz |
| 内存 | 4GB | 8GB |
| 存储空间 | 10GB | 20GB |

### 软件要求

1. **Node.js**：请从官方网站下载安装（https://nodejs.org）
2. **npm**：通常随Node.js一起安装
3. **浏览器**：推荐使用Chrome或Edge浏览器

### 网络要求

- 服务器需要能够访问互联网（用于调用大模型API）
- 端口3000需要对外开放（用于Web服务）

---

## 3. 安装步骤

### 步骤1：下载代码

将项目文件复制到服务器指定目录：

```
d:\
└── lei\
    └── edu-agent-platform\
        ├── server.js          # 主服务文件
        ├── package.json       # 依赖配置
        ├── .env               # 环境变量（需要创建）
        ├── public/            # 前端静态文件
        ├── lib/               # 核心模块
        └── data/              # 数据存储目录
```

### 步骤2：安装依赖

打开命令提示符（CMD），进入项目目录：

```bash
cd d:\lei\edu-agent-platform
npm install
```

等待安装完成（约5-10分钟），安装成功后会显示"added xxx packages"。

### 步骤3：配置环境变量

复制 `.env.example` 文件并重命名为 `.env`，然后编辑配置内容：

```bash
# 复制模板文件
copy .env.example .env

# 编辑配置文件
notepad .env
```

配置文件内容说明（详见第4节）。

### 步骤4：启动服务

```bash
# 开发模式（用于调试）
npm run dev

# 生产模式（用于正式环境）
npm start
```

启动成功后会显示：
```
Server running on http://localhost:3000
```

---

## 4. 配置说明

### 环境变量配置（.env文件）

```env
# 服务配置
PORT=3000
NODE_ENV=development

# JWT密钥（用于用户认证）
JWT_SECRET=your-secret-key-here

# 智谱API配置（必须配置）
ZHIPU_API_URL=https://open.bigmodel.cn/api/paas/v4/chat/completions
ZHIPU_API_KEY=your-zhipu-api-key
ZHIPU_MODEL=glm-4
ZHIPU_VISION_MODEL=glm-4.6v-flash
ZHIPU_FLASH_MODEL=glm-4-flash-250414

# DeepSeek API配置（可选）
DEEPSEEK_API_URL=https://api.deepseek.com/v1/chat/completions
DEEPSEEK_API_KEY=your-deepseek-api-key
DEEPSEEK_MODEL=deepseek-chat

# 豆包API配置（可选）
DOUBAN_API_URL=https://api.doubao.com/v1/chat/completions
DOUBAN_API_KEY=your-douban-api-key
DOUBAN_MODEL=Doubao-4.0

# 图床配置（用于图片上传）
REMIT_UPLOAD_URL=https://img.remit.ee/api/upload

# 日志配置
LOG_LEVEL=info
```

### 配置项说明

| 配置项 | 说明 | 是否必需 |
|-------|------|---------|
| PORT | 服务端口号 | 否（默认3000） |
| JWT_SECRET | 用户认证密钥 | 是 |
| ZHIPU_API_KEY | 智谱API密钥 | 是（主模型） |
| DEEPSEEK_API_KEY | DeepSeek API密钥 | 否 |
| DOUBAN_API_KEY | 豆包API密钥 | 否 |

### API密钥获取方式

1. **智谱API**：访问 https://bigmodel.cn 注册并申请API Key
2. **DeepSeek**：访问 https://platform.deepseek.com 注册申请
3. **豆包**：访问 https://ai.bytedance.net 注册申请

---

## 5. 启动服务

### 开发环境启动

```bash
cd d:\lei\edu-agent-platform
npm run dev
```

- 开发模式支持热更新（修改代码后自动重启）
- 日志会输出到控制台

### 生产环境启动

```bash
cd d:\lei\edu-agent-platform
npm start
```

### 使用PM2管理进程（推荐）

对于生产环境，建议使用PM2进行进程管理：

```bash
# 安装PM2
npm install -g pm2

# 启动服务
pm2 start server.js --name edu-agent

# 查看状态
pm2 status

# 查看日志
pm2 logs edu-agent

# 停止服务
pm2 stop edu-agent
```

---

## 6. 验证部署

### 步骤1：访问首页

打开浏览器，输入：http://localhost:3000

如果看到登录页面，说明服务启动成功。

### 步骤2：测试登录

使用预设账号登录：
- 教师账号：teacher / 123456
- 学生账号：student / 123456

### 步骤3：测试AI对话

1. 选择一个智能体（如"文言文阅读助教"）
2. 输入一个问题（如"什么是师说？"）
3. 点击发送，检查是否能收到AI回复

### 步骤4：测试图片上传

1. 选择"老师作业批改"智能体
2. 点击相机图标上传一张题目图片
3. 检查是否能识别图片并给出解答

---

## 7. 常见问题

### Q1：npm install 失败

**可能原因**：网络问题或Node.js版本太低

**解决方法**：
- 检查网络连接
- 更新Node.js到18.0以上版本
- 使用国内npm镜像：`npm install --registry=https://registry.npmmirror.com`

### Q2：服务启动后无法访问

**可能原因**：端口被占用或防火墙阻止

**解决方法**：
- 检查端口3000是否被其他程序占用
- 在防火墙中添加端口3000的允许规则
- 尝试更换端口：`PORT=8080 npm start`

### Q3：API调用失败

**可能原因**：API Key错误或余额不足

**解决方法**：
- 检查.env文件中的API Key是否正确
- 登录大模型平台检查账号状态和余额
- 确保服务器能访问外网

### Q4：图片上传失败

**可能原因**：图床服务不可用或跨域问题

**解决方法**：
- 检查REMIT_UPLOAD_URL配置
- 确保图床服务正常运行
- 可以使用代理上传模式（已内置）

### Q5：数据文件权限问题

**可能原因**：data目录没有写入权限

**解决方法**：
- 确保data目录存在且有写入权限
- 在Windows上右键目录→属性→安全→添加写入权限

---

## 附录：启动脚本示例

### Windows 启动脚本（start.bat）

```bat
@echo off
cd d:\lei\edu-agent-platform
echo 正在启动智教未来服务...
npm start
pause
```

### 停止脚本（stop.bat）

```bat
@echo off
echo 正在停止服务...
taskkill /F /IM node.exe
echo 服务已停止
pause
```

---

**文档版本**：v1.0  
**更新日期**：2026年5月18日  
**技术支持**：技术支持团队
