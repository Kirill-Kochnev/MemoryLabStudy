(() => {
    'use strict';

    const container = document.getElementById('profile-container');
    const demoButton = document.getElementById('load-demo-progress');
    const actions = document.querySelector('.profile-actions');

    const TOTAL_LESSONS = 5;
    const STORAGE_KEY = 'mindforge_db';

    const ACHIEVEMENTS = {
        first_lesson: {
            title: 'Первый шаг',
            description: 'Пройден первый урок',
            icon: '🌱'
        },
        all_lessons: {
            title: 'Знаток памяти',
            description: 'Пройдены все 5 уроков',
            icon: '📚'
        },
        perfect_score: {
            title: 'Идеальный результат',
            description: 'Получено 100 баллов за тест',
            icon: '⭐'
        },
        pro_game: {
            title: 'Профессионал',
            description: 'Завершена тренировка на уровне «Профи»',
            icon: '🏆'
        },
        five_games: {
            title: 'Начинающий игрок',
            description: 'Проведено не менее 5 тренировок',
            icon: '🎮'
        }
    };

    const ROLE_NAMES = {
        admin: 'Администратор',
        teacher: 'Преподаватель',
        student: 'Студент'
    };

    const DEFAULT_GAMES = [
        { id: 'pairs', name: 'Поиск пар' },
        { id: 'number', name: 'Запомни число' },
        { id: 'words', name: 'Словесная цепочка' },
        { id: 'chain', name: 'Словесная цепочка' },
        { id: 'matrix', name: 'Матрица памяти' },
        { id: 'change', name: 'Найди изменение' },
        { id: 'route', name: 'Маршрут' }
    ];

    let currentDetailUserId = null;
    let activeTeacherTab = 'personal';
    let activeAdminTab = 'personal';
    let selectedTeacherGroup = 'all';
    let selectedTeacherDate = '';
    let selectedAdminDate = '';
    let selectedAdminRole = 'all';

    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[char];
        });
    }

    function getStorage() {
        return window.StorageManager || null;
    }

    function getCurrentUser() {
        const storage = getStorage();
        return storage && typeof storage.getCurrentUser === 'function'
            ? storage.getCurrentUser()
            : null;
    }

    function getToday() {
        const storage = getStorage();
        if (storage && typeof storage.getToday === 'function') {
            return storage.getToday();
        }

        const date = new Date();
        return date.getFullYear() + '-' +
            String(date.getMonth() + 1).padStart(2, '0') + '-' +
            String(date.getDate()).padStart(2, '0');
    }

    function formatDate(dateString) {
        if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
            return '—';
        }

        const parts = dateString.split('-');
        return parts[2] + '.' + parts[1] + '.' + parts[0];
    }

    function getDatabase() {
        const storage = getStorage();
        return storage && typeof storage.getData === 'function'
            ? storage.getData()
            : {
                currentUserId: null,
                users: [],
                groups: [],
                progress: {}
            };
    }

    function getUsers() {
        const storage = getStorage();
        return storage && typeof storage.getUsers === 'function'
            ? storage.getUsers()
            : [];
    }

    function getGroups() {
        const storage = getStorage();
        return storage && typeof storage.getGroups === 'function'
            ? storage.getGroups()
            : [];
    }

    function getGroupName(groupId) {
        const group = getGroups().find(function (item) {
            return item.id === groupId;
        });
        return group ? group.name : 'Без группы';
    }

    function getUserProgress(userId) {
        const storage = getStorage();
        return storage && typeof storage.getUserProgress === 'function'
            ? storage.getUserProgress(userId)
            : null;
    }

    function getUserStatistics(userId) {
        const storage = getStorage();
        return storage && typeof storage.getUserStatistics === 'function'
            ? storage.getUserStatistics(userId)
            : null;
    }

    function getVisibleGames() {
        const storage = getStorage();
        let games = storage && typeof storage.getAvailableGamesForStatistics === 'function'
            ? storage.getAvailableGamesForStatistics()
            : [];

        if (!Array.isArray(games) || !games.length) {
            games = DEFAULT_GAMES.slice();
        }

        const unique = new Map();
        games.forEach(function (game) {
            if (game && game.id) {
                unique.set(game.id, {
                    id: game.id,
                    name: game.name || game.id
                });
            }
        });

        return Array.from(unique.values());
    }

    function getLessonName(lessonId) {
        const number = Number(lessonId);
        return Number.isInteger(number) && number >= 1 && number <= TOTAL_LESSONS
            ? 'Урок ' + number
            : 'Урок ' + lessonId;
    }

    function getAverage(values) {
        const valid = values
            .map(Number)
            .filter(function (value) {
                return Number.isFinite(value) && value >= 0 && value <= 100;
            });

        if (!valid.length) return null;

        return Math.round(valid.reduce(function (sum, value) {
            return sum + value;
        }, 0) / valid.length);
    }

    function formatScore(score) {
        return score === null || score === undefined || score === ''
            ? '—'
            : Math.round(Number(score)) + '%';
    }

    function getLessonResults(progress) {
        const completed = progress && progress.completedLessons
            ? progress.completedLessons
            : {};

        return Object.entries(completed).map(function (entry) {
            return {
                lessonId: entry[0],
                score: Number(entry[1].score),
                date: entry[1].date
            };
        }).filter(function (item) {
            return Number.isFinite(item.score);
        }).sort(function (a, b) {
            return Number(a.lessonId) - Number(b.lessonId);
        });
    }

    function getGameResults(progress) {
        return progress && Array.isArray(progress.gameHistory)
            ? progress.gameHistory.slice().sort(function (a, b) {
                return a.date.localeCompare(b.date);
            })
            : [];
    }

    function renderChart(history, chartId) {
        const sessions = (Array.isArray(history) ? history : [])
            .filter(function (item) {
                return item && Number.isFinite(Number(item.score));
            })
            .slice(-30);

        if (!sessions.length) {
            return '<div class="profile-chart-empty">' +
                '<p>За последние 30 дней игровых результатов пока нет.</p>' +
                '</div>';
        }

        const width = Math.max(360, sessions.length * 38 + 60);
        const height = 230;
        const left = 34;
        const right = width - 12;
        const top = 18;
        const bottom = 178;
        const plotHeight = bottom - top;
        const step = (right - left) / sessions.length;

        function yFor(score) {
            return bottom - Math.max(0, Math.min(100, Number(score))) / 100 * plotHeight;
        }

        const grid = [0, 25, 50, 75, 100].map(function (value) {
            const y = yFor(value);
            return '<g>' +
                '<line x1="' + left + '" y1="' + y + '" x2="' + right +
                    '" y2="' + y + '" stroke="var(--border)" stroke-dasharray="3 4"/>' +
                '<text x="' + (left - 7) + '" y="' + (y + 4) +
                    '" text-anchor="end" fill="var(--text-muted)" font-size="10">' +
                    value + '</text>' +
                '</g>';
        }).join('');

        const bars = sessions.map(function (session, index) {
            const barWidth = Math.max(5, Math.min(18, step * 0.62));
            const x = left + index * step + (step - barWidth) / 2;
            const y = yFor(session.score);
            const score = Math.round(Number(session.score));
            const label = formatDate(session.date);

            return '<g>' +
                '<rect x="' + x + '" y="' + y + '" width="' + barWidth +
                    '" height="' + (bottom - y) + '" rx="3" fill="var(--primary)">' +
                    '<title>' + escapeHtml(session.gameName || session.gameId || 'Игра') +
                    ': ' + score + ' баллов, ' + escapeHtml(label) + '</title>' +
                '</rect>' +
                (index % Math.max(1, Math.ceil(sessions.length / 10)) === 0
                    ? '<text x="' + (x + barWidth / 2) + '" y="' + (bottom + 17) +
                        '" text-anchor="middle" fill="var(--text-muted)" font-size="9">' +
                        escapeHtml(label.slice(0, 5)) + '</text>'
                    : '') +
                '</g>';
        }).join('');

        return '<div class="profile-chart-wrap">' +
            '<svg class="profile-score-chart" id="' + escapeHtml(chartId || 'profile-score-chart') +
                '" viewBox="0 0 ' + width + ' ' + height +
                '" role="img" aria-label="Игровые результаты за последние 30 дней">' +
                '<text x="' + left + '" y="11" fill="var(--text-muted)" font-size="10">Баллы</text>' +
                grid +
                '<line x1="' + left + '" y1="' + top + '" x2="' + left +
                    '" y2="' + bottom + '" stroke="var(--text-muted)"/>' +
                '<line x1="' + left + '" y1="' + bottom + '" x2="' + right +
                    '" y2="' + bottom + '" stroke="var(--text-muted)"/>' +
                bars +
                '<text x="' + ((left + right) / 2) + '" y="218" text-anchor="middle" ' +
                    'fill="var(--text-muted)" font-size="10">Игровые сессии по датам</text>' +
            '</svg>' +
        '</div>';
    }

    function renderAchievements(achievementIds) {
        const unlocked = new Set(Array.isArray(achievementIds) ? achievementIds : []);

        return '<div class="achievements-grid">' +
            Object.entries(ACHIEVEMENTS).map(function (entry) {
                const id = entry[0];
                const item = entry[1];
                const isUnlocked = unlocked.has(id);

                return '<article class="achievement-card ' +
                    (isUnlocked ? 'is-unlocked' : 'is-locked') + '">' +
                    '<span class="achievement-icon" aria-hidden="true">' +
                        escapeHtml(item.icon) +
                    '</span>' +
                    '<div class="achievement-content">' +
                        '<h4>' + escapeHtml(item.title) + '</h4>' +
                        '<p>' + escapeHtml(item.description) + '</p>' +
                    '</div>' +
                    '<span class="achievement-status">' +
                        (isUnlocked ? 'Открыто' : 'Заблокировано') +
                    '</span>' +
                '</article>';
            }).join('') +
        '</div>';
    }

    function renderLessonProgress(progress) {
        const lessons = progress && progress.completedLessons
            ? progress.completedLessons
            : {};

        const rows = Array.from({ length: TOTAL_LESSONS }, function (_, index) {
            const id = String(index + 1);
            const result = lessons[id];

            return '<div class="profile-lesson-row">' +
                '<span>' + getLessonName(id) + '</span>' +
                '<strong>' + (result ? formatScore(result.score) : '—') + '</strong>' +
                '<span class="profile-muted">' +
                    (result ? escapeHtml(formatDate(result.date)) : 'Не пройден') +
                '</span>' +
            '</div>';
        }).join('');

        const count = Object.keys(lessons).filter(function (id) {
            return Number(id) >= 1 && Number(id) <= TOTAL_LESSONS;
        }).length;

        return '<div class="profile-lesson-progress">' +
            '<div class="profile-progress-heading">' +
                '<strong>Пройдено уроков: ' + count + ' из ' + TOTAL_LESSONS + '</strong>' +
                '<span>' + Math.round(count / TOTAL_LESSONS * 100) + '%</span>' +
            '</div>' +
            '<div class="profile-progress-track" role="progressbar" ' +
                'aria-valuemin="0" aria-valuemax="' + TOTAL_LESSONS +
                '" aria-valuenow="' + count + '">' +
                '<span style="width:' + (count / TOTAL_LESSONS * 100) + '%"></span>' +
            '</div>' +
            '<div class="profile-lesson-list">' + rows + '</div>' +
        '</div>';
    }

    function renderDashboard(userId, includeIdentity) {
        const stats = getUserStatistics(userId);
        const progress = getUserProgress(userId);

        if (!stats || !progress) {
            return '<p class="empty-state">Статистика недоступна.</p>';
        }

        const lessonScores = stats.lessons.map(function (item) {
            return item.score;
        });
        const gameScores = stats.games.map(function (item) {
            return item.score;
        });
        const average = getAverage(lessonScores.concat(gameScores));
        const lessonCount = Object.keys(progress.completedLessons || {}).length;
        const achievements = stats.achievements || [];

        return (includeIdentity
            ? '<div class="profile-user-heading">' +
                '<div><span class="section-label">ЛИЧНАЯ СТАТИСТИКА</span>' +
                '<h3>' + escapeHtml(stats.user.name) + '</h3>' +
                '<p>' + escapeHtml(stats.user.roleName) +
                    (stats.user.groupName ? ' · ' + escapeHtml(stats.user.groupName) : '') +
                '</p></div>' +
                '<span class="profile-period-label">Последние 30 дней</span>' +
              '</div>'
            : '') +
            '<div class="profile-stats-grid">' +
                '<article class="stat-card profile-stat-lessons">' +
                    '<span class="stat-icon" aria-hidden="true">📚</span>' +
                    '<span class="stat-value">' + Math.min(lessonCount, TOTAL_LESSONS) +
                        '<small> / ' + TOTAL_LESSONS + '</small></span>' +
                    '<span class="stat-label">Пройдено уроков</span>' +
                    '<div class="profile-progress-track" role="progressbar" ' +
                        'aria-valuemin="0" aria-valuemax="' + TOTAL_LESSONS +
                        '" aria-valuenow="' + Math.min(lessonCount, TOTAL_LESSONS) + '">' +
                        '<span style="width:' +
                            (Math.min(lessonCount, TOTAL_LESSONS) / TOTAL_LESSONS * 100) +
                            '%"></span>' +
                    '</div>' +
                '</article>' +
                '<article class="stat-card profile-stat-average">' +
                    '<span class="stat-icon" aria-hidden="true">🎯</span>' +
                    '<span class="stat-value">' + formatScore(average) + '</span>' +
                    '<span class="stat-label">Средний балл</span>' +
                    '<div class="profile-average-details">' +
                        '<span>Уроки: <strong>' + formatScore(getAverage(lessonScores)) + '</strong></span>' +
                        '<span>Игры: <strong>' + formatScore(getAverage(gameScores)) + '</strong></span>' +
                    '</div>' +
                '</article>' +
                '<article class="stat-card profile-stat-achievements">' +
                    '<span class="stat-icon" aria-hidden="true">🏆</span>' +
                    '<span class="stat-value">' + achievements.length +
                        '<small> / ' + Object.keys(ACHIEVEMENTS).length + '</small></span>' +
                    '<span class="stat-label">Открыто достижений</span>' +
                '</article>' +
            '</div>' +
            '<section class="profile-panel">' +
                '<div class="profile-panel-header">' +
                    '<div><span class="section-label">УЧЕБНЫЙ ПРОГРЕСС</span>' +
                    '<h3>Результаты по урокам</h3></div>' +
                '</div>' +
                renderLessonProgress(progress) +
            '</section>' +
            '<section class="profile-panel">' +
                '<div class="profile-panel-header">' +
                    '<div><span class="section-label">ИГРОВАЯ АКТИВНОСТЬ</span>' +
                    '<h3>Игровые сессии за последние 30 дней</h3></div>' +
                    '<span class="profile-muted">' + stats.gameSessionsCount + ' сессий</span>' +
                '</div>' +
                renderChart(stats.games, 'profile-chart-' + escapeHtml(userId)) +
            '</section>' +
            '<section class="profile-panel">' +
                '<div class="profile-panel-header">' +
                    '<div><span class="section-label">НАГРАДЫ</span>' +
                    '<h3>Достижения</h3></div>' +
                    '<span class="achievement-count">' + achievements.length + ' / ' +
                        Object.keys(ACHIEVEMENTS).length + '</span>' +
                '</div>' +
                renderAchievements(achievements) +
            '</section>';
    }

    function renderLogin() {
        if (actions) actions.hidden = true;

        container.innerHTML =
            '<section class="profile-login-panel">' +
                '<div class="profile-panel-header">' +
                    '<div><span class="section-label">АВТОРИЗАЦИЯ</span>' +
                    '<h3>Вход в личный кабинет</h3>' +
                    '<p>Введите логин и пароль, выданные администратором.</p></div>' +
                '</div>' +
                '<div id="profile-login-form" class="profile-login-form" role="group" aria-label="Вход в личный кабинет">' +
                    '<label for="profile-login-name">Имя пользователя</label>' +
                    '<input id="profile-login-name" name="name" type="text" ' +
                        'autocomplete="username" required>' +
                    '<label for="profile-login-password">Пароль</label>' +
                    '<input id="profile-login-password" name="password" type="password" ' +
                        'autocomplete="current-password" required>' +
                    '<p class="profile-form-message" id="profile-login-message" ' +
                        'role="alert" aria-live="polite"></p>' +
                    '<button type="button" class="button button-primary" data-profile-action="login">Войти</button>' +
                '</div>' +
                '<div class="profile-demo-access">' +
                    '<h4>Демо-доступы для проверки</h4>' +
                    '<ul>' +
                        '<li><strong>admin</strong> / <code>1234</code> — администратор</li>' +
                        '<li><strong>Иванов И.И.</strong> / <code>1111</code> — преподаватель</li>' +
                        '<li><strong>Смирнов Алексей</strong> / <code>2222</code> — студент</li>' +
                    '</ul>' +
                '</div>' +
            '</section>';

        updateHeaderUser();
    }

    function updateHeaderUser() {
        const headerActions = document.querySelector('.header-actions');
        if (!headerActions) return;

        let status = document.getElementById('profile-header-user');
        const user = getCurrentUser();

        if (!user) {
            if (status) status.remove();
            return;
        }

        if (!status) {
            status = document.createElement('div');
            status.id = 'profile-header-user';
            status.className = 'profile-header-user';
            const profileButton = document.getElementById('nav-profile');
            if (profileButton && profileButton.parentNode === headerActions) {
                headerActions.insertBefore(status, profileButton);
            } else {
                headerActions.insertBefore(status, headerActions.firstChild);
            }
        }

        status.innerHTML =
            '<span class="profile-header-identity">' +
                '<strong>' + escapeHtml(user.name) + '</strong>' +
                '<small>' + escapeHtml(ROLE_NAMES[user.role] || user.role) + '</small>' +
            '</span>' +
            '<button type="button" class="button button-secondary profile-logout-button" ' +
                'data-profile-action="logout">Выйти</button>';
    }

    function renderAdminUsers() {
        const users = getUsers();
        const groups = getGroups();

        const rows = users.map(function (user) {
            const group = groups.find(function (item) {
                return item.id === user.groupId;
            });

            return '<tr>' +
                '<td class="sticky-first-column">' + escapeHtml(user.name) + '</td>' +
                '<td>' + escapeHtml(ROLE_NAMES[user.role] || user.role) + '</td>' +
                '<td>' + escapeHtml(group ? group.name : '—') + '</td>' +
                '<td><code>' + escapeHtml(user.password) + '</code></td>' +
                '<td><button type="button" class="button button-danger button-small" ' +
                    'data-profile-action="delete-user" data-user-id="' +
                    escapeHtml(user.id) + '"' +
                    (user.id === getCurrentUser().id ? ' disabled' : '') +
                    '>Удалить</button></td>' +
            '</tr>';
        }).join('');

        return '<section class="profile-panel">' +
            '<div class="profile-panel-header">' +
                '<div><span class="section-label">АДМИНИСТРИРОВАНИЕ</span>' +
                '<h3>Управление пользователями</h3></div>' +
            '</div>' +
            '<div id="admin-create-user-form" class="profile-admin-form" role="group" aria-label="Создание пользователя">' +
                '<div class="profile-form-field"><label for="admin-user-name">Имя</label>' +
                    '<input id="admin-user-name" name="name" type="text" required></div>' +
                '<div class="profile-form-field"><label for="admin-user-password">Пароль</label>' +
                    '<input id="admin-user-password" name="password" type="text" required></div>' +
                '<div class="profile-form-field"><label for="admin-user-role">Роль</label>' +
                    '<select id="admin-user-role" name="role">' +
                        '<option value="student">Студент</option>' +
                        '<option value="teacher">Преподаватель</option>' +
                        '<option value="admin">Администратор</option>' +
                    '</select></div>' +
                '<div class="profile-form-field" id="admin-user-group-field">' +
                    '<label for="admin-user-group">Группа</label>' +
                    '<select id="admin-user-group" name="groupId">' +
                        '<option value="">Без группы</option>' +
                        groups.map(function (group) {
                            return '<option value="' + escapeHtml(group.id) + '">' +
                                escapeHtml(group.name) + '</option>';
                        }).join('') +
                    '</select></div>' +
                '<button type="button" class="button button-primary" data-profile-action="create-user">Создать пользователя</button>' +
                '<p class="profile-form-message" id="admin-user-message" role="status"></p>' +
            '</form>' +
            '<div class="table-wrapper">' +
                '<table class="profile-data-table">' +
                    '<thead><tr><th class="sticky-first-column">Имя пользователя</th>' +
                    '<th>Роль</th><th>Группа</th><th>Пароль</th><th>Действие</th></tr></thead>' +
                    '<tbody>' + (rows || '<tr><td colspan="5">Пользователей пока нет.</td></tr>') + '</tbody>' +
                '</table>' +
            '</div>' +
        '</section>';
    }

    function renderAdminGroups() {
        const groups = getGroups();
        const teachers = getUsers().filter(function (user) {
            return user.role === 'teacher';
        });

        const rows = groups.map(function (group) {
            return '<tr>' +
                '<td class="sticky-first-column">' + escapeHtml(group.name) + '</td>' +
                '<td><select class="profile-inline-select" data-group-teacher="' +
                    escapeHtml(group.id) + '">' +
                    '<option value="">Не назначен</option>' +
                    teachers.map(function (teacher) {
                        return '<option value="' + escapeHtml(teacher.id) + '"' +
                            (teacher.id === group.teacherId ? ' selected' : '') + '>' +
                            escapeHtml(teacher.name) + '</option>';
                    }).join('') +
                '</select></td>' +
            '</tr>';
        }).join('');

        return '<section class="profile-panel">' +
            '<div class="profile-panel-header">' +
                '<div><span class="section-label">АДМИНИСТРИРОВАНИЕ</span>' +
                '<h3>Управление группами</h3></div>' +
            '</div>' +
            '<div id="admin-create-group-form" class="profile-admin-form" role="group" aria-label="Создание группы">' +
                '<div class="profile-form-field"><label for="admin-group-name">Название группы</label>' +
                    '<input id="admin-group-name" name="name" type="text" required></div>' +
                '<div class="profile-form-field"><label for="admin-group-teacher">Преподаватель</label>' +
                    '<select id="admin-group-teacher" name="teacherId">' +
                        '<option value="">Не назначен</option>' +
                        teachers.map(function (teacher) {
                            return '<option value="' + escapeHtml(teacher.id) + '">' +
                                escapeHtml(teacher.name) + '</option>';
                        }).join('') +
                    '</select></div>' +
                '<button type="button" class="button button-primary" data-profile-action="create-group">Создать группу</button>' +
                '<p class="profile-form-message" id="admin-group-message" role="status"></p>' +
            '</div>' +
            '<div class="table-wrapper">' +
                '<table class="profile-data-table">' +
                    '<thead><tr><th class="sticky-first-column">Группа</th><th>Закреплённый преподаватель</th></tr></thead>' +
                    '<tbody>' + (rows || '<tr><td colspan="2">Группы пока не созданы.</td></tr>') + '</tbody>' +
                '</table>' +
            '</div>' +
        '</section>';
    }

    function renderDailyTable(options) {
        const storage = getStorage();
        let rows = storage && typeof storage.getDailyStatistics === 'function'
            ? storage.getDailyStatistics(options)
            : [];

        // В таблице преподавателя показываются только студенты его групп.
        if (options.role === undefined) {
            rows = rows.filter(function (row) {
                return row.role === 'student';
            });
        }

        const games = getVisibleGames();
        const headers = games.map(function (game) {
            return '<th>' + escapeHtml(game.name) + '</th>';
        }).join('');

        const body = rows.map(function (row) {
            const lessonCells = Array.from({ length: TOTAL_LESSONS }, function (_, index) {
                const score = row.lessons[String(index + 1)];
                return '<td>' + (score === undefined ? '—' : formatScore(score)) + '</td>';
            }).join('');

            const gameCells = games.map(function (game) {
                const result = row.games[game.id];
                return '<td>' + (result ? formatScore(result.score) : '—') + '</td>';
            }).join('');

            const roleOrGroup = row.role === 'student'
                ? escapeHtml(row.groupName || 'Без группы')
                : escapeHtml(row.roleName);

            return '<tr>' +
                '<td class="sticky-first-column"><button type="button" ' +
                    'class="profile-table-link" data-profile-action="open-user" ' +
                    'data-user-id="' + escapeHtml(row.userId) + '">' +
                    escapeHtml(row.name) + '</button></td>' +
                '<td>' + roleOrGroup + '</td>' +
                lessonCells + gameCells +
            '</tr>';
        }).join('');

        return '<div class="table-wrapper">' +
            '<table class="profile-data-table profile-statistics-table">' +
                '<thead><tr><th class="sticky-first-column">' +
                    (options.role === undefined ? 'ФИО студента' : 'Имя пользователя') +
                '</th><th>' + (options.role === undefined ? 'Группа' : 'Роль / группа') +
                '</th>' +
                Array.from({ length: TOTAL_LESSONS }, function (_, index) {
                    return '<th>Урок ' + (index + 1) + '</th>';
                }).join('') +
                headers +
                '</tr></thead>' +
                '<tbody>' + (body || '<tr><td colspan="' + (2 + TOTAL_LESSONS + games.length) +
                    '">За выбранную дату результатов нет.</td></tr>') + '</tbody>' +
            '</table>' +
        '</div>';
    }

    function renderTeacherArea(user) {
        const groups = getGroups().filter(function (group) {
            return group.teacherId === user.id;
        });

        const date = selectedTeacherDate || getToday();

        return '<div class="profile-role-tabs" role="tablist" aria-label="Разделы преподавателя">' +
                '<button type="button" class="nav-tab ' +
                    (activeTeacherTab === 'personal' ? 'active' : '') +
                    '" data-profile-action="teacher-tab" data-tab="personal">Моя статистика</button>' +
                '<button type="button" class="nav-tab ' +
                    (activeTeacherTab === 'students' ? 'active' : '') +
                    '" data-profile-action="teacher-tab" data-tab="students">Статистика студентов моих групп</button>' +
            '</div>' +
            (activeTeacherTab === 'personal'
                ? renderDashboard(user.id, false)
                : '<section class="profile-panel">' +
                    '<div class="profile-panel-header">' +
                        '<div><span class="section-label">УЧЕБНАЯ ГРУППА</span>' +
                        '<h3>Статистика студентов моих групп</h3></div>' +
                    '</div>' +
                    '<div class="profile-filter-row">' +
                        '<div class="profile-form-field"><label for="teacher-stat-date">Дата</label>' +
                            '<input id="teacher-stat-date" type="date" value="' + escapeHtml(date) + '"></div>' +
                        '<div class="profile-form-field"><label for="teacher-stat-group">Группа</label>' +
                            '<select id="teacher-stat-group">' +
                                '<option value="all">Все мои группы</option>' +
                                groups.map(function (group) {
                                    return '<option value="' + escapeHtml(group.id) + '"' +
                                        (selectedTeacherGroup === group.id ? ' selected' : '') + '>' +
                                        escapeHtml(group.name) + '</option>';
                                }).join('') +
                            '</select></div>' +
                    '</div>' +
                    '<p class="profile-muted">Нажмите на ФИО, чтобы открыть подробную статистику студента за 30 дней.</p>' +
                    renderDailyTable({
                        date: date,
                        groupId: selectedTeacherGroup === 'all' ? undefined : selectedTeacherGroup,
                        role: undefined
                    }) +
                '</section>');
    }

    function renderAdminArea(user) {
        const date = selectedAdminDate || getToday();

        const tabs = '<div class="profile-role-tabs" role="tablist" aria-label="Разделы администратора">' +
            '<button type="button" class="nav-tab ' +
                (activeAdminTab === 'personal' ? 'active' : '') +
                '" data-profile-action="admin-tab" data-tab="personal">Моя статистика</button>' +
            '<button type="button" class="nav-tab ' +
                (activeAdminTab === 'management' ? 'active' : '') +
                '" data-profile-action="admin-tab" data-tab="management">Пользователи и группы</button>' +
            '<button type="button" class="nav-tab ' +
                (activeAdminTab === 'statistics' ? 'active' : '') +
                '" data-profile-action="admin-tab" data-tab="statistics">Общая статистика</button>' +
        '</div>';

        if (activeAdminTab === 'personal') {
            return tabs + renderDashboard(user.id, false);
        }

        if (activeAdminTab === 'management') {
            return tabs + renderAdminUsers() + renderAdminGroups();
        }

        return tabs +
            '<section class="profile-panel">' +
                '<div class="profile-panel-header">' +
                    '<div><span class="section-label">АНАЛИТИКА</span>' +
                    '<h3>Общая статистика пользователей</h3></div>' +
                '</div>' +
                '<div class="profile-filter-row">' +
                    '<div class="profile-form-field"><label for="admin-stat-date">Дата</label>' +
                        '<input id="admin-stat-date" type="date" value="' + escapeHtml(date) + '"></div>' +
                    '<div class="profile-form-field"><label for="admin-stat-role">Роль</label>' +
                        '<select id="admin-stat-role">' +
                            '<option value="all"' + (selectedAdminRole === 'all' ? ' selected' : '') + '>Все</option>' +
                            '<option value="student"' + (selectedAdminRole === 'student' ? ' selected' : '') + '>Студенты</option>' +
                            '<option value="teacher"' + (selectedAdminRole === 'teacher' ? ' selected' : '') + '>Преподаватели</option>' +
                            '<option value="admin"' + (selectedAdminRole === 'admin' ? ' selected' : '') + '>Администраторы</option>' +
                        '</select></div>' +
                '</div>' +
                '<p class="profile-muted">Нажмите на имя пользователя, чтобы открыть подробную статистику за последние 30 дней.</p>' +
                renderDailyTable({
                    date: date,
                    role: selectedAdminRole
                }) +
            '</section>';
    }

    function renderUserDetail(userId) {
        const stats = getUserStatistics(userId);

        if (!stats) {
            currentDetailUserId = null;
            renderProfile();
            return;
        }

        const backLabel = getCurrentUser().role === 'teacher'
            ? '← Назад к таблице'
            : '← Назад к общей статистике';

        container.innerHTML =
            '<div class="profile-detail-actions">' +
                '<button type="button" class="button button-secondary" ' +
                    'data-profile-action="back-to-dashboard">' +
                    backLabel +
                '</button>' +
            '</div>' +
            renderDashboard(userId, true);
    }

    function renderProfile() {
        if (!container) return;

        const storage = getStorage();

        if (!storage) {
            container.innerHTML = '<p class="empty-state">Модуль локального хранилища не загружен.</p>';
            return;
        }

        if (typeof storage.cleanupExpiredRecords === 'function') {
            storage.cleanupExpiredRecords();
        }

        const user = getCurrentUser();
        updateHeaderUser();

        const quickNavigation = document.querySelector('.quick-navigation');
        const profileSection = document.getElementById('profile-section');

        if (quickNavigation) {
            quickNavigation.hidden = !user;
        }

        if (profileSection) {
            profileSection.classList.toggle('is-login-view', !user);
        }

        if (!user) {
            currentDetailUserId = null;
            renderLogin();
            return;
        }

        if (actions) actions.hidden = user.role !== 'admin';

        if (currentDetailUserId) {
            renderUserDetail(currentDetailUserId);
            return;
        }

        if (user.role === 'student') {
            container.innerHTML = renderDashboard(user.id, true);
            return;
        }

        if (user.role === 'teacher') {
            container.innerHTML = renderTeacherArea(user);
            return;
        }

        if (user.role === 'admin') {
            container.innerHTML = renderAdminArea(user);
            return;
        }

        container.innerHTML = '<p class="empty-state">Неизвестная роль пользователя.</p>';
    }

    function setFormMessage(id, message, isError) {
        const element = document.getElementById(id);
        if (!element) return;

        element.textContent = message;
        element.classList.toggle('is-error', Boolean(isError));
        element.classList.toggle('is-success', Boolean(message) && !isError);
    }

    function notifyAuthChanged() {
        window.dispatchEvent(new CustomEvent('memorylab:auth-changed'));
    }

    function handleLogin() {
        const storage = getStorage();
        if (!storage || typeof storage.login !== 'function') return;

        const name = document.getElementById('profile-login-name');
        const password = document.getElementById('profile-login-password');
        if (!name || !password || !name.value.trim() || !password.value) {
            setFormMessage('profile-login-message', 'Введите имя пользователя и пароль.', true);
            return;
        }

        const result = storage.login(name.value, password.value);

        if (!result.success) {
            setFormMessage('profile-login-message', result.error || 'Не удалось войти.', true);
            return;
        }

        currentDetailUserId = null;
        activeTeacherTab = 'personal';
        activeAdminTab = 'personal';
        selectedTeacherGroup = 'all';
        selectedTeacherDate = getToday();
        selectedAdminDate = getToday();
        selectedAdminRole = 'all';

        renderProfile();
        notifyAuthChanged();
    }

    function handleLogout() {
        const storage = getStorage();
        if (!storage || typeof storage.logout !== 'function') return;

        storage.logout();
        currentDetailUserId = null;
        renderProfile();
        notifyAuthChanged();
    }

    function handleCreateUser() {
        const storage = getStorage();
        if (!storage || typeof storage.createUser !== 'function') return;

        const name = document.getElementById('admin-user-name');
        const password = document.getElementById('admin-user-password');
        const role = document.getElementById('admin-user-role');
        const group = document.getElementById('admin-user-group');
        if (!name || !password || !role || !name.value.trim() || !password.value.trim()) {
            setFormMessage('admin-user-message', 'Заполните имя пользователя и пароль.', true);
            return;
        }

        const result = storage.createUser({
            name: name.value,
            password: password.value,
            role: role.value,
            groupId: group ? group.value : ''
        });

        if (!result.success) {
            setFormMessage('admin-user-message', result.error || 'Не удалось создать пользователя.', true);
            return;
        }

        renderProfile();
    }

    function handleCreateGroup() {
        const storage = getStorage();
        if (!storage || typeof storage.createGroup !== 'function') return;

        const name = document.getElementById('admin-group-name');
        const teacher = document.getElementById('admin-group-teacher');
        if (!name || !name.value.trim()) {
            setFormMessage('admin-group-message', 'Введите название группы.', true);
            return;
        }

        const result = storage.createGroup({
            name: name.value,
            teacherId: teacher ? teacher.value : ''
        });

        if (!result.success) {
            setFormMessage('admin-group-message', result.error || 'Не удалось создать группу.', true);
            return;
        }

        renderProfile();
    }

    function handleDeleteUser(userId) {
        const user = getStorage().getUserById(userId);
        if (!user) return;

        if (!window.confirm('Удалить пользователя «' + user.name +
            '» и всю его статистику? Это действие нельзя отменить.')) {
            return;
        }

        const result = getStorage().deleteUser(userId);

        if (!result.success) {
            window.alert(result.error || 'Не удалось удалить пользователя.');
            return;
        }

        renderProfile();
    }

    function handleRestoreDemo() {
        const storage = getStorage();

        if (!storage || typeof storage.restoreDemoDatabase !== 'function') {
            window.alert('Функция восстановления демо-базы недоступна.');
            return;
        }

        if (!window.confirm(
            'Восстановить демо-базу? Текущие пользователи, группы и результаты будут заменены демонстрационными данными.'
        )) {
            return;
        }

        const result = storage.restoreDemoDatabase();

        if (!result.success) {
            window.alert(result.error || 'Не удалось восстановить демо-базу.');
            return;
        }

        currentDetailUserId = null;
        renderProfile();
    }

    function handleActionClick(button) {
        const action = button.dataset.profileAction;

        if (action === 'logout') {
            handleLogout();
        } else if (action === 'open-user') {
            if (getCurrentUser() && getCurrentUser().role === 'admin') {
                activeAdminTab = 'statistics';
            }
            currentDetailUserId = button.dataset.userId;
            renderProfile();
            container.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (action === 'back-to-dashboard') {
            currentDetailUserId = null;
            renderProfile();
        } else if (action === 'teacher-tab') {
            activeTeacherTab = button.dataset.tab === 'students' ? 'students' : 'personal';
            renderProfile();
        } else if (action === 'admin-tab') {
            const tab = button.dataset.tab;
            activeAdminTab = ['personal', 'management', 'statistics'].includes(tab)
                ? tab
                : 'personal';
            currentDetailUserId = null;
            renderProfile();
        } else if (action === 'delete-user') {
            handleDeleteUser(button.dataset.userId);
        }
    }

    function handleChange(target) {
        if (target.id === 'admin-user-role') {
            const groupField = document.getElementById('admin-user-group-field');
            if (groupField) {
                groupField.hidden = target.value !== 'student';
            }
        }

        if (target.matches('[data-group-teacher]')) {
            const result = getStorage().updateGroup(
                target.dataset.groupTeacher,
                { teacherId: target.value }
            );

            if (!result.success) {
                window.alert(result.error || 'Не удалось назначить преподавателя.');
                renderProfile();
            }
        }

        if (target.id === 'teacher-stat-date') {
            selectedTeacherDate = target.value || getToday();
            renderProfile();
        }

        if (target.id === 'teacher-stat-group') {
            selectedTeacherGroup = target.value || 'all';
            renderProfile();
        }

        if (target.id === 'admin-stat-date') {
            selectedAdminDate = target.value || getToday();
            renderProfile();
        }

        if (target.id === 'admin-stat-role') {
            selectedAdminRole = target.value || 'all';
            renderProfile();
        }
    }

    function handleProfileAction(action) {
        if (action === 'login') handleLogin();
        else if (action === 'create-user') handleCreateUser();
        else if (action === 'create-group') handleCreateGroup();
    }

    function handleProfileEnter(event) {
        if (event.key !== 'Enter') return;
        const target = event.target;
        if (!target || !target.closest) return;

        if (target.closest('#profile-login-form')) {
            event.preventDefault();
            handleLogin();
        } else if (target.closest('#admin-create-user-form')) {
            event.preventDefault();
            handleCreateUser();
        } else if (target.closest('#admin-create-group-form')) {
            event.preventDefault();
            handleCreateGroup();
        }
    }

    function bindEvents() {
        if (container && !container.dataset.profileEventsBound) {
            container.addEventListener('click', function (event) {
                const button = event.target.closest('[data-profile-action]');
                if (!button) return;
                const action = button.dataset.profileAction;
                if (['login', 'create-user', 'create-group'].includes(action)) {
                    handleProfileAction(action);
                } else {
                    handleActionClick(button);
                }
            });

            container.addEventListener('keydown', handleProfileEnter);

            container.addEventListener('change', function (event) {
                handleChange(event.target);
            });

            container.dataset.profileEventsBound = 'true';
        }

        if (demoButton && !demoButton.dataset.profileBound) {
            demoButton.textContent = '↻ Восстановить демо-базу';
            demoButton.addEventListener('click', handleRestoreDemo);
            demoButton.dataset.profileBound = 'true';
        }

        if (actions) {
            actions.hidden = true;
        }

        if (!document.body.dataset.profileHeaderEventsBound) {
            document.body.addEventListener('click', function (event) {
                const logoutButton = event.target.closest(
                    '[data-profile-action="logout"]'
                );
                if (logoutButton) handleLogout();
            });
            document.body.dataset.profileHeaderEventsBound = 'true';
        }
    }

    function initProfile() {
        if (!container) return;

        bindEvents();
        renderProfile();

        window.addEventListener('memorylab:progress-updated', renderProfile);

        window.addEventListener('storage', function (event) {
            if (event.key === STORAGE_KEY) {
                renderProfile();
            }
        });
    }

    window.MemoryProfile = Object.freeze({
        init: initProfile,
        render: renderProfile,
        updateHeader: updateHeaderUser
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initProfile, { once: true });
    } else {
        initProfile();
    }
})();