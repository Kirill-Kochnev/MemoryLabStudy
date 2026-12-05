(() => {
  'use strict';

  const container = document.getElementById('profile-container');
  const demoButton = document.getElementById('load-demo-progress');

  const ACHIEVEMENTS = {
    'first-lesson': { title: 'Первый шаг', description: 'Пройден первый урок', icon: '🌱' },
    'three-lessons': { title: 'Ученик', description: 'Пройдены три урока', icon: '📚' },
    'five-lessons': { title: 'Знаток', description: 'Пройдены все пять уроков', icon: '🎓' },
    'first-game': { title: 'Начало игры', description: 'Сыграна первая игра', icon: '🎮' },
    'ten-games': { title: 'Практик', description: 'Сыграно десять игр', icon: '🏅' },
    'fifty-games': { title: 'Мастер тренировки', description: 'Сыграно пятьдесят игр', icon: '🏆' },
    'perfect-score': { title: 'Идеальный результат', description: 'Получен максимальный результат', icon: '⭐' }
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function getProgress() {
    return window.MemoryStorage ? window.MemoryStorage.getProgress() : {
      lessons: {}, games: { played: 0, wins: 0, bestScores: {}, history: [] },
      achievements: [], statistics: { totalStudyMinutes: 0, completedLessons: 0, activityByDay: {} }
    };
  }

  function calculateAchievements(progress) {
    const completed = Object.values(progress.lessons).filter((item) => item && item.completed).length;
    const played = progress.games.played || 0;
    const best = Object.values(progress.games.bestScores).some((score) => Number(score) >= 1000);
    const earned = [];

    if (completed >= 1) earned.push('first-lesson');
    if (completed >= 3) earned.push('three-lessons');
    if (completed >= 5) earned.push('five-lessons');
    if (played >= 1) earned.push('first-game');
    if (played >= 10) earned.push('ten-games');
    if (played >= 50) earned.push('fifty-games');
    if (best) earned.push('perfect-score');

    return earned;
  }

  function formatDate(dateString) {
    if (!dateString) return 'Пока нет активности';
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  }

  function renderActivityChart(activity) {
    const days = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - offset);
      const key = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') +
        '-' + String(date.getDate()).padStart(2, '0');
      days.push({
        key,
        label: new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(date),
        value: Math.max(0, Number(activity[key]) || 0)
      });
    }

    const max = Math.max(30, ...days.map((day) => day.value));
    const points = days.map((day, index) => {
      const x = 35 + index * 65;
      const y = 112 - (day.value / max) * 82;
      return { ...day, x, y };
    });
    const line = points.map((point) => point.x + ',' + point.y).join(' ');
    const circles = points.map((point) =>
      '<circle cx="' + point.x + '" cy="' + point.y + '" r="4" fill="var(--primary)">' +
      '<title>' + escapeHtml(point.label) + ': ' + point.value + ' мин.</title></circle>'
    ).join('');
    const labels = points.map((point) =>
      '<text x="' + point.x + '" y="139" text-anchor="middle" fill="var(--text-muted)" font-size="10">' +
      escapeHtml(point.label) + '</text>'
    ).join('');

    return '<div class="activity-chart"><svg viewBox="0 0 460 150" role="img" aria-label="График активности за семь дней">' +
      '<line x1="20" y1="112" x2="440" y2="112" stroke="var(--border)" stroke-width="1"/>' +
      '<polyline points="' + line + '" fill="none" stroke="var(--primary)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
      circles + labels + '</svg></div>';
  }

  function renderAchievements(earned) {
    return '<div class="achievements-grid">' + Object.entries(ACHIEVEMENTS).map(([id, achievement]) => {
      const unlocked = earned.includes(id);
      return '<article class="achievement-card' + (unlocked ? ' is-unlocked' : ' is-locked') + '">' +
        '<span class="achievement-icon" aria-hidden="true">' + achievement.icon + '</span>' +
        '<div><h4>' + escapeHtml(achievement.title) + '</h4><p>' +
        escapeHtml(achievement.description) + '</p></div>' +
        '<span class="achievement-status">' + (unlocked ? 'Получено' : 'Закрыто') + '</span></article>';
    }).join('') + '</div>';
  }

  function renderRecentGames(history) {
    if (!history.length) return '<p class="empty-state">Сыграйте в тренажёр, чтобы здесь появились результаты.</p>';
    const names = { pairs: 'Поиск пар', number: 'Запомни число', words: 'Словесная цепочка', matrix: 'Матрица памяти' };
    return '<div class="recent-games-list">' + history.slice(0, 5).map((item) =>
      '<div class="recent-game-row"><div><strong>' + escapeHtml(names[item.gameId] || item.gameId) +
      '</strong><span>' + escapeHtml(formatDate(item.playedAt)) + '</span></div>' +
      '<strong class="recent-game-score">' + (Number(item.score) || 0) + ' очк.</strong></div>'
    ).join('') + '</div>';
  }

  function renderProfile() {
    if (!container) return;
    const progress = getProgress();
    const completed = Object.values(progress.lessons).filter((item) => item && item.completed).length;
    const totalLessons = Array.isArray(window.MemoryLessons) ? window.MemoryLessons.length : 5;
    const played = progress.games.played || 0;
    const wins = progress.games.wins || 0;
    const winRate = played ? Math.round((wins / played) * 100) : 0;
    const minutes = progress.statistics.totalStudyMinutes || 0;
    const achievements = calculateAchievements(progress);
    const activity = progress.statistics.activityByDay || {};

    container.innerHTML =
      '<div class="profile-stats-grid">' +
        '<article class="stat-card"><span class="stat-icon">📚</span><span class="stat-value">' + completed +
          '<small> / ' + totalLessons + '</small></span><span class="stat-label">Пройдено уроков</span></article>' +
        '<article class="stat-card"><span class="stat-icon">🎮</span><span class="stat-value">' + played +
          '</span><span class="stat-label">Сыграно игр</span></article>' +
        '<article class="stat-card"><span class="stat-icon">⏱️</span><span class="stat-value">' + minutes +
          '</span><span class="stat-label">Минут обучения</span></article>' +
        '<article class="stat-card"><span class="stat-icon">🎯</span><span class="stat-value">' + winRate +
          '%</span><span class="stat-label">Успешных игр</span></article>' +
      '</div>' +
      '<section class="profile-panel"><div class="profile-panel-header"><div><span class="section-label">ДИНАМИКА</span>' +
        '<h3>Активность за неделю</h3></div><span class="profile-muted">Минуты занятий</span></div>' +
        renderActivityChart(activity) + '</section>' +
      '<section class="profile-panel"><div class="profile-panel-header"><div><span class="section-label">НАГРАДЫ</span>' +
        '<h3>Достижения</h3></div><span class="achievement-count">' + achievements.length +
        ' / ' + Object.keys(ACHIEVEMENTS).length + '</span></div>' +
        renderAchievements(achievements) + '</section>' +
      '<section class="profile-panel"><div class="profile-panel-header"><div><span class="section-label">ИСТОРИЯ</span>' +
        '<h3>Последние игры</h3></div></div>' + renderRecentGames(progress.games.history || []) + '</section>' +
      '<p class="profile-last-activity">Последняя активность: ' +
        escapeHtml(formatDate(progress.statistics.lastActivity)) + '</p>';
  }

  function handleDemoProgress() {
    if (!window.MemoryStorage) return;
    window.MemoryStorage.loadDemoProgress();
    renderProfile();
  }

  function initProfile() {
    if (!container) return;
    renderProfile();
    if (demoButton) demoButton.addEventListener('click', handleDemoProgress);
    window.addEventListener('memorylab:progress-updated', renderProfile);
    window.addEventListener('memorylab:lessons-ready', renderProfile);
  }

  window.MemoryProfile = Object.freeze({ init: initProfile, render: renderProfile });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProfile, { once: true });
  } else {
    initProfile();
  }
})();