var API_BASE = '/api';
var overviewData = null;
var allStudents = [];
var selectedIds = new Set();
var activeStudentId = null;
var currentView = 'overview';
var tableSortKey = 'enthusiasm';
var tableSortDir = 'desc';
var tablePage = 1;
var tablePageSize = 15;
var tableSortedStudents = [];
var charts = {};
var rowTooltipStudentId = null;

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
    return user ? user.token : null;
}

function showToast(message, type) {
    type = type || 'info';
    var container = document.getElementById('toastContainer');
    if (!container) return;
    var toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(function() { toast.classList.add('show'); }, 10);
    setTimeout(function() {
        toast.classList.remove('show');
        setTimeout(function() { toast.remove(); }, 300);
    }, 2800);
}

async function apiFetch(url, options) {
    options = options || {};
    var headers = { 'Content-Type': 'application/json' };
    var token = getToken();
    if (token) headers.Authorization = token;
    var res = await fetch(API_BASE + url, Object.assign({}, options, { headers: headers }));
    if (res.status === 401) {
        window.location.href = 'login.html';
        throw new Error('未登录');
    }
    var data = await res.json();
    if (!res.ok) throw new Error(data.error || '请求失败');
    return data;
}

function destroyChart(key) {
    if (charts[key]) {
        charts[key].destroy();
        charts[key] = null;
    }
}

function formatLastActive(iso) {
    if (!iso) return '暂无记录';
    try {
        var d = new Date(iso);
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0') + ' ' +
            String(d.getHours()).padStart(2, '0') + ':' +
            String(d.getMinutes()).padStart(2, '0');
    } catch (e) {
        return iso;
    }
}

function escapeHtml(str) {
    var d = document.createElement('div');
    d.textContent = str || '';
    return d.innerHTML;
}

function enthusiasmBarHtml(score) {
    var s = Math.max(0, Math.min(100, score || 0));
    return '<div class="enthusiasm-cell"><span>' + s + '</span>' +
        '<div class="enthusiasm-mini-bar"><div class="enthusiasm-mini-fill" style="width:' + s + '%"></div></div></div>';
}

function renderSummary(data) {
    var el = document.getElementById('summaryCards');
    var cards = [
        { label: '学生总数', value: data.studentCount, sub: '已注册', cls: 'accent-blue' },
        { label: '活跃学生', value: data.activeStudents, sub: '周期内有学习', cls: 'accent-green' },
        { label: '平均热情', value: data.avgEnthusiasm, sub: '0–100', cls: 'accent-amber' },
        { label: '人均时长', value: data.avgStudyMinutes + ' 分', sub: '近 ' + data.days + ' 天', cls: '' },
        { label: '总对话', value: data.totalMessages, sub: '全班合计', cls: '' }
    ];
    el.innerHTML = cards.map(function(c) {
        return '<div class="summary-card ' + c.cls + '"><div class="label">' + c.label +
            '</div><div class="value">' + c.value + '</div><div class="sub">' + c.sub + '</div></div>';
    }).join('');
}

function renderClassTrend(daily) {
    destroyChart('classTrend');
    var ctx = document.getElementById('classTrendChart');
    if (!ctx) return;
    charts.classTrend = new Chart(ctx, {
        type: 'line',
        data: {
            labels: daily.labels,
            datasets: [
                { label: '对话', data: daily.messages, borderColor: '#2563eb', backgroundColor: 'rgba(37,99,235,0.1)', fill: true, tension: 0.35, yAxisID: 'y' },
                { label: '时长(分)', data: daily.minutes, borderColor: '#16a34a', backgroundColor: 'rgba(22,163,74,0.08)', fill: true, tension: 0.35, yAxisID: 'y1' }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, position: 'left' },
                y1: { beginAtZero: true, position: 'right', grid: { drawOnChartArea: false } }
            }
        }
    });
}

function renderSituationChart(buckets) {
    destroyChart('situation');
    var ctx = document.getElementById('situationChart');
    if (!ctx) return;
    var labels = ['优秀', '良好', '一般', '需关注'];
    charts.situation = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{ data: labels.map(function(l) { return buckets[l] || 0; }), backgroundColor: ['#22c55e', '#3b82f6', '#f59e0b', '#ef4444'], borderWidth: 0 }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { left: 4, right: 4, bottom: 0 } },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { boxWidth: 10, padding: 6, font: { size: 11 } }
                }
            }
        }
    });
}

