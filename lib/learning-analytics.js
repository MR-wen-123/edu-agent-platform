/**
 * 学生学习行为记录与学情统计
 */

const fs = require('fs');
const path = require('path');

function createLearningAnalytics(deps) {
    const { readJSON, writeJSON, dataDir } = deps;
    const eventsFile = path.join(dataDir, 'learning-events.json');

    function loadStore() {
        try {
            if (!fs.existsSync(eventsFile)) {
                return { events: [] };
            }
            return readJSON(eventsFile, { events: [] });
        } catch (err) {
            console.error('读取学习记录失败:', err.message);
            return { events: [] };
        }
    }

    function saveStore(store) {
        writeJSON(eventsFile, store);
    }

    function appendEvent(event) {
        const store = loadStore();
        store.events.push(event);
        if (store.events.length > 20000) {
            store.events = store.events.slice(-15000);
        }
        saveStore(store);
    }

    function logLogin(user) {
        if (!user || user.role !== 'student') return;
        appendEvent({
            id: `${Date.now()}-${user.id}-login`,
            type: 'login',
            userId: user.id,
            username: user.username,
            at: new Date().toISOString()
        });
    }

    function logChatExchange(user, agent, payload) {
        if (!user || user.role !== 'student') return;
        const at = new Date().toISOString();
        appendEvent({
            id: `${Date.now()}-${user.id}-chat`,
            type: 'chat_exchange',
            userId: user.id,
            username: user.username,
            agentId: agent?.id || '',
            agentName: agent?.name || '未知智能体',
            userMsgLen: payload.userMsgLen || 0,
            replyLen: payload.replyLen || 0,
            messageCount: payload.messageCount || 1,
            isVoice: !!payload.isVoice,
            at
        });
    }

    function logSession(user, payload) {
        if (!user || user.role !== 'student') return;
        const durationSec = Math.max(0, Math.min(parseInt(payload.durationSec, 10) || 0, 7200));
        if (payload.action === 'end' && durationSec < 10) return;
        appendEvent({
            id: `${Date.now()}-${user.id}-session`,
            type: payload.action === 'start' ? 'session_start' : 'session_end',
            userId: user.id,
            username: user.username,
            agentId: payload.agentId || '',
            agentName: payload.agentName || '',
            durationSec: payload.action === 'end' ? durationSec : 0,
            at: new Date().toISOString()
        });
    }

    function dateKey(iso) {
        return (iso || '').slice(0, 10);
    }

    function filterEventsByDays(events, days) {
        const d = Math.max(1, parseInt(days, 10) || 30);
        const since = new Date();
        since.setHours(0, 0, 0, 0);
        since.setDate(since.getDate() - (d - 1));
        return events.filter((e) => new Date(e.at) >= since);
    }

    function buildDailySeries(events, days) {
        const d = Math.max(1, parseInt(days, 10) || 14);
        const labels = [];
        const messages = [];
        const minutes = [];
        const map = {};

        const orderedKeys = [];
        for (let i = d - 1; i >= 0; i--) {
            const dt = new Date();
            dt.setHours(0, 0, 0, 0);
            dt.setDate(dt.getDate() - i);
            const key = dateKey(dt.toISOString());
            orderedKeys.push(key);
            labels.push(key.slice(5));
            map[key] = { messages: 0, minutes: 0 };
        }

        events.forEach((e) => {
            const key = dateKey(e.at);
            if (!map[key]) return;
            if (e.type === 'chat_exchange') {
                map[key].messages += e.messageCount || 1;
                map[key].minutes += 2;
            }
            if (e.type === 'session_end' && e.durationSec) {
                map[key].minutes += Math.round(e.durationSec / 60);
            }
        });

        orderedKeys.forEach((key) => {
            messages.push(map[key].messages);
            minutes.push(map[key].minutes);
        });

        return { labels, messages, minutes };
    }

    function calcStreak(activeDateSet) {
        let streak = 0;
        const cursor = new Date();
        cursor.setHours(0, 0, 0, 0);
        while (true) {
            const key = dateKey(cursor.toISOString());
            if (!activeDateSet.has(key)) break;
            streak++;
            cursor.setDate(cursor.getDate() - 1);
        }
        return streak;
    }

    function calcEnthusiasm(events, days) {
        const recent = filterEventsByDays(events, days);
        const chatEvents = recent.filter((e) => e.type === 'chat_exchange');
        const activeDates = new Set(chatEvents.map((e) => dateKey(e.at)));
        const activeDays = activeDates.size;
        const streak = calcStreak(activeDates);
        const msgTotal = chatEvents.reduce((s, e) => s + (e.messageCount || 1), 0);

        const half = Math.ceil(days / 2);
        const recentHalf = filterEventsByDays(events, half);
        const olderHalf = filterEventsByDays(events, days).filter(
            (e) => !filterEventsByDays(events, half).includes(e)
        );
        const recentMsg = recentHalf.filter((e) => e.type === 'chat_exchange').length;
        const olderMsg = olderHalf.filter((e) => e.type === 'chat_exchange').length;
        const trendBoost = recentMsg >= olderMsg ? 1 : 0.6;

        const dayScore = Math.min(activeDays / Math.min(days, 14), 1) * 35;
        const msgScore = Math.min(msgTotal / 30, 1) * 30;
        const streakScore = Math.min(streak / 7, 1) * 20;
        const trendScore = trendBoost * 15;
        return Math.round(Math.min(100, dayScore + msgScore + streakScore + trendScore));
    }

    function calcStudyMinutes(events, days) {
        const recent = filterEventsByDays(events, days);
        let minutes = 0;
        recent.forEach((e) => {
            if (e.type === 'session_end' && e.durationSec) {
                minutes += Math.round(e.durationSec / 60);
            }
            if (e.type === 'chat_exchange') {
                minutes += 2;
            }
        });
        return minutes;
    }

    function situationLabel(score, activeDays, days) {
        const ratio = activeDays / Math.max(days, 1);
        if (score >= 75 && ratio >= 0.35) return '优秀';
        if (score >= 50 && ratio >= 0.2) return '良好';
        if (score >= 30 || ratio >= 0.1) return '一般';
        return '需关注';
    }

    function computeStudentProfile(user, allEvents, agents, days) {
        const events = allEvents.filter((e) => e.userId === user.id);
        const recent = filterEventsByDays(events, days);
        const chatEvents = recent.filter((e) => e.type === 'chat_exchange');
        const activeDates = new Set(chatEvents.map((e) => dateKey(e.at)));
        const enthusiasm = calcEnthusiasm(events, days);
        const studyMinutes = calcStudyMinutes(events, days);
        const totalMessages = chatEvents.reduce((s, e) => s + (e.messageCount || 1), 0);
        const voiceCount = chatEvents.filter((e) => e.isVoice).length;
        const lastEvent = events.length ? events[events.length - 1] : null;

        const agentMap = {};
        chatEvents.forEach((e) => {
            const id = e.agentId || 'unknown';
            if (!agentMap[id]) {
                agentMap[id] = {
                    agentId: id,
                    name: e.agentName || (agents.find((a) => a.id === id) || {}).name || '未知',
                    count: 0
                };
            }
            agentMap[id].count += e.messageCount || 1;
        });
        const agentUsage = Object.values(agentMap).sort((a, b) => b.count - a.count);

        return {
            userId: user.id,
            username: user.username,
            email: user.email || '',
            createdAt: user.createdAt,
            days,
            totalMessages,
            studyMinutes,
            studyHours: (studyMinutes / 60).toFixed(1),
            enthusiasm,
            situation: situationLabel(enthusiasm, activeDates.size, days),
            activeDays: activeDates.size,
            streakDays: calcStreak(activeDates),
            voiceRate: totalMessages ? Math.round((voiceCount / totalMessages) * 100) : 0,
            lastActiveAt: lastEvent ? lastEvent.at : null,
            dailyTrend: buildDailySeries(events, Math.min(days, 14)),
            agentUsage
        };
    }

    function getStudentUsers(users) {
        return users.filter((u) => u.role === 'student');
    }

    function matchSearch(user, q) {
        if (!q) return true;
        const kw = q.toLowerCase();
        return (
            (user.username || '').toLowerCase().includes(kw) ||
            (user.email || '').toLowerCase().includes(kw) ||
            String(user.id).includes(kw)
        );
    }

    function getOverview(users, agents, options) {
        const days = options.days || 14;
        const q = (options.q || '').trim();
        const store = loadStore();
        const students = getStudentUsers(users).filter((u) => matchSearch(u, q));
        const profiles = students.map((u) =>
            computeStudentProfile(u, store.events, agents, days)
        );

        const activeStudents = profiles.filter((p) => p.activeDays > 0).length;
        const avgEnthusiasm = profiles.length
            ? Math.round(profiles.reduce((s, p) => s + p.enthusiasm, 0) / profiles.length)
            : 0;
        const avgMinutes = profiles.length
            ? Math.round(profiles.reduce((s, p) => s + p.studyMinutes, 0) / profiles.length)
            : 0;
        const totalMessages = profiles.reduce((s, p) => s + p.totalMessages, 0);

        const classDaily = buildDailySeries(
            store.events.filter((e) => students.some((s) => s.id === e.userId)),
            Math.min(days, 14)
        );

        const enthusiasmBuckets = { 优秀: 0, 良好: 0, 一般: 0, 需关注: 0 };
        profiles.forEach((p) => {
            enthusiasmBuckets[p.situation] = (enthusiasmBuckets[p.situation] || 0) + 1;
        });

        return {
            days,
            studentCount: profiles.length,
            activeStudents,
            avgEnthusiasm,
            avgStudyMinutes: avgMinutes,
            totalMessages,
            classDaily,
            enthusiasmBuckets,
            students: profiles.sort((a, b) => b.enthusiasm - a.enthusiasm)
        };
    }

    function getStudentDetail(userId, users, agents, days) {
        const user = users.find((u) => u.id === userId && u.role === 'student');
        if (!user) return null;
        const store = loadStore();
        return computeStudentProfile(user, store.events, agents, days || 30);
    }

    function getBatchStats(userIds, users, agents, days) {
        const store = loadStore();
        const selected = getStudentUsers(users).filter((u) => userIds.includes(u.id));
        if (!selected.length) {
            return { count: 0, avgEnthusiasm: 0, avgStudyMinutes: 0, totalMessages: 0, dailyTrend: buildDailySeries([], days) };
        }
        const events = store.events.filter((e) => userIds.includes(e.userId));
        const profiles = selected.map((u) => computeStudentProfile(u, store.events, agents, days));
        return {
            count: selected.length,
            avgEnthusiasm: Math.round(profiles.reduce((s, p) => s + p.enthusiasm, 0) / profiles.length),
            avgStudyMinutes: Math.round(profiles.reduce((s, p) => s + p.studyMinutes, 0) / profiles.length),
            totalMessages: profiles.reduce((s, p) => s + p.totalMessages, 0),
            dailyTrend: buildDailySeries(events, Math.min(days, 14)),
            students: profiles
        };
    }

    function purgeEventsForUser(userId) {
        const uid = String(userId);
        const store = loadStore();
        const before = store.events.length;
        store.events = store.events.filter((e) => String(e.userId) !== uid);
        saveStore(store);
        return before - store.events.length;
    }

    return {
        logLogin,
        logChatExchange,
        logSession,
        getOverview,
        getStudentDetail,
        getBatchStats,
        purgeEventsForUser
    };
}

module.exports = { createLearningAnalytics };
