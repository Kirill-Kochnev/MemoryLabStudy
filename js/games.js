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
      matrixCount: 4
    },
    amateur: {
      label: 'Любитель',
      pairColumns: 4,
      pairRows: 4,
      pairCount: 8,
      digits: 7,
      words: 6,
      matrixSize: 4,
      matrixCount: 6
    },
    pro: {
      label: 'Профи',
      pairColumns: 5,
      pairRows: 4,
      pairCount: 10,
      digits: 10,
      words: 9,
      matrixSize: 5,
      matrixCount: 9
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

  function renderGameCards() {
    if (!gamesContainer) return;

    gamesContainer.innerHTML = GAME_DEFINITIONS.map((game) =>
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
        '<button type="button" class="button button-secondary" data-exit-game>' +
          'К списку игр</button>' +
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
    if (!game || !settingsPanel || !gamesContainer) return;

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
    if (!game || !workspace) return;

    clearGameTimer();
    activeGame = gameId;
    activeDifficulty = getDifficulty();
    activeCategory = getCategory();
    gameStartedAt = Date.now();
    gameFinished = false;
    pairState = null;
    sequenceState = null;
    matrixState = null;

    if (gamesContainer) gamesContainer.hidden = true;
    if (settingsPanel) settingsPanel.hidden = true;

    try {
      if (gameId === 'pairs') startPairs(game);
      if (gameId === 'number') startNumber(game);
      if (gameId === 'words') startWords(game);
      if (gameId === 'matrix') startMatrix(game);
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

      if (!GAME_DEFINITIONS.some((game) => game.id === lastGameId)) {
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