function getSearchQuery() {
    var el = document.getElementById('studentSearch');
    return el ? el.value.trim().toLowerCase() : '';
}

function filterStudentsList(students) {
    var q = getSearchQuery();
    if (!q) return students.slice();
    return students.filter(function(s) {
        var name = (s.username || '').toLowerCase();
        var email = (s.email || '').toLowerCase();
        var id = String(s.userId != null ? s.userId : '');
        return name.indexOf(q) !== -1 || email.indexOf(q) !== -1 || id.indexOf(q) !== -1;
    });
}

function getFilteredStudents() {
    var base = allStudents.length ? allStudents : (overviewData && overviewData.students) || [];
    return filterStudentsList(base);
}

function getFullTableRowChecks() {
    return document.querySelectorAll('#fullStudentTable .row-check');
}

function getOverviewRowChecks() {
    return document.querySelectorAll('#studentTableBody .row-check');
}

function buildSummaryFromStudents(students, days) {
    var activeStudents = students.filter(function(s) { return s.activeDays > 0; }).length;
    var avgEnthusiasm = students.length
        ? Math.round(students.reduce(function(s, p) { return s + p.enthusiasm; }, 0) / students.length)
        : 0;
    var avgMinutes = students.length
        ? Math.round(students.reduce(function(s, p) { return s + p.studyMinutes; }, 0) / students.length)
        : 0;
    var totalMessages = students.reduce(function(s, p) { return s + p.totalMessages; }, 0);
    return {
        studentCount: students.length,
        activeStudents: activeStudents,
        avgEnthusiasm: avgEnthusiasm,
        avgStudyMinutes: avgMinutes,
        totalMessages: totalMessages,
        days: days
    };
}

function buildBucketsFromStudents(students) {
    var buckets = { '优秀': 0, '良好': 0, '一般': 0, '需关注': 0 };
    students.forEach(function(s) {
        buckets[s.situation] = (buckets[s.situation] || 0) + 1;
    });
    return buckets;
}

function refreshDisplay() {
    if (!overviewData) return;
    var students = getFilteredStudents();
    var days = overviewData.days;
    var q = getSearchQuery();
    if (q) {
        renderSummary(buildSummaryFromStudents(students, days));
        renderSituationChart(buildBucketsFromStudents(students));
    } else {
        renderSummary(overviewData);
        renderSituationChart(overviewData.enthusiasmBuckets);
    }
    renderClassTrend(overviewData.classDaily);
    renderStudentTable(students);
    if (currentView === 'table') {
        renderFullStudentTable(students);
    }
    updateSelectedUI();
}

function updateSelectedUI() {
    document.getElementById('selectedCount').textContent = selectedIds.size;
    document.getElementById('batchStatsBtn').disabled = selectedIds.size === 0;
    getOverviewRowChecks().forEach(function(cb) {
        cb.checked = selectedIds.has(String(cb.dataset.id));
    });
    getFullTableRowChecks().forEach(function(cb) {
        cb.checked = selectedIds.has(String(cb.dataset.id));
    });
    syncSelectAll();
}

function syncSelectAll() {
    var checks = getFullTableRowChecks();
    var allChecked = checks.length > 0 && Array.from(checks).every(function(c) { return c.checked; });
    var t1 = document.getElementById('selectAllStudentsTable');
    if (!t1) return;
    t1.checked = allChecked;
    t1.indeterminate = !allChecked && checks.length > 0 && Array.from(checks).some(function(c) { return c.checked; });
}

function bindRowChecks(root) {
    if (!root) return;
    root.querySelectorAll('.row-check').forEach(function(cb) {
        cb.addEventListener('change', function(e) {
            e.stopPropagation();
            var id = String(cb.dataset.id);
            if (cb.checked) selectedIds.add(id);
            else selectedIds.delete(id);
            updateSelectedUI();
        });
    });
}

function renderStudentTable(students) {
    var tbody = document.getElementById('studentTableBody');
    if (!tbody) return;
    if (!students.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-muted" style="text-align:center;padding:24px;">暂无学生</td></tr>';
        return;
    }
    tbody.innerHTML = students.map(function(s) {
        var active = activeStudentId === s.userId ? ' active' : '';
        return '<tr class="' + active + '" data-id="' + s.userId + '">' +
            '<td onclick="event.stopPropagation()"><input type="checkbox" class="row-check" data-id="' + s.userId + '"' +
            (selectedIds.has(String(s.userId)) ? ' checked' : '') + '></td>' +
            '<td><strong>' + escapeHtml(s.username) + '</strong></td>' +
            '<td><span class="situation-badge level-' + s.situation + '">' + s.situation + '</span></td>' +
            '<td>' + s.enthusiasm + '</td>' +
            '<td>' + s.studyMinutes + ' 分</td></tr>';
    }).join('');
    tbody.querySelectorAll('tr[data-id]').forEach(function(row) {
        row.addEventListener('click', function() { showStudentDetail(row.dataset.id, 'overview'); });
    });
    bindRowChecks(tbody);
}

