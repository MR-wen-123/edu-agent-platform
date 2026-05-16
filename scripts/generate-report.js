const fs = require('fs');
const path = require('path');
const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType, TabStopPosition, TabStopType } = require('docx');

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
            // ===== 封面标题 =====
            new Paragraph({
                text: '智教未来 — 教育智能体平台',
                heading: HeadingLevel.TITLE,
                alignment: AlignmentType.CENTER,
                spacing: { after: 100 }
            }),
            new Paragraph({
                text: '项目创新点分析与改进思路',
                heading: HeadingLevel.HEADING_1,
                alignment: AlignmentType.CENTER,
                spacing: { after: 200 }
            }),
            new Paragraph({
                children: [
                    new TextRun({ text: '项目名称：', bold: true }),
                    new TextRun({ text: '智教未来 (EduAgent Platform)' })
                ],
                spacing: { after: 80 }
            }),
            new Paragraph({
                children: [
                    new TextRun({ text: '开发周期：', bold: true }),
                    new TextRun({ text: '2026年5月' })
                ],
                spacing: { after: 80 }
            }),
            new Paragraph({
                children: [
                    new TextRun({ text: '技术栈：', bold: true }),
                    new TextRun({ text: 'Node.js + Express + HTML/CSS/JS + 国产大模型 API' })
                ],
                spacing: { after: 200 }
            }),

            new Paragraph({ text: '', spacing: { after: 200 } }),

            // ===== 第一部分：项目概述 =====
            new Paragraph({
                text: '一、项目概述',
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 300, after: 200 }
            }),
            new Paragraph({
                text: '智教未来是一个基于国产大模型的教育智能体低代码平台。核心设计理念是让教师无需任何编程能力，通过可视化表单配置即可创建面向不同教学场景的 AI 智能体（如学科导师、模拟仿真角色、教学辅助工具等）。平台采用"教师创建 + 学生使用"的双角色模式，将 AI 能力封装为可复用、可组合的教学资源。',
                spacing: { after: 120 }
            }),
            new Paragraph({
                text: '平台支持 DeepSeek-V2、智谱 GLM-4、豆包、文心一言 4.0 四种国产模型的统一调用封装，并提供智能体管理、知识库工坊（含扫描版 PDF OCR）、学情分析、语音交互等完整教学工具链。',
                spacing: { after: 200 }
            }),

            // ===== 第二部分：核心创新点 =====
            new Paragraph({
                text: '二、核心创新点',
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 300, after: 200 }
            }),

            // 2.1 交互模式创新
            new Paragraph({
                text: '2.1 交互模式创新',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),

            // 多模型协同
            new Paragraph({
                children: [
                    new TextRun({ text: '（1）多模型协同流水线', bold: true, size: 24 })
                ],
                spacing: { after: 80 }
            }),
            new Paragraph({
                text: '每个智能体可配置基础模型和可选的协同润色模型，形成"生成 → 润色"两阶段流水线。例如预设的"孔子对话·教育家"智能体使用豆包做角色扮演生成，智谱 GLM-4 做语言润色，既利用了豆包在角色扮演场景的优势，又通过智谱来做语言质量的兜底。这是项目最具创新性的设计之一。',
                spacing: { after: 120 }
            }),

            // 四层提示词
            new Paragraph({
                children: [
                    new TextRun({ text: '（2）四层提示词工程', bold: true, size: 24 })
                ],
                spacing: { after: 80 }
            }),
            new Paragraph({
                text: '构建了场景分类 + 工作流 + 角色设定 + 知识库注入的四层递进约束体系。即使教师只写一句话的角色设定，系统也会自动补全行为规范和输出格式。',
                spacing: { after: 80 }
            }),
            new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ width: { size: 25, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '层次', bold: true, alignment: AlignmentType.CENTER })] }),
                            new TableCell({ width: { size: 25, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '来源', bold: true, alignment: AlignmentType.CENTER })] }),
                            new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '作用', bold: true, alignment: AlignmentType.CENTER })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '场景指令层' })] }),
                            new TableCell({ children: [new Paragraph({ text: 'SCENE_INSTRUCTIONS' })] }),
                            new TableCell({ children: [new Paragraph({ text: '根据场景分类（学科导师/模拟仿真/教学辅助）注入行为规范' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '工作流指令层' })] }),
                            new TableCell({ children: [new Paragraph({ text: 'WORKFLOW_INSTRUCTIONS' })] }),
                            new TableCell({ children: [new Paragraph({ text: '根据工作流（标准问答/反思教学/角色扮演）注入输出结构约束' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '角色设定层' })] }),
                            new TableCell({ children: [new Paragraph({ text: '用户输入 systemPrompt' })] }),
                            new TableCell({ children: [new Paragraph({ text: '教师自定义的角色人格与知识范围' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '知识库注入层' })] }),
                            new TableCell({ children: [new Paragraph({ text: '关联的 knowledgeText' })] }),
                            new TableCell({ children: [new Paragraph({ text: '将知识库内容注入系统提示（上限 8000 字）' })] })
                        ]
                    })
                ]
            }),
            new Paragraph({ text: '', spacing: { after: 120 } }),

            // 语音闭环
            new Paragraph({
                children: [
                    new TextRun({ text: '（3）语音交互完整闭环', bold: true, size: 24 })
                ],
                spacing: { after: 80 }
            }),
            new Paragraph({
                text: '实现录音 → 语音识别 → 发音分析 → LLM 回复 → 中英混合分段朗读 → 原始录音回听的全流程闭环。学生可以看到自己的原始发音和 AI 纠正，不仅是被动的"问答"工具，更是主动的"练习"平台。语音消息支持回听真实录音（WebM 格式），点击即可播放用户的原始音频而非 TTS 合成。',
                spacing: { after: 120 }
            }),

            // 中英朗读
            new Paragraph({
                children: [
                    new TextRun({ text: '（4）中英混合智能分段朗读', bold: true, size: 24 })
                ],
                spacing: { after: 80 }
            }),
            new Paragraph({
                text: '字符级 Unicode 范围语言检测，中文/英文段自动匹配最优 TTS 音色（中文用晓晓/云希音色并设置 0.92 倍速和 1.02 音调，英文用 Google/Microsoft 音色以 0.98 倍速朗读）。朗读前自动清理 Markdown 符号（粗体、链接、标题标记等），解决了混排文本朗读的生硬感问题。',
                spacing: { after: 120 }
            }),

            // 回复清洗
            new Paragraph({
                children: [
                    new TextRun({ text: '（5）8 层回复清洗管线', bold: true, size: 24 })
                ],
                spacing: { after: 80 }
            }),
            new Paragraph({
                text: '针对国产模型普遍存在的"元话语"问题（如在回答中输出"您好，我是..."、"以下是润色后的回复"、"当然/好的，我来回答"等），实现了 8 层正则过滤管线，循环应用直到文本不再变化（最多 8 轮）。这项设计极大提升了用户体验的沉浸感。',
                spacing: { after: 200 }
            }),

            // 2.2 场景挖掘创新
            new Paragraph({
                text: '2.2 场景挖掘创新',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),
            new Paragraph({
                text: '平台将教育理论内化到 AI 行为约束中，设计了三种场景分类和三种工作流模式的组合矩阵：',
                spacing: { after: 80 }
            }),
            new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ width: { size: 25, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '场景分类', bold: true, alignment: AlignmentType.CENTER })] }),
                            new TableCell({ width: { size: 30, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '预设智能体', bold: true, alignment: AlignmentType.CENTER })] }),
                            new TableCell({ width: { size: 45, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '底层支撑', bold: true, alignment: AlignmentType.CENTER })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '学科导师/学伴' })] }),
                            new TableCell({ children: [new Paragraph({ text: '文言文助教、英语口语陪练' })] }),
                            new TableCell({ children: [new Paragraph({ text: '反思教学流：模型先回答，再自我反思改进' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '模拟仿真角色' })] }),
                            new TableCell({ children: [new Paragraph({ text: '孔子对话·教育家' })] }),
                            new TableCell({ children: [new Paragraph({ text: '角色扮演流：严格约束"仅扮演该角色，禁止跳出"' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '教学辅助工具' })] }),
                            new TableCell({ children: [new Paragraph({ text: '老师作业批改' })] }),
                            new TableCell({ children: [new Paragraph({ text: '标准问答流：直接精确回答' })] })
                        ]
                    })
                ]
            }),
            new Paragraph({
                text: '这三类场景和三种工作流的组合不是简单的 feature list，而是将角色扮演教学法、反思性学习、支架式教学等教育学理论内化到了 AI 行为约束中。',
                spacing: { after: 200 }
            }),

            // 2.3 成本控制创新
            new Paragraph({
                text: '2.3 成本控制创新',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),
            new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ width: { size: 25, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '策略', bold: true, alignment: AlignmentType.CENTER })] }),
                            new TableCell({ width: { size: 45, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '实现', bold: true, alignment: AlignmentType.CENTER })] }),
                            new TableCell({ width: { size: 30, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '节省效果', bold: true, alignment: AlignmentType.CENTER })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '扫描版 PDF 智能双路径' })] }),
                            new TableCell({ children: [new Paragraph({ text: '有文本层直接返回（毫秒级），无文本层才触发 OCR（分钟级）' })] }),
                            new TableCell({ children: [new Paragraph({ text: '正常 PDF 免 OCR 开销' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '本地 JSON 文件存储' })] }),
                            new TableCell({ children: [new Paragraph({ text: '零数据库成本，备份只需复制 data 目录' })] }),
                            new TableCell({ children: [new Paragraph({ text: '免数据库服务器费用' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '无构建工具栈' })] }),
                            new TableCell({ children: [new Paragraph({ text: '纯 HTML/CSS/JS，无 webpack/vite，一个 node server.js 即可运行' })] }),
                            new TableCell({ children: [new Paragraph({ text: '部署成本极低' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '异步任务 + 轮询进度' })] }),
                            new TableCell({ children: [new Paragraph({ text: 'PDF 处理不阻塞主请求，前端 600ms 轮询进度' })] }),
                            new TableCell({ children: [new Paragraph({ text: '避免请求超时和重试' })] })
                        ]
                    })
                ]
            }),
            new Paragraph({ text: '', spacing: { after: 200 } }),

            // ===== 第三部分：技术实现亮点 =====
            new Paragraph({
                text: '三、技术实现亮点',
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 300, after: 200 }
            }),
            new Paragraph({
                text: '扫描版 PDF 自动 OCR：使用 pdf-parse 提取文本层 + pdfjs-dist 渲染页面 + tesseract.js OCR 识别的智能双路径。文本层 ≥ 80 字直接返回快速路径，否则触发 OCR（最大 20 页可配置）。使用 @napi-rs/canvas 替代 node-canvas，零系统依赖，跨平台兼容更好。',
                spacing: { after: 100 }
            }),
            new Paragraph({
                text: '异步 PDF 处理 + 前端轮询：上传接口立即返回 202 Accepted，前端以 600ms 间隔轮询处理进度。进度状态通过内存 Map 维护，覆盖 parse → ocr_load → ocr_engine → ocr → ocr_done 的完整生命周期。',
                spacing: { after: 100 }
            }),
            new Paragraph({
                text: '学情分析引擎：事件采集 + 统计引擎 + 可视化图表 + Excel 导出全链路。热情指数综合活跃天数(35%)、消息量(30%)、连续学习天数(20%)、趋势提升(15%) 四维度加权计算，自动分为优秀/良好/一般/需关注四级。学习会话短于 10 秒不记录防误触，页面关闭时通过 beforeunload/visibilitychange 触发学习会话结束。',
                spacing: { after: 100 }
            }),
            new Paragraph({
                text: "安全防护：文件名清洗（仅保留字母数字中文）、路径穿越防护（path.relative + startsWith('..') 检测）、文件类型白名单 + MIME 验证、50MB 上传限制。前端所有用户输入展示均通过 escapeHtml 转义（DOM textContent 赋值方式）。",
                spacing: { after: 200 }
            }),

            // ===== 第四部分：开发中遇到的问题 =====
            new Paragraph({
                text: '四、开发中遇到的问题与解决方案',
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 300, after: 200 }
            }),
            new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ width: { size: 25, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '问题', bold: true, alignment: AlignmentType.CENTER })] }),
                            new TableCell({ width: { size: 25, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '根因', bold: true, alignment: AlignmentType.CENTER })] }),
                            new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '解决方案', bold: true, alignment: AlignmentType.CENTER })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '欢迎语始终显示默认语（反复 4 次未解决）' })] }),
                            new TableCell({ children: [new Paragraph({ text: 'API_BASE 拼接错误导致数据加载失败' })] }),
                            new TableCell({ children: [new Paragraph({ text: '恢复 API_BASE = "/api"，使用 container.innerHTML = "" 清空后添加欢迎语' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '侧边栏高亮不匹配' })] }),
                            new TableCell({ children: [new Paragraph({ text: 'renderSidebar() 在 currentAgentId 赋值之前调用' })] }),
                            new TableCell({ children: [new Paragraph({ text: '调整 JS 执行顺序' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '语音朗读"停止"按钮不生效' })] }),
                            new TableCell({ children: [new Paragraph({ text: 'TTS 分段朗读时 cancel 只停止当前段，下一个 onend 仍继续触发' })] }),
                            new TableCell({ children: [new Paragraph({ text: 'cancel 前清零状态标志位，speakPart 内加守卫检测' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '中英混排只朗读英文' })] }),
                            new TableCell({ children: [new Paragraph({ text: '整段文本用单一语言参数' })] }),
                            new TableCell({ children: [new Paragraph({ text: '新增 splitTextByLanguage 字符级分段 + 逐段匹配语音' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '英文整句逐词蹦读' })] }),
                            new TableCell({ children: [new Paragraph({ text: '未识别到中文标点就切段' })] }),
                            new TableCell({ children: [new Paragraph({ text: '改进为连续同语言字符合并算法' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '知识库上传 Word/PDF 失败' })] }),
                            new TableCell({ children: [new Paragraph({ text: 'pdf-parse 版本兼容性问题' })] }),
                            new TableCell({ children: [new Paragraph({ text: '降级到 1.1.1，前端直接上传原始文件' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '文件名乱码 / 中文编码问题' })] }),
                            new TableCell({ children: [new Paragraph({ text: 'HTTP 传输中编码错乱' })] }),
                            new TableCell({ children: [new Paragraph({ text: 'encodeURIComponent / decodeURIComponent 编码传递' })] })
                        ]
                    })
                ]
            }),
            new Paragraph({ text: '', spacing: { after: 200 } }),

            // ===== 第五部分：未来改进思路 =====
            new Paragraph({
                text: '五、未来改进思路',
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 300, after: 200 }
            }),

            // 短期
            new Paragraph({
                text: '5.1 短期优化（1-2 周可完成）',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),
            new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ width: { size: 30, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '改进项', bold: true, alignment: AlignmentType.CENTER })] }),
                            new TableCell({ width: { size: 70, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '思路', bold: true, alignment: AlignmentType.CENTER })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '密码加密存储' })] }),
                            new TableCell({ children: [new Paragraph({ text: '当前明文存储密码，应用 bcrypt 哈希存储' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '用户管理后台' })] }),
                            new TableCell({ children: [new Paragraph({ text: '教师可查看/管理注册学生列表，重置密码、禁用账号' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '历史对话持久化' })] }),
                            new TableCell({ children: [new Paragraph({ text: '当前对话刷新即丢失，应保存到文件/数据库，支持多轮连续对话' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '智能体模板市场' })] }),
                            new TableCell({ children: [new Paragraph({ text: '将优质智能体配置导出为模板，其他教师一键导入' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '知识库向量化检索' })] }),
                            new TableCell({ children: [new Paragraph({ text: '当前知识库全文注入 prompt（8000 字截断），改用 embedding + 向量检索，支持更大规模知识库' })] })
                        ]
                    })
                ]
            }),
            new Paragraph({ text: '', spacing: { after: 120 } }),

            // 中期
            new Paragraph({
                text: '5.2 中期规划（1-3 个月）',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),
            new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ width: { size: 30, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '改进项', bold: true, alignment: AlignmentType.CENTER })] }),
                            new TableCell({ width: { size: 70, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '思路', bold: true, alignment: AlignmentType.CENTER })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '多轮对话记忆' })] }),
                            new TableCell({ children: [new Paragraph({ text: '实现滑动窗口上下文管理（保留最近 N 轮），解决"模型记不住刚才说了什么"' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '流式输出（SSE）' })] }),
                            new TableCell({ children: [new Paragraph({ text: '当前等待完整回复后才展示，改用 Server-Sent Events 逐字输出，体验大幅提升' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '客观题自动批改' })] }),
                            new TableCell({ children: [new Paragraph({ text: '对选择题/填空题实现规则引擎 + AI 双路径批改，教师只需上传答案模板' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '学习路径推荐' })] }),
                            new TableCell({ children: [new Paragraph({ text: '基于学情数据（热情指数、历史对话主题），自动推荐下一个适合的智能体' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '导出学习报告' })] }),
                            new TableCell({ children: [new Paragraph({ text: '学生/家长可见的 PDF 学习周报，包含对话摘要、进步趋势、薄弱环节' })] })
                        ]
                    })
                ]
            }),
            new Paragraph({ text: '', spacing: { after: 120 } }),

            // 长期
            new Paragraph({
                text: '5.3 长期愿景（3-6 个月）',
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 120 }
            }),
            new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ width: { size: 30, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '改进项', bold: true, alignment: AlignmentType.CENTER })] }),
                            new TableCell({ width: { size: 70, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '思路', bold: true, alignment: AlignmentType.CENTER })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '数据库升级' })] }),
                            new TableCell({ children: [new Paragraph({ text: '从 JSON 文件迁移到 SQLite / PostgreSQL，支持更高并发和复杂查询' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: 'WebSocket 实时协作' })] }),
                            new TableCell({ children: [new Paragraph({ text: '教师可实时"旁听"学生对话，必要时介入指导（类似客服系统的监听模式）' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '多模态输入' })] }),
                            new TableCell({ children: [new Paragraph({ text: '学生可拍照上传题目图片，模型基于 OCR + 视觉理解作答' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '智能体编排（Agent Orchestration）' })] }),
                            new TableCell({ children: [new Paragraph({ text: '多个智能体串联：如"作业批改" → "错题分析" → "知识点讲解" → "同类题推荐"全自动流水线' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '离线 PWA 支持' })] }),
                            new TableCell({ children: [new Paragraph({ text: '核心对话功能离线可用，适合网络不稳定地区的学生' })] })
                        ]
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph({ text: '联邦学习 / 隐私保护' })] }),
                            new TableCell({ children: [new Paragraph({ text: '学生对话数据不出本地，仅上传模型梯度更新，满足教育数据合规要求' })] })
                        ]
                    })
                ]
            }),
            new Paragraph({ text: '', spacing: { after: 200 } }),

            // ===== 第六部分：总结评分 =====
            new Paragraph({
                text: '六、总结评分',
                heading: HeadingLevel.HEADING_1,
                spacing: { before: 300, after: 200 }
            }),
            new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ width: { size: 25, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '维度', bold: true, alignment: AlignmentType.CENTER })] }),
                            new TableCell({ width: { size: 40, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '当前状态', bold: true, alignment: AlignmentType.CENTER })] }),
                            new TableCell({ width: { size: 35, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: '评分', bold: true, alignment: AlignmentType.CENTER })] })
                        ]
                    }),
                    new TableRow({ children: [new TableCell({ children: [new Paragraph({ text: '技术架构' })] }), new TableCell({ children: [new Paragraph({ text: '轻量务实，适合教学场景' })] }), new TableCell({ children: [new Paragraph({ text: '⭐⭐⭐⭐' })] })] }),
                    new TableRow({ children: [new TableCell({ children: [new Paragraph({ text: '交互创新' })] }), new TableCell({ children: [new Paragraph({ text: '多模型协同 + 语音闭环 + 提示词工程' })] }), new TableCell({ children: [new Paragraph({ text: '⭐⭐⭐⭐⭐' })] })] }),
                    new TableRow({ children: [new TableCell({ children: [new Paragraph({ text: '成本控制' })] }), new TableCell({ children: [new Paragraph({ text: '零数据库、零构建、纯 JS' })] }), new TableCell({ children: [new Paragraph({ text: '⭐⭐⭐⭐⭐' })] })] }),
                    new TableRow({ children: [new TableCell({ children: [new Paragraph({ text: '安全性' })] }), new TableCell({ children: [new Paragraph({ text: '基础防护（XSS/路径穿越），需加强' })] }), new TableCell({ children: [new Paragraph({ text: '⭐⭐⭐' })] })] }),
                    new TableRow({ children: [new TableCell({ children: [new Paragraph({ text: '可扩展性' })] }), new TableCell({ children: [new Paragraph({ text: 'JSON 存储有瓶颈，已预留升级空间' })] }), new TableCell({ children: [new Paragraph({ text: '⭐⭐⭐' })] })] }),
                    new TableRow({ children: [new TableCell({ children: [new Paragraph({ text: '教学效果' })] }), new TableCell({ children: [new Paragraph({ text: '覆盖问答、批改、角色扮演三大场景' })] }), new TableCell({ children: [new Paragraph({ text: '⭐⭐⭐⭐' })] })] })
                ]
            }),
            new Paragraph({ text: '', spacing: { after: 120 } }),
            new Paragraph({
                text: '项目的最大价值在于将复杂的 AI 能力降维为教师可理解、可操作的简单表单，同时通过四层提示词工程和回复清洗管线，解决了国产模型在实际教学场景中"能用但不好用"的问题。',
                spacing: { after: 200 }
            }),

            // 落款
            new Paragraph({ text: '', spacing: { after: 300 } }),
            new Paragraph({
                text: '智教未来 (EduAgent Platform) — v1.4.0',
                alignment: AlignmentType.CENTER,
                spacing: { after: 80 }
            }),
            new Paragraph({
                text: '文档生成日期：2026年5月16日',
                alignment: AlignmentType.CENTER
            })
        ]
    }]
});

const outPath = path.join(__dirname, '..', 'docs', 'innovation-analysis.docx');
Packer.toBuffer(doc).then(buffer => {
    fs.writeFileSync(outPath, buffer);
    console.log('Word 文档已生成：' + outPath);
}).catch(err => {
    console.error('生成失败：', err);
});