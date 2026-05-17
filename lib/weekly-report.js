/**
 * 学生学习周报数据：对话摘要、进步趋势、薄弱环节
 */

function truncate(text, max) {
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    return s.length <= max ? s : s.slice(0, max) + '…';
}

function filterEventsInRange(events, startDate, endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    return events.filter((e) => {
        const t = new Date(e.at);
        return t >= start && t <= end;
    });
}

function weekRange(days) {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (Math.max(1, days) - 1));
    const prevEnd = new Date(start);
    prevEnd.setDate(prevEnd.getDate() - 1);
    prevEnd.setHours(23, 59, 59, 999);
    const prevStart = new Date(prevEnd);
    prevStart.setHours(0, 0, 0, 0);
    prevStart.setDate(prevStart.getDate() - (Math.max(1, days) - 1));
    return { start, end, prevStart, prevEnd };
}

function statsFromEvents(events) {
    const chatEvents = events.filter((e) => e.type === 'chat_exchange');
    const activeDates = new Set(chatEvents.map((e) => (e.at || '').slice(0, 10)));
    let minutes = 0;
    events.forEach((e) => {
        if (e.type === 'session_end' && e.durationSec) minutes += Math.round(e.durationSec / 60);
        if (e.type === 'chat_exchange') minutes += 2;
    });
    const messages = chatEvents.reduce((s, e) => s + (e.messageCount || 1), 0);
    return {
        messages,
        minutes,
        activeDays: activeDates.size,
        chatTurns: chatEvents.length
    };
}