function getTablePageCount(total) {
    return Math.max(1, Math.ceil(total / tablePageSize) || 1);
}

function clampTablePage(total) {
    var pages = getTablePageCount(total);
    if (tablePage > pages) tablePage = pages;
    if (tablePage < 1) tablePage = 1;
    return pages;
}

function buildStudentTooltipHtml(s) {
    var agents = (s.agentUsage || []).slice(0, 3).map(function(a) {
        return escapeHtml(a.name) + ' (' + a.count + ')';
    }).join('、') || '暂无';
    return '<div class="tooltip-head">' +
        '<strong class="tooltip-name">' + escapeHtml(s.username) + '</strong>' +
        '<span class="situation-badge level-' + s.situation + '">' + s.situation + '</span></div>' +
        '<p class="tooltip-id">ID: ' + escapeHtml(String(s.userId)) + '</p>' +
        '<div class="tooltip-grid">' +
        '<div><span>热情指数</span><b>' + s.enthusiasm + '</b></div>' +
        '<div><span>学习时长</span><b>' + s.studyMinutes + ' 分钟</b></div>' +
        '<div><span>对话次数</span><b>' + s.totalMessages + '</b></div>' +
        '<div><span>活跃天数</span><b>' + s.activeDays + ' 天</b></div>' +
        '<div><span>连续学习</span><b>' + s.streakDays + ' 天</b></div>' +
        '<div><span>语音占比</span><b>' + s.voiceRate + '%</b></div>' +
        '</div>' +
        '<p class="tooltip-meta">最近活跃：' + formatLastActive(s.lastActiveAt) + '</p>' +
        '<p class="tooltip-agents">常用智能体：' + agents + '</p>';
}

function positionRowTooltip(clientX, clientY) {
    var tip = document.getElementById('studentRowTooltip');
    if (!tip || tip.classList.contains('hidden')) return;
    var pad = 12;
    var w = tip.offsetWidth;
    var h = tip.offsetHeight;
    var x = clientX + pad;
    var y = clientY + pad;
    if (x + w > window.innerWidth - pad) x = clientX - w - pad;
    if (y + h > window.innerHeight - pad) y = clientY - h - pad;
    if (x < pad) x = pad;
    if (y < pad) y = pad;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
}

function showRowTooltip(s, clientX, clientY) {
    var tip = document.getElementById('studentRowTooltip');
    if (!tip || !s) return;
    rowTooltipStudentId = String(s.userId);
    tip.innerHTML = buildStudentTooltipHtml(s);
    tip.classList.remove('hidden');
    tip.setAttribute('aria-hidden', 'false');
    positionRowTooltip(clientX, clientY);
}

function hideRowTooltip() {
    var tip = document.getElementById('studentRowTooltip');
    if (!tip) return;
    rowTooltipStudentId = null;
    tip.classList.add('hidden');
    tip.setAttribute('aria-hidden', 'true');
}

function bindRowTooltips(tbody, pageStudents) {
    if (!tbody) return;
    var byId = {};
    pageStudents.forEach(function(s) { byId[String(s.userId)] = s; });
    tbody.querySelectorAll('tr[data-id]').forEach(function(row) {
        row.addEventListener('mouseenter', function(e) {
            var s = byId[String(row.dataset.id)];
            if (s) showRowTooltip(s, e.clientX, e.clientY);
        });
        row.addEventListener('mousemove', function(e) {
            if (rowTooltipStudentId === String(row.dataset.id)) {
                positionRowTooltip(e.clientX, e.clientY);
            }
        });
        row.addEventListener('mouseleave', function() {
            hideRowTooltip();
        });
    });
}

