(() => {
  'use strict';

  const DATA_URL = './data/lessons.json';
  const container = document.getElementById('lessons-container');
  const counter = document.getElementById('lessons-counter');

  let lessons = [];

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function isAuthenticated() {
    return Boolean(window.StorageManager &&
      typeof window.StorageManager.getCurrentUser === 'function' &&
      window.StorageManager.getCurrentUser());
  }

  function isLessonAvailable(lesson) {
    if (!lesson) return false;
    return isAuthenticated() || lessons.indexOf(lesson) === 0;
  }

  function getProgress() {
    if (window.StorageManager && typeof window.StorageManager.getData === 'function') {
      try {
        const data = window.StorageManager.getData() || {};
        const userId = data.currentUserId;
        const userProgress = userId && data.progress && data.progress[userId]
          ? data.progress[userId]
          : null;
        const completedLessons = userProgress && userProgress.completedLessons;
        return completedLessons && typeof completedLessons === 'object'
          ? completedLessons
          : {};
      } catch (error) {
        console.warn('[MemoryLab] Не удалось получить прогресс:', error);
      }
    }
    return {};
  }

  function normalizeLesson(lesson, index) {
    const item = lesson && typeof lesson === 'object' ? lesson : {};
    return {
      ...item,
      id: String(item.id == null ? index + 1 : item.id),
      title: item.title || 'Урок ' + (index + 1),
      summary: item.summary || item.description || '',
      theory: item.theory || '',
      example: item.example || '',
      svg: typeof item.svg === 'string' ? item.svg : '',
      questions: Array.isArray(item.questions) ? item.questions : []
    };
  }

  function updateCounter() {
    if (!counter) return;
    const progress = getProgress();
    const completed = lessons.filter((lesson) =>
      Object.prototype.hasOwnProperty.call(progress, lesson.id)
    ).length;
    counter.textContent = completed + ' из ' + lessons.length + ' пройдено';
  }

  function renderList() {
    if (!container) return;
    const progress = getProgress();

    const availableLessons = isAuthenticated() ? lessons : lessons.slice(0, 1);

    container.innerHTML = availableLessons.map((lesson, index) => {
      const completed = Object.prototype.hasOwnProperty.call(progress, lesson.id);
      const savedResult = progress[lesson.id];
      const savedScore = savedResult && typeof savedResult === 'object'
        ? savedResult.score
        : savedResult;
      const status = completed
        ? '<span class="status-badge">Пройден · ' + escapeHtml(savedScore) + '%</span>'
        : '';
      return '<article class="lesson-card" data-lesson-id="' + escapeHtml(lesson.id) + '">' +
        '<div class="lesson-card-header"><div><span class="lesson-number">Урок ' +
        (index + 1) + '</span><h3>' + escapeHtml(lesson.title) + '</h3></div>' +
        status + '</div><p class="lesson-description">' +
        escapeHtml(lesson.summary) + '</p>' +
        '<button class="button button-primary" type="button" data-open-lesson="' +
        escapeHtml(lesson.id) + '">' +
        (completed ? 'Повторить урок' : 'Открыть урок') + '</button></article>';
    }).join('');

    container.querySelectorAll('[data-open-lesson]').forEach((button) => {
      button.addEventListener('click', () => {
        const lesson = lessons.find((item) => item.id === button.dataset.openLesson);
        if (lesson) {
          renderDetail(lesson);
        }
      });
    });

    updateCounter();
  }

  function shuffleArray(items) {
    const shuffled = items.slice();

    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[randomIndex]] =
        [shuffled[randomIndex], shuffled[index]];
    }

    return shuffled;
  }

  function shuffleQuestion(question) {
    const item = { ...question };

    if (!Array.isArray(item.options) ||
        !['radio', 'checkbox'].includes(item.type)) {
      return item;
    }

    const shuffledOptions = shuffleArray(
      item.options.map((option, originalIndex) => ({
        option,
        originalIndex
      }))
    );

    const newIndexByOriginalIndex = new Map();
    shuffledOptions.forEach((entry, newIndex) => {
      newIndexByOriginalIndex.set(entry.originalIndex, newIndex);
    });

    item.options = shuffledOptions.map((entry) => entry.option);

    if (item.type === 'radio' && Number.isInteger(Number(item.answer))) {
      item.answer = newIndexByOriginalIndex.get(Number(item.answer));
    } else if (item.type === 'checkbox' && Array.isArray(item.answer)) {
      item.answer = item.answer.map((answerIndex) =>
        newIndexByOriginalIndex.get(Number(answerIndex))
      );
    }

    return item;
  }

  function renderQuestion(question, lessonId, index) {
    const item = question && typeof question === 'object' ? question : {};
    const type = item.type || '';
    const name = 'lesson-' + lessonId + '-question-' + index;
    const prompt = item.question || 'Вопрос ' + (index + 1);
    const options = Array.isArray(item.options) ? item.options : [];
    let controls = '';

    if (type === 'text') {
      controls = '<input class="quiz-text-input" type="text" name="' +
        escapeHtml(name) + '" autocomplete="off" aria-label="' +
        escapeHtml(prompt) + '" data-answer-input>';
    } else if (type === 'radio' || type === 'checkbox') {
      const inputType = type === 'checkbox' ? 'checkbox' : 'radio';
      controls = options.map((option, optionIndex) =>
        '<label class="quiz-option" data-option-index="' + optionIndex +
        '" style="display:flex;align-items:center;gap:10px;padding:10px 12px;' +
        'margin:6px 0;border:1px solid var(--border);border-radius:10px;">' +
        '<input type="' + inputType + '" name="' + escapeHtml(name) +
        '" value="' + optionIndex + '" data-answer-input>' +
        '<span>' + escapeHtml(option) + '</span></label>'
      ).join('');
    } else {
      controls = '<p>Неизвестный тип вопроса.</p>';
    }

    return '<fieldset class="quiz-question" data-question-type="' +
      escapeHtml(type) + '" data-answer="' +
      escapeHtml(JSON.stringify(item.answer)) + '" data-explanation="' +
      escapeHtml(item.explanation || '') +
      '" style="min-width:0;padding:16px;border:1px solid var(--border);border-radius:12px;">' +
      '<legend style="padding:0 6px;font-weight:700;">' + (index + 1) +
      '. ' + escapeHtml(prompt) + '</legend><div class="quiz-options">' +
      controls + '</div><p class="quiz-feedback" aria-live="polite"></p></fieldset>';
  }

  function renderDetail(lesson) {
    if (!container) return;
    if (!isLessonAvailable(lesson)) {
      renderList();
      return;
    }

    const index = lessons.indexOf(lesson);

    if (window.StorageManager &&
        typeof window.StorageManager.saveLastViewedLesson === 'function') {
      window.StorageManager.saveLastViewedLesson(lesson.id);
    }

    const shuffledQuestions = shuffleArray(lesson.questions)
      .map(shuffleQuestion);
    const questions = shuffledQuestions.map((question, questionIndex) =>
      renderQuestion(question, lesson.id, questionIndex)
    ).join('');

    container.innerHTML =
      `<article class="lesson-card lesson-detail" data-lesson-id="${escapeHtml(lesson.id)}">
        <div class="lesson-card-header">
          <div><span class="lesson-number">Урок ${index + 1}</span><h3>${escapeHtml(lesson.title)}</h3></div>
        </div>` +
      (lesson.summary ? '<p class="lesson-description">' +
        escapeHtml(lesson.summary) + '</p>' : '') +
      '<section class="lesson-content"><h4>Теория</h4><p>' +
      escapeHtml(lesson.theory) + '</p></section>' +
      (lesson.example
        ? '<section class="lesson-content lesson-example"><h4>Пример</h4><p>' +
          escapeHtml(lesson.example) + '</p></section>'
        : '') +
      (lesson.svg
        ? '<div class="lesson-svg" aria-label="Инфографика к уроку">' +
          lesson.svg + '</div>'
        : '') +
      (questions
        ? '<div class="lesson-quiz quiz-form" role="group" data-lesson-quiz="' +
          escapeHtml(lesson.id) + '"><h4>Проверьте знания</h4>' +
          questions +
          '<button class="button button-primary quiz-check-button" type="button" data-check-quiz>' +
          'Проверить тест</button><p class="quiz-result" aria-live="polite"></p></div>'
        : '<p class="empty-state">Для этого урока пока нет вопросов.</p>') +
      '</article>';

    container.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function normalizeText(value) {
    return String(value == null ? '' : value).trim().toLocaleLowerCase('ru-RU');
  }

  function readAnswer(question) {
    try {
      return JSON.parse(question.dataset.answer);
    } catch (error) {
      return question.dataset.answer;
    }
  }

  function isCorrect(type, actual, expected) {
    if (type === 'radio') {
      return Number(actual) === Number(expected);
    }

    if (type === 'checkbox') {
      if (!Array.isArray(actual) || !Array.isArray(expected)) return false;
      if (actual.length !== expected.length) return false;
      const selected = actual.map(Number).sort((a, b) => a - b);
      const correct = expected.map(Number).sort((a, b) => a - b);
      return selected.every((value, index) => value === correct[index]);
    }

    if (type === 'text') {
      return normalizeText(actual) === normalizeText(expected);
    }

    return false;
  }

  function highlightAnswer(question, type, expected, correct) {
    question.style.borderColor = correct ? 'var(--success)' : 'var(--error)';
    const inputs = Array.from(question.querySelectorAll('[data-answer-input]'));

    if (type === 'text') {
      if (inputs[0]) {
        inputs[0].style.borderColor = correct ? 'var(--success)' : 'var(--error)';
        inputs[0].style.outlineColor = correct ? 'var(--success)' : 'var(--error)';
      }
    } else {
      const correctIndexes = type === 'checkbox'
        ? (Array.isArray(expected) ? expected.map(Number) : [])
        : [Number(expected)];

      inputs.forEach((input) => {
        const label = input.closest('.quiz-option');
        if (!label) return;
        const isRight = correctIndexes.includes(Number(input.value));
        const isWrongSelection = input.checked && !isRight;

        if (isRight) {
          label.style.borderColor = 'var(--success)';
          label.style.backgroundColor = 'var(--success-bg)';
        } else if (isWrongSelection) {
          label.style.borderColor = 'var(--error)';
          label.style.backgroundColor = 'var(--error-bg)';
        } else {
          label.style.borderColor = 'var(--border)';
          label.style.backgroundColor = 'transparent';
        }
      });
    }

    const feedback = question.querySelector('.quiz-feedback');
    if (feedback) {
      feedback.textContent = (correct ? 'Верно. ' : 'Неверно. ') +
        (question.dataset.explanation || (correct
          ? 'Отличная работа!'
          : 'Посмотрите на подсвеченные правильные варианты.'));
      feedback.style.color = correct ? 'var(--success)' : 'var(--error)';
    }
  }

  function checkQuiz(form) {
    const questions = Array.from(form.querySelectorAll('.quiz-question'));
    let correctCount = 0;

    questions.forEach((question) => {
      const type = question.dataset.questionType;
      const inputs = Array.from(question.querySelectorAll('[data-answer-input]'));
      const expected = readAnswer(question);
      let actual;

      if (type === 'text') {
        actual = inputs[0] ? inputs[0].value : '';
      } else if (type === 'checkbox') {
        actual = inputs.filter((input) => input.checked)
          .map((input) => Number(input.value));
      } else {
        const selected = inputs.find((input) => input.checked);
        actual = selected ? Number(selected.value) : NaN;
      }

      const correct = isCorrect(type, actual, expected);
      if (correct) correctCount += 1;
      highlightAnswer(question, type, expected, correct);
    });

    const total = questions.length;
    const percent = total ? Math.round(correctCount / total * 100) : 0;
    const result = form.querySelector('.quiz-result');

    if (result) {
      result.textContent = 'Результат попытки: ' + correctCount + ' из ' +
        total + ' (' + percent + '%).';
      result.style.color = percent === 100 ? 'var(--success)' : 'var(--text-main)';
      result.style.fontWeight = '700';
    }

    if (window.StorageManager &&
        typeof window.StorageManager.saveLessonResult === 'function') {
      const saved = window.StorageManager.saveLessonResult(
        form.dataset.lessonQuiz,
        percent
      );
      if (saved === false && result) {
        result.textContent += ' Не удалось сохранить результат.';
      } else if (saved && result) {
        const storedResult = getProgress()[String(form.dataset.lessonQuiz)];
        const storedScore = storedResult && typeof storedResult === 'object'
          ? Number(storedResult.score)
          : NaN;
        if (Number.isFinite(storedScore) && storedScore > percent) {
          result.textContent += ' Лучший сохранённый результат за сегодня: ' +
            storedScore + '%.';
        }
      }
    } else if (result) {
      result.textContent += ' Хранилище прогресса недоступно.';
    }

    updateCounter();
  }

  function handleClick(event) {
    const target = event.target instanceof Element
      ? event.target
      : event.target && event.target.parentElement;

    if (!target) return;

    const checkButton = target.closest('[data-check-quiz]');
    if (checkButton) {
      const quiz = checkButton.closest('.lesson-quiz');
      if (quiz) checkQuiz(quiz);
      return;
    }

    const retryButton = target.closest('[data-retry-lessons]');
    if (retryButton) {
      init();
    }
  }

  async function init() {
    if (!container) return;

    container.innerHTML =
      '<div class="loading-state"><span class="loading-icon" aria-hidden="true">📖</span>' +
      '<p>Загружаем учебные материалы...</p></div>';

    try {
      const response = await fetch(DATA_URL);
      if (!response.ok) {
        throw new Error('HTTP ' + response.status);
      }

      const data = await response.json();
      const source = Array.isArray(data)
        ? data
        : (Array.isArray(data.lessons) ? data.lessons : []);

      if (!source.length) {
        throw new Error('В lessons.json не найден массив уроков.');
      }

      lessons = source.slice(0, 5).map(normalizeLesson);
      window.MemoryLessonData = lessons;
      renderList();
    } catch (error) {
      console.error('[MemoryLab] Не удалось загрузить уроки:', error);
      container.innerHTML =
        '<div class="error-state"><span class="loading-icon" aria-hidden="true">⚠️</span>' +
        '<p>Не удалось загрузить уроки. Проверьте доступность файла data/lessons.json.</p>' +
        '<button class="button button-secondary" type="button" data-retry-lessons>' +
        'Повторить загрузку</button></div>';
    }
  }

  window.MemoryLessons = Object.freeze({
    init,
    showAll: renderList,
    open: (lessonId) => {
      const lesson = lessons.find((item) => item.id === String(lessonId));
      if (!lesson || !isLessonAvailable(lesson)) return false;
      renderDetail(lesson);
      return true;
    },
    openLastViewed: () => {
      const lastId = window.StorageManager &&
        typeof window.StorageManager.getLastViewedLesson === 'function'
        ? window.StorageManager.getLastViewedLesson()
        : null;
      const lesson = lessons.find((item) => item.id === String(lastId));
      if (!lesson || !isLessonAvailable(lesson)) return false;
      renderDetail(lesson);
      return true;
    }
  });

  window.addEventListener('memorylab:auth-changed', renderList);

  if (container) {
    container.addEventListener('click', handleClick);
    container.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || !event.target.matches('.quiz-text-input')) return;
      event.preventDefault();
      const quiz = event.target.closest('.lesson-quiz');
      if (quiz) checkQuiz(quiz);
    });
  }

  window.MemoryLessonsModule = Object.freeze({
    init: init,
    render: renderList,
    open: function (lessonId) {
      const lesson = lessons.find((item) => item.id === String(lessonId));
      if (lesson) renderDetail(lesson);
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
