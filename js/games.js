(() => {
  'use strict';

  const WORDS_URL = './data/words.json';
  const gamesContainer = document.getElementById('games-container');
  const workspace = document.getElementById('game-workspace');
  const difficultySelect = document.getElementById('game-difficulty');
  const categorySelect = document.getElementById('game-category');
  const settingsPanel = document.getElementById('games-settings');
  const settingsTitle = document.getElementById('game-settings-title');
  const categorySetting = document.getElementById('category-setting');
  const confirmSettingsButton = document.getElementById('confirm-game-settings');

  const CATEGORIES = {
    nature: 'Природа и явления',
    objects: 'Предметы и механизмы',
    abstract: 'Абстрактные понятия'
  };

  const GAME_DEFINITIONS = [
    {
      id: 'pairs',
      title: 'Поиск пар',
      description: 'Находи одинаковые карточки, запоминая их расположение.',
      icon: '🃏',
      instruction: 'Открывай карточки по две и находи совпадающие слова.'
    },
    {
      id: 'number',
      title: 'Запомни число',
      description: 'Запоминай числовые последовательности и воспроизводи их.',
      icon: '🔢',
      instruction: 'Запомни число, пока оно отображается, а затем введи его.'
    },
    {
      id: 'words',
      title: 'Словесная цепочка',
      description: 'Запоминай последовательность слов и восстанавливай её.',
      icon: '📝',
      instruction: 'Запомни слова по порядку, затем выбери их в правильной последовательности.'
    },
    {
      id: 'matrix',
      title: 'Матрица памяти',
      description: 'Тренируй зрительно-пространственную память.',
      icon: '▦',
      instruction: 'Запомни подсвеченные клетки и повтори узор.'
    },
    {
      id: 'change',
      title: 'Найди изменение',
      description: 'Запоминай цветные фигуры и находи те, которые изменились.',
      icon: '🎨',
      instruction: 'Запомни сетку фигур. После паузы нажми на все изменившиеся ячейки.'
    },
    {
      id: 'route',
      title: 'Маршрут',
      description: 'Запоминай путь и повторяй его шаг за шагом.',
      icon: '🧭',
      instruction: 'Следи за подсветкой пути, а затем повтори маршрут в том же порядке.'
    }
  ];

  const DIFFICULTY = {
    beginner: {
      label: 'Новичок',
      pairColumns: 4,
      pairRows: 3,
      pairCount: 6,
      digits: 4,
      words: 4,
      matrixSize: 3,
      matrixCount: 4,
      changeCount: 1,
      routeLength: 5
    },
    amateur: {
      label: 'Любитель',
      pairColumns: 4,
      pairRows: 4,
      pairCount: 8,
      digits: 7,
      words: 6,
      matrixSize: 4,
      matrixCount: 6,
      changeCount: 2,
      routeLength: 8
    },
    pro: {
      label: 'Профи',
      pairColumns: 5,
      pairRows: 4,
      pairCount: 10,
      digits: 10,
      words: 9,
      matrixSize: 5,
      matrixCount: 9,
      changeCount: 3,
      routeLength: 12
    }
  };

  const FALLBACK_WORDS = {
    nature: [
      'облако', 'река', 'гора', 'радуга', 'ветер', 'озеро',
      'звезда', 'лес', 'камень', 'солнце', 'водопад', 'туман',
      'молния', 'цветок', 'океан'
    ],
    objects: [
      'книга', 'часы', 'зеркало', 'карандаш', 'лампа', 'ключ',
      'рюкзак', 'чашка', 'телефон', 'компас', 'зонт', 'чемодан',
      'велосипед', 'ножницы', 'фонарь'
    ],
    abstract: [
      'свобода', 'память', 'доверие', 'внимание', 'смелость',
      'гармония', 'мечта', 'знание', 'радость', 'терпение',
      'энергия', 'надежда', 'мысль', 'честность', 'воображение'
    ]
  };

  let wordBank = {};
  let selectedGameId = null;
  let activeGame = null;
  let activeDifficulty = null;
  let activeCategory = 'nature';
  let gameStartedAt = 0;
  let gameFinished = false;
  let gameTimer = null;
  let pairState = null;
  let sequenceState = null;
  let matrixState = null;
  let changeState = null;
  let routeState = null;

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);
  }

  function shuffle(items) {
    const result = items.slice();
    for (let index = result.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      [result[index], result[randomIndex]] = [result[randomIndex], result[index]];
    }
    return result;
  }

  function getDifficulty() {
    const key = difficultySelect ? difficultySelect.value : 'beginner';
    return DIFFICULTY[key] || DIFFICULTY.beginner;
  }

  function getCategory() {
    const key = categorySelect ? categorySelect.value : 'nature';
    return Object.prototype.hasOwnProperty.call(CATEGORIES, key) ? key : 'nature';
  }

  function getWords(count) {
    const selectedWords = wordBank[activeCategory] || FALLBACK_WORDS[activeCategory];
    if (!selectedWords || selectedWords.length < count) {
      throw new Error('В выбранной категории недостаточно слов для этой игры.');
    }
    return shuffle(selectedWords).slice(0, count);
  }

  function populateCategories() {
    if (!categorySelect) return;
    const previous = categorySelect.value;
    categorySelect.innerHTML = Object.keys(CATEGORIES).map((key) =>
      '<option value="' + key + '">' + CATEGORIES[key] + '</option>'
    ).join('');

    categorySelect.value = Object.prototype.hasOwnProperty.call(CATEGORIES, previous)
      ? previous
      : 'nature';
  }

  function isAuthenticated() {
    return Boolean(window.StorageManager &&
      typeof window.StorageManager.getCurrentUser === 'function' &&
      window.StorageManager.getCurrentUser());
  }

  function isGameAvailable(gameId) {
    return isAuthenticated() || ['pairs', 'number'].includes(gameId);
  }

  function renderGameCards() {
    if (!gamesContainer) return;

    const availableGames = isAuthenticated()
      ? GAME_DEFINITIONS
      : GAME_DEFINITIONS.slice(0, 2);

    gamesContainer.innerHTML = availableGames.map((game) =>
      '<article class="game-card" data-game-card="' + game.id + '">' +
        '<div class="game-card-header">' +
          '<div class="game-icon" aria-hidden="true">' + game.icon + '</div>' +
        '</div>' +
        '<h3>' + escapeHtml(game.title) + '</h3>' +
        '<p>' + escapeHtml(game.description) + '</p>' +
        '<button type="button" class="button button-primary" data-start-game="' +
          game.id + '">Выбрать</button>' +
      '</article>'
    ).join('');
  }

  function showWorkspace(game, content) {
    if (!workspace) return;

    workspace.hidden = false;
    workspace.innerHTML =
      '<div class="game-workspace-header">' +
        '<div><span class="section-label">ТРЕНАЖЁР</span>' +
          '<h3>' + game.icon + ' ' + escapeHtml(game.title) + '</h3>' +
          '<p class="game-meta">Уровень: ' + escapeHtml(activeDifficulty.label) +
          (['pairs', 'words'].includes(game.id)
            ? ' · Категория: ' + escapeHtml(CATEGORIES[activeCategory])
            : '') + '</p>' +
        '</div>' +
      '</div>' +
      '<p class="game-instruction">' + escapeHtml(game.instruction) + '</p>' +
      '<div class="game-play-area">' + content + '</div>';
    workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function clearGameTimer() {
    if (gameTimer !== null) {
      window.clearTimeout(gameTimer);
      gameTimer = null;
    }
  }

  function showGameSettings(gameId) {
    const game = GAME_DEFINITIONS.find((item) => item.id === gameId);
    if (!game || !isGameAvailable(gameId) || !settingsPanel || !gamesContainer) {
      renderGameCards();
      return;
    }

    selectedGameId = gameId;

    if (window.StorageManager &&
        typeof window.StorageManager.saveLastEnteredGame === 'function') {
      window.StorageManager.saveLastEnteredGame(gameId);
    }

    if (settingsTitle) settingsTitle.textContent = 'Настройки: ' + game.title;
    if (categorySetting) categorySetting.hidden = !['pairs', 'words'].includes(gameId);

    gamesContainer.hidden = true;
    if (workspace) {
      workspace.hidden = true;
      workspace.innerHTML = '';
    }
    settingsPanel.hidden = false;
    settingsPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function startSelectedGame() {
    if (!selectedGameId) return;
    const gameId = selectedGameId;
    if (settingsPanel) settingsPanel.hidden = true;
    startGame(gameId);
  }

  function startGame(gameId) {
    const game = GAME_DEFINITIONS.find((item) => item.id === gameId);
    if (!game || !isGameAvailable(gameId) || !workspace) {
      returnToGames();
      return;
    }

    clearGameTimer();
    activeGame = gameId;
    activeDifficulty = getDifficulty();
    activeCategory = getCategory();
    gameStartedAt = Date.now();
    gameFinished = false;
    pairState = null;
    sequenceState = null;
    matrixState = null;
    changeState = null;
    routeState = null;

    if (gamesContainer) gamesContainer.hidden = true;
    if (settingsPanel) settingsPanel.hidden = true;

    try {
      if (gameId === 'pairs') startPairs(game);
      if (gameId === 'number') startNumber(game);
      if (gameId === 'words') startWords(game);
      if (gameId === 'matrix') startMatrix(game);
      if (gameId === 'change') startChange(game);
      if (gameId === 'route') startRoute(game);
    } catch (error) {
      console.error('[MemoryLab] Не удалось запустить игру:', error);
      showWorkspace(game, '<div class="error-state"><p>' +
        escapeHtml(error.message) + '</p></div>');
    }
  }

  function returnToGames() {
    clearGameTimer();
    selectedGameId = null;
    activeGame = null;
    activeDifficulty = null;
    gameFinished = false;
    pairState = null;
    sequenceState = null;
    matrixState = null;
    changeState = null;
    routeState = null;

    if (workspace) {
      workspace.hidden = true;
      workspace.innerHTML = '';
    }
    if (settingsPanel) settingsPanel.hidden = true;
    if (gamesContainer) gamesContainer.hidden = false;
  }

  function finishGame(score, details) {
    if (gameFinished || !activeGame || !workspace) return;
    gameFinished = true;
    clearGameTimer();

    const normalizedScore = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
    const duration = Math.max(1, Math.round((Date.now() - gameStartedAt) / 1000));
    const game = GAME_DEFINITIONS.find((item) => item.id === activeGame);
    let saved = false;

    if (window.StorageManager &&
        typeof window.StorageManager.saveGameResult === 'function') {
      saved = window.StorageManager.saveGameResult(
        game ? game.title : activeGame,
        activeDifficulty ? activeDifficulty.label : 'Новичок',
        normalizedScore
      );
    }

    const result = workspace.querySelector('.game-result');
    if (result) {
      const scoreBand = Math.max(1, Math.ceil(normalizedScore / 20));
      result.innerHTML =
        '<div class="game-result-content score-band-' + scoreBand + '">' +
          '<strong>' + (normalizedScore >= 80 ? 'Отличный результат!' :
            normalizedScore >= 50 ? 'Хорошая попытка!' : 'Тренировка завершена!') +
          '</strong>' +
          '<span class="game-score">Ваш результат: ' + normalizedScore + ' из 100</span>' +
          '<span class="game-duration">Время: ' + duration + ' сек.</span>' +
          (details ? '<p>' + escapeHtml(details) + '</p>' : '') +
          (!saved ? '<p class="game-save-warning">Не удалось сохранить результат в профиле.</p>' : '') +
          '<button type="button" class="button button-primary" data-restart-game>' +
            'Играть ещё</button>' +
        '</div>';
    }

    workspace.querySelectorAll('button, input, textarea').forEach((control) => {
      if (!control.matches('[data-restart-game], [data-exit-game]')) {
        control.disabled = true;
      }
    });
  }

  // Игра 1. Поиск пар.
  function startPairs(game) {
    const config = activeDifficulty;
    const words = getWords(config.pairCount);
    const cards = shuffle(words.concat(words)).map((word, index) => ({
      id: index,
      word: word,
      open: false,
      matched: false
    }));

    pairState = {
      cards: cards,
      opened: [],
      matches: 0,
      moves: 0,
      locked: false
    };

    const cardMarkup = cards.map((card) =>
      '<button type="button" class="memory-card" data-card-id="' + card.id +
      '" aria-label="Закрытая карточка"><span>?</span></button>'
    ).join('');

    showWorkspace(game,
      '<p class="game-progress">Найдено пар: <span data-pair-count>0</span> из ' +
        config.pairCount + ' · Ходы: <span data-pair-moves>0</span></p>' +
      '<div class="memory-card-grid" data-pair-grid role="group" aria-label="Сетка поиска пар: ' +
        config.pairColumns + ' столбца, ' + config.pairRows + ' строки" style="--pair-columns:' +
        config.pairColumns + ';--pair-rows:' + config.pairRows +
        ';grid-template-columns:repeat(' + config.pairColumns +
        ',minmax(0,1fr));grid-template-rows:repeat(' + config.pairRows +
        ',minmax(0,1fr));">' + cardMarkup + '</div>' +
      '<div class="game-result" aria-live="polite"></div>'
    );
  }

  function flipPairCard(button) {
    if (!pairState || pairState.locked || gameFinished) return;

    const card = pairState.cards.find((item) =>
      item.id === Number(button.dataset.cardId)
    );
    if (!card || card.open || card.matched) return;

    card.open = true;
    button.classList.add('is-flipped');
    button.innerHTML = '<span>' + escapeHtml(card.word) + '</span>';
    button.setAttribute('aria-label', card.word);
    pairState.opened.push({ card: card, button: button });

    if (pairState.opened.length !== 2) return;

    pairState.moves += 1;
    const first = pairState.opened[0];
    const second = pairState.opened[1];
    const movesCounter = workspace.querySelector('[data-pair-moves]');
    if (movesCounter) movesCounter.textContent = pairState.moves;

    if (first.card.word === second.card.word) {
      first.card.matched = true;
      second.card.matched = true;
      first.button.classList.add('is-matched');
      second.button.classList.add('is-matched');
      first.button.disabled = true;
      second.button.disabled = true;
      pairState.matches += 1;
      pairState.opened = [];

      const matchCounter = workspace.querySelector('[data-pair-count]');
      if (matchCounter) matchCounter.textContent = pairState.matches;

      if (pairState.matches === activeDifficulty.pairCount) {
        const perfectMoves = activeDifficulty.pairCount;
        const extraMoves = Math.max(0, pairState.moves - perfectMoves);
        const score = Math.max(0, 100 - extraMoves * 4);
        finishGame(score, 'Найдено ' + pairState.matches + ' пар за ' +
          pairState.moves + ' ходов.');
      }
    } else {
      pairState.locked = true;
      gameTimer = window.setTimeout(() => {
        if (!pairState || gameFinished) return;
        pairState.opened.forEach((entry) => {
          entry.card.open = false;
          entry.button.classList.remove('is-flipped');
          entry.button.innerHTML = '<span>?</span>';
          entry.button.setAttribute('aria-label', 'Закрытая карточка');
        });
        pairState.opened = [];
        pairState.locked = false;
        gameTimer = null;
      }, 850);
    }
  }

  // Игра 2. Запомни число.
  function startNumber(game) {
    const length = activeDifficulty.digits;
    const firstDigit = String(Math.floor(Math.random() * 9) + 1);
    let sequence = firstDigit;

    while (sequence.length < length) {
      sequence += String(Math.floor(Math.random() * 10));
    }

    showWorkspace(game,
      '<div class="number-display" data-number-display>' + sequence + '</div>' +
      '<p class="game-hint" data-number-hint>Запомни число. Оно исчезнет через 3 секунды.</p>' +
      '<form class="game-answer-form" data-number-form hidden>' +
        '<label for="number-answer">Введи последовательность из ' + length + ' цифр</label>' +
        '<input id="number-answer" type="text" inputmode="numeric" pattern="[0-9]{' +
          length + '}" maxlength="' + length + '" autocomplete="off" required>' +
        '<button class="button button-primary" type="submit">Проверить</button>' +
      '</form>' +
      '<div class="game-result" aria-live="polite"></div>'
    );

    gameTimer = window.setTimeout(() => {
      if (activeGame !== 'number' || gameFinished) return;
      const display = workspace.querySelector('[data-number-display]');
      const form = workspace.querySelector('[data-number-form]');
      const hint = workspace.querySelector('[data-number-hint]');
      if (!display || !form) return;

      display.textContent = '••••••••••';
      display.classList.add('is-hidden');
      form.hidden = false;
      if (hint) hint.textContent = 'Введи число по памяти.';
      form.querySelector('input').focus();
      form.dataset.expected = sequence;
      gameTimer = null;
    }, 3000);
  }

  function evaluateNumber(form) {
    const expected = form.dataset.expected || '';
    const input = form.querySelector('input');
    const actual = input ? input.value.replace(/\s/g, '') : '';
    let correctDigits = 0;

    for (let index = 0; index < expected.length; index += 1) {
      if (actual[index] === expected[index]) correctDigits += 1;
    }

    const score = Math.round(correctDigits / expected.length * 100);
    const exact = actual === expected;
    finishGame(score, exact
      ? 'Число воспроизведено без ошибок.'
      : 'Правильное число: ' + expected + '. Совпало цифр на своих местах: ' +
        correctDigits + ' из ' + expected.length + '.');
  }

  // Игра 3. Словесная цепочка.
  function startWords(game) {
    const words = getWords(activeDifficulty.words);
    sequenceState = {
      words: words,
      shownIndex: 0,
      selected: [],
      phase: 'show'
    };

    showWorkspace(game,
      '<div class="word-sequence-display" data-word-display>' +
        '<span class="sequence-counter" data-sequence-counter>Слово 1 из ' +
          words.length + '</span>' +
        '<strong data-current-word>' + escapeHtml(words[0]) + '</strong>' +
      '</div>' +
      '<p class="game-hint" data-words-hint>Каждое слово показывается 1,5 секунды.</p>' +
      '<div class="sequence-choice-area" data-sequence-choices hidden></div>' +
      '<p class="game-progress" data-sequence-progress hidden></p>' +
      '<div class="game-result" aria-live="polite"></div>'
    );

    showNextSequenceWord();
  }

  function showNextSequenceWord() {
    if (!sequenceState || gameFinished) return;

    const state = sequenceState;
    const wordElement = workspace.querySelector('[data-current-word]');
    const counter = workspace.querySelector('[data-sequence-counter]');

    if (state.shownIndex >= state.words.length) {
      state.phase = 'answer';
      beginSequenceAnswer();
      return;
    }

    if (wordElement) wordElement.textContent = state.words[state.shownIndex];
    if (counter) {
      counter.textContent = 'Слово ' + (state.shownIndex + 1) +
        ' из ' + state.words.length;
    }

    state.shownIndex += 1;
    gameTimer = window.setTimeout(showNextSequenceWord, 1500);
  }

  function beginSequenceAnswer() {
    if (!sequenceState || gameFinished) return;

    const state = sequenceState;
    const display = workspace.querySelector('[data-word-display]');
    const hint = workspace.querySelector('[data-words-hint]');
    const choices = workspace.querySelector('[data-sequence-choices]');
    const progress = workspace.querySelector('[data-sequence-progress]');

    if (display) {
      display.innerHTML = '<strong>Восстанови последовательность</strong>';
    }
    if (hint) {
      hint.textContent = 'Нажимай на слова в том порядке, в котором они появлялись.';
    }
    if (!choices) return;

    const shuffledWords = shuffle(state.words.map((word, index) => ({
      id: index,
      word: word
    })));

    choices.hidden = false;
    choices.innerHTML = shuffledWords.map((item) =>
      '<button type="button" class="sequence-word" data-sequence-word="' +
      item.id + '">' + escapeHtml(item.word) + '</button>'
    ).join('');

    if (progress) {
      progress.hidden = false;
      progress.textContent = 'Выбрано: 0 из ' + state.words.length;
    }
  }

  function selectSequenceWord(button) {
    if (!sequenceState || sequenceState.phase !== 'answer' || gameFinished) return;

    const index = Number(button.dataset.sequenceWord);
    if (sequenceState.selected.includes(index)) return;

    sequenceState.selected.push(index);
    button.disabled = true;
    button.classList.add('is-selected');

    const progress = workspace.querySelector('[data-sequence-progress]');
    if (progress) {
      progress.textContent = 'Выбрано: ' + sequenceState.selected.length +
        ' из ' + sequenceState.words.length;
    }

    if (sequenceState.selected.length === sequenceState.words.length) {
      const correctCount = sequenceState.selected.reduce((count, wordIndex, position) =>
        count + (wordIndex === position ? 1 : 0), 0);
      const score = Math.round(correctCount / sequenceState.words.length * 100);

      workspace.querySelectorAll('[data-sequence-word]').forEach((wordButton) => {
        const wordIndex = Number(wordButton.dataset.sequenceWord);
        const selectedPosition = sequenceState.selected.indexOf(wordIndex);
        wordButton.classList.remove('is-selected');
        wordButton.classList.add(
          selectedPosition === wordIndex ? 'is-correct-position' : 'is-wrong-position'
        );
      });

      const correctChain = sequenceState.words.map((word, index) =>
        '<li><span class="correct-chain-number">' + (index + 1) +
        '.</span> ' + escapeHtml(word) + '</li>'
      ).join('');
      const chainMarkup =
        '<div class="correct-sequence-result">' +
          '<h4>Правильная цепочка</h4>' +
          '<ol class="correct-sequence-list">' + correctChain + '</ol>' +
        '</div>';
      const resultDetails = 'Правильно расположено слов: ' + correctCount +
        ' из ' + sequenceState.words.length + '.';
      finishGame(score, resultDetails);
      const resultContent = workspace.querySelector('.game-result-content');
      if (resultContent) resultContent.insertAdjacentHTML('beforeend', chainMarkup);
    }
  }

  // Игра 4. Матрица памяти.
  function startMatrix(game) {
    const size = activeDifficulty.matrixSize;
    const total = size * size;
    const count = activeDifficulty.matrixCount;
    const targets = shuffle(Array.from({ length: total }, (_, index) => index))
      .slice(0, count);

    matrixState = {
      targets: new Set(targets),
      selected: new Set(),
      phase: 'memorize'
    };

    const cells = Array.from({ length: total }, (_, index) =>
      '<button type="button" class="matrix-cell' +
      (matrixState.targets.has(index) ? ' is-target' : '') +
      '" data-cell="' + index + '" aria-label="Клетка ' +
      (index + 1) + '"></button>'
    ).join('');

    showWorkspace(game,
      '<p class="game-progress">Поле ' + size + ' × ' + size +
        ' · Запомни ' + count + ' клеток</p>' +
      '<div class="matrix-grid" data-matrix-grid role="group" aria-label="Матрица памяти: ' +
        size + ' на ' + size + '" style="--matrix-size:' + size +
        ';grid-template-columns:repeat(' + size + ',minmax(0,1fr));' +
        'grid-template-rows:repeat(' + size + ',minmax(0,1fr));">' +
        cells + '</div>' +
      '<p class="game-hint" data-matrix-hint>Запомни подсвеченные клетки.</p>' +
      '<div class="game-result" aria-live="polite"></div>'
    );

    gameTimer = window.setTimeout(() => {
      if (!matrixState || activeGame !== 'matrix' || gameFinished) return;

      matrixState.phase = 'recall';
      workspace.querySelectorAll('.matrix-cell').forEach((cell) => {
        cell.classList.remove('is-target');
      });

      const hint = workspace.querySelector('[data-matrix-hint]');
      if (hint) hint.textContent = 'Теперь выбери клетки, которые были подсвечены.';
      gameTimer = null;
    }, 2000);
  }

  function toggleMatrixCell(button) {
    if (!matrixState || matrixState.phase !== 'recall' || gameFinished) return;

    const index = Number(button.dataset.cell);
    if (matrixState.selected.has(index)) {
      matrixState.selected.delete(index);
      button.classList.remove('is-selected');
    } else {
      matrixState.selected.add(index);
      button.classList.add('is-selected');
    }

    if (matrixState.selected.size === matrixState.targets.size) {
      evaluateMatrix();
    }
  }

  function evaluateMatrix() {
    if (!matrixState || gameFinished) return;

    let correct = 0;
    matrixState.targets.forEach((index) => {
      if (matrixState.selected.has(index)) correct += 1;
    });

    const score = Math.round(correct / matrixState.targets.size * 100);

    workspace.querySelectorAll('.matrix-cell').forEach((cell) => {
      const index = Number(cell.dataset.cell);
      if (matrixState.targets.has(index)) {
        cell.classList.add('is-target');
      } else if (matrixState.selected.has(index)) {
        cell.classList.add('is-wrong');
      }
    });

    finishGame(score, 'Верно отмечено клеток: ' + correct +
      ' из ' + matrixState.targets.size + '.');
  }


  // Игра 5. Найди изменение.
  const FIGURE_COLORS = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];
  const FIGURE_TYPES = ['circle', 'square', 'triangle', 'diamond', 'star'];

  function createFigure() {
    return {
      color: FIGURE_COLORS[Math.floor(Math.random() * FIGURE_COLORS.length)],
      type: FIGURE_TYPES[Math.floor(Math.random() * FIGURE_TYPES.length)]
    };
  }

  function figureSvg(figure) {
    const shapes = {
      circle: '<circle cx="30" cy="30" r="19" fill="' + figure.color + '"/>',
      square: '<rect x="11" y="11" width="38" height="38" rx="5" fill="' + figure.color + '"/>',
      triangle: '<polygon points="30,8 53,50 7,50" fill="' + figure.color + '"/>',
      diamond: '<polygon points="30,5 55,30 30,55 5,30" fill="' + figure.color + '"/>',
      star: '<polygon points="30,5 36,22 54,22 40,33 45,51 30,40 15,51 20,33 6,22 24,22" fill="' + figure.color + '"/>'
    };
    return '<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false">' +
      shapes[figure.type] + '</svg>';
  }

  function sameFigure(first, second) {
    return first.type === second.type && first.color === second.color;
  }

  function startChange(game) {
    const size = activeDifficulty.label === 'Новичок' ? 3 :
      activeDifficulty.label === 'Любитель' ? 4 : 5;
    const total = size * size;
    const changedCount = activeDifficulty.changeCount;
    const original = Array.from({ length: total }, createFigure);
    const changedIndexes = shuffle(Array.from({ length: total }, (_, index) => index))
      .slice(0, changedCount);
    const changed = original.map((figure) => ({ ...figure }));

    changedIndexes.forEach((index) => {
      let replacement = createFigure();
      while (sameFigure(replacement, original[index])) replacement = createFigure();
      changed[index] = replacement;
    });

    changeState = {
      original: original,
      changed: changed,
      changedIndexes: new Set(changedIndexes),
      selected: new Set(),
      phase: 'memorize',
      size: size
    };

    const cells = original.map((figure, index) =>
      '<button type="button" class="change-cell" data-change-cell="' + index +
      '" aria-label="Ячейка ' + (index + 1) + '">' + figureSvg(figure) + '</button>'
    ).join('');

    showWorkspace(game,
      '<p class="game-progress">Сетка ' + size + ' × ' + size +
        ' · Изменится фигур: ' + changedCount + '</p>' +
      '<div class="change-grid" data-change-grid role="group" aria-label="Сетка цветных фигур" ' +
        'style="--change-size:' + size + ';grid-template-columns:repeat(' + size +
        ',minmax(0,1fr));">' + cells + '</div>' +
      '<p class="game-hint" data-change-hint>Запоминай фигуры. Через 3 секунды они исчезнут.</p>' +
      '<p class="game-progress" data-change-progress hidden></p>' +
      '<button type="button" class="button button-primary" data-check-change hidden>Проверить</button>' +
      '<div class="game-result" aria-live="polite"></div>'
    );

    gameTimer = window.setTimeout(() => {
      if (!changeState || gameFinished || activeGame !== 'change') return;
      const grid = workspace.querySelector('[data-change-grid]');
      const hint = workspace.querySelector('[data-change-hint]');
      if (grid) {
        grid.querySelectorAll('.change-cell').forEach((cell) => {
          cell.innerHTML = '';
          cell.classList.add('is-concealed');
          cell.disabled = true;
        });
      }
      if (hint) hint.textContent = 'Пауза. Приготовься найти изменения…';

      gameTimer = window.setTimeout(() => {
        if (!changeState || gameFinished || activeGame !== 'change') return;
        changeState.phase = 'answer';
        if (grid) {
          grid.querySelectorAll('.change-cell').forEach((cell, index) => {
            cell.innerHTML = figureSvg(changeState.changed[index]);
            cell.classList.remove('is-concealed');
            cell.disabled = false;
          });
        }
        if (hint) hint.textContent = 'Нажми на все ячейки, в которых фигура изменилась.';
        const progress = workspace.querySelector('[data-change-progress]');
        if (progress) {
          progress.hidden = false;
          progress.textContent = 'Отмечено изменений: 0';
        }
        const checkButton = workspace.querySelector('[data-check-change]');
        if (checkButton) checkButton.hidden = false;
        gameTimer = null;
      }, 1000);
    }, 3000);
  }

  function selectChangedCell(button) {
    if (!changeState || changeState.phase !== 'answer' || gameFinished) return;
    const index = Number(button.dataset.changeCell);
    if (!Number.isInteger(index) || changeState.selected.has(index)) return;

    changeState.selected.add(index);
    button.disabled = true;
    const correct = changeState.changedIndexes.has(index);
    button.classList.add(correct ? 'is-change-correct' : 'is-change-wrong');

    const progress = workspace.querySelector('[data-change-progress]');
    if (progress) {
      progress.textContent = 'Отмечено изменений: ' + changeState.selected.size;
    }
  }

  function evaluateChanges() {
    if (!changeState || changeState.phase !== 'answer' || gameFinished) return;
    const correctCount = Array.from(changeState.changedIndexes).filter((value) =>
      changeState.selected.has(value)
    ).length;
    const falseCount = Array.from(changeState.selected).filter((value) =>
      !changeState.changedIndexes.has(value)
    ).length;
    const score = Math.max(0, Math.round(
      (correctCount - falseCount) / changeState.changedIndexes.size * 100
    ));

    workspace.querySelectorAll('[data-change-cell]').forEach((cell) => {
      const index = Number(cell.dataset.changeCell);
      if (changeState.changedIndexes.has(index)) {
        cell.classList.add('is-change-correct');
      } else if (changeState.selected.has(index)) {
        cell.classList.add('is-change-wrong');
      }
    });

    finishGame(score, 'Правильно найдено изменений: ' + correctCount +
      ' из ' + changeState.changedIndexes.size + '. Лишних отметок: ' + falseCount + '.');
  }

  // Игра 6. Маршрут.
  function startRoute(game) {
    const length = activeDifficulty.routeLength;
    const size = activeDifficulty.label === 'Новичок' ? 4 :
      activeDifficulty.label === 'Любитель' ? 5 : 6;
    const path = createContinuousPath(size, length);

    routeState = {
      path: path,
      selected: [],
      phase: 'show',
      size: size
    };

    const cells = Array.from({ length: size * size }, (_, index) =>
      '<button type="button" class="route-cell" data-route-cell="' + index +
      '" aria-label="Клетка ' + (index + 1) + '" disabled></button>'
    ).join('');

    showWorkspace(game,
      '<p class="game-progress">Поле ' + size + ' × ' + size +
        ' · Длина маршрута: ' + length + ' клеток</p>' +
      '<div class="route-grid" data-route-grid role="group" aria-label="Сетка маршрута" ' +
        'style="--route-size:' + size + ';grid-template-columns:repeat(' + size +
        ',minmax(0,1fr));">' + cells + '</div>' +
      '<p class="game-hint" data-route-hint>Следи за маршрутом и запоминай порядок клеток.</p>' +
      '<p class="game-progress" data-route-progress hidden></p>' +
      '<div class="game-result" aria-live="polite"></div>'
    );

    let step = 0;
    const showStep = () => {
      if (!routeState || gameFinished || activeGame !== 'route') return;
      if (step >= path.length) {
        gameTimer = window.setTimeout(() => {
          if (!routeState || gameFinished || activeGame !== 'route') return;
          routeState.phase = 'answer';
          workspace.querySelectorAll('[data-route-cell]').forEach((cell) => {
            cell.classList.remove('is-route-step', 'is-route-current');
            cell.disabled = false;
          });
          const hint = workspace.querySelector('[data-route-hint]');
          const progress = workspace.querySelector('[data-route-progress]');
          if (hint) hint.textContent = 'Теперь повтори маршрут, нажимая клетки в точном порядке.';
          if (progress) {
            progress.hidden = false;
            progress.textContent = 'Шаг: 0 из ' + path.length;
          }
          gameTimer = null;
        }, 700);
        return;
      }

      const cell = workspace.querySelector('[data-route-cell="' + path[step] + '"]');
      if (cell) {
        cell.classList.add('is-route-step');
        cell.classList.toggle('is-route-current', step === path.length - 1);
      }
      step += 1;
      gameTimer = window.setTimeout(showStep, 650);
    };

    gameTimer = window.setTimeout(showStep, 450);
  }

  function createContinuousPath(size, length) {
    const total = size * size;
    const starts = shuffle(Array.from({ length: total }, (_, index) => index));
    const neighbors = (index) => {
      const row = Math.floor(index / size);
      const column = index % size;
      return [
        row > 0 ? index - size : -1,
        row < size - 1 ? index + size : -1,
        column > 0 ? index - 1 : -1,
        column < size - 1 ? index + 1 : -1
      ].filter((value) => value >= 0);
    };

    function extend(path, used) {
      if (path.length === length) return path;
      const candidates = shuffle(neighbors(path[path.length - 1])
        .filter((index) => !used.has(index)));
      for (const next of candidates) {
        used.add(next);
        path.push(next);
        const result = extend(path, used);
        if (result) return result;
        path.pop();
        used.delete(next);
      }
      return null;
    }

    for (const start of starts) {
      const result = extend([start], new Set([start]));
      if (result) return result;
    }
    throw new Error('Не удалось построить непрерывный маршрут.');
  }

  function selectRouteCell(button) {
    if (!routeState || routeState.phase !== 'answer' || gameFinished) return;
    const index = Number(button.dataset.routeCell);
    const expected = routeState.path[routeState.selected.length];
    const isCorrect = index === expected;

    routeState.selected.push(index);
    button.disabled = true;
    button.classList.add(isCorrect ? 'is-route-correct' : 'is-route-wrong');

    const progress = workspace.querySelector('[data-route-progress]');
    if (progress) {
      progress.textContent = 'Шаг: ' + routeState.selected.length +
        ' из ' + routeState.path.length;
    }

    if (!isCorrect) {
      finishGame(Math.round((routeState.selected.length - 1) /
        routeState.path.length * 100),
      'Маршрут нарушен на шаге ' + routeState.selected.length +
        '. Правильная последовательность содержала ' + routeState.path.length + ' клеток.');
      return;
    }

    if (routeState.selected.length === routeState.path.length) {
      finishGame(100, 'Маршрут пройден без ошибок — все ' +
        routeState.path.length + ' клеток выбраны в правильном порядке.');
    }
  }

  function handleGamesClick(event) {
    const selectButton = event.target.closest('[data-start-game]');
    if (selectButton) showGameSettings(selectButton.dataset.startGame);
  }

  function handleWorkspaceClick(event) {
    if (event.target.closest('[data-exit-game]')) {
      returnToGames();
      return;
    }

    if (event.target.closest('[data-restart-game]')) {
      startGame(activeGame);
      return;
    }

    const pairButton = event.target.closest('[data-card-id]');
    if (pairButton) {
      flipPairCard(pairButton);
      return;
    }

    const sequenceButton = event.target.closest('[data-sequence-word]');
    if (sequenceButton) {
      selectSequenceWord(sequenceButton);
      return;
    }

    const matrixButton = event.target.closest('[data-cell]');
    if (matrixButton) {
      toggleMatrixCell(matrixButton);
      return;
    }

    const changeButton = event.target.closest('[data-change-cell]');
    if (changeButton) {
      selectChangedCell(changeButton);
      return;
    }

    if (event.target.closest('[data-check-change]')) {
      evaluateChanges();
      return;
    }

    const routeButton = event.target.closest('[data-route-cell]');
    if (routeButton) {
      selectRouteCell(routeButton);
    }
  }

  function handleWorkspaceSubmit(event) {
    const form = event.target.closest('[data-number-form]');
    if (!form) return;

    event.preventDefault();
    if (gameFinished || !form.dataset.expected) return;
    evaluateNumber(form);
  }

  async function loadWords() {
    try {
      const response = await fetch(WORDS_URL);
      if (!response.ok) {
        throw new Error('HTTP ' + response.status);
      }

      const data = await response.json();
      const categories = data && data.categories ? data.categories : {};
      const loaded = {};

      Object.keys(CATEGORIES).forEach((key) => {
        const category = categories[key];
        if (category && Array.isArray(category.words)) {
          loaded[key] = category.words
            .filter((word) => typeof word === 'string' && word.trim())
            .map((word) => word.trim());
        }
      });

      Object.keys(CATEGORIES).forEach((key) => {
        if (!loaded[key] || loaded[key].length < 10) {
          throw new Error('В категории "' + key + '" недостаточно слов.');
        }
      });

      wordBank = loaded;
    } catch (error) {
      console.error('[MemoryLab] Не удалось загрузить words.json:', error);
      wordBank = FALLBACK_WORDS;
      if (gamesContainer) {
        const warning = document.createElement('p');
        warning.className = 'game-data-warning';
        warning.textContent = 'Не удалось загрузить словарь. Используются встроенные слова.';
        gamesContainer.parentNode.insertBefore(warning, gamesContainer);
      }
    }

    populateCategories();
    renderGameCards();
  }

  function initGames() {
    if (!gamesContainer || !workspace) return;

    window.addEventListener('memorylab:auth-changed', () => {
      if (!isAuthenticated() && activeGame && !isGameAvailable(activeGame)) {
        clearGameTimer();
        activeGame = null;
        selectedGameId = null;
        if (settingsPanel) settingsPanel.hidden = true;
        if (workspace) {
          workspace.hidden = true;
          workspace.innerHTML = '';
        }
        gamesContainer.hidden = false;
      }
      renderGameCards();
    });

    if (difficultySelect) {
      difficultySelect.value = DIFFICULTY[difficultySelect.value]
        ? difficultySelect.value
        : 'beginner';
      difficultySelect.addEventListener('change', () => {
        if (activeGame) returnToGames();
      });
    }

    populateCategories();
    gamesContainer.addEventListener('click', handleGamesClick);

    if (confirmSettingsButton) {
      confirmSettingsButton.addEventListener('click', startSelectedGame);
    }
    workspace.addEventListener('click', handleWorkspaceClick);
    workspace.addEventListener('submit', handleWorkspaceSubmit);

    loadWords();
  }

  window.MemoryGames = Object.freeze({
    init: initGames,
    start: startGame,
    returnToGames: returnToGames,
    showAll: returnToGames,
    openLastEnteredGame: () => {
      const lastGameId = window.StorageManager &&
        typeof window.StorageManager.getLastEnteredGame === 'function'
        ? window.StorageManager.getLastEnteredGame()
        : null;

      if (!GAME_DEFINITIONS.some((game) => game.id === lastGameId) ||
          !isGameAvailable(lastGameId)) {
        return false;
      }

      showGameSettings(lastGameId);
      return true;
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGames, { once: true });
  } else {
    initGames();
  }
})();
