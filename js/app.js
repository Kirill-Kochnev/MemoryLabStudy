(() => {
    'use strict';

    let themeToggle;
    let themeIcon;
    let sections = [];
    let profileTab;
    let actionButtons = [];
    let scrollTopButton;
    let initialized = false;

    function getStorageManager() {
        return window.StorageManager && typeof window.StorageManager === 'object'
            ? window.StorageManager
            : null;
    }

    function getSavedTheme() {
        const storage = getStorageManager();
        if (storage && typeof storage.getTheme === 'function') {
            try {
                return storage.getTheme() === 'dark' ? 'dark' : 'light';
            } catch (error) {
                console.warn('[MemoryLab] Не удалось получить сохранённую тему:', error);
            }
        }
        return 'light';
    }

    function applyTheme(theme) {
        const normalizedTheme = theme === 'dark' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', normalizedTheme);

        if (themeIcon) {
            themeIcon.textContent = normalizedTheme === 'dark' ? '☀️' : '🌙';
        }

        if (themeToggle) {
            const willSwitchToLight = normalizedTheme === 'dark';
            themeToggle.setAttribute('aria-pressed', String(normalizedTheme === 'dark'));
            themeToggle.setAttribute(
                'aria-label',
                willSwitchToLight ? 'Включить светлую тему' : 'Включить тёмную тему'
            );
            themeToggle.setAttribute(
                'title',
                willSwitchToLight ? 'Включить светлую тему' : 'Включить тёмную тему'
            );
        }

        return normalizedTheme;
    }

    function handleThemeToggle() {
        const currentTheme = document.documentElement.getAttribute('data-theme') === 'dark'
            ? 'dark'
            : 'light';
        const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
        const storage = getStorageManager();

        applyTheme(nextTheme);

        if (storage && typeof storage.saveTheme === 'function') {
            try {
                if (storage.saveTheme(nextTheme) === false) {
                    console.warn('[MemoryLab] Не удалось сохранить выбранную тему.');
                }
            } catch (error) {
                console.error('[MemoryLab] Ошибка сохранения темы:', error);
            }
        } else {
            console.warn('[MemoryLab] StorageManager недоступен: тема не сохранена.');
        }
    }

    function refreshProfile() {
        if (window.MemoryProfile && typeof window.MemoryProfile.render === 'function') {
            try {
                window.MemoryProfile.render();
            } catch (error) {
                console.error('[MemoryLab] Не удалось обновить личный кабинет:', error);
            }
        }
    }

    function setActiveAction(action) {
        actionButtons.forEach((button) => {
            const active = button.dataset.action === action;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
        });
    }

    function showSection(sectionName, options) {
        const settings = Object.assign({ updateHash: true }, options || {});
        const target = sections.find((section) => section.dataset.section === sectionName);
        if (!target) return false;

        sections.forEach((section) => {
            const active = section === target;
            section.hidden = !active;
            section.classList.toggle('active', active);
        });

        if (profileTab) {
            const profileActive = sectionName === 'profile';
            profileTab.classList.toggle('active', profileActive);
            profileTab.setAttribute('aria-selected', String(profileActive));
            profileTab.setAttribute('tabindex', profileActive ? '0' : '-1');
        }

        if (sectionName === 'profile') {
            setActiveAction(null);
            refreshProfile();
        } else if (sectionName === 'home') {
            setActiveAction(null);
        }

        if (settings.updateHash && window.history && window.history.replaceState) {
            try {
                window.history.replaceState(null, '', '#' + sectionName);
            } catch (error) {
                // Раздел остаётся доступен, даже если адресную строку изменить нельзя.
            }
        }

        return true;
    }

    function handleQuickAction(action) {
        if (action === 'all-lessons') {
            showSection('lessons');
            setActiveAction(action);
            if (window.MemoryLessons && typeof window.MemoryLessons.showAll === 'function') {
                window.MemoryLessons.showAll();
            }
            return;
        }

        if (action === 'all-games') {
            showSection('games');
            setActiveAction(action);
            if (window.MemoryGames && typeof window.MemoryGames.showAll === 'function') {
                window.MemoryGames.showAll();
            }
            return;
        }

        if (action === 'repeat-lesson') {
            showSection('lessons');
            setActiveAction(action);
            const opened = window.MemoryLessons &&
                typeof window.MemoryLessons.openLastViewed === 'function' &&
                window.MemoryLessons.openLastViewed();

            if (!opened && window.MemoryLessons &&
                typeof window.MemoryLessons.showAll === 'function') {
                window.MemoryLessons.showAll();
            }
            return;
        }

        if (action === 'repeat-game') {
            showSection('games');
            setActiveAction(action);
            const opened = window.MemoryGames &&
                typeof window.MemoryGames.openLastEnteredGame === 'function' &&
                window.MemoryGames.openLastEnteredGame();

            if (!opened && window.MemoryGames &&
                typeof window.MemoryGames.showAll === 'function') {
                window.MemoryGames.showAll();
            }
        }
    }

    function handleDocumentClick(event) {
        const target = event.target;
        if (!(target instanceof Element)) return;

        const actionButton = target.closest('[data-action]');
        if (actionButton && actionButtons.includes(actionButton)) {
            handleQuickAction(actionButton.dataset.action);
            return;
        }

        if (profileTab && (target === profileTab || profileTab.contains(target))) {
            showSection('profile');
        }
    }

    function handleHashChange() {
        const requestedSection = window.location.hash.replace(/^#/, '');

        if (requestedSection === 'profile') {
            showSection('profile', { updateHash: false });
        } else if (requestedSection === 'games') {
            handleQuickAction('all-games');
        } else if (requestedSection === 'lessons') {
            handleQuickAction('all-lessons');
        } else {
            showSection('home', { updateHash: false });
            setActiveAction(null);
        }
    }

    function initNavigation() {
        sections = Array.from(document.querySelectorAll('[data-section]'));
        profileTab = document.getElementById('nav-profile');
        actionButtons = Array.from(document.querySelectorAll('[data-action]'));

        document.addEventListener('click', handleDocumentClick);

        const requestedSection = window.location.hash.replace(/^#/, '');
        if (requestedSection === 'profile') {
            showSection('profile', { updateHash: false });
        } else if (requestedSection === 'games') {
            showSection('games', { updateHash: false });
            setActiveAction('all-games');
        } else if (requestedSection === 'lessons') {
            showSection('lessons', { updateHash: false });
            setActiveAction('all-lessons');
        } else {
            showSection('home', { updateHash: false });
            setActiveAction(null);
        }

        window.addEventListener('hashchange', handleHashChange);
    }

    function initTheme() {
        themeToggle = document.getElementById('theme-toggle');
        themeIcon = document.getElementById('theme-icon');

        applyTheme(getSavedTheme());

        if (themeToggle) {
            themeToggle.addEventListener('click', handleThemeToggle);
        }
    }

    function updateScrollTopButton() {
        if (!scrollTopButton) return;
        scrollTopButton.hidden = window.scrollY < 350;
    }

    function initScrollTopButton() {
        scrollTopButton = document.getElementById('scroll-top-button');
        if (!scrollTopButton) return;

        scrollTopButton.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });

        window.addEventListener('scroll', updateScrollTopButton, { passive: true });
        updateScrollTopButton();
    }

    function init() {
        if (initialized) return;
        initialized = true;

        initTheme();
        initNavigation();
        initScrollTopButton();

        window.addEventListener('memorylab:progress-updated', () => {
            const profileSection = document.querySelector('[data-section="profile"]');
            if (profileSection && !profileSection.hidden) {
                refreshProfile();
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();