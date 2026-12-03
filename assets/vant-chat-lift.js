/*
 * Vänt: on phones, keep the Chat button (Shopify chat) off our own buttons.
 *
 * The chat places its button a set distance above the bottom of the screen and
 * reads that distance from --shopify-chat-activator-offset. This script changes
 * that one value on the <shopify-chat> element, nothing else:
 * 1. Bottom bars (the swatch tray, the Add to basket bar on product pages, the
 *    theme's sticky add-to-cart bar): the Chat button is kept above them.
 * 2. Christmas hero buttons and the code box: while the Chat button would sit on top of one, it
 *    drops to the bottom corner, or rises above the buttons if the corner is
 *    covered too. It returns to its usual place once the buttons scroll past.
 */
(() => {
  if (window.vantChatLiftReady) return;
  window.vantChatLiftReady = true;

  const PHONE = window.matchMedia('(max-width: 749px)');
  const BARS = '.vant-pdp__bar, .vant-sp__tray, .sticky-add-to-cart__bar';
  const KEEP_CLEAR = '.vant-xh__button, .vant-xh__code';
  const OFFSET = '--shopify-chat-activator-offset';
  const GAP = 8;
  const LOW = 16; // the bottom corner
  const OPEN_HEIGHT = 200; // taller than this is the open chat window, not the button
  let base = null; // the distance the store has set, read before we change anything
  let queued = false;

  const px = (value) => parseFloat(value) || 0;

  // The Chat button lives two shadow roots down inside <shopify-chat>
  const findButton = (host) =>
    host.shadowRoot?.querySelector('shopify-agent-runtime')?.shadowRoot?.querySelector('.activator-nudge') || null;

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

  // The first of our buttons that a box on the screen would touch
  const touched = (box) => {
    for (const button of document.querySelectorAll(KEEP_CLEAR)) {
      const b = button.getBoundingClientRect();
      if (!b.width || !b.height) continue;
      if (b.left < box.right && b.right > box.left && b.top < box.bottom && b.bottom > box.top) return b;
    }
    return null;
  };

  const update = () => {
    queued = false;
    const host = document.querySelector('shopify-chat');
    if (!host) return;
    if (base === null) base = px(getComputedStyle(host).getPropertyValue(OFFSET));

    let want = base;
    if (PHONE.matches) {
      const lift = barHeight();
      if (lift) want = Math.max(base, lift + GAP);

      const button = findButton(host);
      const r = button ? button.getBoundingClientRect() : null;
      if (r && r.width && r.height && r.height <= OPEN_HEIGHT) {
        const now = px(getComputedStyle(host).getPropertyValue(OFFSET));
        // Where the Chat button would be at a given distance from the bottom
        const boxAt = (offset) => ({
          top: r.top + (now - offset) - GAP,
          bottom: r.bottom + (now - offset) + GAP,
          left: r.left - GAP,
          right: r.right + GAP,
        });
        if (touched(boxAt(want))) {
          if (!lift && !touched(boxAt(LOW))) {
            want = LOW;
          } else {
            for (let i = 0; i < 4; i += 1) {
              const hit = touched(boxAt(want));
              if (!hit) break;
              want += boxAt(want).bottom - hit.top;
            }
          }
        }
      }
    }

    if (Math.round(want) === Math.round(base)) host.style.removeProperty(OFFSET);
    else host.style.setProperty(OFFSET, `${Math.round(want)}px`);
  };

  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  PHONE.addEventListener?.('change', queue);

  // Bars show and hide by class
  new MutationObserver(queue).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class'],
  });

  document.addEventListener('DOMContentLoaded', queue);
  window.addEventListener('load', queue);
  // The chat draws its button late, and inside a shadow root we cannot watch
  [1000, 2500, 5000, 9000].forEach((delay) => setTimeout(queue, delay));
  queue();
})();
