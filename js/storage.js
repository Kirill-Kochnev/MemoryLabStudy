(() => {
  'use strict';

  const THEME_KEY = 'memorylab-theme';
  const PROGRESS_KEY = 'memorylab-progress';

  const DEFAULT_PROGRESS = {
    lessons: {},
    games: {
      played: 0,
      wins: 0,
      bestScores: {},
      history: []
    },
    achievements: [],
    statistics: {
      totalStudyMinutes: 0,
      completedLessons: 0,
      lastActivity: null,
      activityByDay: {}
    }
  };

  function readStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (error) {
      console.warn('[MemoryLab] Не удалось прочитать данные localStorage:', error);
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.warn('[MemoryLab] Не удалось сохранить данные localStorage:', error);
      return false;
    }
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeProgress(value) {
    const source = value && typeof value === 'object' ? value : {};
    const games = source.games && typeof source.games === 'object' ? source.games : {};
    const statistics = source.statistics && typeof source.statistics === 'object'
      ? source.statistics
      : {};

    return {
      lessons: source.lessons && typeof source.lessons === 'object' ? source.lessons : {},
      games: {
        played: Number(games.played) || 0,
        wins: Number(games.wins) || 0,
        bestScores: games.bestScores && typeof games.bestScores === 'object' ? games.bestScores : {},
        history: Array.isArray(games.history) ? games.history : []
      },
      achievements: Array.isArray(source.achievements) ? source.achievements : [],
      statistics: {
        totalStudyMinutes: Number(statistics.totalStudyMinutes) || 0,
        completedLessons: Number(statistics.completedLessons) || 0,
        lastActivity: statistics.lastActivity || null,
        activityByDay: statistics.activityByDay && typeof statistics.activityByDay === 'object'
          ? statistics.activityByDay
          : {}
      }
    };
  }

  function dispatch(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent(name, { detail }));
    } catch (error) {
      // События не должны мешать сохранению данных в старых браузерах.
    }
  }

  function getProgress() {
    return normalizeProgress(readStorage(PROGRESS_KEY, clone(DEFAULT_PROGRESS)));
  }

  function saveProgress(progress) {
    const normalized = normalizeProgress(progress);
    const saved = writeStorage(PROGRESS_KEY, normalized);
    if (saved) dispatch('memorylab:progress-updated', clone(normalized));
    return saved;
  }

  function getThemePreference() {
    const saved = readStorage(THEME_KEY, null);
    if (saved === 'light' || saved === 'dark') return saved;

    try {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    } catch (error) {
      return 'light';
    }
  }

  function updateThemeControls(theme) {
    const toggle = document.getElementById('theme-toggle');
    const icon = document.getElementById('theme-icon');

    if (icon) icon.textContent = theme === 'dark' ? '☀️' : '🌙';
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(theme === 'dark'));
      toggle.setAttribute(
        'aria-label',
        theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'
      );
      toggle.setAttribute(
        'title',
        theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'
      );
    }
  }

  function applyTheme(theme, persist = false) {
    const normalizedTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', normalizedTheme);
    updateThemeControls(normalizedTheme);

    if (persist) writeStorage(THEME_KEY, normalizedTheme);
    dispatch('memorylab:theme-changed', { theme: normalizedTheme });
    return normalizedTheme;
  }

  function initTheme() {
    return applyTheme(getThemePreference(), false);
  }

  function setTheme(theme) {
    return applyTheme(theme, true);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || getThemePreference();
    return setTheme(current === 'dark' ? 'light' : 'dark');
  }

  function updateLessonProgress(lessonId, result = {}) {
    if (!lessonId) return getProgress();

    const progress = getProgress();
    const previous = progress.lessons[lessonId] || {};
    const completed = result.completed === true || previous.completed === true;

    progress.lessons[lessonId] = {
      ...previous,
      ...result,
      completed,
      updatedAt: new Date().toISOString()
    };

    if (completed && !previous.completed) {
      progress.statistics.completedLessons += 1;
    }

    progress.statistics.lastActivity = new Date().toISOString();
    saveProgress(progress);
    return progress;
  }

  function recordGameResult(gameId, result = {}) {
    if (!gameId) return getProgress();

    const progress = getProgress();
    const score = Math.max(0, Number(result.score) || 0);
    const won = result.won === true;
    const timestamp = new Date().toISOString();

    progress.games.played += 1;
    if (won) progress.games.wins += 1;

    const previousBest = Number(progress.games.bestScores[gameId]) || 0;
    if (score > previousBest) progress.games.bestScores[gameId] = score;

    progress.games.history.unshift({
      gameId,
      score,
      won,
      difficulty: result.difficulty || 'beginner',
      category: result.category || 'all',
      durationSeconds: Math.max(0, Number(result.durationSeconds) || 0),
      playedAt: timestamp
    });
    progress.games.history = progress.games.history.slice(0, 100);
    progress.statistics.lastActivity = timestamp;

    saveProgress(progress);
    return progress;
  }

  function getDemoProgress() {
    const today = new Date();
    const day = (offset) => {
      const date = new Date(today);
      date.setDate(date.getDate() - offset);
      return date.toISOString().slice(0, 10);
    };

    return normalizeProgress({
      lessons: {
        'lesson-1': { completed: true, score: 100, completedAt: day(5) + 'T10:00:00.000Z' },
        'lesson-2': { completed: true, score: 90, completedAt: day(4) + 'T10:30:00.000Z' },
        'lesson-3': { completed: true, score: 80, completedAt: day(2) + 'T11:00:00.000Z' },
        'lesson-4': { completed: false, score: 60, updatedAt: day(1) + 'T11:30:00.000Z' }
      },
      games: {
        played: 18,
        wins: 14,
        bestScores: {
          pairs: 920,
          number: 760,
          words: 840,
          matrix: 680
        },
        history: [
          { gameId: 'pairs', score: 920, won: true, difficulty: 'pro', playedAt: day(0) + 'T09:00:00.000Z' },
          { gameId: 'number', score: 760, won: true, difficulty: 'amateur', playedAt: day(1) + 'T09:30:00.000Z' },
          { gameId: 'words', score: 840, won: true, difficulty: 'pro', playedAt: day(2) + 'T10:00:00.000Z' },
          { gameId: 'matrix', score: 420, won: false, difficulty: 'beginner', playedAt: day(3) + 'T10:30:00.000Z' }
        ]
      },
      achievements: ['first-lesson', 'three-lessons', 'first-game', 'ten-games', 'perfect-score'],
      statistics: {
        totalStudyMinutes: 145,
        completedLessons: 3,
        lastActivity: day(0) + 'T09:00:00.000Z',
        activityByDay: {
          [day(6)]: 15,
          [day(5)]: 25,
          [day(4)]: 20,
          [day(3)]: 10,
          [day(2)]: 30,
          [day(1)]: 20,
          [day(0)]: 25
        }
      }
    });
  }

  function loadDemoProgress() {
    const demo = getDemoProgress();
    saveProgress(demo);
    return demo;
  }

  window.MemoryStorage = Object.freeze({
    getProgress,
    saveProgress,
    updateLessonProgress,
    recordGameResult,
    getDemoProgress,
    loadDemoProgress,
    getThemePreference,
    initTheme,
    setTheme,
    toggleTheme
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTheme, { once: true });
  } else {
    initTheme();
  }
})();
