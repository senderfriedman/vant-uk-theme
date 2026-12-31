/*
 * Vänt: on phones and tablets, keep the Shopify Inbox chat button off the page's controls.
 *
 * The button stays where Shopify puts it. When scrolling stops and it would cover a button, link,
 * option, price or stock message, it slides to the nearest clear spot, and goes back when it can.
 * It never sits on the bars at the bottom of the screen (basket bars, swatch tray, cookie banner).
 * Only the button moves; the open chat window is left alone.
 */
(() => {
  if (window.vantChatLiftReady) return;
  window.vantChatLiftReady = true;

  const SMALL = window.matchMedia('(max-width: 989px)');
  const CALM = window.matchMedia('(prefers-reduced-motion: reduce)');
  const BARS = '.vant-pdp__bar, .vant-sp__tray, .sticky-add-to-cart__bar, .shopify-pc__banner__dialog';
  const KEEP_CLEAR =
    '.vant-sp__tray, a[href], button, input, select, summary, label, [role="button"], ' +
    '[class*="price"], [class*="stock"], [class*="total"], [class*="note"], [class*="notice"], [class*="result"]';
  const TALLEST = 110; // taller things are pictures and whole cards; covering a corner of those is fine
  const GAP = 6;
  let button = null;
  let timer = 0;

  const findButton = (root) => {
    for (const el of root.querySelectorAll('*')) {
      if (el.getAttribute('part') === 'activator') return el;
      const inner = el.shadowRoot && findButton(el.shadowRoot);
      if (inner) return inner;
    }
    return null;
  };

  const getButton = () => {
    if (button && button.isConnected) return button;
    const host = document.querySelector('shopify-chat');
    button = host && host.shadowRoot ? findButton(host.shadowRoot) : null;
    return button;
  };

  const isShown = (el) =>
    el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : el.offsetParent !== null;

  const update = () => {
    const el = getButton();
    if (!el) return;
    if (!SMALL.matches) {
      el.style.translate = '';
      return;
    }

    const now = el.getBoundingClientRect();
    if (!now.height) return;
    const vh = window.innerHeight;
    const moved = parseFloat((getComputedStyle(el).translate || '').split(' ')[1]) || 0;
    const home = now.top - moved;

    // Lowest place allowed: above any bar sitting on the bottom of the screen
    let floor = vh;
    for (const bar of document.querySelectorAll(BARS)) {
      const r = bar.getBoundingClientRect();
      if (r.height && r.top < vh - 2 && r.bottom > vh - 40 && isShown(bar)) floor = Math.min(floor, r.top);
    }
    const lowest = floor - GAP - now.height;
    const header = document.querySelector('#header-component, header');
    const highest = Math.max(0, header ? header.getBoundingClientRect().bottom : 0) + GAP;

    const taken = [];
    for (const item of document.querySelectorAll(KEEP_CLEAR)) {
      const r = item.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.height > TALLEST) continue;
      if (r.right <= now.left - GAP || r.left >= now.right + GAP || r.bottom <= 0 || r.top >= vh) continue;
      if (isShown(item)) taken.push([r.top - GAP - now.height, r.bottom + GAP]);
    }
    const isClear = (top) => top <= lowest && top >= highest && !taken.some(([from, to]) => top > from && top < to);

    // Nearest clear spot: its usual place, or just above or below whatever is in the way
    const start = Math.min(home, lowest);
    const spots = [start, lowest, ...taken.flat()].filter(isClear);
    spots.sort((a, b) => Math.abs(a - start) - Math.abs(b - start));
    const shift = Math.round((spots.length ? spots[0] : start) - home);

    el.style.transition = CALM.matches ? 'none' : 'translate 0.2s ease';
    el.style.translate = shift ? `0 ${shift}px` : '';
  };

  // Wait until the page is still, so the button does not jump about while scrolling.
  // Look again shortly after, because sections that slide into view finish a little later.
  const queue = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      update();
      timer = setTimeout(update, 700);
    }, 120);
  };

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  window.addEventListener('load', queue);

  // Bars, prices and accordions show and hide after the page loads
  new MutationObserver(queue).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class', 'hidden', 'open'],
  });

  // The chat button appears late, inside its own component
  let tries = 0;
  const wait = setInterval(() => {
    tries += 1;
    if (getButton() || tries > 60) clearInterval(wait);
    if (button) queue();
  }, 500);
})();
