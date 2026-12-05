(() => {
  'use strict';

  const DATA_URL = './data/lessons.json';
  const container = document.getElementById('lessons-container');
  const counter = document.getElementById('lessons-counter');

  const FALLBACK_LESSONS = [
    {
      id: 'lesson-1',
      title: 'Основы памяти',
      description: 'Познакомьтесь с тем, как мозг кодирует, хранит и извлекает информацию.',
      duration: '5–7 минут',
      difficulty: 'beginner',
      content: [
        { type: 'text', title: 'Как работает память', text: 'Память — это способность сохранять информацию и использовать её позднее. Для обучения особенно важны кодирование, хранение и воспроизведение.' },
        { type: 'text', title: 'Три этапа', text: 'Сначала информация воспринимается и кодируется, затем закрепляется, а позже извлекается по сигналу или самостоятельно.' }
      ],
      questions: [
        { id: 'q1', type: 'radio', question: 'Какой этап отвечает за первоначальное преобразование информации?', options: ['Кодирование', 'Забывание', 'Отвлечение'], answer: 'Кодирование', explanation: 'Кодирование превращает воспринимаемую информацию в представление, которое можно сохранить.' },
        { id: 'q2', type: 'text', question: 'Назовите этап, на котором сохранённая информация извлекается.', answer: ['воспроизведение', 'извлечение'], explanation: 'Этот этап называют воспроизведением или извлечением.' }
      ]
    },
    {
      id: 'lesson-2',
      title: 'Внимание и концентрация',
      description: 'Узнайте, как внимание помогает эффективнее запоминать материал.',
      duration: '6–8 минут',
      difficulty: 'beginner',
      content: [
        { type: 'text', title: 'Роль внимания', text: 'Внимание помогает выделять важную информацию и снижать влияние отвлекающих факторов. Без осознанного внимания материал часто запоминается поверхностно.' },
        { type: 'text', title: 'Практический приём', text: 'Перед началом занятия уберите лишние уведомления, сформулируйте одну цель и работайте короткими сосредоточенными отрезками.' }
      ],
      questions: [
        { id: 'q1', type: 'radio', question: 'Что помогает глубже обработать новую информацию?', options: ['Многозадачность', 'Сосредоточенное внимание', 'Постоянные уведомления'], answer: 'Сосредоточенное внимание', explanation: 'Сосредоточение помогает выделить материал и связать его с уже известными знаниями.' }
      ]
    },
    {
      id: 'lesson-3',
      title: 'Ассоциации и образы',
      description: 'Научитесь связывать новые сведения с яркими образами и знакомыми понятиями.',
      duration: '7–9 минут',
      difficulty: 'amateur',
      content: [
        { type: 'text', title: 'Сила ассоциаций', text: 'Ассоциация связывает новую информацию с тем, что уже знакомо. Чем необычнее, конкретнее и эмоциональнее образ, тем легче его вспомнить.' },
        { type: 'text', title: 'Создание образа', text: 'Преобразуйте абстрактное слово в предмет или действие, добавьте цвет, движение и место. Затем мысленно повторите созданную сцену.' }
      ],
      questions: [
        { id: 'q1', type: 'checkbox', question: 'Какие свойства делают образ более запоминающимся?', options: ['Яркость', 'Конкретность', 'Случайная перегруженность деталями'], answer: ['Яркость', 'Конкретность'], explanation: 'Яркий и конкретный образ легче представить и восстановить.' }
      ]
    },
    {
      id: 'lesson-4',
      title: 'Метод локусов',
      description: 'Освойте базовый принцип запоминания информации через знакомый маршрут.',
      duration: '8–10 минут',
      difficulty: 'amateur',
      content: [
        { type: 'text', title: 'Мысленный маршрут', text: 'Метод локусов использует хорошо знакомое пространство. Выберите маршрут и несколько устойчивых точек, например вход, стол и окно.' },
        { type: 'text', title: 'Размещение информации', text: 'Свяжите каждый элемент списка с отдельной точкой маршрута в виде необычной сцены. Для воспроизведения мысленно пройдите маршрут.' }
      ],
      questions: [
        { id: 'q1', type: 'radio', question: 'Что является основой метода локусов?', options: ['Повторение вслух', 'Знакомый пространственный маршрут', 'Быстрое чтение'], answer: 'Знакомый пространственный маршрут', explanation: 'Маршрут служит системой подсказок для последовательного воспроизведения.' }
      ]
    },
    {
      id: 'lesson-5',
      title: 'Интервальное повторение',
      description: 'Разберитесь, как распределять повторения для долговременного запоминания.',
      duration: '6–8 минут',
      difficulty: 'pro',
      content: [
        { type: 'text', title: 'Почему важны интервалы', text: 'Повторение через увеличивающиеся промежутки времени помогает возвращаться к материалу до того, как он будет полностью забыт.' },
        { type: 'text', title: 'Активное воспроизведение', text: 'Старайтесь сначала вспомнить ответ самостоятельно и только потом сверяйтесь с источником. Это эффективнее пассивного перечитывания.' }
      ],
      questions: [
        { id: 'q1', type: 'radio', question: 'Как лучше организовать повторение для долговременного запоминания?', options: ['Повторить всё один раз', 'Распределить повторения во времени', 'Только перечитывать текст'], answer: 'Распределить повторения во времени', explanation: 'Интервалы помогают закрепить материал в долговременной памяти.' }
      ]
    }
  ];

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function normalizeLesson(lesson, index) {
    const item = lesson && typeof lesson === 'object' ? lesson : {};
    return {
      ...item,
      id: String(item.id || 'lesson-' + (index + 1)).startsWith('lesson-')
        ? String(item.id || 'lesson-' + (index + 1))
        : 'lesson-' + String(item.id || (index + 1)),
      title: item.title || 'Урок ' + (index + 1),
      description: item.description || item.summary || '',
      content: Array.isArray(item.content) ? item.content : [
        ...(item.theory ? [{ type: 'text', title: 'Теория', text: item.theory }] : []),
        ...(item.example ? [{ type: 'text', title: 'Пример', text: item.example }] : []),
        ...(item.svg ? [{ type: 'visual', title: 'Схема', svg: item.svg }] : [])
      ],
      questions: Array.isArray(item.questions) ? item.questions : []
    };
  }

  function renderContentBlock(block) {
    if (typeof block === 'string') {
      return '<p>' + escapeHtml(block) + '</p>';
    }

    const item = block && typeof block === 'object' ? block : {};
    const title = item.title ? '<h4>' + escapeHtml(item.title) + '</h4>' : '';
    const body = item.text || item.content || item.description || '';
    const image = item.svg
      ? '<div class="lesson-svg">' + item.svg + '</div>'
      : '';
    return '<div class="lesson-content-block">' + title +
      (body ? '<p>' + escapeHtml(body) + '</p>' : '') + image + '</div>';
  }

  function getQuestionAnswer(question) {
    if (question.answer !== undefined) return question.answer;
    if (question.correctAnswer !== undefined) return question.correctAnswer;
    if (question.correct !== undefined) return question.correct;
    return '';
  }

  function renderQuestion(question, lessonId, index) {
    const q = question && typeof question === 'object' ? question : {};
    const type = q.type || 'radio';
    const name = 'question-' + lessonId + '-' + index;
    const id = q.id || name;
    const prompt = q.question || q.text || 'Выберите ответ';
    let answer = getQuestionAnswer(q);
    const options = Array.isArray(q.options) ? q.options : [];
    // В исходных учебных данных radio/checkbox ответы могут задаваться индексами вариантов.
    if (type === 'radio' && Number.isInteger(answer) && options[answer] !== undefined) {
      answer = typeof options[answer] === 'object'
        ? (options[answer].value ?? options[answer].text ?? options[answer].label ?? '')
        : options[answer];
    } else if (type === 'checkbox' && Array.isArray(answer)) {
      answer = answer.map((index) => Number.isInteger(index) && options[index] !== undefined
        ? (typeof options[index] === 'object'
          ? (options[index].value ?? options[index].text ?? options[index].label ?? '')
          : options[index])
        : index);
    }

    let controls = '';
    if (type === 'text') {
      controls = '<input class="quiz-text-input" type="text" name="' + escapeHtml(name) +
        '" autocomplete="off" aria-label="' + escapeHtml(prompt) + '">';
    } else {
      controls = options.map((option, optionIndex) => {
        const value = typeof option === 'object' ? (option.value ?? option.text ?? option.label ?? '') : option;
        const label = typeof option === 'object' ? (option.label ?? option.text ?? option.value ?? '') : option;
        const inputType = type === 'checkbox' ? 'checkbox' : 'radio';
        return '<label class="quiz-option"><input type="' + inputType + '" name="' + escapeHtml(name) +
          (inputType === 'checkbox' ? '[]' : '') + '" value="' + escapeHtml(value) +
          '"><span>' + escapeHtml(label) + '</span></label>';
      }).join('');
    }

    return '<fieldset class="quiz-question" data-question-id="' + escapeHtml(id) +
      '" data-question-type="' + escapeHtml(type) + '" data-answer="' +
      escapeHtml(JSON.stringify(answer)) + '" data-explanation="' +
      escapeHtml(q.explanation || '') + '"><legend>' + escapeHtml(prompt) +
      '</legend><div class="quiz-options">' + controls +
      '</div><p class="quiz-feedback" aria-live="polite"></p></fieldset>';
  }

  function renderLesson(lesson, index) {
    const progress = window.MemoryStorage ? window.MemoryStorage.getProgress() : { lessons: {} };
    const saved = progress.lessons[lesson.id] || {};
    const completed = saved.completed === true;
    const difficultyLabels = { beginner: 'Новичок', amateur: 'Любитель', pro: 'Профи' };
    const content = lesson.content.map(renderContentBlock).join('');
    const questions = lesson.questions.map((question, questionIndex) =>
      renderQuestion(question, lesson.id, questionIndex)
    ).join('');

    return '<article class="lesson-card" data-lesson-id="' + escapeHtml(lesson.id) + '">' +
      '<div class="lesson-card-header"><div><span class="lesson-number">Урок ' + (index + 1) +
      '</span><h3>' + escapeHtml(lesson.title) + '</h3></div>' +
      (completed ? '<span class="status-badge">Пройден</span>' : '') + '</div>' +
      '<p class="lesson-description">' + escapeHtml(lesson.description) + '</p>' +
      '<div class="lesson-meta">' +
      (lesson.duration ? '<span>' + escapeHtml(lesson.duration) + '</span>' : '') +
      (lesson.difficulty ? '<span>' + escapeHtml(difficultyLabels[lesson.difficulty] || lesson.difficulty) + '</span>' : '') +
      '</div><div class="lesson-content">' + content + '</div>' +
      (questions ? '<form class="lesson-quiz" data-lesson-quiz="' + escapeHtml(lesson.id) +
        '"><h4>Проверьте себя</h4>' + questions +
        '<button class="button button-primary quiz-check-button" type="submit">Проверить ответы</button>' +
        '<p class="quiz-result" aria-live="polite"></p></form>' : '') +
      '</article>';
  }

  function isCorrect(actual, expected, type) {
    const normalize = (value) => String(value).trim().toLocaleLowerCase('ru');
    if (type === 'checkbox') {
      const expectedValues = (Array.isArray(expected) ? expected : [expected]).map(normalize).sort();
      const actualValues = (Array.isArray(actual) ? actual : [actual]).map(normalize).sort();
      return expectedValues.length === actualValues.length &&
        expectedValues.every((value, index) => value === actualValues[index]);
    }
    const accepted = Array.isArray(expected) ? expected : [expected];
    return accepted.some((value) => normalize(value) === normalize(actual));
  }

  function checkQuiz(form) {
    const questions = Array.from(form.querySelectorAll('.quiz-question'));
    let correctCount = 0;

    questions.forEach((question) => {
      const type = question.dataset.questionType;
      const inputs = Array.from(question.querySelectorAll('input'));
      const selected = inputs.filter((input) => input.checked);
      const actual = type === 'text'
        ? (inputs[0] ? inputs[0].value : '')
        : (type === 'checkbox' ? selected.map((input) => input.value) : (selected[0] ? selected[0].value : ''));
      let expected = [];
      try {
        expected = JSON.parse(question.dataset.answer || '""');
      } catch (error) {
        expected = question.dataset.answer || '';
      }

      const correct = isCorrect(actual, expected, type);
      if (correct) correctCount += 1;

      const feedback = question.querySelector('.quiz-feedback');
      feedback.textContent = (correct ? 'Верно. ' : 'Пока неверно. ') +
        (question.dataset.explanation || (correct ? 'Отличная работа!' : 'Попробуйте ещё раз.'));
      feedback.classList.toggle('is-correct', correct);
      feedback.classList.toggle('is-error', !correct);
      question.classList.toggle('is-correct', correct);
      question.classList.toggle('is-error', !correct);
    });

    const percent = questions.length ? Math.round((correctCount / questions.length) * 100) : 100;
    const result = form.querySelector('.quiz-result');
    result.textContent = 'Результат: ' + correctCount + ' из ' + questions.length + ' (' + percent + '%).';

    if (questions.length && correctCount === questions.length) {
      const lessonId = form.dataset.lessonQuiz;
      if (window.MemoryStorage) {
        window.MemoryStorage.updateLessonProgress(lessonId, {
          completed: true,
          score: percent,
          completedAt: new Date().toISOString()
        });
      }
      const card = form.closest('.lesson-card');
      if (card && !card.querySelector('.status-badge')) {
        const header = card.querySelector('.lesson-card-header');
        if (header) header.insertAdjacentHTML('beforeend', '<span class="status-badge">Пройден</span>');
      }
      updateCounter();
    }
  }

  function updateCounter() {
    if (!counter || !Array.isArray(window.MemoryLessons)) return;
    const progress = window.MemoryStorage ? window.MemoryStorage.getProgress() : { lessons: {} };
    const completed = window.MemoryLessons.filter((lesson) =>
      progress.lessons[lesson.id] && progress.lessons[lesson.id].completed
    ).length;
    counter.textContent = completed + ' из ' + window.MemoryLessons.length + ' пройдено';
  }

  function renderLessons(lessons) {
    if (!container) return;
    window.MemoryLessons = lessons;
    container.innerHTML = lessons.map(renderLesson).join('');
    container.addEventListener('submit', (event) => {
      const form = event.target.closest('.lesson-quiz');
      if (!form) return;
      event.preventDefault();
      checkQuiz(form);
    });
    updateCounter();
  }

  async function initLessons() {
    if (!container) return;
    container.innerHTML = '<p class="loading-message">Загружаем уроки…</p>';

    try {
      const response = await fetch(DATA_URL, { cache: 'no-cache' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      const lessons = Array.isArray(data) ? data : (Array.isArray(data.lessons) ? data.lessons : []);
      if (!lessons.length) throw new Error('Файл не содержит списка уроков');
      renderLessons(lessons.map(normalizeLesson));
    } catch (error) {
      console.warn('[MemoryLab] Не удалось загрузить lessons.json:', error);
      renderLessons(FALLBACK_LESSONS.map(normalizeLesson));
      const notice = document.createElement('p');
      notice.className = 'data-fallback-notice';
      notice.textContent = 'Показаны встроенные учебные примеры: файл data/lessons.json пока недоступен.';
      container.prepend(notice);
    }
  }

  window.MemoryLessonsModule = Object.freeze({ init: initLessons, render: renderLessons });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLessons, { once: true });
  } else {
    initLessons();
  }
})();