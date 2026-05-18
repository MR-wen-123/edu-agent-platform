var API_BASE = '/api';

function getCookie(name) {
    var value = '; ' + document.cookie;
    var parts = value.split('; ' + name + '=');
    if (parts.length === 2) {
        try {
            return JSON.parse(decodeURIComponent(parts.pop().split(';').shift()));
        } catch (e) {
            return null;
        }
    }
    return null;
}

function getUser() {
    return getCookie('user');
}

function getToken() {
    var user = getUser();
    return user && user.token ? user.token : '';
}

function showToast(message, type) {
    var container = document.getElementById('toastContainer');
    if (!container) return;
    var toast = document.createElement('div');
    toast.className = 'toast ' + (type || 'info');
    toast.textContent = message;
    toast.style.cssText =
        'background:#fff;padding:12px 18px;border-radius:10px;margin-bottom:8px;box-shadow:0 4px 12px rgba(0,0,0,.12);font-size:0.9rem;' +
        (type === 'error' ? 'border-left:4px solid #ef4444;' : 'border-left:4px solid #1e6f5c;');
    container.appendChild(toast);
    setTimeout(function () { toast.remove(); }, 3200);
}

function escapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
}

function deltaClass(n) {
    if (n > 0) return 'up';
    if (n < 0) return 'down';
    return 'flat';
}

function formatDelta(n, unit) {
    unit = unit || '';
    if (n > 0) return '+' + n + unit + '（较上周）';
    if (n < 0) return n + unit + '（较上周）';
    return '与上周持平';
}

function renderReport(report) {
    var main = document.getElementById('reportMain');
    var periodEl = document.getElementById('reportPeriod');
    if (periodEl) {
        periodEl.textContent = report.periodLabel + ' · ' + report.student.username;
    }

    var maxMsg = 1;
    if (report.dailyTrend && report.dailyTrend.messages) {
        report.dailyTrend.messages.forEach(function (m) {
            if (m > maxMsg) maxMsg = m;
        });
    }

    var chartHtml = '';
    if (report.dailyTrend && report.dailyTrend.labels && report.dailyTrend.labels.length) {
        chartHtml = '<div class="chart-bars">';
        report.dailyTrend.labels.forEach(function (lb, i) {
            var val = report.dailyTrend.messages[i] || 0;
            var h = Math.round((val / maxMsg) * 88) + 4;
            chartHtml +=
                '<div class="chart-bar-wrap">' +
                '<div class="chart-bar" style="height:' + h + 'px" title="' + val + ' 条"></div>' +
                '<span class="chart-bar-label">' + escapeHtml(lb) + '</span></div>';
        });
        chartHtml += '</div>';
    }

    var summariesHtml = '';
    if (!report.conversationSummaries.length) {
        summariesHtml = '<p class="empty-hint">本周暂无保存的对话记录，与智能体聊天后将自动生成摘要。</p>';
    } else {
        summariesHtml = '<ul class="summary-list">';
        report.conversationSummaries.forEach(function (s) {
            summariesHtml +=
                '<li class="summary-item">' +
                '<h3>' + escapeHtml(s.agentName) + '</h3>' +
                '<p class="summary-meta">' + escapeHtml(s.messageCount + ' 条消息 · ' + (s.updatedAt || '').slice(0, 16).replace('T', ' ')) + '</p>' +
                '<p class="summary-text"><strong>讨论要点：</strong>' + escapeHtml(s.summaryLine) + '</p>';
            if (s.lastReply) {
                var aiBadge = window.AiGenerated ? AiGenerated.badgeHtml('text') : '<span class="ai-gen-badge">AI生成</span>';
                summariesHtml +=
                    '<p class="summary-text summary-text--ai">' +
                    aiBadge +
                    '<strong>最近回复：</strong>' +
                    escapeHtml(s.lastReply) +
                    '</p>';
            }
            summariesHtml += '</li>';
        });
        summariesHtml += '</ul>';
    }

    var weakHtml = '<ul class="weak-list">';
    report.weakAreas.forEach(function (w) {
        weakHtml +=
            '<li class="weak-item ' + escapeHtml(w.level || 'low') + '">' +
            '<strong>' + escapeHtml(w.title) + '</strong>' +
            '<span>' + escapeHtml(w.detail) + '</span></li>';
    });
    weakHtml += '</ul>';

    var t = report.trend;
    var o = report.overview;

    main.innerHTML =
        '<div class="report-grid">' +
        '<div class="stat-card"><div class="value">' + escapeHtml(o.situation) + '</div><div class="label">综合评级</div></div>' +
        '<div class="stat-card"><div class="value">' + o.enthusiasm + '</div><div class="label">热情指数</div></div>' +
        '<div class="stat-card"><div class="value">' + o.studyMinutes + '</div><div class="label">学习时长(分)</div></div>' +
        '<div class="stat-card"><div class="value">' + o.totalMessages + '</div><div class="label">对话条数</div></div>' +
        '<div class="stat-card"><div class="value">' + o.activeDays + '</div><div class="label">活跃天数</div></div>' +
        '<div class="stat-card"><div class="value">' + o.streakDays + '</div><div class="label">连续学习</div></div>' +
        '</div>' +

        '<section class="report-section">' +
        '<h2>进步趋势</h2>' +
        '<div class="trend-row">' +
        '<div class="trend-item"><div class="t-label">对话次数</div><div class="t-value">' + t.thisWeek.messages + '</div>' +
        '<div class="t-delta ' + deltaClass(t.messagesDelta) + '">' + formatDelta(t.messagesDelta, ' 次') + '</div></div>' +
        '<div class="trend-item"><div class="t-label">学习时长</div><div class="t-value">' + t.thisWeek.minutes + ' 分钟</div>' +
        '<div class="t-delta ' + deltaClass(t.minutesDelta) + '">' + formatDelta(t.minutesDelta, ' 分钟') + '</div></div>' +
        '<div class="trend-item"><div class="t-label">活跃天数</div><div class="t-value">' + t.thisWeek.activeDays + ' 天</div>' +
        '<div class="t-delta ' + deltaClass(t.activeDaysDelta) + '">' + formatDelta(t.activeDaysDelta, ' 天') + '</div></div>' +
        '</div>' + chartHtml +
        '</section>' +

        '<section class="report-section"><h2>对话摘要</h2>' + summariesHtml + '</section>' +
        '<section class="report-section"><h2>薄弱环节与建议</h2>' + weakHtml + '</section>';
}

