'use strict';

/**
 * StorageManager
 * Управление сохранением прогресса образовательной платформы MindForge.
 *
 * Ключ localStorage: mindforge_data
 *
 * Структура данных:
 * {
 *   theme: 'light' | 'dark',
 *   completedLessons: {
 *     [lessonId]: bestScore
 *   },
 *   gameHistory: [
 *     { date: 'DD.MM', game: 'Название', level: 'Новичок', score: 85 }
 *   ],
 *   achievements: ['first_lesson', ...]
 * }
 */

const StorageManager = (() => {
    const STORAGE_KEY = 'mindforge_data';
    const MAX_GAME_HISTORY = 15;
    const TOTAL_LESSONS = 5;

    const DEFAULT_DATA = {
        theme: 'light',
        completedLessons: {},
        gameHistory: [],
        achievements: [],
        lastViewedLessonId: null,
        lastEnteredGameId: null
    };

    const ACHIEVEMENTS = {
        first_lesson: {
            title: 'Первый шаг',
            description: 'Пройден первый урок'
        },
        all_lessons: {
            title: 'Знаток памяти',
            description: 'Пройдены все 5 уроков'
        },
        perfect_score: {
            title: 'Идеальный результат',
            description: 'Получено 100% в тесте'
        },
        pro_game: {
            title: 'Профессионал',
            description: 'Сыграна игра на уровне «Профи»'
        },
        five_games: {
            title: 'Начинающий игрок',
            description: 'Сыграно 5 игр'
        }
    };

    function cloneData(data) {
        return JSON.parse(JSON.stringify(data));
    }

    function isStorageAvailable() {
        try {
            const testKey = '__mindforge_storage_test__';
            localStorage.setItem(testKey, 'test');
            localStorage.removeItem(testKey);
            return true;
        } catch (error) {
            return false;
        }
    }

    function getCurrentDate() {
        const date = new Date();
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        return `${day}.${month}`;
    }

    function normalizeData(data) {
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
            return cloneData(DEFAULT_DATA);
        }

        const normalized = {
            theme: data.theme === 'dark' ? 'dark' : 'light',
            completedLessons: {},
            gameHistory: [],
            achievements: [],
            lastViewedLessonId: typeof data.lastViewedLessonId === 'string'
                ? data.lastViewedLessonId
                : null,
            lastEnteredGameId: typeof data.lastEnteredGameId === 'string'
                ? data.lastEnteredGameId
                : null
        };

        if (
            data.completedLessons &&
            typeof data.completedLessons === 'object' &&
            !Array.isArray(data.completedLessons)
        ) {
            Object.entries(data.completedLessons).forEach(([lessonId, score]) => {
                const numericScore = Number(score);
                if (
                    lessonId.trim() !== '' &&
                    Number.isFinite(numericScore) &&
                    numericScore >= 0 &&
                    numericScore <= 100
                ) {
                    normalized.completedLessons[lessonId] = numericScore;
                }
            });
        }

        if (Array.isArray(data.gameHistory)) {
            normalized.gameHistory = data.gameHistory
                .filter(session => (
                    session &&
                    typeof session === 'object' &&
                    typeof session.game === 'string' &&
                    typeof session.level === 'string' &&
                    Number.isFinite(Number(session.score))
                ))
                .map(session => ({
                    date: typeof session.date === 'string'
                        ? session.date
                        : getCurrentDate(),
                    game: session.game,
                    level: session.level,
                    score: Math.min(100, Math.max(0, Number(session.score)))
                }))
                .slice(-MAX_GAME_HISTORY);
        }

        if (Array.isArray(data.achievements)) {
            normalized.achievements = [
                ...new Set(data.achievements.filter(id =>
                    Object.prototype.hasOwnProperty.call(ACHIEVEMENTS, id)
                ))
            ];
        }

        return normalized;
    }

    function writeData(data) {
        const normalized = normalizeData(data);

        if (!isStorageAvailable()) {
            console.error(
                'StorageManager: localStorage недоступен. Данные не сохранены.'
            );
            return false;
        }

        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
            return true;
        } catch (error) {
            console.error(
                'StorageManager: ошибка сохранения данных.',
                error
            );
            return false;
        }
    }

    function getData() {
        if (!isStorageAvailable()) {
            return cloneData(DEFAULT_DATA);
        }

        try {
            const storedData = localStorage.getItem(STORAGE_KEY);

            if (!storedData) {
                const initialData = cloneData(DEFAULT_DATA);
                writeData(initialData);
                return initialData;
            }

            return cloneData(normalizeData(JSON.parse(storedData)));
        } catch (error) {
            console.error(
                'StorageManager: ошибка чтения данных.',
                error
            );

            const initialData = cloneData(DEFAULT_DATA);
            writeData(initialData);
            return initialData;
        }
    }

    function saveLessonResult(lessonId, score) {
        const id = String(lessonId).trim();
        const numericScore = Number(score);

        if (!id) {
            console.error('StorageManager: необходимо указать ID урока.');
            return false;
        }

        if (
            !Number.isFinite(numericScore) ||
            numericScore < 0 ||
            numericScore > 100
        ) {
            console.error(
                'StorageManager: результат урока должен быть числом от 0 до 100.'
            );
            return false;
        }

        const data = getData();
        const previousScore = data.completedLessons[id];

        if (previousScore === undefined || numericScore > previousScore) {
            data.completedLessons[id] = numericScore;
        }

        const saved = writeData(data);
        if (saved) checkAchievements();
        return saved;
    }

    function saveGameResult(gameName, level, score) {
        const game = String(gameName || '').trim();
        const difficulty = String(level || '').trim();
        const numericScore = Number(score);

        if (!game || !difficulty) {
            console.error(
                'StorageManager: необходимо указать название игры и уровень сложности.'
            );
            return false;
        }

        if (
            !Number.isFinite(numericScore) ||
            numericScore < 0 ||
            numericScore > 100
        ) {
            console.error(
                'StorageManager: результат игры должен быть числом от 0 до 100.'
            );
            return false;
        }

        const data = getData();
        data.gameHistory.push({
            date: getCurrentDate(),
            game,
            level: difficulty,
            score: Math.round(numericScore)
        });

        if (data.gameHistory.length > MAX_GAME_HISTORY) {
            data.gameHistory = data.gameHistory.slice(-MAX_GAME_HISTORY);
        }

        const saved = writeData(data);
        if (saved) checkAchievements();
        return saved;
    }

    function checkAchievements() {
        const data = getData();
        const unlocked = new Set(data.achievements);
        const completedLessonIds = Object.keys(data.completedLessons);

        if (completedLessonIds.length >= 1) {
            unlocked.add('first_lesson');
        }

        const hasAllLessons = Array.from(
            { length: TOTAL_LESSONS },
            (_, index) => String(index + 1)
        ).every(lessonId =>
            Object.prototype.hasOwnProperty.call(
                data.completedLessons,
                lessonId
            )
        );

        if (hasAllLessons) {
            unlocked.add('all_lessons');
        }

        if (Object.values(data.completedLessons).some(score =>
            Number(score) === 100
        )) {
            unlocked.add('perfect_score');
        }

        if (data.gameHistory.some(session =>
            session.level.toLowerCase() === 'профи'
        )) {
            unlocked.add('pro_game');
        }

        if (data.gameHistory.length >= 5) {
            unlocked.add('five_games');
        }

        data.achievements = Array.from(unlocked);
        writeData(data);
        return [...data.achievements];
    }

    function loadDemoData() {
        const demoData = {
            theme: 'light',
            completedLessons: {
                1: 100,
                2: 80,
                3: 90
            },
            gameHistory: [
                { date: '29.11', game: 'Поиск пар', level: 'Новичок', score: 75 },
                { date: '30.11', game: 'Запомни число', level: 'Любитель', score: 85 },
                { date: '01.12', game: 'Словесная цепочка', level: 'Новичок', score: 60 },
                { date: '02.12', game: 'Матрица памяти', level: 'Любитель', score: 90 },
                { date: '03.12', game: 'Поиск пар', level: 'Профи', score: 100 },
                { date: '04.12', game: 'Запомни число', level: 'Профи', score: 95 },
                { date: '05.12', game: 'Словесная цепочка', level: 'Любитель', score: 80 }
            ],
            achievements: [
                'first_lesson',
                'perfect_score',
                'pro_game'
            ]
        };

        return writeData(demoData);
    }

    function resetData() {
        if (!isStorageAvailable()) {
            console.error(
                'StorageManager: localStorage недоступен. Невозможно сбросить данные.'
            );
            return false;
        }

        try {
            localStorage.removeItem(STORAGE_KEY);
            return writeData(DEFAULT_DATA);
        } catch (error) {
            console.error(
                'StorageManager: ошибка сброса данных.',
                error
            );
            return false;
        }
    }

    function getAchievements() {
        return cloneData(ACHIEVEMENTS);
    }

    function saveLastViewedLesson(lessonId) {
        const id = String(lessonId == null ? '' : lessonId).trim();
        if (!id) return false;

        const data = getData();
        data.lastViewedLessonId = id;
        return writeData(data);
    }

    function getLastViewedLesson() {
        return getData().lastViewedLessonId;
    }

    function saveLastEnteredGame(gameId) {
        const id = String(gameId == null ? '' : gameId).trim();
        if (!id) return false;

        const data = getData();
        data.lastEnteredGameId = id;
        return writeData(data);
    }

    function getLastEnteredGame() {
        return getData().lastEnteredGameId;
    }

    function saveTheme(theme) {
        if (theme !== 'light' && theme !== 'dark') {
            console.error(
                'StorageManager: тема должна быть light или dark.'
            );
            return false;
        }

        const data = getData();
        data.theme = theme;
        return writeData(data);
    }

    function getTheme() {
        return getData().theme;
    }

    function applyTheme() {
        const theme = getTheme();
        if (typeof document !== 'undefined') {
            document.documentElement.setAttribute('data-theme', theme);
        }
        return theme;
    }

    function toggleTheme() {
        const newTheme = getTheme() === 'dark' ? 'light' : 'dark';
        saveTheme(newTheme);
        applyTheme();
        return newTheme;
    }

    return Object.freeze({
        getData,
        saveLessonResult,
        saveGameResult,
        checkAchievements,
        loadDemoData,
        resetData,
        getAchievements,
        saveLastViewedLesson,
        getLastViewedLesson,
        saveLastEnteredGame,
        getLastEnteredGame,
        saveTheme,
        getTheme,
        applyTheme,
        toggleTheme
    });
})();

if (typeof window !== 'undefined') {
    window.StorageManager = StorageManager;
}