function renderTablePagination(total, pages) {
    var info = document.getElementById('paginationInfo');
    var indicator = document.getElementById('pageIndicator');
    var prevBtn = document.getElementById('prevPageBtn');
    var nextBtn = document.getElementById('nextPageBtn');
    var pagination = document.getElementById('tablePagination');
    if (!pagination) return;
    if (!total) {
        pagination.classList.add('hidden');
        if (info) info.textContent = '暂无数据';
        if (indicator) indicator.textContent = '—';
        if (prevBtn) prevBtn.disabled = true;
        if (nextBtn) nextBtn.disabled = true;
        return;
    }
    pagination.classList.remove('hidden');
    var start = (tablePage - 1) * tablePageSize + 1;
    var end = Math.min(tablePage * tablePageSize, total);
    if (info) info.textContent = '共 ' + total + ' 人，当前第 ' + start + '–' + end + ' 条';
    if (indicator) indicator.textContent = tablePage + ' / ' + pages;
    if (prevBtn) prevBtn.disabled = tablePage <= 1;
    if (nextBtn) nextBtn.disabled = tablePage >= pages;
    var jumpInput = document.getElementById('tablePageJumpInput');
    if (jumpInput) {
        jumpInput.max = String(pages);
        jumpInput.value = String(tablePage);
    }
}

function goTablePage(page) {
    var total = tableSortedStudents.length;
    var pages = getTablePageCount(total);
    tablePage = Math.max(1, Math.min(page, pages));
    renderFullStudentTable(getFilteredStudents());
}

function sortStudents(list) {
    var key = tableSortKey;
    var dir = tableSortDir === 'asc' ? 1 : -1;
    var order = { '优秀': 4, '良好': 3, '一般': 2, '需关注': 1 };
    return list.slice().sort(function(a, b) {
        var va, vb;
        if (key === 'username') {
            va = (a.username || '').toLowerCase();
            vb = (b.username || '').toLowerCase();
            return va < vb ? -dir : va > vb ? dir : 0;
        }
        if (key === 'situation') {
            va = order[a.situation] || 0;
            vb = order[b.situation] || 0;
            return (va - vb) * dir;
        }
        if (key === 'lastActiveAt') {
            va = a.lastActiveAt ? new Date(a.lastActiveAt).getTime() : 0;
            vb = b.lastActiveAt ? new Date(b.lastActiveAt).getTime() : 0;
            return (va - vb) * dir;
        }
        va = a[key] != null ? a[key] : 0;
        vb = b[key] != null ? b[key] : 0;
        return (va - vb) * dir;
    });
}

function renderFullStudentTable(students) {
    var tbody = document.getElementById('fullStudentTableBody');
    var countEl = document.getElementById('tableStudentCount');
    hideRowTooltip();
    if (countEl) countEl.textContent = students.length;
    if (!tbody) return;

    tableSortedStudents = sortStudents(students);
    var total = tableSortedStudents.length;
    var pages = clampTablePage(total);

    if (!total) {
        tbody.innerHTML = '<tr><td colspan="12" class="text-muted" style="text-align:center;padding:40px;">暂无学生数据</td></tr>';
        renderTablePagination(0, 0);
        updateSortHeaders();
        return;
    }

    var start = (tablePage - 1) * tablePageSize;
    var pageSlice = tableSortedStudents.slice(start, start + tablePageSize);

    tbody.innerHTML = pageSlice.map(function(s, i) {
        var active = activeStudentId === s.userId ? ' active' : '';
        var rowNum = start + i + 1;
        return '<tr class="' + active + '" data-id="' + s.userId + '">' +
            '<td class="col-check" onclick="event.stopPropagation()"><input type="checkbox" class="row-check" data-id="' + s.userId + '"' +
            (selectedIds.has(String(s.userId)) ? ' checked' : '') + '></td>' +
            '<td class="col-num">' + rowNum + '</td>' +
            '<td><strong>' + escapeHtml(s.username) + '</strong></td>' +
            '<td><span class="situation-badge level-' + s.situation + '">' + s.situation + '</span></td>' +
            '<td>' + enthusiasmBarHtml(s.enthusiasm) + '</td>' +
            '<td>' + s.studyMinutes + ' 分钟</td>' +
            '<td>' + s.totalMessages + '</td>' +
            '<td>' + s.activeDays + ' 天</td>' +
            '<td>' + s.streakDays + ' 天</td>' +
            '<td>' + s.voiceRate + '%</td>' +
            '<td class="text-muted">' + formatLastActive(s.lastActiveAt) + '</td>' +
            '<td class="col-action" onclick="event.stopPropagation()"><button type="button" class="btn-row-view" data-view-id="' + s.userId + '">详情</button></td></tr>';
    }).join('');
    tbody.querySelectorAll('tr[data-id]').forEach(function(row) {
        row.addEventListener('click', function() { showStudentDetail(row.dataset.id, 'table'); });
    });
    tbody.querySelectorAll('.btn-row-view').forEach(function(btn) {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            showStudentDetail(btn.dataset.viewId, 'table');
        });
    });
    bindRowChecks(tbody);
    bindRowTooltips(tbody, pageSlice);
    renderTablePagination(total, pages);
    updateSortHeaders();
    updateSelectedUI();
}