async function loadReport() {
    var user = getUser();
    if (!user || user.role !== 'student') {
        window.location.href = 'login.html';
        return;
    }

    var days = parseInt(document.getElementById('reportDays').value, 10) || 7;
    var loading = document.getElementById('reportLoading');
    var main = document.getElementById('reportMain');
    loading.style.display = 'block';
    main.innerHTML = '';
    main.appendChild(loading);

    try {
        var token = getToken();
        var res = await fetch(API_BASE + '/analytics/my-weekly-report?days=' + days, {
            headers: token ? { Authorization: token } : {}
        });
        if (res.status === 401) {
            window.location.href = 'login.html';
            return;
        }
        var data = await res.json();
        if (!res.ok) throw new Error(data.error || '加载失败');
        loading.style.display = 'none';
        renderReport(data);
    } catch (err) {
        loading.style.display = 'none';
        main.innerHTML = '<p class="empty-hint">加载失败：' + escapeHtml(err.message) + '</p>';
        showToast(err.message, 'error');
    }
}

async function exportPdf() {
    var btn = document.getElementById('exportPdfBtn');
    var days = parseInt(document.getElementById('reportDays').value, 10) || 7;
    var token = getToken();
    btn.disabled = true;
    btn.textContent = '正在生成 PDF…';

    try {
        var res = await fetch(API_BASE + '/analytics/my-weekly-report.pdf?days=' + days, {
            headers: token ? { Authorization: token } : {}
        });
        if (res.status === 401) {
            window.location.href = 'login.html';
            return;
        }
        if (!res.ok) {
            var err = await res.json().catch(function () { return {}; });
            throw new Error(err.error || '导出失败');
        }
        var blob = await res.blob();
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = '学习周报.pdf';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast('PDF 学习报告已下载', 'success');
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = '导出 PDF 学习报告';
    }
}

document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('reportDays').addEventListener('change', loadReport);
    document.getElementById('exportPdfBtn').addEventListener('click', exportPdf);
    loadReport();
});
