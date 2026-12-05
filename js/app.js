(() => {
  'use strict';

  const navigation = document.querySelector('.main-navigation');
  const themeToggle = document.getElementById('theme-toggle');
  const tabs = Array.from(document.querySelectorAll('[data-tab]'));
  const sections = Array.from(document.querySelectorAll('[data-section]'));

  function activateTab(tabName, updateHash = true) {
    const target = tabs.find((tab) => tab.dataset.tab === tabName);
    const section = sections.find((item) => item.dataset.section === tabName);
    if (!target || !section) return;

    tabs.forEach((tab) => {
      const active = tab === target;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });

    sections.forEach((item) => {
      const active = item === section;
      item.hidden = !active;
      item.classList.toggle('active', active);
    });

    if (updateHash && window.history && window.history.replaceState) {
      window.history.replaceState(null, '', '#' + tabName);
    }

    if (tabName === 'profile' && window.MemoryProfile) {
      window.MemoryProfile.render();
    }
  }

  function handleNavigationClick(event) {
    const tab = event.target.closest('[data-tab]');
    if (!tab || !navigation.contains(tab)) return;
    activateTab(tab.dataset.tab);
  }

  function handleNavigationKeydown(event) {
    const currentIndex = tabs.indexOf(document.activeElement);
    if (currentIndex < 0) return;

    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % tabs.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    else return;

    event.preventDefault();
    tabs[nextIndex].focus();
    activateTab(tabs[nextIndex].dataset.tab);
  }

  function handleThemeToggle() {
    if (window.MemoryStorage) window.MemoryStorage.toggleTheme();
  }

  function init() {
    if (navigation) {
      navigation.addEventListener('click', handleNavigationClick);
      navigation.addEventListener('keydown', handleNavigationKeydown);
    }

    if (themeToggle) themeToggle.addEventListener('click', handleThemeToggle);

    const requestedTab = window.location.hash.replace('#', '');
    if (tabs.some((tab) => tab.dataset.tab === requestedTab)) {
      activateTab(requestedTab, false);
    } else {
      activateTab('lessons', false);
    }

    window.addEventListener('memorylab:progress-updated', () => {
      if (document.querySelector('[data-section="profile"]:not([hidden])') && window.MemoryProfile) {
        window.MemoryProfile.render();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();