function updateSortHeaders() {
    document.querySelectorAll('#fullStudentTable th[data-sort]').forEach(function(th) {
        th.classList.remove('sort-asc', 'sort-desc');
        if (th.dataset.sort === tableSortKey) {
            th.classList.add(tableSortDir === 'asc' ? 'sort-asc' : 'sort-desc');
        }
    });
}

function showDetailPanels(mode) {
    var empty = document.getElementById('detailEmpty');
    var content = document.getElementById('detailContent');
    var batch = document.getElementById('batchContent');
    if (empty) empty.classList.toggle('hidden', mode !== 'empty');
    if (content) content.classList.toggle('hidden', mode !== 'student');
    if (batch) batch.classList.toggle('hidden', mode !== 'batch');
}

function renderMetricPills(container, items) {
    if (!container) return;
    container.innerHTML = items.map(function(item) {
        return '<div class="metric-pill"><div class="m-label">' + item.label +
            '</div><div class="m-value">' + item.value + '</div></div>';
    }).join('');
}

function renderProfileCharts(profile, prefix) {
    prefix = prefix || '';
    destroyChart(prefix + 'studentTrend');
    destroyChart(prefix + 'enthusiasm');
    destroyChart(prefix + 'agentUsage');

    var trendCtx = document.getElementById(prefix + 'studentTrendChart');
    if (trendCtx) {
        charts[prefix + 'studentTrend'] = new Chart(trendCtx, {
            type: 'bar',
            data: {
                labels: profile.dailyTrend.labels,
                datasets: [
                    { label: '对话', data: profile.dailyTrend.messages, backgroundColor: '#93c5fd' },
                    { label: '时长', data: profile.dailyTrend.minutes, backgroundColor: '#86efac' }
                ]
            },
            options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
        });
    }

    var gaugeCtx = document.getElementById(prefix + 'enthusiasmGauge');
    if (gaugeCtx) {
        charts[prefix + 'enthusiasm'] = new Chart(gaugeCtx, {
            type: 'doughnut',
            data: {
                labels: ['热情', ''],
                datasets: [{ data: [profile.enthusiasm, 100 - profile.enthusiasm], backgroundColor: ['#22c55e', '#e2e8f0'], borderWidth: 0 }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                circumference: 180,
                rotation: 270,
                cutout: '70%',
                plugins: { legend: { display: false }, tooltip: { enabled: false } }
            },
            plugins: [{
                id: 'gaugeText' + prefix,
                afterDraw: function(chart) {
                    var ctx = chart.ctx;
                    ctx.save();
                    ctx.font = 'bold 22px Arial';
                    ctx.fillStyle = '#0f172a';
                    ctx.textAlign = 'center';
                    ctx.fillText(String(profile.enthusiasm), chart.width / 2, chart.height * 0.72);
                    ctx.restore();
                }
            }]
        });
    }

    var agentCtx = document.getElementById(prefix + 'agentUsageChart');
    if (agentCtx) {
        var agents = profile.agentUsage || [];
        var usageCounts = agents.length
            ? agents.map(function(a) { return Math.max(0, Math.round(Number(a.count) || 0)); })
            : [0];
        var maxUsage = usageCounts.length ? Math.max.apply(null, usageCounts) : 0;
        charts[prefix + 'agentUsage'] = new Chart(agentCtx, {
            type: 'bar',
            data: {
                labels: agents.length ? agents.map(function(a) { return a.name; }) : ['暂无'],
                datasets: [{ label: '次数', data: usageCounts, backgroundColor: '#6366f1' }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: {
                        beginAtZero: true,
                        suggestedMax: Math.max(maxUsage, 1),
                        ticks: {
                            stepSize: 1,
                            precision: 0,
                            callback: function(val) {
                                return Number.isInteger(val) ? val : '';
                            }
                        }
                    }
                },
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: function(ctx) {
                                return '次数: ' + Math.round(ctx.parsed.x);
                            }
                        }
                    }
                }
            }
        });
    }
}