function buildConversationSummaries(sessions, agents, sinceIso) {
    const since = new Date(sinceIso).getTime();
    const list = [];

    sessions.forEach((session) => {
        if (!session || !session.updatedAt) return;
        if (new Date(session.updatedAt).getTime() < since) return;
        const msgs = Array.isArray(session.messages) ? session.messages : [];
        if (!msgs.length) return;

        const agent = agents.find((a) => a.id === session.agentId);
        const userMsgs = msgs.filter((m) => m.role === 'user').map((m) => m.content);
        const assistantMsgs = msgs.filter((m) => m.role === 'assistant').map((m) => m.content);
        const firstQ = userMsgs[0] || '';
        const lastA = assistantMsgs.length ? assistantMsgs[assistantMsgs.length - 1] : '';

        let summaryLine = truncate(firstQ, 100);
        if (/题目图片|上传了题目|\[学生上传/.test(summaryLine)) {
            summaryLine = '围绕题目图片进行答疑与讲解';
        }

        list.push({
            agentId: session.agentId,
            agentName: agent?.name || session.agentId || '智能体',
            sceneCat: agent?.sceneCat || '',
            messageCount: msgs.length,
            userTurns: userMsgs.length,
            updatedAt: session.updatedAt,
            summaryLine,
            lastReply: truncate(lastA, 120),
            highlights: userMsgs.slice(0, 3).map((t) => truncate(t, 50))
        });
    });

    return list.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

function detectWeakAreas(profile, trend, summaries, days) {
    const areas = [];

    if (profile.activeDays < Math.ceil(days * 0.3)) {
        areas.push({
            title: '学习连续性不足',
            detail: `本周仅 ${profile.activeDays}/${days} 天有学习记录，建议固定每日学习时段。`,
            level: 'high'
        });
    }

    if (trend.messagesDelta < 0) {
        areas.push({
            title: '对话量下降',
            detail: `本周对话 ${trend.thisWeek.messages} 次，较上周减少 ${Math.abs(trend.messagesDelta)} 次。`,
            level: 'medium'
        });
    }

    if (profile.totalMessages === 0) {
        areas.push({
            title: '尚未开展 AI 对话练习',
            detail: '本周暂无与智能体的有效对话，可从学科助教或口语陪练开始尝试。',
            level: 'high'
        });
    }

    if (profile.agentUsage && profile.agentUsage.length > 1) {
        const total = profile.agentUsage.reduce((s, a) => s + a.count, 0);
        const low = profile.agentUsage.filter((a) => a.count / total < 0.1 && total >= 5);
        low.slice(0, 2).forEach((a) => {
            areas.push({
                title: `「${a.name}」使用偏少`,
                detail: `仅占本周对话约 ${Math.round((a.count / total) * 100)}%，可针对该场景补充练习。`,
                level: 'low'
            });
        });
    }

    const englishAgent = summaries.find((s) => /英语|口语|English/i.test(s.agentName + s.sceneCat));
    if (englishAgent && profile.voiceRate < 15 && profile.totalMessages >= 3) {
        areas.push({
            title: '口语输入占比偏低',
            detail: `语音消息约占 ${profile.voiceRate}%，英语口语建议多使用语音输入练习发音。`,
            level: 'medium'
        });
    }

    if (profile.situation === '需关注' || profile.situation === '一般') {
        areas.push({
            title: '综合学情待提升',
            detail: `当前评级「${profile.situation}」，建议结合下方对话摘要制定本周复习计划。`,
            level: profile.situation === '需关注' ? 'high' : 'low'
        });
    }

    if (!areas.length) {
        areas.push({
            title: '整体表现良好',
            detail: '本周学习节奏稳定，请保持现有习惯并尝试拓展不同智能体场景。',
            level: 'good'
        });
    }

    return areas.slice(0, 6);
}

function createWeeklyReport(deps) {
    const { learningAnalytics, chatSessions } = deps;

    function buildStudentWeeklyReport(userId, users, agents, options) {
        const days = Math.max(1, Math.min(parseInt(options?.days, 10) || 7, 30));
        const user = users.find((u) => u.id === userId && u.role === 'student');
        if (!user) return null;

        const range = weekRange(days);
        const profile = learningAnalytics.getStudentDetail(userId, users, agents, days);
        if (!profile) return null;

        const storeEvents = Array.isArray(options?.events) ? options.events : [];
        const userEvents = storeEvents.filter((e) => e.userId === userId);
        const thisEvents = filterEventsInRange(userEvents, range.start, range.end);
        const prevEvents = filterEventsInRange(userEvents, range.prevStart, range.prevEnd);
        const thisStats = statsFromEvents(thisEvents);
        const prevStats = statsFromEvents(prevEvents);

        const sessions = chatSessions.listSessionsForUser(userId);
        const summaries = buildConversationSummaries(sessions, agents, range.start.toISOString());

        const trend = {
            periodDays: days,
            thisWeek: thisStats,
            prevWeek: prevStats,
            messagesDelta: thisStats.messages - prevStats.messages,
            minutesDelta: thisStats.minutes - prevStats.minutes,
            activeDaysDelta: thisStats.activeDays - prevStats.activeDays
        };

        const weakAreas = detectWeakAreas(profile, trend, summaries, days);

        const formatDate = (d) =>
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

        return {
            generatedAt: new Date().toISOString(),
            periodLabel: `${formatDate(range.start)} 至 ${formatDate(range.end)}`,
            days,
            student: {
                userId: user.id,
                username: user.username,
                email: user.email || ''
            },
            overview: {
                situation: profile.situation,
                enthusiasm: profile.enthusiasm,
                studyMinutes: profile.studyMinutes,
                studyHours: profile.studyHours,
                totalMessages: profile.totalMessages,
                activeDays: profile.activeDays,
                streakDays: profile.streakDays,
                voiceRate: profile.voiceRate
            },
            dailyTrend: profile.dailyTrend,
            agentUsage: profile.agentUsage,
            trend,
            conversationSummaries: summaries,
            weakAreas,
            suggestions: weakAreas.map((w) => w.detail)
        };
    }

    return { buildStudentWeeklyReport };
}

module.exports = { createWeeklyReport, truncate };
