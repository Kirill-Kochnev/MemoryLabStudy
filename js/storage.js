(() => {
    'use strict';

    const STORAGE_KEY = 'mindforge_db';
    const THEME_KEY = 'mindforge_theme';
    const TOTAL_LESSONS = 5;
    const DAY_MS = 24 * 60 * 60 * 1000;

    const ROLE_NAMES = {
        admin: 'Администратор',
        teacher: 'Преподаватель',
        student: 'Студент'
    };

    const GAME_CATALOG = [
        { id: 'pairs', name: 'Поиск пар', aliases: ['поиск пар'] },
        { id: 'number', name: 'Запомни число', aliases: ['запомни число'] },
        { id: 'words', name: 'Словесная цепочка', aliases: ['словесная цепочка'] },
        { id: 'matrix', name: 'Матрица памяти', aliases: ['матрица памяти'] },
        { id: 'change', name: 'Найди изменение', aliases: ['найди изменение'] },
        { id: 'route', name: 'Маршрут', aliases: ['маршрут'] }
    ];

    const ACHIEVEMENTS = {
        first_lesson: { title: 'Первый шаг', description: 'Пройден первый урок' },
        all_lessons: { title: 'Знаток памяти', description: 'Пройдены все 5 уроков' },
        perfect_score: { title: 'Идеальный результат', description: 'Получено 100 баллов за тест' },
        pro_game: { title: 'Профессионал', description: 'Завершена тренировка на уровне «Профи»' },
        five_games: { title: 'Начинающий игрок', description: 'Проведено не менее 5 тренировок' }
    };

    function createEmptyDatabase() {
        return { currentUserId: null, groups: [], users: [], progress: {} };
    }

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function localDate(date) {
        const d = date instanceof Date ? date : new Date(date);
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
    }

    function getToday() {
        return localDate(new Date());
    }

    function validDate(value) {
        return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
            !Number.isNaN(new Date(value + 'T00:00:00').getTime());
    }

    function cutoffDate(days) {
        const date = new Date();
        date.setHours(0, 0, 0, 0);
        date.setDate(date.getDate() - days);
        return localDate(date);
    }

    function makeId(prefix) {
        return prefix + '_' + Date.now().toString(36) + '_' +
            Math.random().toString(36).slice(2, 9);
    }

    function normalizeDatabase(source) {
        const data = source && typeof source === 'object' && !Array.isArray(source)
            ? source
            : createEmptyDatabase();

        const normalized = {
            currentUserId: typeof data.currentUserId === 'string' ? data.currentUserId : null,
            groups: Array.isArray(data.groups) ? data.groups.filter(group =>
                group && typeof group.id === 'string' && typeof group.name === 'string'
            ).map(group => ({
                id: group.id,
                name: group.name,
                teacherId: typeof group.teacherId === 'string' ? group.teacherId : ''
            })) : [],
            users: Array.isArray(data.users) ? data.users.filter(user =>
                user && typeof user.id === 'string' && typeof user.name === 'string' &&
                ['admin', 'teacher', 'student'].includes(user.role)
            ).map(user => ({
                id: user.id,
                name: user.name,
                password: String(user.password == null ? '' : user.password),
                role: user.role,
                ...(user.role === 'student' && user.groupId ? { groupId: String(user.groupId) } : {})
            })) : [],
            progress: {}
        };

        const validUserIds = new Set(normalized.users.map(user => user.id));
        const sourceProgress = data.progress && typeof data.progress === 'object'
            ? data.progress
            : {};

        Object.keys(sourceProgress).forEach(userId => {
            if (!validUserIds.has(userId)) return;
            const item = sourceProgress[userId] || {};
            const completedLessons = {};
            const sourceLessons = item.completedLessons || {};

            if (sourceLessons && typeof sourceLessons === 'object') {
                Object.keys(sourceLessons).forEach(lessonId => {
                    const result = sourceLessons[lessonId];
                    const score = Number(result && result.score);
                    if (Number.isFinite(score) && score >= 0 && score <= 100 && validDate(result.date)) {
                        completedLessons[String(lessonId)] = {
                            score: Math.round(score),
                            date: result.date
                        };
                    }
                });
            }

            const gameHistory = Array.isArray(item.gameHistory)
                ? item.gameHistory.filter(session => session &&
                    typeof session.gameId === 'string' &&
                    typeof session.gameName === 'string' &&
                    typeof session.level === 'string' &&
                    validDate(session.date) &&
                    Number.isFinite(Number(session.score))
                ).map(session => ({
                    date: session.date,
                    gameId: session.gameId,
                    gameName: session.gameName,
                    level: session.level,
                    score: Math.max(0, Math.min(100, Math.round(Number(session.score))))
                }))
                : [];

            normalized.progress[userId] = {
                completedLessons,
                gameHistory,
                achievements: Array.isArray(item.achievements)
                    ? Array.from(new Set(item.achievements.filter(id =>
                        Object.prototype.hasOwnProperty.call(ACHIEVEMENTS, id)
                    )))
                    : []
            };
        });

        if (!normalized.users.some(user => user.id === normalized.currentUserId)) {
            normalized.currentUserId = null;
        }

        return normalized;
    }

    // Некоторые образовательные платформы запускают сайт во встроенном iframe
    // с ограниченным доступом к Web Storage. В таком случае используем память
    // текущей вкладки, чтобы интерфейс и учебные сценарии не прекращали работу.
    let memoryDatabase = null;
    let memoryOnlyMode = false;
    let storageWarningShown = false;
    const memoryValues = new Map();

    function getBrowserStorage() {
        try {
            return typeof window !== 'undefined' ? window.localStorage : null;
        } catch (error) {
            memoryOnlyMode = true;
            return null;
        }
    }

    function warnMemoryOnly(error) {
        memoryOnlyMode = true;
        if (!storageWarningShown) {
            storageWarningShown = true;
            console.warn(
                '[MemoryLab] Браузерное хранилище недоступно. Данные будут доступны только до закрытия или перезагрузки вкладки.',
                error || ''
            );
        }
    }

    function readAuxiliaryValue(key) {
        if (memoryValues.has(key)) return memoryValues.get(key);
        if (memoryOnlyMode) return null;
        try {
            const storage = getBrowserStorage();
            if (!storage) return memoryValues.has(key) ? memoryValues.get(key) : null;
            return storage.getItem(key);
        } catch (error) {
            warnMemoryOnly(error);
            return memoryValues.has(key) ? memoryValues.get(key) : null;
        }
    }

    function writeAuxiliaryValue(key, value) {
        memoryValues.set(key, String(value));
        if (memoryOnlyMode) return true;
        try {
            const storage = getBrowserStorage();
            if (!storage) {
                warnMemoryOnly();
                return true;
            }
            storage.setItem(key, String(value));
            return true;
        } catch (error) {
            warnMemoryOnly(error);
            return true;
        }
    }

    function readRaw() {
        if (memoryOnlyMode && memoryDatabase) return clone(memoryDatabase);
        try {
            const storage = getBrowserStorage();
            if (!storage) {
                warnMemoryOnly();
                return memoryDatabase ? clone(memoryDatabase) : createEmptyDatabase();
            }
            const raw = storage.getItem(STORAGE_KEY);
            if (raw) {
                memoryDatabase = normalizeDatabase(JSON.parse(raw));
                return clone(memoryDatabase);
            }
            return memoryDatabase ? clone(memoryDatabase) : createEmptyDatabase();
        } catch (error) {
            warnMemoryOnly(error);
            return memoryDatabase ? clone(memoryDatabase) : createEmptyDatabase();
        }
    }

    function writeRaw(database) {
        const normalized = normalizeDatabase(database);
        memoryDatabase = normalized;
        if (memoryOnlyMode) return true;
        try {
            const storage = getBrowserStorage();
            if (!storage) {
                warnMemoryOnly();
                return true;
            }
            storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
            return true;
        } catch (error) {
            warnMemoryOnly(error);
            // Сохранение успешно для текущей вкладки, но не переживёт её перезагрузку.
            return true;
        }
    }

    function getStorageMode() {
        return memoryOnlyMode ? 'memory' : 'local';
    }

    function ensureProgress(database, userId) {
        if (!database.progress[userId]) {
            database.progress[userId] = {
                completedLessons: {},
                gameHistory: [],
                achievements: []
            };
        }
        return database.progress[userId];
    }

    function cleanupDatabase(database) {
        const minDate = cutoffDate(30);
        database.users.forEach(user => {
            const progress = ensureProgress(database, user.id);
            Object.keys(progress.completedLessons).forEach(lessonId => {
                if (progress.completedLessons[lessonId].date < minDate) {
                    delete progress.completedLessons[lessonId];
                }
            });
            progress.gameHistory = progress.gameHistory.filter(session => session.date >= minDate);
        });
        return database;
    }

    function cleanupExpiredRecords() {
        const database = cleanupDatabase(readRaw());
        return writeRaw(database);
    }

    function getData() {
        return clone(readRaw());
    }

    function getCurrentUser() {
        const database = readRaw();
        const user = database.users.find(item => item.id === database.currentUserId);
        if (!user) return null;
        const group = database.groups.find(item => item.id === user.groupId);
        return {
            ...clone(user),
            roleName: ROLE_NAMES[user.role],
            groupName: group ? group.name : ''
        };
    }

    function getUserById(userId) {
        const database = readRaw();
        const user = database.users.find(item => item.id === userId);
        if (!user) return null;
        const group = database.groups.find(item => item.id === user.groupId);
        return { ...clone(user), roleName: ROLE_NAMES[user.role], groupName: group ? group.name : '' };
    }

    function getUsers() {
        return clone(readRaw().users);
    }

    function getGroups() {
        return clone(readRaw().groups);
    }

    function getUserProgress(userId) {
        const database = readRaw();
        if (!database.users.some(user => user.id === userId)) return null;
        return clone(ensureProgress(database, userId));
    }

    function updateAchievements(progress) {
        const unlocked = new Set(progress.achievements || []);
        const lessons = progress.completedLessons || {};
        const history = progress.gameHistory || [];
        if (Object.keys(lessons).length > 0) unlocked.add('first_lesson');
        if (Array.from({ length: TOTAL_LESSONS }, (_, i) => String(i + 1))
            .every(id => Object.prototype.hasOwnProperty.call(lessons, id))) {
            unlocked.add('all_lessons');
        }
        if (Object.values(lessons).some(item => Number(item.score) === 100)) {
            unlocked.add('perfect_score');
        }
        if (history.some(item => item.level.toLocaleLowerCase('ru-RU') === 'профи')) {
            unlocked.add('pro_game');
        }
        if (history.length >= 5) unlocked.add('five_games');
        progress.achievements = Array.from(unlocked);
    }

    function saveLessonResult(lessonId, score) {
        const database = readRaw();
        const userId = database.currentUserId;
        const numericScore = Number(score);
        const id = String(lessonId == null ? '' : lessonId).trim();
        if (!userId || !id || !Number.isFinite(numericScore) || numericScore < 0 || numericScore > 100) {
            return false;
        }

        cleanupDatabase(database);
        const progress = ensureProgress(database, userId);
        const previous = progress.completedLessons[id];
        if (!previous || numericScore > previous.score || previous.date !== getToday()) {
            progress.completedLessons[id] = { score: Math.round(numericScore), date: getToday() };
        }
        updateAchievements(progress);
        const saved = writeRaw(database);
        if (saved) dispatchProgressUpdated();
        return saved;
    }

    function resolveGame(gameName) {
        const name = String(gameName || '').trim();
        const normalized = name.toLocaleLowerCase('ru-RU');
        const found = GAME_CATALOG.find(game =>
            game.name.toLocaleLowerCase('ru-RU') === normalized ||
            game.aliases.includes(normalized)
        );
        return found || { id: normalized.replace(/\s+/g, '_') || 'unknown', name: name || 'Игра' };
    }

    function saveGameResult(gameName, level, score) {
        const database = readRaw();
        const userId = database.currentUserId;
        const difficulty = String(level || '').trim();
        const numericScore = Number(score);
        if (!userId || !difficulty || !Number.isFinite(numericScore) || numericScore < 0 || numericScore > 100) {
            return false;
        }

        cleanupDatabase(database);
        const game = resolveGame(gameName);
        const progress = ensureProgress(database, userId);
        progress.gameHistory.push({
            date: getToday(),
            gameId: game.id,
            gameName: game.name,
            level: difficulty,
            score: Math.round(numericScore)
        });
        updateAchievements(progress);
        const saved = writeRaw(database);
        if (saved) dispatchProgressUpdated();
        return saved;
    }

    function dispatchProgressUpdated() {
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            window.dispatchEvent(new CustomEvent('memorylab:progress-updated'));
        }
    }

    function getUserStatistics(userId) {
        const database = cleanupDatabase(readRaw());
        const user = database.users.find(item => item.id === userId);
        if (!user) return null;
        const group = database.groups.find(item => item.id === user.groupId);
        const progress = ensureProgress(database, userId);
        const lessons = Object.entries(progress.completedLessons).map(([id, result]) => ({
            lessonId: id,
            score: result.score,
            date: result.date
        })).sort((a, b) => Number(a.lessonId) - Number(b.lessonId));
        const games = progress.gameHistory.slice().sort((a, b) =>
            a.date.localeCompare(b.date)
        );
        return {
            user: {
                id: user.id,
                name: user.name,
                role: user.role,
                roleName: ROLE_NAMES[user.role],
                groupName: group ? group.name : ''
            },
            lessons,
            games,
            gameSessionsCount: games.length,
            achievements: clone(progress.achievements)
        };
    }

    function getAvailableGamesForStatistics() {
        const database = readRaw();
        const map = new Map(GAME_CATALOG.map(game => [game.id, { id: game.id, name: game.name }]));
        Object.values(database.progress).forEach(progress => {
            (progress.gameHistory || []).forEach(session => {
                if (session.gameId && !map.has(session.gameId)) {
                    map.set(session.gameId, { id: session.gameId, name: session.gameName || session.gameId });
                }
            });
        });
        return Array.from(map.values());
    }

    function getDailyStatistics(options) {
        const settings = options || {};
        const date = validDate(settings.date) ? settings.date : getToday();
        const database = cleanupDatabase(readRaw());
        const currentUser = database.users.find(user => user.id === database.currentUserId);
        let users = database.users.slice();

        if (settings.role && settings.role !== 'all') {
            users = users.filter(user => user.role === settings.role);
        }

        if (currentUser && currentUser.role === 'teacher' && settings.role === undefined) {
            const groupIds = database.groups
                .filter(group => group.teacherId === currentUser.id)
                .filter(group => !settings.groupId || group.id === settings.groupId)
                .map(group => group.id);
            users = users.filter(user => user.role === 'student' && groupIds.includes(user.groupId));
        } else if (settings.groupId) {
            users = users.filter(user => user.groupId === settings.groupId);
        }

        return users.map(user => {
            const progress = ensureProgress(database, user.id);
            const lessons = {};
            Object.entries(progress.completedLessons).forEach(([id, result]) => {
                if (result.date === date) lessons[id] = result.score;
            });
            const games = {};
            progress.gameHistory.filter(session => session.date === date).forEach(session => {
                const previous = games[session.gameId];
                if (!previous || session.score > previous.score) {
                    games[session.gameId] = {
                        score: session.score,
                        gameName: session.gameName,
                        level: session.level
                    };
                }
            });
            const group = database.groups.find(item => item.id === user.groupId);
            return {
                userId: user.id,
                name: user.name,
                role: user.role,
                roleName: ROLE_NAMES[user.role],
                groupName: group ? group.name : '',
                lessons,
                games
            };
        }).filter(row => Object.keys(row.lessons).length || Object.keys(row.games).length);
    }

    function login(name, password) {
        const database = readRaw();
        const normalizedName = String(name || '').trim().toLocaleLowerCase('ru-RU');
        const user = database.users.find(item =>
            item.name.trim().toLocaleLowerCase('ru-RU') === normalizedName &&
            item.password === String(password == null ? '' : password)
        );
        if (!user) return { success: false, error: 'Неверное имя пользователя или пароль.' };
        database.currentUserId = user.id;
        cleanupDatabase(database);
        if (!writeRaw(database)) return { success: false, error: 'Не удалось сохранить состояние входа.' };
        return { success: true, user: clone(user) };
    }

    function logout() {
        const database = readRaw();
        database.currentUserId = null;
        return writeRaw(database);
    }

    function createUser(input) {
        const data = input || {};
        const name = String(data.name || '').trim();
        const password = String(data.password == null ? '' : data.password);
        const role = data.role;
        if (!name || !password) return { success: false, error: 'Укажите имя и пароль.' };
        if (!['admin', 'teacher', 'student'].includes(role)) {
            return { success: false, error: 'Выберите корректную роль.' };
        }

        const database = readRaw();
        if (database.users.some(user => user.name.toLocaleLowerCase('ru-RU') === name.toLocaleLowerCase('ru-RU'))) {
            return { success: false, error: 'Пользователь с таким именем уже существует.' };
        }
        if (role === 'student' && data.groupId &&
            !database.groups.some(group => group.id === data.groupId)) {
            return { success: false, error: 'Выбранная группа не найдена.' };
        }

        const user = {
            id: makeId('user'),
            name,
            password,
            role,
            ...(role === 'student' && data.groupId ? { groupId: String(data.groupId) } : {})
        };
        database.users.push(user);
        ensureProgress(database, user.id);
        return writeRaw(database)
            ? { success: true, user: clone(user) }
            : { success: false, error: 'Не удалось сохранить пользователя.' };
    }

    function deleteUser(userId) {
        const database = readRaw();
        const user = database.users.find(item => item.id === userId);
        if (!user) return { success: false, error: 'Пользователь не найден.' };
        if (userId === database.currentUserId) return { success: false, error: 'Нельзя удалить текущую учётную запись.' };
        if (user.role === 'admin' && database.users.filter(item => item.role === 'admin').length <= 1) {
            return { success: false, error: 'Нельзя удалить последнего администратора.' };
        }

        database.users = database.users.filter(item => item.id !== userId);
        delete database.progress[userId];
        database.groups.forEach(group => {
            if (group.teacherId === userId) group.teacherId = '';
        });
        return writeRaw(database)
            ? { success: true }
            : { success: false, error: 'Не удалось удалить пользователя.' };
    }

    function createGroup(input) {
        const data = input || {};
        const name = String(data.name || '').trim();
        const teacherId = String(data.teacherId || '');
        if (!name) return { success: false, error: 'Укажите название группы.' };

        const database = readRaw();
        if (database.groups.some(group => group.name.toLocaleLowerCase('ru-RU') === name.toLocaleLowerCase('ru-RU'))) {
            return { success: false, error: 'Группа с таким названием уже существует.' };
        }
        if (teacherId && !database.users.some(user => user.id === teacherId && user.role === 'teacher')) {
            return { success: false, error: 'Выбранный преподаватель не найден.' };
        }
        database.groups.push({ id: makeId('group'), name, teacherId });
        return writeRaw(database)
            ? { success: true }
            : { success: false, error: 'Не удалось создать группу.' };
    }

    function updateGroup(groupId, changes) {
        const database = readRaw();
        const group = database.groups.find(item => item.id === groupId);
        if (!group) return { success: false, error: 'Группа не найдена.' };
        const teacherId = String(changes && changes.teacherId || '');
        if (teacherId && !database.users.some(user => user.id === teacherId && user.role === 'teacher')) {
            return { success: false, error: 'Можно назначить только пользователя с ролью преподавателя.' };
        }
        group.teacherId = teacherId;
        return writeRaw(database)
            ? { success: true }
            : { success: false, error: 'Не удалось обновить группу.' };
    }

    function buildDemoDatabase() {
        const database = createEmptyDatabase();
        const admin = { id: 'demo_admin', name: 'admin', password: '1234', role: 'admin' };
        const teacher1 = { id: 'demo_teacher_1', name: 'Иванов И.И.', password: '1111', role: 'teacher' };
        const teacher2 = { id: 'demo_teacher_2', name: 'Петров П.П.', password: '3333', role: 'teacher' };
        const students = [
            { id: 'demo_student_1', name: 'Смирнов Алексей', password: '2222', role: 'student', groupId: 'demo_group_1' },
            { id: 'demo_student_2', name: 'Кузнецова Мария', password: '4444', role: 'student', groupId: 'demo_group_1' },
            { id: 'demo_student_3', name: 'Соколов Дмитрий', password: '5555', role: 'student', groupId: 'demo_group_2' },
            { id: 'demo_student_4', name: 'Попова Анна', password: '6666', role: 'student', groupId: 'demo_group_2' }
        ];
        database.users = [admin, teacher1, teacher2, ...students];
        database.groups = [
            { id: 'demo_group_1', name: 'Группа А', teacherId: teacher1.id },
            { id: 'demo_group_2', name: 'Группа Б', teacherId: teacher2.id }
        ];

        const today = new Date();
        database.users.forEach((user, userIndex) => {
            const progress = ensureProgress(database, user.id);
            for (let offset = 15; offset >= 0; offset--) {
                const date = new Date(today);
                date.setDate(date.getDate() - offset);
                const dateString = localDate(date);
                if ((offset + userIndex) % 3 !== 0) {
                    const lessonId = String(((offset + userIndex) % TOTAL_LESSONS) + 1);
                    progress.completedLessons[lessonId] = {
                        score: 60 + ((offset * 7 + userIndex * 9) % 41),
                        date: dateString
                    };
                }
                if ((offset + userIndex) % 2 === 0 || offset === 0) {
                    const game = GAME_CATALOG[(offset + userIndex) % GAME_CATALOG.length];
                    progress.gameHistory.push({
                        date: dateString,
                        gameId: game.id,
                        gameName: game.name,
                        level: ['Новичок', 'Любитель', 'Профи'][(offset + userIndex) % 3],
                        score: 55 + ((offset * 5 + userIndex * 11) % 46)
                    });
                }
            }
            updateAchievements(progress);
        });
        return database;
    }

    function restoreDemoDatabase() {
        const database = buildDemoDatabase();
        return writeRaw(database)
            ? { success: true }
            : { success: false, error: 'Не удалось восстановить демонстрационную базу.' };
    }

    function ensureInitialDatabase() {
        let database;
        try {
            const storage = getBrowserStorage();
            const existing = storage ? storage.getItem(STORAGE_KEY) : null;
            if (existing) {
                database = normalizeDatabase(JSON.parse(existing));
                if (!database.users.length) database = buildDemoDatabase();
            } else {
                database = buildDemoDatabase();
            }
        } catch (error) {
            warnMemoryOnly(error);
            database = memoryDatabase || buildDemoDatabase();
        }
        cleanupDatabase(database);
        writeRaw(database);
    }

    function saveLastViewedLesson(lessonId) {
        const database = readRaw();
        if (!database.currentUserId) return false;
        const id = String(lessonId == null ? '' : lessonId).trim();
        if (!id) return false;
        try {
            return writeAuxiliaryValue('mindforge_last_lesson_' + database.currentUserId, id);
        } catch (error) {
            return false;
        }
    }

    function getLastViewedLesson() {
        const database = readRaw();
        if (!database.currentUserId) return null;
        try {
            return readAuxiliaryValue('mindforge_last_lesson_' + database.currentUserId);
        } catch (error) {
            return null;
        }
    }

    function saveLastEnteredGame(gameId) {
        const database = readRaw();
        if (!database.currentUserId) return false;
        const id = String(gameId == null ? '' : gameId).trim();
        if (!id) return false;
        try {
            return writeAuxiliaryValue('mindforge_last_game_' + database.currentUserId, id);
        } catch (error) {
            return false;
        }
    }

    function getLastEnteredGame() {
        const database = readRaw();
        if (!database.currentUserId) return null;
        try {
            return readAuxiliaryValue('mindforge_last_game_' + database.currentUserId);
        } catch (error) {
            return null;
        }
    }

    function getTheme() {
        try {
            return readAuxiliaryValue(THEME_KEY) === 'dark' ? 'dark' : 'light';
        } catch (error) {
            return 'light';
        }
    }

    function saveTheme(theme) {
        if (theme !== 'light' && theme !== 'dark') return false;
        try {
            return writeAuxiliaryValue(THEME_KEY, theme);
        } catch (error) {
            return false;
        }
    }

    function applyTheme() {
        const theme = getTheme();
        if (typeof document !== 'undefined') {
            document.documentElement.setAttribute('data-theme', theme);
        }
        return theme;
    }

    function toggleTheme() {
        const next = getTheme() === 'dark' ? 'light' : 'dark';
        saveTheme(next);
        applyTheme();
        return next;
    }

    ensureInitialDatabase();
    cleanupExpiredRecords();

    window.StorageManager = Object.freeze({
        getData,
        getToday,
        getCurrentUser,
        getUserById,
        getUsers,
        getGroups,
        getUserProgress,
        getUserStatistics,
        getAvailableGamesForStatistics,
        getDailyStatistics,
        login,
        logout,
        createUser,
        deleteUser,
        createGroup,
        updateGroup,
        restoreDemoDatabase,
        cleanupExpiredRecords,
        saveLessonResult,
        saveGameResult,
        saveLastViewedLesson,
        getLastViewedLesson,
        saveLastEnteredGame,
        getLastEnteredGame,
        getTheme,
        saveTheme,
        getStorageMode,
        applyTheme,
        toggleTheme,
        getAchievements: () => clone(ACHIEVEMENTS)
    });
})();