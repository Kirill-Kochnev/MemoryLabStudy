(() => {
    'use strict';

    const VALID_TABS = ['lessons', 'games', 'profile'];

    let navigation;
    let themeToggle;
    let themeIcon;
    let tabs = [];
    let sections = [];
    let initialized = false;

    function getStorageManager() {
        return window.StorageManager &&
            typeof window.StorageManager === 'object'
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
                willSwitchToLight
                    ? 'Включить светлую тему'
                    : 'Включить тёмную тему'
            );
            themeToggle.setAttribute(
                'title',
                willSwitchToLight
                    ? 'Включить светлую тему'
                    : 'Включить тёмную тему'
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

        // Сначала меняем интерфейс, чтобы переключение происходило мгновенно.
        applyTheme(nextTheme);

        if (storage && typeof storage.saveTheme === 'function') {
            try {
                const saved = storage.saveTheme(nextTheme);

                if (saved === false) {
                    console.warn('[MemoryLab] Не удалось сохранить выбранную тему.');
                }
            } catch (error) {
                console.error('[MemoryLab] Ошибка сохранения темы:', error);
            }
        } else {
            console.warn('[MemoryLab] StorageManager недоступен: тема не сохранена.');
        }
    }

    function getTabElements(tabName) {
        return {
            tab: tabs.find((item) => item.dataset.tab === tabName),
            section: sections.find((item) => item.dataset.section === tabName)
        };
    }

    function refreshProfile() {
        if (
            window.MemoryProfile &&
            typeof window.MemoryProfile.render === 'function'
        ) {
            try {
                window.MemoryProfile.render();
            } catch (error) {
                console.error('[MemoryLab] Не удалось обновить личный кабинет:', error);
            }
        }
    }

    function activateTab(tabName, options) {
        const settings = Object.assign({
            updateHash: true,
            focus: false
        }, options || {});

        if (!VALID_TABS.includes(tabName)) return false;

        const elements = getTabElements(tabName);
        if (!elements.tab || !elements.section) return false;

        tabs.forEach((tab) => {
            const isActive = tab === elements.tab;

            tab.classList.toggle('active', isActive);
            tab.setAttribute('aria-selected', String(isActive));
            tab.setAttribute('tabindex', isActive ? '0' : '-1');
        });

        sections.forEach((section) => {
            const isActive = section === elements.section;

            section.hidden = !isActive;
            section.classList.toggle('active', isActive);
        });

        if (settings.focus) {
            elements.tab.focus();
        }

        if (settings.updateHash && window.history && window.history.replaceState) {
            try {
                window.history.replaceState(null, '', '#' + tabName);
            } catch (error) {
                // Навигация продолжает работать, даже если изменение адресной строки запрещено.
            }
        }

        if (tabName === 'profile') {
            refreshProfile();
        }

        return true;
    }

    function handleNavigationClick(event) {
        const target = event.target;
        if (!(target instanceof Element)) return;

        const tab = target.closest('[data-tab]');
        if (!tab || !tabs.includes(tab)) return;

        activateTab(tab.dataset.tab);
    }

    function handleNavigationKeydown(event) {
        const currentIndex = tabs.indexOf(document.activeElement);
        if (currentIndex < 0 || !tabs.length) return;

        let nextIndex = currentIndex;

        switch (event.key) {
            case 'ArrowRight':
            case 'ArrowDown':
                nextIndex = (currentIndex + 1) % tabs.length;
                break;
            case 'ArrowLeft':
            case 'ArrowUp':
                nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
                break;
            case 'Home':
                nextIndex = 0;
                break;
            case 'End':
                nextIndex = tabs.length - 1;
                break;
            default:
                return;
        }

        event.preventDefault();

        const nextTab = tabs[nextIndex];
        if (nextTab) {
            activateTab(nextTab.dataset.tab, { focus: true });
        }
    }

    function handleHashChange() {
        const requestedTab = window.location.hash.replace(/^#/, '');

        if (VALID_TABS.includes(requestedTab)) {
            activateTab(requestedTab, { updateHash: false });
        }
    }

    function initNavigation() {
        navigation = document.querySelector('.main-navigation');
        tabs = Array.from(document.querySelectorAll('[data-tab]'));
        sections = Array.from(document.querySelectorAll('[data-section]'));

        // Кнопка личного кабинета находится в шапке, поэтому обработчики
        // навигации размещаются на документе и обслуживают все вкладки.
        document.addEventListener('click', handleNavigationClick);
        document.addEventListener('keydown', handleNavigationKeydown);

        const requestedTab = window.location.hash.replace(/^#/, '');
        const initialTab = VALID_TABS.includes(requestedTab)
            ? requestedTab
            : 'lessons';

        activateTab(initialTab, { updateHash: false });
        window.addEventListener('hashchange', handleHashChange);
    }

    function initTheme() {
        themeToggle = document.getElementById('theme-toggle');
        themeIcon = document.getElementById('theme-icon');

        // Применяем тему, сохранённую StorageManager, до первого взаимодействия.
        applyTheme(getSavedTheme());

        if (themeToggle) {
            themeToggle.addEventListener('click', handleThemeToggle);
        }
    }

    function init() {
        if (initialized) return;
        initialized = true;

        initTheme();
        initNavigation();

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