function buildDetailInnerHtml(profile, prefix) {
    return '<div class="detail-metrics" id="' + prefix + 'Metrics"></div>' +
        '<div class="detail-charts-mini">' +
        '<div class="chart-card"><h4>学习趋势</h4><div class="chart-canvas-wrap"><canvas id="' + prefix + 'studentTrendChart"></canvas></div></div>' +
        '<div class="chart-card"><h4>学习热情</h4><div class="chart-canvas-wrap chart-canvas-sm"><canvas id="' + prefix + 'enthusiasmGauge"></canvas></div></div>' +
        '<div class="chart-card"><h4>智能体使用</h4><div class="chart-canvas-wrap"><canvas id="' + prefix + 'agentUsageChart"></canvas></div></div></div>';
}

function fillProfileMetrics(container, profile) {
    renderMetricPills(container, [
        { label: '热情', value: profile.enthusiasm },
        { label: '时长', value: profile.studyMinutes + ' 分' },
        { label: '对话', value: profile.totalMessages },
        { label: '活跃', value: profile.activeDays + ' 天' },
        { label: '连续', value: profile.streakDays + ' 天' },
        { label: '语音', value: profile.voiceRate + '%' }
    ]);
}

async function showStudentDetail(userId, view) {
    view = view || currentView;
    activeStudentId = userId;
    var days = document.getElementById('daysSelect').value;
    document.querySelectorAll('tr[data-id]').forEach(function(tr) {
        tr.classList.toggle('active', tr.dataset.id === userId);
    });
    try {
        var profile = await apiFetch('/analytics/students/' + userId + '?days=' + days);
        var meta = '最近活跃：' + formatLastActive(profile.lastActiveAt) +
            ' · 连续 ' + profile.streakDays + ' 天 · 活跃 ' + profile.activeDays + ' 天';

        if (view === 'table') {
            var drawer = document.getElementById('tableDetailDrawer');
            drawer.classList.remove('hidden');
            document.getElementById('drawerName').textContent = profile.username + ' · ' + profile.situation;
            document.getElementById('drawerMeta').textContent = meta;
            var body = document.getElementById('drawerBody');
            body.innerHTML = buildDetailInnerHtml(profile, 'drawer');
            fillProfileMetrics(document.getElementById('drawerMetrics'), profile);
            renderProfileCharts(profile, 'drawer');
            drawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            return;
        }

        showDetailPanels('student');
        var content = document.getElementById('detailContent');
        content.innerHTML = '<div class="detail-header" style="margin-bottom:10px">' +
            '<div><strong style="font-size:1.05rem">' + escapeHtml(profile.username) + '</strong>' +
            '<p class="detail-meta">' + meta + '</p></div>' +
            '<span class="situation-badge level-' + profile.situation + '">' + profile.situation + '</span></div>' +
            buildDetailInnerHtml(profile, 'ov');
        fillProfileMetrics(document.getElementById('ovMetrics'), profile);
        renderProfileCharts(profile, 'ov');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function showBatchStats() {
    if (!selectedIds.size) return;
    var days = document.getElementById('daysSelect').value;
    try {
        var batch = await apiFetch('/analytics/batch', {
            method: 'POST',
            body: JSON.stringify({ userIds: Array.from(selectedIds), days: parseInt(days, 10) })
        });
        if (currentView === 'table') {
            showToast('已选 ' + batch.count + ' 人：平均热情 ' + batch.avgEnthusiasm + '，人均 ' + batch.avgStudyMinutes + ' 分钟', 'info');
            return;
        }
        activeStudentId = null;
        document.querySelectorAll('tr[data-id]').forEach(function(tr) { tr.classList.remove('active'); });
        showDetailPanels('batch');
        var batchEl = document.getElementById('batchContent');
        batchEl.innerHTML = '<p class="detail-meta" id="batchMeta"></p><div class="detail-metrics" id="batchMetrics"></div>' +
            '<div class="chart-card"><h4>合计趋势</h4><div class="chart-canvas-wrap"><canvas id="batchTrendChart"></canvas></div></div>';
        document.getElementById('batchMeta').textContent = '已选 ' + batch.count + ' 名学生 · 近 ' + days + ' 天';
        renderMetricPills(document.getElementById('batchMetrics'), [
            { label: '平均热情', value: batch.avgEnthusiasm },
            { label: '人均时长', value: batch.avgStudyMinutes + ' 分' },
            { label: '总对话', value: batch.totalMessages }
        ]);
        destroyChart('batchTrend');
        charts.batchTrend = new Chart(document.getElementById('batchTrendChart'), {
            type: 'line',
            data: {
                labels: batch.dailyTrend.labels,
                datasets: [
                    { label: '对话', data: batch.dailyTrend.messages, borderColor: '#2563eb', tension: 0.3 },
                    { label: '时长', data: batch.dailyTrend.minutes, borderColor: '#16a34a', tension: 0.3 }
                ]
            },
            options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
        });
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function switchView(view) {
    currentView = view;
    document.querySelectorAll('.view-tab').forEach(function(tab) {
        tab.classList.toggle('active', tab.dataset.view === view);
    });
    document.getElementById('viewOverview').classList.toggle('hidden', view !== 'overview');
    document.getElementById('viewTable').classList.toggle('hidden', view !== 'table');
    if (view === 'table' && overviewData) {
        renderFullStudentTable(getFilteredStudents());
        updateSelectedUI();
    }
}

function getStudentsForExport() {
    var base = allStudents.length ? allStudents : (overviewData && overviewData.students) || [];
    if (selectedIds.size > 0) {
        return base.filter(function(s) { return selectedIds.has(String(s.userId)); });
    }
    return getFilteredStudents();
}

function formatExportDate(d) {
    return d.getFullYear() +
        String(d.getMonth() + 1).padStart(2, '0') +
        String(d.getDate()).padStart(2, '0') + '_' +
        String(d.getHours()).padStart(2, '0') +
        String(d.getMinutes()).padStart(2, '0');
}

function exportStudentsExcel() {
    if (typeof XLSX === 'undefined') {
        showToast('导出组件未加载，请刷新页面重试', 'error');
        return;
    }
    var students = getStudentsForExport();
    if (!students.length) {
        showToast('没有可导出的学生数据', 'error');
        return;
    }
    var days = overviewData ? overviewData.days : parseInt(document.getElementById('daysSelect').value, 10) || 14;
    var summary = buildSummaryFromStudents(students, days);
    var buckets = buildBucketsFromStudents(students);
    var total = students.length;

    var detailHeader = ['序号', '用户ID', '学生账号', '邮箱', '学情', '热情指数', '学习时长(分钟)', '对话次数', '活跃天数', '连续学习(天)', '语音占比(%)', '最近活跃'];
    var detailRows = [detailHeader];
    students.forEach(function(s, i) {
        detailRows.push([
            i + 1,
            s.userId,
            s.username || '',
            s.email || '',
            s.situation,
            s.enthusiasm,
            s.studyMinutes,
            s.totalMessages,
            s.activeDays,
            s.streakDays,
            s.voiceRate,
            formatLastActive(s.lastActiveAt)
        ]);
    });

    var bucketHeader = ['学情等级', '人数', '占比'];
    var bucketRows = [bucketHeader];
    ['优秀', '良好', '一般', '需关注'].forEach(function(level) {
        var count = buckets[level] || 0;
        var pct = total ? ((count / total) * 100).toFixed(1) + '%' : '0%';
        bucketRows.push([level, count, pct]);
    });
    bucketRows.push(['合计', total, total ? '100%' : '0%']);

    var overviewRows = [
        ['指标', '数值'],
        ['统计周期', '近 ' + days + ' 天'],
        ['导出时间', new Date().toLocaleString('zh-CN')],
        ['学生人数', summary.studentCount],
        ['活跃学生', summary.activeStudents],
        ['平均热情', summary.avgEnthusiasm],
        ['人均学习时长(分钟)', summary.avgStudyMinutes],
        ['总对话次数', summary.totalMessages],
        ['导出范围', selectedIds.size > 0 ? '已勾选 ' + students.length + ' 人' : (getSearchQuery() ? '当前筛选结果' : '全部学生')]
    ];

    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(detailRows), '学生明细');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bucketRows), '学情分类');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(overviewRows), '统计概览');
    XLSX.writeFile(wb, '学情统计_' + formatExportDate(new Date()) + '.xlsx');
    showToast('已导出 ' + students.length + ' 名学生数据', 'info');
}

