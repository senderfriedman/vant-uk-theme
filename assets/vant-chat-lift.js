/*
 * Vänt: on phones, keep the chat bubble (Shopify Inbox) out of the way of buttons.
 *
 * 1. It lifts the bubble above the bottom bars, so it never covers the Add to
 *    basket button. Bars it watches: the swatch tray on the swatches page, the
 *    Add to basket bar on product pages, and the theme's own sticky add-to-cart bar.
 * 2. It slides the bubble off the side of the screen while it would sit on top of
 *    one of the Christmas hero buttons, and brings it back as soon as the button
 *    has scrolled past.
 * When neither applies, the bubble is in its usual place.
 */
(() => {
  if (window.vantChatLiftReady) return;
  window.vantChatLiftReady = true;

  const PHONE = window.matchMedia('(max-width: 749px)');
  const BARS = '.vant-pdp__bar, .vant-sp__tray, .sticky-add-to-cart__bar';
  const KEEP_CLEAR = '.vant-xh__button';
  const GAP = 8;
  const OPEN_HEIGHT = 200; // taller than this means the chat window is open, not just the bubble
  let target = null;
  let queued = false;
  let rest = null; // where the bubble sits when we have not moved it
  let moved = false;

  // The part of the chat that is fixed to the screen
  const findTarget = () => {
    if (target && target.isConnected) return target;
    const host = document.querySelector('#shopify-chat inbox-online-store-chat, inbox-online-store-chat, #shopify-chat');
    if (!host) return null;
    const fixed = (el) => el && el.nodeType === 1 && getComputedStyle(el).position === 'fixed';
    if (fixed(host)) return (target = host);
    const roots = [host, host.shadowRoot].filter(Boolean);
    for (const root of roots) {
      for (const el of root.querySelectorAll('*')) {
        if (fixed(el)) return (target = el);
        if (el.shadowRoot) {
          for (const inner of el.shadowRoot.querySelectorAll('*')) {
            if (fixed(inner)) return (target = inner);
          }
        }
      }
    }
    return null;
  };

  // How much of the bottom of the screen our bars cover right now
  const barHeight = () => {
    const vh = window.innerHeight;
    let top = vh;
    document.querySelectorAll(BARS).forEach((bar) => {
      const style = getComputedStyle(bar);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return;
      const r = bar.getBoundingClientRect();
      if (!r.height || r.top >= vh - 2 || r.bottom < vh - 4) return; // not sitting on the bottom edge
      top = Math.min(top, r.top);
    });
    return top < vh ? Math.round(vh - top) : 0;
  };

  // How far to slide the bubble sideways so it is not on top of a button (0 = stay)
  const slideAside = (el, up) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.height > OPEN_HEIGHT) return 0;
    if (!rest && !moved) {
      rest = {
        right: window.innerWidth - r.right,
        bottom: window.innerHeight - r.bottom,
        width: r.width,
        height: r.height,
      };
    }
    if (!rest) return 0;
    const box = {
      left: window.innerWidth - rest.right - rest.width - GAP,
      right: window.innerWidth - rest.right + GAP,
      top: window.innerHeight - rest.bottom - rest.height - up - GAP,
      bottom: window.innerHeight - rest.bottom - up + GAP,
    };
    for (const button of document.querySelectorAll(KEEP_CLEAR)) {
      const b = button.getBoundingClientRect();
      if (!b.width || !b.height) continue;
      if (b.left < box.right && b.right > box.left && b.top < box.bottom && b.bottom > box.top) {
        return Math.round(rest.width + rest.right + GAP);
      }
    }
    return 0;
  };

  const update = () => {
    queued = false;
    const el = findTarget();
    if (!el) return;
    const lift = PHONE.matches ? barHeight() : 0;
    const up = lift ? lift + GAP : 0;
    const aside = PHONE.matches ? slideAside(el, up) : 0;
    el.style.transition = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? '' : 'translate 0.25s ease';
    el.style.translate = up || aside ? `${aside}px -${up}px` : '';
    moved = Boolean(up || aside);
  };

  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', () => {
    if (!moved) rest = null; // measure again at the new screen size
    queue();
  });
  PHONE.addEventListener?.('change', queue);

  // Bars show and hide by class; the chat loads late
  new MutationObserver(queue).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class'],
  });

  document.addEventListener('DOMContentLoaded', queue);
  window.addEventListener('load', queue);
  queue();
})();
