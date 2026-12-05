(() => {
  'use strict';

  const WORDS_URL = './data/words.json';
  const gamesContainer = document.getElementById('games-container');
  const workspace = document.getElementById('game-workspace');
  const difficultySelect = document.getElementById('game-difficulty');
  const categorySelect = document.getElementById('game-category');

  const GAME_DEFINITIONS = [
    { id: 'pairs', title: 'Поиск пар', description: 'Находи одинаковые карточки, запоминая их расположение.', icon: '🃏', instruction: 'Открывай карточки по две и находи совпадения.' },
    { id: 'number', title: 'Запомни число', description: 'Тренируй кратковременную память и точность воспроизведения.', icon: '🔢', instruction: 'Запомни последовательность цифр и введи её после скрытия.' },
    { id: 'words', title: 'Словесная цепочка', description: 'Запоминай слова и восстанавливай их в исходном порядке.', icon: '📝', instruction: 'Запомни слова, затем введи их в правильном порядке через запятую.' },
    { id: 'matrix', title: 'Матрица памяти', description: 'Развивай зрительно-пространственную память.', icon: '▦', instruction: 'Запомни подсвеченные клетки и повтори их расположение.' }
  ];

  const FALLBACK_WORDS = {
    animals: ['кошка', 'собака', 'тигр', 'слон', 'лиса', 'заяц', 'медведь', 'дельфин', 'орёл', 'жираф', 'волк', 'панда'],
    objects: ['книга', 'часы', 'зеркало', 'карандаш', 'лампа', 'ключ', 'рюкзак', 'чашка', 'телефон', 'компас', 'зонт', 'чемодан'],
    nature: ['облако', 'река', 'гора', 'лист', 'радуга', 'ветер', 'озеро', 'звезда', 'лес', 'камень', 'солнце', 'водопад']
  };

  const DIFFICULTY = {
    beginner: { label: 'Новичок', pairs: 4, digits: 4, words: 4, matrix: 4, grid: 3, display: 3500 },
    amateur: { label: 'Любитель', pairs: 6, digits: 6, words: 6, matrix: 6, grid: 4, display: 2800 },
    pro: { label: 'Профи', pairs: 8, digits: 8, words: 8, matrix: 8, grid: 5, display: 2200 }
  };

  let wordBank = FALLBACK_WORDS;
  let wordCategoryTitles = {};
  let activeGame = null;
  let gameStartedAt = 0;
  let gameFinished = false;
  let pairState = null;
  let matrixSelection = new Set();

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function shuffle(items) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function getDifficulty() {
    return DIFFICULTY[difficultySelect ? difficultySelect.value : 'beginner'] || DIFFICULTY.beginner;
  }

  function getCategory() {
    return categorySelect ? categorySelect.value : 'all';
  }

  function getWords(count) {
    const selected = getCategory();
    const groups = selected === 'all' ? Object.values(wordBank) : [wordBank[selected] || []];
    const available = shuffle(groups.flat());
    const fallback = shuffle(Object.values(FALLBACK_WORDS).flat());
    const combined = available.concat(fallback.filter((word) => !available.includes(word)));
    return combined.slice(0, count);
  }

  function populateCategories() {
    if (!categorySelect) return;
    const current = categorySelect.value;
    const fallbackLabels = {
      animals: 'Животные',
      objects: 'Предметы',
      nature: 'Природа',
      abstract: 'Абстрактные понятия'
    };
    categorySelect.innerHTML = '<option value="all">Все категории</option>' +
      Object.keys(wordBank).map((key) => {
        const label = wordCategoryTitles[key] || fallbackLabels[key] || key;
        return '<option value="' + escapeHtml(key) + '">' +
          escapeHtml(label) + '</option>';
      }).join('');
    if (Array.from(categorySelect.options).some((option) => option.value === current)) {
      categorySelect.value = current;
    }
  }

  function renderGameCards() {
    if (!gamesContainer) return;
    gamesContainer.innerHTML = GAME_DEFINITIONS.map((game) =>
      '<article class="game-card" data-game-card="' + game.id + '">' +
        '<div class="game-card-icon" aria-hidden="true">' + game.icon + '</div>' +
        '<h3>' + escapeHtml(game.title) + '</h3>' +
        '<p>' + escapeHtml(game.description) + '</p>' +
        '<button type="button" class="button button-primary" data-start-game="' + game.id + '">Начать игру</button>' +
      '</article>'
    ).join('');
  }

  function showWorkspace(game, content) {
    if (!workspace) return;
    workspace.hidden = false;
    workspace.innerHTML =
      '<div class="game-workspace-header"><div><span class="section-label">ТРЕНАЖЁР</span>' +
      '<h3>' + game.icon + ' ' + escapeHtml(game.title) + '</h3></div>' +
      '<button type="button" class="button button-secondary" data-exit-game>К списку игр</button></div>' +
      '<p class="game-instruction">' + escapeHtml(game.instruction) + '</p>' +
      '<div class="game-play-area">' + content + '</div>';
    workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function startGame(gameId) {
    const game = GAME_DEFINITIONS.find((item) => item.id === gameId);
    if (!game || !workspace) return;
    activeGame = gameId;
    gameStartedAt = Date.now();
    gameFinished = false;
    if (gamesContainer) gamesContainer.hidden = true;

    if (gameId === 'pairs') startPairs(game);
    if (gameId === 'number') startNumber(game);
    if (gameId === 'words') startWords(game);
    if (gameId === 'matrix') startMatrix(game);
  }

  function returnToGames() {
    activeGame = null;
    gameFinished = false;
    pairState = null;
    matrixSelection = new Set();
    if (workspace) {
      workspace.hidden = true;
      workspace.innerHTML = '';
    }
    if (gamesContainer) gamesContainer.hidden = false;
  }

  function finishGame(score, won) {
    if (gameFinished) return;
    gameFinished = true;
    const difficulty = difficultySelect ? difficultySelect.value : 'beginner';
    const durationSeconds = Math.max(1, Math.round((Date.now() - gameStartedAt) / 1000));
    if (window.MemoryStorage) {
      window.MemoryStorage.recordGameResult(activeGame, {
        score,
        won,
        difficulty,
        category: getCategory(),
        durationSeconds
      });
    }
    const result = workspace.querySelector('.game-result');
    if (result) {
      result.innerHTML = '<strong>' + (won ? 'Отлично! Задание выполнено.' : 'Попробуй ещё раз!') +
        '</strong><span>Результат: ' + score + ' очков · ' + durationSeconds + ' сек.</span>' +
        '<button type="button" class="button button-primary" data-restart-game>Играть ещё</button>';
    }
    workspace.querySelectorAll('button, input').forEach((control) => {
      if (!control.matches('[data-restart-game], [data-exit-game]')) control.disabled = true;
    });
  }

  function startPairs(game) {
    const count = getDifficulty().pairs;
    const words = getWords(count);
    const cards = shuffle(words.concat(words)).map((word, index) => ({ id: index, word, open: false, matched: false }));
    pairState = { cards, opened: [], matches: 0, moves: 0, locked: false };
    const markup = '<p class="game-progress">Найдено пар: <span data-pair-count>0</span> из ' + count +
      ' · Ходы: <span data-pair-moves>0</span></p><div class="memory-card-grid" style="--card-columns:4">' +
      cards.map((card) => '<button type="button" class="memory-card" data-card-id="' + card.id +
        '" aria-label="Закрытая карточка"><span>?</span></button>').join('') +
      '</div><div class="game-result" aria-live="polite"></div>';
    showWorkspace(game, markup);
  }

  function flipPairCard(button) {
    if (!pairState || pairState.locked || gameFinished) return;
    const card = pairState.cards.find((item) => item.id === Number(button.dataset.cardId));
    if (!card || card.open || card.matched) return;
    card.open = true;
    button.classList.add('is-flipped');
    button.innerHTML = '<span>' + escapeHtml(card.word) + '</span>';
    button.setAttribute('aria-label', card.word);
    pairState.opened.push({ card, button });

    if (pairState.opened.length === 2) {
      pairState.moves += 1;
      const [first, second] = pairState.opened;
      if (first.card.word === second.card.word) {
        first.card.matched = true;
        second.card.matched = true;
        first.button.classList.add('is-matched');
        second.button.classList.add('is-matched');
        pairState.matches += 1;
        pairState.opened = [];
        workspace.querySelector('[data-pair-count]').textContent = pairState.matches;
        workspace.querySelector('[data-pair-moves]').textContent = pairState.moves;
        if (pairState.matches === pairState.cards.length / 2) {
          finishGame(Math.max(100, 1000 - pairState.moves * 20), true);
        }
      } else {
        pairState.locked = true;
        workspace.querySelector('[data-pair-moves]').textContent = pairState.moves;
        window.setTimeout(() => {
          pairState.opened.forEach(({ card: item, button: element }) => {
            item.open = false;
            element.classList.remove('is-flipped');
            element.innerHTML = '<span>?</span>';
            element.setAttribute('aria-label', 'Закрытая карточка');
          });
          pairState.opened = [];
          pairState.locked = false;
        }, 850);
      }
    }
  }

  function startNumber(game) {
    const count = getDifficulty().digits;
    const sequence = Array.from({ length: count }, () => Math.floor(Math.random() * 10)).join('');
    showWorkspace(game, '<div class="number-display" data-number-display>' + sequence +
      '</div><p class="game-hint">Запомни число. Оно исчезнет через несколько секунд.</p>' +
      '<form class="game-answer-form" data-number-form hidden><label for="number-answer">Введи последовательность</label>' +
      '<input id="number-answer" type="text" inputmode="numeric" autocomplete="off" maxlength="' + count +
      '" required><button class="button button-primary" type="submit">Проверить</button></form>' +
      '<div class="game-result" aria-live="polite"></div>');
    window.setTimeout(() => {
      if (activeGame !== 'number' || gameFinished) return;
      const display = workspace.querySelector('[data-number-display]');
      const form = workspace.querySelector('[data-number-form]');
      if (!display || !form) return;
      display.textContent = '••••••';
      display.classList.add('is-hidden');
      form.hidden = false;
      form.querySelector('input').focus();
      form.dataset.expected = sequence;
    }, getDifficulty().display);
  }

  function startWords(game) {
    const words = getWords(getDifficulty().words);
    showWorkspace(game, '<div class="word-display" data-word-display>' +
      words.map((word) => '<span class="word-chip">' + escapeHtml(word) + '</span>').join('') +
      '</div><p class="game-hint">Запомни слова и их порядок.</p>' +
      '<form class="game-answer-form" data-words-form hidden><label for="words-answer">Введи слова через запятую</label>' +
      '<textarea id="words-answer" rows="3" required placeholder="Первое слово, второе слово…"></textarea>' +
      '<button class="button button-primary" type="submit">Проверить</button></form>' +
      '<div class="game-result" aria-live="polite"></div>');
    window.setTimeout(() => {
      if (activeGame !== 'words' || gameFinished) return;
      const display = workspace.querySelector('[data-word-display]');
      const form = workspace.querySelector('[data-words-form]');
      if (!display || !form) return;
      display.innerHTML = '<span class="memory-hidden-message">Время воспроизвести цепочку</span>';
      form.hidden = false;
      form.dataset.expected = JSON.stringify(words);
      form.querySelector('textarea').focus();
    }, getDifficulty().display);
  }

  function startMatrix(game) {
    const size = getDifficulty().grid;
    const total = size * size;
    const count = getDifficulty().matrix;
    const targets = new Set(shuffle(Array.from({ length: total }, (_, index) => index)).slice(0, count));
    matrixSelection = new Set();
    showWorkspace(game, '<p class="game-progress">Размер поля: ' + size + ' × ' + size +
      ' · Клеток для запоминания: ' + count + '</p><div class="matrix-grid" data-matrix-grid style="--matrix-size:' +
      size + '">' + Array.from({ length: total }, (_, index) =>
        '<button type="button" class="matrix-cell' + (targets.has(index) ? ' is-target' : '') +
        '" data-cell="' + index + '" aria-label="Клетка ' + (index + 1) + '"></button>'
      ).join('') + '</div><p class="game-hint" data-matrix-hint>Запомни подсвеченные клетки.</p>' +
      '<button type="button" class="button button-primary" data-matrix-ready disabled>Готово</button>' +
      '<div class="game-result" aria-live="polite"></div>');
    window.setTimeout(() => {
      if (activeGame !== 'matrix' || gameFinished) return;
      const grid = workspace.querySelector('[data-matrix-grid]');
      const ready = workspace.querySelector('[data-matrix-ready]');
      if (!grid || !ready) return;
      grid.querySelectorAll('.matrix-cell').forEach((cell) => cell.classList.remove('is-target'));
      workspace.querySelector('[data-matrix-hint]').textContent = 'Отметь клетки, которые были подсвечены.';
      ready.disabled = false;
      ready.dataset.targets = JSON.stringify(Array.from(targets));
    }, getDifficulty().display);
  }

  function evaluateMatrix() {
    const ready = workspace.querySelector('[data-matrix-ready]');
    if (!ready || gameFinished) return;
    const expected = new Set(JSON.parse(ready.dataset.targets || '[]'));
    const union = new Set([...expected, ...matrixSelection]);
    let intersection = 0;
    expected.forEach((value) => { if (matrixSelection.has(value)) intersection += 1; });
    const exact = intersection === expected.size && matrixSelection.size === expected.size;
    const score = Math.round((intersection / Math.max(1, union.size)) * 1000);
    workspace.querySelectorAll('.matrix-cell').forEach((cell) => {
      const index = Number(cell.dataset.cell);
      if (expected.has(index)) cell.classList.add('is-target');
      if (matrixSelection.has(index) && !expected.has(index)) cell.classList.add('is-wrong');
    });
    finishGame(score, exact);
  }

  function handleWorkspaceClick(event) {
    const start = event.target.closest('[data-start-game]');
    if (start) {
      startGame(start.dataset.startGame);
      return;
    }
    if (event.target.closest('[data-exit-game]')) {
      returnToGames();
      return;
    }
    if (event.target.closest('[data-restart-game]')) {
      startGame(activeGame);
      return;
    }
    const pair = event.target.closest('[data-card-id]');
    if (pair) {
      flipPairCard(pair);
      return;
    }
    const cell = event.target.closest('[data-cell]');
    if (cell && !gameFinished) {
      const index = Number(cell.dataset.cell);
      if (matrixSelection.has(index)) {
        matrixSelection.delete(index);
        cell.classList.remove('is-selected');
      } else {
        matrixSelection.add(index);
        cell.classList.add('is-selected');
      }
      return;
    }
    if (event.target.closest('[data-matrix-ready]')) evaluateMatrix();
  }

  function handleWorkspaceSubmit(event) {
    const numberForm = event.target.closest('[data-number-form]');
    const wordsForm = event.target.closest('[data-words-form]');
    if (!numberForm && !wordsForm) return;
    event.preventDefault();
    if (gameFinished) return;

    if (numberForm) {
      const expected = numberForm.dataset.expected || '';
      const actual = numberForm.querySelector('input').value.replace(/\s/g, '');
      const correct = actual === expected;
      finishGame(correct ? 1000 : Math.max(0, Math.round((actual.split('').filter((digit, index) => digit === expected[index]).length / expected.length) * 1000)), correct);
    }

    if (wordsForm) {
      const expected = JSON.parse(wordsForm.dataset.expected || '[]');
      const actual = wordsForm.querySelector('textarea').value.split(/[,;\n]+/).map((word) => word.trim().toLocaleLowerCase('ru')).filter(Boolean);
      const matched = actual.filter((word, index) => word === expected[index]).length;
      const correct = matched === expected.length && actual.length === expected.length;
      finishGame(Math.round((matched / Math.max(1, expected.length)) * 1000), correct);
    }
  }

  async function loadWords() {
    try {
      const response = await fetch(WORDS_URL, { cache: 'no-cache' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      const source = data && typeof data === 'object' ? (data.categories || data) : {};
      const normalized = {};
      const titles = {};
      Object.entries(source).forEach(([key, value]) => {
        const list = Array.isArray(value) ? value : (value && Array.isArray(value.words) ? value.words : []);
        if (list.length) {
          normalized[key] = list.map((item) =>
            typeof item === 'string' ? item : (item.word || item.text || '')
          ).filter(Boolean);
          if (value && !Array.isArray(value) && value.title) titles[key] = value.title;
        }
      });
      if (Object.keys(normalized).length) {
        wordBank = normalized;
        wordCategoryTitles = titles;
      }
    } catch (error) {
      console.warn('[MemoryLab] Не удалось загрузить words.json, используются встроенные слова:', error);
    }
    populateCategories();
  }

  function initGames() {
    if (!gamesContainer || !workspace) return;
    renderGameCards();
    populateCategories();
    gamesContainer.addEventListener('click', handleWorkspaceClick);
    workspace.addEventListener('click', handleWorkspaceClick);
    workspace.addEventListener('submit', handleWorkspaceSubmit);
    if (difficultySelect) difficultySelect.addEventListener('change', () => {
      if (activeGame) returnToGames();
    });
    if (categorySelect) categorySelect.addEventListener('change', () => {
      if (activeGame) returnToGames();
    });
    loadWords().then(renderGameCards);
  }

  window.MemoryGames = Object.freeze({ init: initGames, start: startGame });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGames, { once: true });
  } else {
    initGames();
  }
})();