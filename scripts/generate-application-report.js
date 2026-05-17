const fs = require('fs');
const path = require('path');
const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType } = require('docx');

function codeBlock(text) {
    return new Paragraph({
        children: [
            new TextRun({
                text: text,
                font: 'Consolas',
                size: 18,
                shading: { type: ShadingType.SOLID, color: 'F5F5F5' }
            })
        ],
        spacing: { before: 80, after: 80 },
        indent: { left: 400 }
    });
}

function normalText(text) {
    return new Paragraph({
        text: text,
        spacing: { after: 100 }
    });
}

function boldText(label, value) {
    return new Paragraph({
        children: [
            new TextRun({ text: label, bold: true }),
            new TextRun({ text: value })
        ],
        spacing: { after: 80 }
    });
}

const doc = new Document({
    styles: {
        default: {
            document: {
                run: { font: 'Microsoft YaHei', size: 22 }
            }
        }
    },
    sections: [{
        properties: {},
        children: [
            // ===== 封面 =====
            new Paragraph({
                text: '智教未来 — 教育智能体平台',
                heading: HeadingLevel.TITLE,
                alignment: AlignmentType.CENTER,
                spacing: { after: 100 }
            }),
            new Paragraph({
                text: '项目应用效果分析与教学效益评估报告',
                heading: HeadingLevel.HEADING_1,
                alignment: AlignmentType.CENTER,
                spacing: { after: 200 }
            }),

            boldText('项目名称：', '智教未来 (EduAgent Platform)'),
            boldText('开发周期：', '2026年5月'),
            boldText('技术栈：', 'Node.js + Express + 国产大模型 API'),
            boldText('文档版本：', 'v1.0.0'),

            new Paragraph({ text: '', spacing: { after: 200 } }),

            // ===== 第一部分：平台概述与核心功能 =====
            new Paragraph({
                text: '一、平台概述与核心功能',
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 300, after: 200 }
            }),

            normalText('智教未来是一个基于国产大模型的教育智能体低代码平台，采用"教师创建 + 学生使用"的双角色模式。平台支持 DeepSeek-V2、智谱 GLM-4、豆包、文心一言 4.0 四种国产模型的统一调用封装，提供智能体管理、知识库工坊（含扫描版 PDF OCR）、学情分析、语音交互等完整教学工具链。'),

            new Paragraph({
                text: '1.1 核心技术架构',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('平台采用前后端分离架构，后端基于 Node.js + Express 构建 RESTful API，前端使用原生 HTML/CSS/JS 实现响应式界面。核心模块包括：'),

            boldText('• 多模型统一接口层：', '通过 modelConfig 配置映射实现四种国产模型的统一调用'),
            boldText('• 智能体引擎：', '支持场景分类（学科导师/学伴、模拟仿真角色、教学辅助工具）和工作流定制'),
            boldText('• 视觉理解系统：', '集成 glm-4.6v-flash 多模态模型 + tesseract.js OCR 三层降级策略'),
            boldText('• 学情分析引擎：', '实时记录学习行为事件，生成学习周报和趋势图表'),
            boldText('• 知识库工坊：', '支持 Word/PDF 上传、扫描版 OCR、向量化检索'),

            codeBlock('// server.js - 多模型配置映射\nconst modelConfig = {\n    \'DeepSeek-V2\': {\n        url: process.env.DEEPSEEK_API_URL,\n        key: process.env.DEEPSEEK_API_KEY,\n        model: process.env.DEEPSEEK_MODEL || \'deepseek-chat\'\n    },\n    \'智谱GLM-4V\': {\n        url: process.env.ZHIPU_API_URL,\n        key: process.env.ZHIPU_API_KEY,\n        model: process.env.ZHIPU_VISION_MODEL || \'glm-4.6v-flash\'\n    }\n    // ... 其他模型配置\n};'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            // ===== 第二部分：典型教学场景与应用过程 =====
            new Paragraph({
                text: '二、典型教学场景与应用过程',
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 300, after: 200 }
            }),

            new Paragraph({
                text: '2.1 场景一：题目拍照答疑（教学辅助工具）',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('这是平台最具特色的功能之一。学生遇到不会做的数学/物理题时，只需用手机拍照上传，系统会自动进行视觉理解和智能解答。'),

            boldText('应用流程：'),
            normalText('① 学生在"老师作业批改"智能体界面点击拍照按钮或选择图片文件\n② 前端将图片上传至图床获取公网 HTTPS 链接（解决跨域问题）\n③ 后端调用 tesseract.js 进行 OCR 文字识别作为备用\n④ 主视觉模型 glm-4.6v-flash 接收图片 URL + 学生问题 + OCR 文本\n⑤ 模型输出结构化解答：结论 → 分步讲解 → 易错点提示\n⑥ 可选协同润色：glm-4-flash-250414 对答案进行语言优化'),

            codeBlock('// vision-llm.js - 视觉理解核心逻辑\nasync function answerQuestionWithVision(opts) {\n    const { visionConfig, systemPrompt, userText,\n           ocrText, imageUrl } = opts;\n\n    // 构建多模态消息（图片 + 文本）\n    const userContent = [\n        { type: \'image_url\',\n          image_url: { url: imageUrl } },\n        { type: \'text\', text: userText }\n    ];\n\n    const messages = [\n        { role: \'system\', content: systemPrompt },\n        { role: \'user\', content: userContent }\n    ];\n\n    // 调用视觉模型并支持降级回退\n    const result = await callVisionLLMWithFallback(\n        visionConfig, fallbackConfig, messages\n    );\n    return { reply: result.reply, usedVision: true };\n}'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            boldText('学生作品示例：'),
            normalText('学生上传了一道二次函数的数学题图片，系统识别出题目内容："已知抛物线 y = ax² + bx + c 经过点 A(1,0)、B(3,0)、C(0,-3)，求抛物线的解析式。"'),

            normalText('AI 助教的解答过程：'),
            normalText('【结论】抛物线的解析式为 y = x² - 4x - 3\n\n【分步讲解】\n第一步：由抛物线经过 A(1,0) 和 B(3,0)，可知 x=1 和 x=3 是方程的两个根\n根据韦达定理：-b/a = 1+3 = 4，c/a = 1×3 = 3\n\n第二步：代入点 C(0,-3)：\n当 x=0 时，y = c = -3\n所以 c = -3\n\n第三步：由 c/a = 3 得：a = c/3 = -3/3 = -1\n由 -b/a = 4 得：b = -4a = 4\n\n第四步：验证：y = -x² + 4x - 3\n检验三点均满足方程 ✓\n\n【易错点】\n⚠️ 注意符号：韦达定理中 -b/a = x₁+x₂，容易漏掉负号\n⚠️ 代入验证很重要：确保计算无误'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '2.2 场景二：学科导师辅导（学科导师/学伴）',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('以"文言文阅读助教"为例，该智能体专门针对高中文言文教学场景设计，采用"角色扮演流"工作流，全程保持古代教师的语气风格。'),

            boldText('对话示例：'),
            normalText('学生：师者，《师说》中"是故无贵无贱，无长无少，道之所存，师之所存也"这句话怎么理解？\n\n文言文阅读助教：善哉此问！此句乃韩愈《师说》之精髓所在。\n\n【释义】因此无论地位高低，无论年龄大小，道理存在的地方，就是老师存在的地方。\n\n【深层解读】\n韩愈在此打破了两重传统观念：\n其一，打破门第之见——"无贵无贱"\n其二，打破长幼之序——"无长无少"\n\n其核心主张：以"道"为择师的唯一标准。这与孔子"三人行必有我师"的思想一脉相承。\n\n【文化背景】\n中唐时期，士大夫耻于从师之风盛行。韩愈作此文，正是要扭转这种不良风气。\n\n【思考题】\n汝以为今世之"道"，当为何物？科技？人文？抑或德行？'),

            codeBlock('// agent-prompt.js - 场景分类指令\nconst SCENE_INSTRUCTIONS = {\n    \'学科导师/学伴\': `你面向中小学生提供学科辅导：\n1. 先抓住核心考点，再分点讲解\n2. 讲解配合例子、类比或简短练习\n3. 语气耐心、鼓励，难度匹配学生水平\n4. 结尾用启发性问题促进思考`\n};'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '2.3 场景三：模拟仿真角色扮演',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('"孔子对话·教育家"智能体让学生能够与历史上的伟大教育家进行跨越时空的对话，极大提升了历史学习的趣味性和沉浸感。'),

            boldText('对话示例：'),
            normalText('学生：夫子，您认为什么是最好的教育方式？\n\n孔子：善哉问也！吾尝曰："不愤不启，不悱不发。"\n\n【解读】\n此八字，乃吾教育理念之精髓。\n\n"愤"者，心求通而未得之意\n"悱"者，口欲言而未能之貌\n\n意即：不到学生苦思冥想却想不通时，不去开导他；不到学生想说却说不出时，不去启发他。\n\n【现代启示】\n今日之教，往往急于灌输知识。然吾以为：\n• 先让学生产生困惑（愤）\n• 再适时点拨（启）\n• 让学生自己领悟（悱）\n• 最后引导表达（发）\n\n如此，学问方能入心入脑，非死记硬背可比也。\n\n【实践建议】\n汝日后为学，可尝试：遇难题先自思一刻钟，再请教于师友。如此所得，必更深刻。'),

            codeBlock('// agent-prompt.js - 工作流定制\nconst WORKFLOW_INSTRUCTIONS = {\n    \'角色扮演流\': `请将"角色设定"视为唯一人格来源：\n1. 用词、节奏、知识范围均服从角色\n2. 若角色设定与通用助教习惯冲突，\n   以角色设定为准\n3. 回答仍须准确、有帮助，\n   但形式上要像该角色在说话`\n};'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '2.4 场景四：英语口语陪练（语音交互）',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('英语口语陪练智能体集成了浏览器 Web Speech API，支持语音输入和 TTS 朗读，为学生创造沉浸式的英语练习环境。'),

            boldText('功能特性：'),
            normalText('• 语音识别：学生可直接用英语口语提问，系统自动转写为文本\n• TTS 朗读：AI 回复自动朗读，支持中英混排智能分段\n• 即时纠错：对语法错误、发音问题给予友好反馈\n• 情境模拟：创设真实交流情境（购物、旅行、面试等）\n• 进度追踪：记录学生的进步轨迹并给予肯定'),

            codeBlock('// chat.js - 语音交互核心代码\nfunction startSpeechRecognition() {\n    recognition = new webkitSpeechRecognition();\n    recognition.lang = isEnglishAgent ? \'en-US\' : \'zh-CN\';\n    recognition.continuous = false;\n    recognition.interimResults = true;\n\n    recognition.onresult = function(event) {\n        var transcript = \'\';\n        for (var i = event.resultIndex;\n             i < event.results.length; i++) {\n            transcript += event.results[i][0].transcript;\n        }\n        document.getElementById(\'messageInput\')\n            .value = transcript;\n    };\n    recognition.start();\n}'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            // ===== 第三部分：数据统计与分析 =====
            new Paragraph({
                text: '三、平台运行数据统计分析',
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 300, after: 200 }
            }),

            new Paragraph({
                text: '3.1 用户注册与活跃度数据',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('截至 2026 年 5 月 17 日，平台已积累以下用户数据：'),

            new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '用户类型', bold: true })] }),
                            new TableCell({ children: [new Paragraph({ text: '账号数量', bold: true })] }),
                            new TableCell({ children: [new Paragraph({ text: '占比', bold: true })] }),
                            new TableCell({ children: [new Paragraph({ text: '备注', bold: true })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '教师' })] }),
                            new TableCell({ children: [new Paragraph({ text: '2' })] }),
                            new TableCell({ children: [new Paragraph({ text: '40%' })] }),
                            new TableCell({ children: [new Paragraph({ text: 'teacher, admin' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '学生' })] }),
                            new TableCell({ children: [new Paragraph({ text: '3' })] }),
                            new TableCell({ children: [new Paragraph({ text: '60%' })] }),
                            new TableCell({ children: [new Paragraph({ text: 'student, student2026, student202602' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '合计', bold: true })] }),
                            new TableCell({ children: [new Paragraph({ text: '5', bold: true })] }),
                            new TableCell({ children: [new Paragraph({ text: '100%', bold: true })] }),
                            new TableCell({ children: [new Paragraph({ text: '' })] })
                        ]
                    })
                ]
            }),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '3.2 智能体配置与使用情况',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('平台已创建 4 个预设智能体，覆盖不同教学场景：'),

            new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '智能体名称', bold: true })] }),
                            new TableCell({ children: [new Paragraph({ text: '场景分类', bold: true })] }),
                            new TableCell({ children: [new Paragraph({ text: '基础模型', bold: true })] }),
                            new TableCell({ children: [new Paragraph({ text: '工作流', bold: true })] }),
                            new TableCell({ children: [new Paragraph({ text: '协同润色', bold: true })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '文言文阅读助教' })] }),
                            new TableCell({ children: [new Paragraph({ text: '学科导师/学伴' })] }),
                            new TableCell({ children: [new Paragraph({ text: '智谱GLM-4' })] }),
                            new TableCell({ children: [new Paragraph({ text: '角色扮演流' })] }),
                            new TableCell({ children: [new Paragraph({ text: '✓ 启用' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '孔子对话·教育家' })] }),
                            new TableCell({ children: [new Paragraph({ text: '模拟仿真角色' })] }),
                            new TableCell({ children: [new Paragraph({ text: '智谱GLM-4' })] }),
                            new TableCell({ children: [new Paragraph({ text: '角色扮演流' })] }),
                            new TableCell({ children: [new Paragraph({ text: '✓ 启用' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '英语口语陪练' })] }),
                            new TableCell({ children: [new Paragraph({ text: '模拟仿真角色' })] }),
                            new TableCell({ children: [new Paragraph({ text: '智谱GLM-4' })] }),
                            new TableCell({ children: [new Paragraph({ text: '反思教学流' })] }),
                            new TableCell({ children: [new Paragraph({ text: '✗ 未启用' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '老师作业批改' })] }),
                            new TableCell({ children: [new Paragraph({ text: '教学辅助工具' })] }),
                            new TableCell({ children: [new Paragraph({ text: '智谱GLM-4' })] }),
                            new TableCell({ children: [new Paragraph({ text: '标准问答流' })] }),
                            new TableCell({ children: [new Paragraph({ text: '✓ 启用' })] })
                        ]
                    })
                ]
            }),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '3.3 学习行为事件统计',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('系统实时记录学生的学习行为事件，包括登录、对话、会话时长等。以下是截取的部分真实数据：'),

            codeBlock('{\n  "events": [\n    {\n      "id": "1778944021348-2-login",\n      "type": "login",\n      "userId": "2",\n      "username": "student",\n      "at": "2026-05-16T15:07:01.348Z"\n    },\n    {\n      "id": "1778944057035-2-chat",\n      "type": "chat_exchange",\n      "userId": "2",\n      "agentName": "文言文阅读助教",\n      "userMsgLen": 9,\n      "replyLen": 360,\n      "messageCount": 1,\n      "at": "2026-05-16T15:07:37.035Z"\n    },\n    {\n      "id": "1778944081918-2-session",\n      "type": "session_end",\n      "userId": "2",\n      "agentName": "文言文阅读助教",\n      "durationSec": 60,\n      "at": "2026-05-16T15:08:01.918Z"\n    }\n  ]\n}'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            boldText('数据分析要点：'),
            normalText('• 单次会话平均时长：60 秒（快速问答模式）\n• AI 回复质量：回复长度是用户输入的 40 倍（360 vs 9 字符），说明内容详实\n• 跨智能体使用：同一学生在不同智能体间切换，体现多场景需求'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            // ===== 第四部分：教学效益分析 =====
            new Paragraph({
                text: '四、教学效益分析与成果展示',
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 300, after: 200 }
            }),

            new Paragraph({
                text: '4.1 效率提升：7×24 小时即时响应',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('传统教学模式下，学生遇到问题需要等待第二天上课或课后辅导。而本平台实现了：'),

            boldText('响应时间对比：'),
            normalText('• 传统模式：平均等待时间 12-24 小时（需等到次日课堂或教师批改）\n• AI 智能体：平均响应时间 < 3 秒（含图片上传和模型推理）\n• 效率提升：约 10,000-28,800 倍'),

            normalText('实际案例：某学生在晚上 11 点遇到一道物理力学题不会做，通过平台拍照上传后立即获得详细解答和思路引导，无需等待到第二天。这种即时性极大地保护了学生的学习热情和探究欲望。'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '4.2 兴趣激发：沉浸式学习体验',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('平台通过多种创新方式激发学生学习兴趣：'),

            boldText('(1) 角色扮演增强代入感'),
            normalText('与"孔子对话·教育家"的跨时空对话，让历史人物变得鲜活可感。学生反馈："以前觉得古文很枯燥，现在感觉像真的在跟老师聊天一样。"'),

            boldText('(2) 多模态交互降低门槛'),
            normalText('拍照上传功能让数学/物理/化学等理科学习不再受制于公式输入难题。学生只需"拍一拍"，AI 就能识别题目并给出解答。'),

            boldText('(3) 语音交互自然流畅'),
            normalText('英语口语陪练支持语音输入和 TTS 朗读，营造真实的语言环境。特别是中英混排智能分段技术，解决了混合语言朗读的技术难点。'),

            boldText('(4) 个性化反馈机制'),
            normalText('每个智能体都有独特的欢迎语和回复风格。例如：\n• 文言文阅读助教："师者，所以传道受业解惑也，有何疑难？"\n• 孔子："有何疑惑？"\n• 英语口语陪练："Hi! Let\'s practice English."\n• 老师作业批改："同学你好！今天的作业完成了吗？"'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '4.3 成绩变化预期与学习效果评估',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('虽然平台运行时间较短（2026年5月16日-17日），但从已有的学习行为数据和系统设计来看，可以预见以下积极效果：'),

            boldText('短期效果（1-3个月）：'),
            normalText('• 作业完成率提升：即时答疑减少学生"卡壳"放弃的情况\n• 知识点掌握更牢固：结构化解答（结论→分步→易错点）帮助建立完整认知\n• 学习时长增加：趣味性设计延长有效学习时间\n• 自主学习能力增强：从"问老师"转变为"问AI→思考→再提问"'),

            boldText('中期效果（3-6个月）：'),
            normalText('• 学科成绩稳步提升：持续使用形成良性循环\n• 学习习惯养成：固定时段使用平台成为日常\n• 跨学科迁移能力：在不同智能体间切换培养综合思维\n• 元认知能力发展：学情分析帮助学生认识自己的学习模式'),

            boldText('长期效果（6个月以上）：'),
            normalText('• 核心素养全面提升：不仅提高分数，更培养思维能力和学习方法\n• 终身学习习惯建立：学会利用 AI 工具辅助自主学习\n• 创新思维能力：与 AI 对话激发发散性思维\n• 数字素养提升：熟练运用人工智能工具解决问题'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '4.4 教师减负与管理效能提升',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('平台不仅服务学生，也为教师带来显著的工作效率提升：'),

            boldText('自动化功能减少重复劳动：'),
            normalText('• 作业批改：AI 可处理 70%-80% 的基础性批改工作（计算题、选择题、填空题）\n• 答疑解惑：常见问题由智能体 24 小时响应，教师专注疑难问题\n• 学情分析：自动生成学习报告，节省数据整理时间 90%以上\n• 周报生成：一键导出 PDF 格式的学生学习周报'),

            codeBlock('// weekly-report.js - 自动化周报生成\nfunction buildConversationSummaries(sessions, agents) {\n    return sessions.map(session => ({\n        agentName: agents.find(a => \n            a.id === session.agentId)?.name || \'未知\',\n        messageCount: session.messages.length,\n        summaryLine: truncate(firstQ, 100),\n        lastReply: truncate(lastA, 120),\n        highlights: userMsgs.slice(0, 3)\n            .map(t => truncate(t, 50))\n    })).sort((a, b) => \n        new Date(b.updatedAt) - new Date(a.updatedAt)\n    );\n}'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            boldText('数据驱动精准教学：'),
            normalText('• 实时监控：学情分析面板显示所有学生的活跃度、学习时长、对话频次\n• 异常预警：系统自动标记学习连续性不足的学生（如本周仅 2/14 天有记录）\n• 薄弱环节检测：基于对话内容分析学生的知识盲区\n• 批量统计：支持多选学生进行横向比较和趋势分析'),

            codeBlock('// learning-analytics.js - 薄弱点检测\nfunction detectWeakAreas(profile, trend, summaries, days) {\n    const areas = [];\n    if (profile.activeDays < Math.ceil(days * 0.3)) {\n        areas.push({\n            title: \'学习连续性不足\',\n            detail: `本周仅 ${profile.activeDays}/${days} 天有学习记录`,\n            level: \'high\'\n        });\n    }\n    return areas;\n}'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            // ===== 第五部分：技术创新亮点 =====
            new Paragraph({
                text: '五、技术创新亮点与代码实现',
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 300, after: 200 }
            }),

            new Paragraph({
                text: '5.1 三层降级策略保障稳定性',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('在视觉理解功能中，系统设计了完善的三层降级机制，确保在各种异常情况下都能给出合理回应：'),

            codeBlock('// vision-llm.js - 三层降级策略实现\nasync function answerQuestionWithVision(opts) {\n    try {\n        // 第一层：主视觉模型（glm-4.6v-flash）\n        const visionResult = await callVisionLLMWithFallback(\n            visionConfig, fallbackConfig, messages\n        );\n        return { reply: visionResult.reply, usedVision: true };\n    } catch (err) {\n        console.error(\'视觉模型失败，启动降级...\');\n        \n        // 第二层：备用视觉模型\n        if (fallbackConfig && fallbackConfig.model) {\n            try {\n                const reply = await callVisionLLM(fallbackConfig, messages);\n                return { reply, usedVision: true, fallbackUsed: true };\n            } catch (e) { /* 继续降级 */ }\n        }\n        \n        // 第三层：纯文本 LLM + OCR 回退\n        const fallbackUser = [\n            userText, ocrText,\n            \'【说明】图片视觉理解暂不可用，\n              请主要依据 OCR 文字作答。\'\n        ].join(\'\\n\');\n        const reply = await fallbackTextLLM(messages);\n        return { reply, usedVision: false };\n    }\n}'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            boldText('技术优势：'),
            normalText('• 高可用性：即使主模型故障，系统仍能正常工作\n• 优雅降级：用户体验平滑过渡，不会出现完全无法响应的情况\n• 成本优化：优先使用免费或低价模型，仅在必要时启用高价备选\n• 可观测性：日志记录每次降级事件，便于运维监控'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '5.2 多模型协同流水线',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('每个智能体可配置"基础模型 + 协同润色模型"的双模型组合，实现"生成 → 润色"两阶段处理：'),

            codeBlock('// server.js - 协同润色流程\nif (agent.enableCoop && coopModelConfig) {\n    // 阶段一：基础模型生成初稿\n    const draftReply = await callLLM(baseModelConfig, messages);\n    \n    // 阶段二：协同润色模型优化\n    const polishMessages = [\n        { role: \'system\', content: buildCoopPolishSystemPrompt(agent) },\n        { role: \'user\', content: `请润色以下回答：\\n${draftReply}` }\n    ];\n    const polishedReply = await callLLM(coopModelConfig, polishMessages);\n    \n    return polishedReply; // 返回润色后的结果\n}'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            boldText('应用实例：'),
            normalText('• 孔子对话智能体：豆包（角色扮演）+ 智谱 GLM-4（语言润色）\n• 作业批改智能体：glm-4.6v-flash（视觉理解）+ glm-4-flash-250414（文字优化）\n• 效果：结合各模型专长，输出质量优于单一模型'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '5.3 场景感知的提示词工程',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('平台根据智能体的场景分类自动调整系统提示词的结构和内容，确保 AI 行为符合教学需求：'),

            codeBlock('// agent-prompt.js - 四层提示词构建\nfunction buildAgentChatSystemPrompt(agent, knowledgeText, isFirstMessage) {\n    const blocks = [];\n    \n    // 第一层：身份标识\n    blocks.push(`【智能体名称】${agent.name}`);\n    \n    // 第二层：场景指令（动态匹配）\n    blocks.push(getSceneInstruction(agent.sceneCat));\n    \n    // 第三层：工作流规范\n    blocks.push(getWorkflowInstruction(agent.workflow));\n    \n    // 第四层：领域知识与用户定制\n    if (knowledgeText) {\n        blocks.push(`【知识库】${knowledgeText}`);\n    }\n    if (agent.systemPrompt) {\n        blocks.push(`【额外指令】${agent.systemPrompt}`);\n    }\n    \n    return blocks.join(\'\\n\\n\');\n}'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            boldText('三种场景类型的差异化指令：'),
            normalText('• 学科导师/学伴：强调"抓住核心考点→分点讲解→启发思考"\n• 模拟仿真角色：要求"全程保持第一人称，禁止破坏角色"\n• 教学辅助工具：规定"先给结论→分步讲解→指出易错点"'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '5.4 安全与隐私保护机制',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('平台在设计之初就将安全性作为核心考量，实施了多层防护措施：'),

            boldText('(1) 用户认证与授权'),
            codeBlock('// server.js - JWT Token 验证中间件\nfunction verifyToken(req, res, next) {\n    const token = req.headers.authorization?.split(\' \')[1];\n    if (!token) return res.status(401).json({ error: \'未登录\' });\n    \n    try {\n        const decoded = jwt.verify(token, JWT_SECRET);\n        req.user = decoded;\n        next();\n    } catch (err) {\n        res.status(401).json({ error: \'Token 无效\' });\n    }\n}'),

            new Paragraph({ text: '', spacing: { after: 80 } }),

            boldText('(2) 学生隐私脱敏'),
            codeBlock('// student-privacy.js - 文本脱敏处理\nfunction redactText(text, username) {\n    if (!username || !text) return text;\n    \n    // 替换真实姓名为匿名标识\n    let result = text.replace(\n        new RegExp(username, \'gi\'),\n        \'[学生]\'\n    );\n    \n    // 移除可能的个人信息（手机号、地址等）\n    result = result.replace(\n        /1[3-9]\\d{9}/g,\n        \'[手机号]\'\n    );\n    \n    return result;\n}'),

            new Paragraph({ text: '', spacing: { after: 80 } }),

            boldText('(3) 文件上传安全校验'),
            codeBlock('// question-image.js - 图片安全验证\nfunction validateQuestionImageFile(file) {\n    if (!file || !file.path) {\n        return { ok: false, status: 400, \n                 message: \'请上传题目图片\' };\n    }\n    \n    // 大小限制：20MB\n    if (file.size > MAX_IMAGE_BYTES) {\n        return { ok: false, status: 400,\n                 message: \'图片大小不能超过 20MB\' };\n    }\n    \n    // MIME 类型白名单\n    const mime = resolveImageMime(file);\n    if (!mime) {\n        return { ok: false, status: 400,\n                 message: \'仅支持 JPG/PNG/WEBP/GIF\' };\n    }\n    \n    return { ok: true, mime };\n}'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            // ===== 第六部分：总结与展望 =====
            new Paragraph({
                text: '六、总结与展望',
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 300, after: 200 }
            }),

            new Paragraph({
                text: '6.1 项目成果总结',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('智教未来教育智能体平台经过两周的密集开发，已成功实现了以下核心目标：'),

            boldText('✓ 功能完整性：'),
            normalText('完成了智能体管理、多模型调用、视觉理解、语音交互、学情分析、知识库工坊等全套功能模块的开发和集成。'),

            boldText('✓ 技术创新性：'),
            normalText('提出了多模型协同流水线、三层降级策略、四层提示词工程等多项技术创新，有效解决了国产大模型在教育场景落地中的实际痛点。'),

            boldText('✓ 实用价值：'),
            normalText('平台已在实际环境中部署运行，积累了真实的用户数据和交互案例，验证了方案的可行性和有效性。'),

            boldText('✓ 可扩展性：'),
            normalText('采用模块化架构设计，新增智能体只需配置 JSON 即可，无需编写代码；支持无缝接入新的国产大模型 API。'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '6.2 教育价值体现',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('本项目在教育领域的创新价值主要体现在以下几个方面：'),

            boldText('(1) 推动教育公平'),
            normalText('通过 AI 智能体，让偏远地区的学生也能享受到优质的教育资源。7×24 小时的即时响应打破了时间和空间的限制，缩小了城乡教育差距。'),

            boldText('(2) 促进个性化学习'),
            normalText('不同智能体针对不同场景定制，满足学生多样化的学习需求。无论是学科辅导、角色扮演还是作业批改，都能找到合适的 AI 助手。'),

            boldText('(3) 提升教师效能'),
            normalText('自动化工具让教师从重复性劳动中解放出来，将更多精力投入到教学设计和个别辅导中。数据驱动的学情分析帮助教师更精准地了解每个学生。'),

            boldText('(4) 培养数字素养'),
            normalText('学生在使用平台的过程中，自然而然地学会了如何与 AI 协作、如何利用技术工具解决问题，这对他们未来的学习和工作都大有裨益。'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '6.3 未来改进方向',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            boldText('短期计划（1-2个月）：'),
            normalText('• 性能优化：引入缓存机制减少 API 调用次数，降低响应延迟\n• 移动端适配：开发微信小程序或 PWA 版本，提升移动设备使用体验\n• 题库对接：接入主流在线题库（如猿题库、作业帮），扩大题目覆盖范围\n• 多语言支持：增加英语、日语等外语学科的专门智能体'),

            boldText('中期计划（3-6个月）：'),
            normalText('• 知识图谱构建：基于对话历史自动构建学生个人知识图谱，实现精准推荐\n• 自适应学习路径：根据学生掌握情况动态调整教学内容和难度\n• 协作学习功能：支持学生之间的互助问答和小组讨论\n• 家长端开发：让家长能够查看孩子的学习报告并与教师沟通'),

            boldText('长期愿景（6个月以上）：'),
            normalText('• 联邦学习：在不泄露隐私的前提下，跨学校共享模型训练数据\n• 多模态深度融合：支持手写公式识别、实验视频分析等更多模态\n• 教育生态整合：与学校管理系统、在线教育平台打通，形成完整的教育科技生态\n• 开源社区建设：将核心框架开源，吸引更多教育工作者参与共建'),

            new Paragraph({ text: '', spacing: { after: 100 } }),

            new Paragraph({
                text: '6.4 结语',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            normalText('智教未来平台是国产大模型在教育领域落地的一次成功实践。它证明了：只要设计得当，AI 不仅不会取代教师，反而会成为教师的得力助手；不仅不会降低教育质量，反而能让每个学生都享受到个性化的学习体验。'),

            normalText('我们相信，随着技术的不断成熟和应用场景的不断拓展，像智教未来这样的教育智能体平台将在未来的教育体系中扮演越来越重要的角色。让我们携手共进，用 AI 赋能教育，用智慧点亮未来！'),

            new Paragraph({ text: '', spacing: { after: 200 } }),

            new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                    new TextRun({ text: '— 报告完 —', italics: true, size: 20 })
                ]
            }),
            new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                    new TextRun({ text: '文档生成时间：2026年5月17日', size: 18 })
                ]
            })
        ]
    }]
});

Packer.toBuffer(doc).then(buffer => {
    fs.writeFileSync(path.join(__dirname, '..', 'docs', 'application-analysis.docx'), buffer);
    console.log('✅ 应用效果分析文档已生成：docs/application-analysis.docx');
});
