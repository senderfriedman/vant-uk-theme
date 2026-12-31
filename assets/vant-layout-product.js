/*
 * Vänt ready-made layout page: fabric and colour choice, gallery, zoom, size guide,
 * add to basket and free swatch (both through window.VantCart) and the phone basket bar.
 * Used only by sections/vant-layout-product.liquid. Other product pages use vant-product.js.
 */
(() => {
  const handleize = (text) =>
    String(text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  // Ask Shopify for the same picture at another size
  const sized = (src, width, height) => {
    const url = new URL(src, window.location.origin);
    url.searchParams.set('width', width);
    if (height) url.searchParams.set('height', height);
    return url.href;
  };

  const WIDTHS = [400, 600, 800, 1000, 1200, 1600];
  const srcset = (src, natural) => {
    const max = natural || 1600;
    const widths = WIDTHS.filter((w) => w <= max);
    if (max < 1600 && !widths.includes(max)) widths.push(max);
    return widths.map((w) => `${sized(src, w)} ${w}w`).join(', ');
  };

  const init = (root) => {
    if (!root || root.dataset.vantReady) return;

    const jsonEl = root.querySelector('[data-vant-product-json]');
    let data;
    try {
      data = JSON.parse(jsonEl.textContent);
    } catch (error) {
      console.warn('[vant-layout-product] Could not read product data', error);
      return;
    }
    root.dataset.vantReady = 'true';

    const $ = (sel) => root.querySelector(sel);
    const $$ = (sel) => Array.from(root.querySelectorAll(sel));

    const money = (cents) => {
      const digits = cents % 100 === 0 ? 0 : 2;
      return new Intl.NumberFormat('en-GB', {
        style: 'currency',
        currency: data.currency || 'GBP',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(cents / 100);
    };

    const els = {
      id: $('[data-vant-id]'),
      price: $('[data-vant-price]'),
      form: $('[data-vant-form]'),
      add: $('[data-vant-add]'),
      addLabel: $('[data-vant-add-label]'),
      error: $('[data-vant-error]'),
      status: $('[data-vant-status]'),
      fabricLabel: $('[data-vant-fabric-label]'),
      colourLabel: $('[data-vant-colour-label]'),
      swatchAdd: $('[data-vant-swatch-add]'),
      swatchLink: $('[data-vant-swatch-link]'),
      swatchAdded: $('[data-vant-swatch-added]'),
      swatchName: $('[data-vant-swatch-name]'),
      frame: $('[data-vant-frame]'),
      img: $('[data-vant-main-img]'),
      alt: $('[data-vant-alt]'),
      tag: $('[data-vant-photo-tag]'),
      caption: $('[data-vant-caption]'),
      videoTpl: $('template[data-vant-video]'),
      bar: $('[data-vant-bar]'),
      barName: $('[data-vant-bar-name]'),
      barPrice: $('[data-vant-bar-price]'),
      barAdd: $('[data-vant-bar-add]'),
      barLabel: $('[data-vant-bar-label]'),
      guide: $('[data-vant-guide]'),
      zoom: $('[data-vant-zoom]'),
      zoomOpen: $('[data-vant-zoom-open]'),
      zoomStage: $('[data-vant-zoom-stage]'),
      zoomCaption: $('[data-vant-zoom-caption]'),
      zoomToggle: $('[data-vant-zoom-toggle]'),
    };
    const thumb = (kind) => $(`[data-vant-thumb="${kind}"]`);

    const variants = data.variants || [];
    let variant = variants.find((v) => v.id === Number(els.id.value)) || variants[0];
    if (!variant) return;

    const fabricName = (v) => (data.fabricNames && data.fabricNames[v.fabric]) || v.fabric;
    const label = (v = variant) => `${fabricName(v)} · ${v.colour}`;
    const spoken = (v = variant) => `${fabricName(v)} ${v.colour}`;

    // A finish named in the link: a valid ?variant= wins, then ?colour=velvet-sand-storm.
    // A fabric-and-colour link never falls back to the same colour in a different fabric.
    const params = new URLSearchParams(window.location.search);
    const linkedId = Number(params.get('variant'));
    const linked = variants.find((v) => v.id === linkedId);
    let chosen = Boolean(linked);
    if (!linked && params.get('colour')) {
      const key = handleize(params.get('colour'));
      const sameColour = variants.filter((v) => handleize(v.colour) === key);
      const match =
        variants.find((v) => v.key === key) ||
        variants.find((v) => handleize(`${v.fabric} ${v.colour}`) === key) ||
        variants.find((v) => v.swatchHandle === key) ||
        sameColour.find((v) => v.available) ||
        sameColour[0];
      if (match) {
        variant = match;
        chosen = true;
      }
    }

    /* ---------- Gallery ---------- */

    let view = 'variant';

    const setImage = ({ src, natural, height, alt, cover, standard }) => {
      const img = els.img;
      if (!img || !src) return;
      els.alt.hidden = true;
      els.alt.replaceChildren();
      img.alt = alt || '';
      img.classList.toggle('is-cover', Boolean(cover));
      img.classList.toggle('is-standard', Boolean(standard));
      if (img.dataset.shown === src) return;
      img.dataset.shown = src;
      img.classList.add('is-loading');
      const done = () => {
        if (img.dataset.shown === src) img.classList.remove('is-loading');
      };
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      if (height) {
        // Cropped picture: keep its shape at every size
        img.srcset = [600, 1000, 1600].map((w) => `${sized(src, w, Math.round(w * 0.75))} ${w}w`).join(', ');
      } else {
        img.srcset = srcset(src, natural);
      }
      img.src = src;
    };

    const setAlt = (node) => {
      els.alt.replaceChildren(node);
      els.alt.hidden = false;
      const video = els.alt.querySelector('video');
      if (video) {
        video.muted = true;
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) video.play().catch(() => {});
      }
    };

    const setThumbImage = (el, src) => {
      if (!el) return;
      el.hidden = !src;
      const pic = el.querySelector('[data-vant-thumb-pic]');
      if (!src || pic.dataset.shown === src) return;
      pic.dataset.shown = src;
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      img.src = src;
      pic.replaceChildren(img);
    };

    const showView = () => {
      const active = thumb(view);
      if (!active || active.hidden) view = 'variant';
      const el = thumb(view);
      const note = data.photoNote ? ` · ${data.photoNote}` : '';
      let caption = el.dataset.caption || '';

      if (view === 'variant') {
        caption = `${spoken()}${note}`;
        setImage({ src: variant.img, natural: variant.w, alt: `${root.querySelector('.vant-lp__name').firstChild.textContent.trim()} headboard in ${spoken()}`, standard: variant.std });
      } else if (view === 'closeup') {
        caption = `${spoken()} close-up · Colour may vary on screen`;
        setImage({ src: variant.closeup, height: true, alt: `${spoken()} fabric close-up`, cover: true });
      } else if (view === 'room' && variant.room) {
        caption = `Finish inspiration · ${spoken()} on a different layout`;
        setImage({ src: variant.room, natural: 1396, alt: `Bedroom with a low, two-row headboard in ${spoken()}`, cover: true });
      } else if (view === 'room') {
        setImage({ src: el.dataset.src, natural: Number(el.dataset.w), alt: el.dataset.alt || caption, cover: true });
      } else if (view === 'pack') {
        setImage({ src: variant.pack, alt: `Upholstered panels in ${spoken()}` });
      } else if (view === 'diagram') {
        setAlt(el.querySelector('svg').cloneNode(true));
      } else if (view === 'video') {
        setAlt(els.videoTpl.content.cloneNode(true));
      }

      els.caption.textContent = caption;
      els.tag.hidden = view !== 'room' || Boolean(variant.room);
      if (els.zoomOpen) els.zoomOpen.hidden = view === 'video';
      for (const t of $$('[data-vant-thumb]')) {
        t.setAttribute('aria-pressed', String(t === el));
      }
    };

    const step = (by, { skipVideo = false } = {}) => {
      const list = $$('[data-vant-thumb]').filter((t) => !t.hidden && !(skipVideo && t.dataset.vantThumb === 'video'));
      const index = Math.max(0, list.findIndex((t) => t.dataset.vantThumb === view));
      view = list[(index + by + list.length) % list.length].dataset.vantThumb;
      showView();
    };

    for (const t of $$('[data-vant-thumb]')) {
      t.addEventListener('click', () => {
        view = t.dataset.vantThumb;
        showView();
      });
    }

    // Swipe left or right on the main picture
    let start = null;
    els.frame.addEventListener('touchstart', (event) => {
      const touch = event.touches[0];
      start = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
    }, { passive: true });
    els.frame.addEventListener('touchend', (event) => {
      if (!start) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      start = null;
      if (Math.abs(dx) >= 40 && Math.abs(dx) >= Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    }, { passive: true });
    els.frame.addEventListener('touchcancel', () => { start = null; }, { passive: true });

    /* ---------- Chosen finish ---------- */

    const swatchesAdded = new Set();

    const render = ({ updateUrl = true, announce = true } = {}) => {
      for (const btn of $$('[data-vant-fabric]')) {
        btn.setAttribute('aria-pressed', String(btn.dataset.vantFabric === variant.fabric));
      }
      for (const btn of $$('[data-vant-colour]')) {
        btn.hidden = btn.dataset.fabric !== variant.fabric;
        btn.setAttribute('aria-pressed', String(Number(btn.dataset.vantColour) === variant.id));
      }

      const price = money(variant.price);
      els.id.value = variant.id;
      els.price.textContent = price;
      els.fabricLabel.textContent = fabricName(variant);
      els.colourLabel.textContent = `${variant.colour}${variant.available ? '' : ' (sold out)'}`;
      els.add.disabled = !variant.available;
      els.addLabel.textContent = variant.available ? `${data.addLabel} — ${price}` : 'Sold out';
      els.barAdd.disabled = !variant.available;
      els.barLabel.textContent = variant.available ? data.addLabel : 'Sold out';
      els.barName.textContent = label();
      els.barPrice.textContent = price;
      els.error.hidden = true;
      if (announce) els.status.textContent = `${spoken()}, ${variant.available ? price : 'sold out'}`;

      // Swatch: add the exact match, or send people to the swatch page when there isn't one in stock
      const added = swatchesAdded.has(variant.swatchVariant);
      els.swatchAdd.hidden = !variant.swatchVariant || added;
      els.swatchLink.hidden = Boolean(variant.swatchVariant);
      els.swatchAdded.hidden = !added;
      els.swatchName.textContent = spoken();
      els.swatchLink.href = `${data.swatchUrl}?colour=${encodeURIComponent(variant.swatchHandle || variant.key)}`;

      setThumbImage(thumb('variant'), variant.img && sized(variant.img, 300));
      const general = thumb('room').dataset.src;
      const room = variant.room || general;
      setThumbImage(thumb('room'), room && sized(room, 300));
      setThumbImage(thumb('closeup'), variant.closeup && sized(variant.closeup, 300, 225));
      setThumbImage(thumb('pack'), variant.pack && sized(variant.pack, 300));
      showView();

      // Other sizes keep a finish the shopper picked, and say so when that size doesn't have it in stock
      for (const link of document.querySelectorAll('[data-vant-size-link]')) {
        const url = new URL(link.href, window.location.origin);
        const out = chosen && (link.dataset.out || '').split(' ').includes(variant.key);
        if (chosen) url.searchParams.set('colour', variant.key);
        link.href = url.pathname + url.search;
        const small = link.parentElement.querySelector('[data-vant-size-out]');
        if (small) {
          small.hidden = !out;
          small.textContent = out ? `${spoken()} is sold out in this size` : '';
        }
      }

      // Anything else on the page that names the colour (e.g. "Match your Sand Storm panels")
      for (const el of document.querySelectorAll('[data-vant-colour-name]')) el.textContent = variant.colour;

      if (updateUrl) {
        const url = new URL(window.location.href);
        url.searchParams.set('variant', variant.id);
        url.searchParams.delete('colour');
        history.replaceState(history.state, '', url.pathname + url.search + url.hash);
      }
    };

    const pick = (next) => {
      if (!next) return;
      variant = next;
      chosen = true;
      // A new finish always starts on the exact product photo
      view = 'variant';
      render();
    };

    for (const btn of $$('[data-vant-fabric]')) {
      btn.addEventListener('click', () => {
        const fabric = btn.dataset.vantFabric;
        if (fabric === variant.fabric) return;
        const inFabric = variants.filter((v) => v.fabric === fabric);
        pick(inFabric.find((v) => v.colour === variant.colour && v.available) || inFabric.find((v) => v.available) || inFabric[0]);
      });
    }
    for (const btn of $$('[data-vant-colour]')) {
      btn.addEventListener('click', () => pick(variants.find((v) => v.id === Number(btn.dataset.vantColour))));
    }

    /* ---------- Basket ---------- */

    // One lock for the main button, the phone bar and the swatch, so a double tap or a held Enter key adds once
    let busy = false;
    const once = async (button, work, fallbackMessage) => {
      if (busy) return;
      busy = true;
      els.error.hidden = true;
      const buttons = [button, els.add, els.barAdd];
      for (const b of buttons) b.setAttribute('aria-busy', 'true');
      const settle = new Promise((resolve) => setTimeout(resolve, 700));
      try {
        await work();
      } catch (error) {
        els.error.textContent = (error && error.isCartError && error.message) || fallbackMessage;
        els.error.hidden = false;
      }
      await settle;
      for (const b of buttons) b.removeAttribute('aria-busy');
      busy = false;
    };
    for (const button of [els.add, els.barAdd, els.swatchAdd]) {
      button.addEventListener('keydown', (event) => {
        if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
      });
    }

    const addLayout = (button) => {
      if (!variant.available) return;
      if (!window.VantCart) {
        if (!busy) els.form.submit();
        busy = true;
        return;
      }
      const id = variant.id;
      once(button, () => window.VantCart.add([{ id, quantity: 1 }], els.add), 'Sorry, that could not be added. Please try again.');
    };
    els.form.addEventListener('submit', (event) => {
      event.preventDefault();
      addLayout(els.add);
    });
    els.barAdd.addEventListener('click', () => addLayout(els.barAdd));

    els.swatchAdd.addEventListener('click', () => {
      const id = variant.swatchVariant;
      if (!id) return;
      if (!window.VantCart) {
        // Basket script didn't load: go to the swatch page, opened on this finish
        if (!busy) window.location.assign(els.swatchLink.href);
        return;
      }
      once(els.swatchAdd, async () => {
        // A swatch shouldn't cover the page: keep the basket drawer closed for this one add.
        // The drawer reads this attribute while the add event is sent, which happens straight away.
        const drawer = document.querySelector('cart-drawer-component[auto-open]');
        if (drawer) drawer.removeAttribute('auto-open');
        let request;
        try {
          request = window.VantCart.add([{ id, quantity: 1 }], els.swatchAdd);
        } finally {
          if (drawer) drawer.setAttribute('auto-open', '');
        }
        await request;
        swatchesAdded.add(id);
        if (variant.swatchVariant === id) {
          const hadFocus = document.activeElement === els.swatchAdd;
          els.swatchAdd.hidden = true;
          els.swatchAdded.hidden = false;
          if (hadFocus) els.swatchAdded.querySelector('a').focus({ preventScroll: true });
        }
      }, 'Sorry, that swatch could not be added. Please try again.');
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        const show = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        els.bar.classList.toggle('is-visible', show);
        els.bar.setAttribute('aria-hidden', String(!show));
        els.bar.inert = !show;
      }).observe(els.add);
    }

    /* ---------- Size guide and zoom ---------- */

    const setUpDialog = (dialog, opener, onOpen) => {
      if (!dialog || !opener || typeof dialog.showModal !== 'function') return;
      // On phones vant-back-close.js steps back in history as a dialog closes, which can drop focus: put it back.
      const returnFocus = () => {
        if (!dialog.open) opener.focus({ preventScroll: true });
      };
      opener.addEventListener('click', () => {
        if (onOpen) onOpen();
        dialog.showModal();
        dialog.scrollTop = 0;
        document.documentElement.setAttribute('scroll-lock', '');
      });
      // Escape closes this dialog first, not a basket drawer left open behind it
      dialog.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') event.stopPropagation();
      });
      dialog.addEventListener('close', () => {
        document.documentElement.removeAttribute('scroll-lock');
        returnFocus();
        const waiting = new AbortController();
        window.addEventListener('popstate', () => requestAnimationFrame(returnFocus), { once: true, signal: waiting.signal });
        setTimeout(() => waiting.abort(), 1000);
      });
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog || event.target.closest('[data-vant-dialog-close]')) dialog.close();
      });
    };

    const setZoomed = (on) => {
      els.zoomStage.classList.toggle('is-in', on);
      els.zoomToggle.setAttribute('aria-pressed', String(on));
      els.zoomToggle.textContent = on ? 'Zoom out' : 'Zoom in';
      if (on) {
        els.zoomStage.scrollLeft = (els.zoomStage.scrollWidth - els.zoomStage.clientWidth) / 2;
        els.zoomStage.scrollTop = (els.zoomStage.scrollHeight - els.zoomStage.clientHeight) / 2;
      }
    };

    const fillZoom = () => {
      let node;
      if (view === 'diagram') {
        node = thumb('diagram').querySelector('svg').cloneNode(true);
      } else {
        // The larger file is only fetched once someone asks for it
        node = new Image();
        node.alt = els.img.alt;
        const src = els.img.dataset.shown || els.img.currentSrc;
        node.src = view === 'closeup' ? src : sized(src, 2400);
      }
      els.zoomStage.replaceChildren(node);
      els.zoomCaption.textContent = els.caption.textContent;
      setZoomed(false);
    };

    setUpDialog(els.guide, $('[data-vant-guide-open]'));
    if (els.zoom && els.img) {
      setUpDialog(els.zoom, els.zoomOpen, fillZoom);
      els.frame.addEventListener('click', (event) => {
        if (view !== 'video' && !event.target.closest('button')) els.zoomOpen.click();
      });
      els.zoomToggle.addEventListener('click', () => setZoomed(!els.zoomStage.classList.contains('is-in')));
      els.zoomStage.addEventListener('click', () => setZoomed(!els.zoomStage.classList.contains('is-in')));
      for (const btn of $$('[data-vant-zoom-step]')) {
        btn.addEventListener('click', () => {
          step(Number(btn.dataset.vantZoomStep), { skipVideo: true });
          fillZoom();
        });
      }
      els.zoom.addEventListener('close', () => els.zoomStage.replaceChildren());
    } else if (els.zoomOpen) {
      els.zoomOpen.hidden = true;
    }

    // The page arrives already showing this finish, so don't fetch its photo a second time
    if (els.img && variant.id === Number(els.id.value)) els.img.dataset.shown = variant.img;
    const fixUrl = (!linked && chosen) || (params.has('variant') && !linked);
    render({ updateUrl: fixUrl, announce: false });
  };

  const start = () => document.querySelectorAll('[data-vant-layout-product]').forEach(init);
  start();
  document.addEventListener('shopify:section:load', start);
})();
