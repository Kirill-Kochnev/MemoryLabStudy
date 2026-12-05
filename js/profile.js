(() => {
    'use strict';

    const container = document.getElementById('profile-container');
    const demoButton = document.getElementById('load-demo-progress');

    const TOTAL_LESSONS = 5;

    const ACHIEVEMENTS = {
        first_lesson: {
            title: 'Первый шаг',
            description: 'Пройден первый урок',
            icon: 'seedling'
        },
        all_lessons: {
            title: 'Знаток памяти',
            description: 'Пройдены все 5 уроков',
            icon: 'book'
        },
        perfect_score: {
            title: 'Идеальный результат',
            description: 'Получено 100 баллов за тест',
            icon: 'star'
        },
        pro_game: {
            title: 'Профессионал',
            description: 'Завершена тренировка на уровне «Профи»',
            icon: 'trophy'
        },
        five_games: {
            title: 'Начинающий игрок',
            description: 'Проведено не менее 5 тренировок',
            icon: 'gamepad'
        }
    };

    const ICONS = {
        seedling: '<path d="M12 21v-8"/><path d="M12 13C7 13 4 10 4 5c5 0 8 3 8 8Z"/><path d="M12 15c0-5 3-8 8-8 0 5-3 8-8 8Z"/>',
        book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/><path d="M8 7h8M8 11h8"/>',
        star: '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/>',
        trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/>',
        gamepad: '<path d="M6 12h4m-2-2v4"/><path d="M15 11h.01M18 13h.01"/><path d="M6.5 7h11a4.5 4.5 0 0 1 4.4 5.4l-.8 3.8a2.5 2.5 0 0 1-4.2 1.2L14.5 15h-5l-2.4 2.4a2.5 2.5 0 0 1-4.2-1.2l-.8-3.8A4.5 4.5 0 0 1 6.5 7Z"/>'
    };

    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[char]);
    }

    function getData() {
        if (
            !window.StorageManager ||
            typeof window.StorageManager.getData !== 'function'
        ) {
            return {
                completedLessons: {},
                gameHistory: [],
                achievements: []
            };
        }

        const data = window.StorageManager.getData() || {};

        return {
            completedLessons: data.completedLessons &&
                typeof data.completedLessons === 'object'
                ? data.completedLessons
                : {},
            gameHistory: Array.isArray(data.gameHistory)
                ? data.gameHistory
                : [],
            achievements: Array.isArray(data.achievements)
                ? data.achievements
                : []
        };
    }

    function getCompletedLessons(lessons) {
        return Object.keys(lessons).filter((lessonId) => {
            const numericId = Number(lessonId);
            return Number.isFinite(numericId) &&
                numericId >= 1 &&
                numericId <= TOTAL_LESSONS;
        }).length;
    }

    function getAverage(values) {
        const validValues = values
            .map(Number)
            .filter((value) => Number.isFinite(value) && value >= 0 && value <= 100);

        if (!validValues.length) return null;

        return Math.round(
            validValues.reduce((sum, value) => sum + value, 0) /
            validValues.length
        );
    }

    function formatAverage(value) {
        return value === null ? '—' : value + '%';
    }

    function getDateLabel(value) {
        if (typeof value !== 'string' || !value.trim()) return '—';

        const match = value.match(/^(\d{1,2})\.(\d{1,2})$/);
        if (match) {
            return String(match[1]).padStart(2, '0') + '.' +
                String(match[2]).padStart(2, '0');
        }

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return value;

        return new Intl.DateTimeFormat('ru-RU', {
            day: '2-digit',
            month: '2-digit'
        }).format(date);
    }

    function renderChart(history) {
        const chartHistory = history
            .filter((session) =>
                session &&
                Number.isFinite(Number(session.score)) &&
                Number(session.score) >= 0
            )
            .slice(-10);

        if (!chartHistory.length) {
            return '<div class="profile-chart-empty">' +
                '<svg viewBox="0 0 64 64" role="img" aria-label="Пустая диаграмма">' +
                    '<path d="M10 52h44M15 46V34h8v12M28 46V23h8v23M41 46V12h8v34" ' +
                        'fill="none" stroke="var(--border)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
                '</svg>' +
                '<p>Пока нет результатов тренировок.</p>' +
                '<span>Пройди любую игру — здесь появится график последних занятий.</span>' +
            '</div>';
        }

        const points = chartHistory.map((session) => ({
            score: Math.max(0, Math.min(100, Number(session.score))),
            label: getDateLabel(session.date),
            game: String(session.game || 'Тренировка')
        }));

        const chartWidth = Math.max(340, points.length * 62 + 78);
        const chartHeight = 250;
        const left = 42;
        const right = chartWidth - 14;
        const top = 18;
        const bottom = 194;
        const plotHeight = bottom - top;
        const plotWidth = right - left;
        const step = points.length > 1
            ? plotWidth / points.length
            : plotWidth / 2;

        const yFor = (value) => bottom - (value / 100) * plotHeight;
        const gridValues = [0, 25, 50, 75, 100];

        const grid = gridValues.map((value) => {
            const y = yFor(value);
            return '<g>' +
                '<line x1="' + left + '" y1="' + y + '" x2="' + right +
                    '" y2="' + y + '" stroke="var(--border)" stroke-width="1" stroke-dasharray="3 4"/>' +
                '<text x="' + (left - 9) + '" y="' + (y + 4) +
                    '" text-anchor="end" fill="var(--text-muted)" font-size="10">' +
                    value + '</text>' +
            '</g>';
        }).join('');

        const bars = points.map((point, index) => {
            const x = points.length === 1
                ? left + plotWidth / 2 - 15
                : left + index * step + step * 0.22;
            const barWidth = points.length === 1
                ? 30
                : Math.max(12, step * 0.56);
            const y = yFor(point.score);
            const height = bottom - y;
            const center = x + barWidth / 2;

            return '<g>' +
                '<rect x="' + x + '" y="' + y + '" width="' + barWidth +
                    '" height="' + height + '" rx="5" fill="var(--primary)" opacity="0.88">' +
                    '<title>' + escapeHtml(point.game) + ': ' + point.score + ' баллов</title>' +
                '</rect>' +
                '<text x="' + center + '" y="' + (Math.max(top + 10, y - 7)) +
                    '" text-anchor="middle" fill="var(--text-main)" font-size="10" font-weight="600">' +
                    point.score + '</text>' +
                '<text x="' + center + '" y="' + (bottom + 19) +
                    '" text-anchor="middle" fill="var(--text-muted)" font-size="10">' +
                    escapeHtml(point.label) + '</text>' +
            '</g>';
        }).join('');

        return '<div class="profile-chart-wrap">' +
            '<svg class="profile-score-chart" viewBox="0 0 ' + chartWidth + ' ' +
                chartHeight + '" role="img" aria-label="Баллы последних ' +
                points.length + ' тренировок, шкала от 0 до 100">' +
                '<text x="' + left + '" y="11" fill="var(--text-muted)" font-size="10">Баллы</text>' +
                grid +
                '<line x1="' + left + '" y1="' + top + '" x2="' + left +
                    '" y2="' + bottom + '" stroke="var(--text-muted)" stroke-width="1"/>' +
                '<line x1="' + left + '" y1="' + bottom + '" x2="' + right +
                    '" y2="' + bottom + '" stroke="var(--text-muted)" stroke-width="1"/>' +
                bars +
                '<text x="' + ((left + right) / 2) + '" y="239" text-anchor="middle" ' +
                    'fill="var(--text-muted)" font-size="11">Тренировки (по порядку)</text>' +
            '</svg>' +
        '</div>';
    }

    function renderAchievementIcon(iconName) {
        const path = ICONS[iconName] || ICONS.star;

        return '<svg class="achievement-svg-icon" viewBox="0 0 24 24" ' +
            'aria-hidden="true" focusable="false" fill="none" stroke="currentColor" ' +
            'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
            path +
        '</svg>';
    }

    function renderAchievements(unlockedIds) {
        const unlocked = new Set(unlockedIds);

        return '<div class="achievements-grid">' +
            Object.entries(ACHIEVEMENTS).map(([id, achievement]) => {
                const isUnlocked = unlocked.has(id);

                return '<article class="achievement-card ' +
                    (isUnlocked ? 'is-unlocked' : 'is-locked') + '">' +
                    '<span class="achievement-icon">' +
                        renderAchievementIcon(achievement.icon) +
                    '</span>' +
                    '<div class="achievement-content">' +
                        '<h4>' + escapeHtml(achievement.title) + '</h4>' +
                        '<p>' + escapeHtml(achievement.description) + '</p>' +
                    '</div>' +
                    '<span class="achievement-status">' +
                        (isUnlocked ? 'Открыто' : 'Заблокировано') +
                    '</span>' +
                '</article>';
            }).join('') +
        '</div>';
    }

    function renderRecentGames(history) {
        if (!history.length) {
            return '<p class="empty-state">Сыграй в тренажёр, чтобы здесь появились результаты.</p>';
        }

        return '<div class="recent-games-list">' +
            history.slice(-5).reverse().map((session) =>
                '<div class="recent-game-row">' +
                    '<div class="recent-game-info">' +
                        '<strong>' + escapeHtml(session.game || 'Тренировка') + '</strong>' +
                        '<span>' + escapeHtml(getDateLabel(session.date)) +
                            ' · ' + escapeHtml(session.level || 'Уровень не указан') + '</span>' +
                    '</div>' +
                    '<strong class="recent-game-score">' +
                        Math.round(Number(session.score) || 0) + ' / 100</strong>' +
                '</div>'
            ).join('') +
        '</div>';
    }

    function renderProfile() {
        if (!container) return;

        if (window.StorageManager &&
            typeof window.StorageManager.checkAchievements === 'function') {
            window.StorageManager.checkAchievements();
        }

        const data = getData();
        const completedCount = getCompletedLessons(data.completedLessons);
        const lessonProgress = Math.round(
            (completedCount / TOTAL_LESSONS) * 100
        );

        const testAverage = getAverage(
            Object.values(data.completedLessons)
        );
        const gameAverage = getAverage(
            data.gameHistory.map((session) => session.score)
        );

        const unlockedAchievements = data.achievements.filter((id) =>
            Object.prototype.hasOwnProperty.call(ACHIEVEMENTS, id)
        );

        container.innerHTML =
            '<div class="profile-stats-grid">' +
                '<article class="stat-card profile-stat-lessons">' +
                    '<span class="stat-icon" aria-hidden="true">📚</span>' +
                    '<span class="stat-value">' + completedCount +
                        '<small> / ' + TOTAL_LESSONS + '</small></span>' +
                    '<span class="stat-label">Пройдено уроков</span>' +
                    '<div class="profile-progress-track" role="progressbar" ' +
                        'aria-label="Прогресс прохождения уроков" aria-valuemin="0" ' +
                        'aria-valuemax="' + TOTAL_LESSONS + '" aria-valuenow="' +
                        completedCount + '">' +
                        '<span style="width:' + lessonProgress + '%"></span>' +
                    '</div>' +
                    '<span class="profile-progress-caption">' + lessonProgress + '% завершено</span>' +
                '</article>' +

                '<article class="stat-card profile-stat-average">' +
                    '<span class="stat-icon" aria-hidden="true">🎯</span>' +
                    '<span class="stat-value">' +
                        formatAverage(getAverage([testAverage, gameAverage].filter((v) => v !== null))) +
                    '</span>' +
                    '<span class="stat-label">Средний балл</span>' +
                    '<div class="profile-average-details">' +
                        '<span>Тесты: <strong>' + formatAverage(testAverage) + '</strong></span>' +
                        '<span>Игры: <strong>' + formatAverage(gameAverage) + '</strong></span>' +
                    '</div>' +
                '</article>' +

                '<article class="stat-card profile-stat-achievements">' +
                    '<span class="stat-icon" aria-hidden="true">🏆</span>' +
                    '<span class="stat-value">' + unlockedAchievements.length +
                        '<small> / ' + Object.keys(ACHIEVEMENTS).length + '</small></span>' +
                    '<span class="stat-label">Открыто достижений</span>' +
                '</article>' +
            '</div>' +

            '<section class="profile-panel">' +
                '<div class="profile-panel-header">' +
                    '<div><span class="section-label">РЕЗУЛЬТАТЫ</span>' +
                    '<h3>Баллы последних тренировок</h3></div>' +
                    '<span class="profile-muted">До 10 занятий</span>' +
                '</div>' +
                renderChart(data.gameHistory) +
            '</section>' +

            '<section class="profile-panel">' +
                '<div class="profile-panel-header">' +
                    '<div><span class="section-label">НАГРАДЫ</span>' +
                    '<h3>Достижения</h3></div>' +
                    '<span class="achievement-count">' +
                        unlockedAchievements.length + ' / ' +
                        Object.keys(ACHIEVEMENTS).length + '</span>' +
                '</div>' +
                renderAchievements(unlockedAchievements) +
            '</section>' +

            '<section class="profile-panel">' +
                '<div class="profile-panel-header">' +
                    '<div><span class="section-label">ИСТОРИЯ</span>' +
                    '<h3>Последние игры</h3></div>' +
                '</div>' +
                renderRecentGames(data.gameHistory) +
            '</section>';
    }

    function handleDemoProgress() {
        if (
            !window.StorageManager ||
            typeof window.StorageManager.loadDemoData !== 'function'
        ) {
            window.alert('Модуль хранения прогресса пока недоступен.');
            return;
        }

        const saved = window.StorageManager.loadDemoData();

        if (saved === false) {
            window.alert('Не удалось загрузить демо-прогресс. Проверь доступность localStorage.');
            return;
        }

        renderProfile();
    }

    function handleResetProgress() {
        if (
            !window.StorageManager ||
            typeof window.StorageManager.resetData !== 'function'
        ) {
            window.alert('Модуль хранения прогресса пока недоступен.');
            return;
        }

        const confirmed = window.confirm(
            'Сбросить весь прогресс? Уроки, результаты тренировок и достижения будут удалены.'
        );

        if (!confirmed) return;

        const reset = window.StorageManager.resetData();

        if (reset === false) {
            window.alert('Не удалось сбросить прогресс. Проверь доступность localStorage.');
            return;
        }

        renderProfile();
    }

    function ensureResetButton() {
        const actions = document.querySelector('.profile-actions');
        if (!actions || document.getElementById('reset-progress')) return;

        const resetButton = document.createElement('button');
        resetButton.type = 'button';
        resetButton.className = 'button button-secondary';
        resetButton.id = 'reset-progress';
        resetButton.innerHTML =
            '<span aria-hidden="true">↺</span> Сбросить прогресс';

        actions.appendChild(resetButton);
        resetButton.addEventListener('click', handleResetProgress);
    }

    function initProfile() {
        if (!container) return;

        if (demoButton && !demoButton.dataset.profileBound) {
            demoButton.addEventListener('click', handleDemoProgress);
            demoButton.dataset.profileBound = 'true';
        }

        ensureResetButton();
        renderProfile();

        window.addEventListener('memorylab:progress-updated', renderProfile);
        window.addEventListener('storage', (event) => {
            if (event.key === 'mindforge_data') renderProfile();
        });
    }

    window.MemoryProfile = Object.freeze({
        init: initProfile,
        render: renderProfile
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initProfile, { once: true });
    } else {
        initProfile();
    }
})();