async function loadOverview() {
    var days = document.getElementById('daysSelect').value;
    tablePage = 1;
    overviewData = await apiFetch('/analytics/overview?days=' + days);
    allStudents = overviewData.students || [];
    refreshDisplay();
}

async function initPage() {
    var user = getUser();
    if (!user) {
        window.location.href = 'login.html';
        return;
    }
    if (user.role !== 'teacher') {
        window.location.href = 'chat.html';
        return;
    }
    document.getElementById('userName').textContent = user.username;

    document.getElementById('refreshBtn').addEventListener('click', function() {
        loadOverview().catch(function(e) { showToast(e.message, 'error'); });
    });
    document.getElementById('daysSelect').addEventListener('change', function() {
        selectedIds.clear();
        loadOverview().then(function() {
            if (activeStudentId) showStudentDetail(activeStudentId, currentView);
        }).catch(function(e) { showToast(e.message, 'error'); });
    });
    var searchTimer;
    document.getElementById('studentSearch').addEventListener('input', function() {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(function() {
            tablePage = 1;
            refreshDisplay();
        }, 150);
    });
    document.getElementById('studentSearch').addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            tablePage = 1;
            refreshDisplay();
        }
    });
    document.getElementById('batchStatsBtn').addEventListener('click', showBatchStats);
    document.getElementById('exportExcelBtn').addEventListener('click', exportStudentsExcel);

    document.querySelectorAll('.view-tab').forEach(function(tab) {
        tab.addEventListener('click', function() { switchView(tab.dataset.view); });
    });
    document.getElementById('gotoTableBtn').addEventListener('click', function() { switchView('table'); });

    document.getElementById('selectAllStudentsTable').addEventListener('change', function() {
        var checked = this.checked;
        this.indeterminate = false;
        getFullTableRowChecks().forEach(function(cb) {
            var id = String(cb.dataset.id);
            if (checked) selectedIds.add(id);
            else selectedIds.delete(id);
        });
        updateSelectedUI();
    });

    document.querySelectorAll('#fullStudentTable th[data-sort]').forEach(function(th) {
        th.addEventListener('click', function() {
            var key = th.dataset.sort;
            if (key === 'index') return;
            if (tableSortKey === key) {
                tableSortDir = tableSortDir === 'asc' ? 'desc' : 'asc';
            } else {
                tableSortKey = key;
                tableSortDir = 'desc';
            }
            if (overviewData) renderFullStudentTable(getFilteredStudents());
        });
    });

    document.getElementById('closeDrawerBtn').addEventListener('click', function() {
        document.getElementById('tableDetailDrawer').classList.add('hidden');
        activeStudentId = null;
        document.querySelectorAll('tr[data-id]').forEach(function(tr) { tr.classList.remove('active'); });
    });

    var pageSizeSelect = document.getElementById('pageSizeSelect');
    if (pageSizeSelect) {
        pageSizeSelect.value = String(tablePageSize);
        pageSizeSelect.addEventListener('change', function() {
            tablePageSize = parseInt(pageSizeSelect.value, 10) || 15;
            tablePage = 1;
            if (currentView === 'table') renderFullStudentTable(getFilteredStudents());
        });
    }
    document.getElementById('prevPageBtn').addEventListener('click', function() {
        goTablePage(tablePage - 1);
    });
    document.getElementById('nextPageBtn').addEventListener('click', function() {
        goTablePage(tablePage + 1);
    });

    function jumpTablePageFromInput() {
        var input = document.getElementById('tablePageJumpInput');
        if (!input) return;
        var total = getFilteredStudents().length;
        var pages = getTablePageCount(total);
        var n = parseInt(input.value, 10);
        if (!n || n < 1) {
            showToast('请输入有效页码', 'error');
            return;
        }
        if (n > pages) {
            showToast('页码不能超过 ' + pages, 'error');
            return;
        }
        goTablePage(n);
    }
    var tablePageJumpBtn = document.getElementById('tablePageJumpBtn');
    if (tablePageJumpBtn) {
        tablePageJumpBtn.addEventListener('click', jumpTablePageFromInput);
    }
    var tablePageJumpInput = document.getElementById('tablePageJumpInput');
    if (tablePageJumpInput) {
        tablePageJumpInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                jumpTablePageFromInput();
            }
        });
    }

    showDetailPanels('empty');

    if (typeof initProfileSettings === 'function') {
        initProfileSettings({
            hideWhenOpen: ['.analytics-body'],
            pageTitleEl: '#pageTitle',
            pageTitleOpen: '⚙️ 个人设置',
            restoreTitle: '📊 学情分析中心'
        });
    }

    try {
        await loadOverview();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

document.addEventListener('DOMContentLoaded', initPage);
