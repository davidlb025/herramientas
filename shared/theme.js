(() => {
  const root = document.documentElement;
  const storageKey = 'portfolio-dlb-tema';
  const labels = {
    es: { dia: 'Cambiar a modo día', noche: 'Cambiar a modo noche' },
    ca: { dia: 'Canvia a mode dia', noche: 'Canvia a mode nit' },
    en: { dia: 'Switch to day mode', noche: 'Switch to night mode' }
  };
  const icons = {
    dia: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    noche: '<path d="M20.7 14.3A8.8 8.8 0 0 1 9.7 3.3 8.8 8.8 0 1 0 20.7 14.3Z"/>'
  };
  const nextTheme = () => root.dataset.portfolioTheme === 'dia' ? 'noche' : 'dia';
  let button;

  // Documents keep their original colors. Editors can adapt their on-screen ink to the current surface.
  function readableInk(color, background, minimum = 4.5) {
    const rgb = hex => {
      if (!/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(hex)) return null;
      const digits = hex.slice(1);
      return (digits.length === 3 ? [...digits].map(digit => digit.repeat(2)) : digits.match(/../g))
        .map(pair => parseInt(pair, 16));
    };
    const luminance = channels => channels.map(channel => {
      const value = channel / 255;
      return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
    }).reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
    const ink = rgb(color), paper = rgb(background);
    if (!ink || !paper) return color;
    const base = luminance(paper);
    const contrast = channels => {
      const value = luminance(channels);
      return (Math.max(value, base) + .05) / (Math.min(value, base) + .05);
    };
    if (contrast(ink) >= minimum) return color;

    const target = (1.05 / (base + .05)) > ((base + .05) / .05) ? 255 : 0;
    for (let step = 1; step <= 20; step++) {
      const adjusted = ink.map(channel => Math.round(channel + (target - channel) * step / 20));
      if (contrast(adjusted) >= minimum || step === 20) {
        return '#' + adjusted.map(channel => channel.toString(16).padStart(2, '0')).join('');
      }
    }
  }
  window.ToolboxTheme = { readableInk };

  function readTheme() {
    try { return localStorage.getItem(storageKey); }
    catch { return root.dataset.portfolioTheme; }
  }

  function updateButton() {
    if (!button) return;
    const next = nextTheme();
    const language = root.lang.split('-')[0];
    const label = (labels[language] || labels.es)[next];
    button.setAttribute('aria-label', label);
    button.title = label;
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[next]}</svg>`;
  }

  function applyTheme(value) {
    const theme = value === 'dia' ? 'dia' : 'noche';
    const changed = root.dataset.portfolioTheme !== theme;
    root.dataset.portfolioTheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dia' ? '#d9edf5' : '#080e28';
    updateButton();
    if (changed) document.dispatchEvent(new Event('toolbox-theme-change'));
  }

  applyTheme(readTheme());

  document.addEventListener('DOMContentLoaded', () => {
    button = document.querySelector('[data-toolbox-theme]');
    if (!button) return;
    applyTheme(root.dataset.portfolioTheme);
    button.hidden = false;
    button.addEventListener('click', () => {
      const theme = nextTheme();
      try { localStorage.setItem(storageKey, theme); } catch { /* Storage is optional. */ }
      applyTheme(theme);
    });
    new MutationObserver(updateButton).observe(root, { attributes: true, attributeFilter: ['lang'] });
  });

  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) applyTheme(readTheme());
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) applyTheme(readTheme());
  });
})();
