/*
 * Vänt packs of four: finish, gallery, one quantity, headboard planner, add to basket and free swatch
 * (both through window.VantCart) and the phone basket bar.
 * Used only by sections/vant-pack-product.liquid. The planner never adds to the basket or changes the
 * quantity by itself: "Use X boxes" copies its number into the one quantity field.
 */
(() => {
  const PANELS_PER_BOX = 4;
  const START = { across: 3, high: 4 };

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
  const srcset = (src, natural = 1600) =>
    [400, 600, 800, 1000, 1200, 1600]
      .filter((w) => w <= natural)
      .map((w) => `${sized(src, w)} ${w}w`)
      .join(', ');

  const boxWord = (n) => (n === 1 ? '1 box' : `${n} boxes`);
  const panelWord = (n) => (n === 1 ? '1 panel' : `${n} panels`);
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const init = (root) => {
    if (!root || root.dataset.vantReady) return;
    let data;
    try {
      data = JSON.parse(root.querySelector('[data-vant-pack-json]').textContent);
    } catch (error) {
      console.warn('[vant-pack] Could not read product data', error);
      return;
    }
    root.dataset.vantReady = 'true';

    const $ = (sel) => root.querySelector(sel);
    const $$ = (sel) => Array.from(root.querySelectorAll(sel));
    const setText = (el, text) => {
      if (el && el.textContent !== text) el.textContent = text;
    };

    const money = (cents) => {
      const digits = cents % 100 === 0 ? 0 : 2;
      return new Intl.NumberFormat('en-GB', {
        style: 'currency',
        currency: data.currency || 'GBP',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(cents / 100);
    };
    const cm = (value) => String(Math.round(value));

    const els = {
      id: $('[data-vant-id]'),
      form: $('[data-vant-form]'),
      price: $('[data-vant-price]'),
      qty: $('[data-vant-qty-input]'),
      total: $('[data-vant-total]'),
      totalText: $('[data-vant-total-text]'),
      add: $('[data-vant-add]'),
      addLabel: $('[data-vant-add-label]'),
      stock: $('[data-vant-stock]'),
      error: $('[data-vant-error]'),
      notice: $('[data-vant-notice]'),
      status: $('[data-vant-status]'),
      applied: $('[data-vant-applied]'),
      appliedText: $('[data-vant-applied-text]'),
      appliedUse: $('[data-vant-applied-use]'),
      swatchAdd: $('[data-vant-swatch-add]'),
      swatchLink: $('[data-vant-swatch-link]'),
      swatchAdded: $('[data-vant-swatch-added]'),
      frame: $('[data-vant-frame]'),
      img: $('[data-vant-main-img]'),
      alt: $('[data-vant-alt]'),
      caption: $('[data-vant-caption]'),
      captionDot: $('[data-vant-caption-dot]'),
      videoTemplate: $('[data-vant-video-template]'),
      bar: $('[data-vant-bar]'),
      barName: $('[data-vant-bar-name]'),
      barPrice: $('[data-vant-bar-price]'),
      barAdd: $('[data-vant-bar-add]'),
      barLabel: $('[data-vant-bar-label]'),
      zoom: $('[data-vant-zoom]'),
      zoomOpen: $('[data-vant-zoom-open]'),
      zoomStage: $('[data-vant-zoom-stage]'),
      zoomCaption: $('[data-vant-zoom-caption]'),
      zoomToggle: $('[data-vant-zoom-toggle]'),
      plan: $('[data-vant-plan]'),
      planTitle: $('[data-vant-plan-title]'),
      board: $('[data-vant-board]'),
      panels: $('[data-vant-panels]'),
      wall: $('[data-vant-wall]'),
      planNote: $('[data-vant-plan-note]'),
      planStock: $('[data-vant-plan-stock]'),
      planSpare: $('[data-vant-plan-spare]'),
      use: $('[data-vant-use]'),
      planNext: $('[data-vant-plan-next]'),
      match: $('[data-vant-match]'),
      matchText: $('[data-vant-match-text]'),
      matchLink: $('[data-vant-match-link]'),
    };

    const variants = data.variants || [];
    let variant = variants.find((v) => v.id === Number(els.id.value)) || variants[0];
    if (!variant) return;

    const fabricName = (v) => (data.fabricNames && data.fabricNames[v.fabric]) || v.fabric;
    const label = () => `${fabricName(variant)} · ${variant.colour}`;
    const spoken = () => `${fabricName(variant)} ${variant.colour}`;
    // Pack SKU WNBL304 -> finish WNBL, the same code at both widths
    const finishCode = (v) => String(v.sku || '').slice(0, -3);

    /* ---------- What the link asked for ---------- */

    const params = new URLSearchParams(window.location.search);
    const linked = variants.find((v) => v.id === Number(params.get('variant')));
    let chosen = Boolean(linked);
    let missing = '';
    if (!linked && params.get('colour')) {
      const key = handleize(params.get('colour'));
      const sameColour = variants.filter((v) => handleize(v.colour) === key);
      const match =
        variants.find((v) => v.key === key) ||
        variants.find((v) => handleize(`${v.fabric} ${v.colour}`) === key) ||
        variants.find((v) => v.swatchHandle === key) ||
        sameColour.find((v) => v.stock > 0) ||
        sameColour[0];
      if (match) {
        variant = match;
        chosen = true;
      } else {
        // Never swap a named finish for another one without saying so
        missing = key.replace(/-/g, ' ');
      }
    }

    const cleanQty = (value) => {
      const n = Math.floor(Number(value));
      return Number.isFinite(n) && n >= 1 ? Math.min(n, data.maxBoxes) : 1;
    };
    let qty = cleanQty(params.get('boxes'));

    // Boxes, spares and brackets for a plan. Every row pair of one panel needs its own brackets.
    const work = ({ across, high }) => {
      const used = across * high;
      const boxes = Math.ceil(used / PANELS_PER_BOX);
      return {
        used,
        boxes,
        delivered: boxes * PANELS_PER_BOX,
        spare: boxes * PANELS_PER_BOX - used,
        width: across * Number(data.panelWidth),
        height: high * Number(data.panelHeight),
        complete: across * Math.ceil(high / 2) * data.bracketsPerPair <= boxes * data.bracketsPerBox,
      };
    };
    const offered = (p) => p.across >= 1 && p.across <= 5 && data.rows.includes(p.high) && work(p).complete;

    let plan = { ...START };
    let planTouched = false;
    let applied = null;
    const asked = /^(\d)x(\d)$/.exec(params.get('plan') || '');
    if (asked) {
      const wanted = { across: Number(asked[1]), high: Number(asked[2]) };
      if (offered(wanted)) {
        plan = wanted;
        planTouched = true;
        if (params.get('plan_used') === '1') applied = { ...wanted };
      }
    }

    /* ---------- Gallery ---------- */

    const thumb = (kind) => $(`[data-vant-thumb="${kind}"]`);
    let view = 'pack';

    const setImage = ({ src, natural, crop, alt, cover }) => {
      const img = els.img;
      if (!img || !src) return;
      els.alt.hidden = true;
      els.alt.replaceChildren();
      img.alt = alt || '';
      img.classList.toggle('is-cover', Boolean(cover));
      if (img.dataset.shown === src) return;
      img.dataset.shown = src;
      img.classList.add('is-loading');
      const done = () => {
        if (img.dataset.shown === src) img.classList.remove('is-loading');
      };
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      img.srcset = crop
        ? [600, 1000, 1600].map((w) => `${sized(src, w, Math.round(w * 0.75))} ${w}w`).join(', ')
        : srcset(src, natural);
      img.src = src;
    };

    const setThumb = (kind, src) => {
      const el = thumb(kind);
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
      if (!thumb(view) || thumb(view).hidden) view = 'pack';
      const el = thumb(view);
      let caption = el.dataset.caption || '';
      if (view === 'pack') {
        caption = `${spoken()} · ${caption}`;
        setImage({ src: variant.img, natural: variant.w, alt: `Four ${data.panelWidth}cm upholstered panels in ${spoken()}` });
      } else if (view === 'fabric') {
        caption = `${spoken()} close-up · Colour may vary on screen`;
        setImage({ src: variant.closeup, crop: true, alt: `${spoken()} fabric close-up`, cover: true });
      } else if (view === 'room' && variant.room) {
        caption = `Finish inspiration · ${spoken()}`;
        setImage({ src: variant.room, natural: 1396, alt: `Bedroom with a low, two-row headboard in ${spoken()}`, cover: true });
      } else if (view === 'room') {
        setImage({ src: el.dataset.src, natural: Number(el.dataset.w), alt: el.dataset.alt || caption, cover: true });
      } else if (view === 'video') {
        els.alt.replaceChildren(els.videoTemplate.content.cloneNode(true));
        els.alt.hidden = false;
        const video = els.alt.querySelector('video');
        if (video) {
          video.muted = true;
          if (reduceMotion()) {
            video.removeAttribute('autoplay');
            video.pause();
          } else {
            video.play().catch(() => {});
          }
        }
      }
      setText(els.caption, caption);
      els.captionDot.hidden = view === 'room' || view === 'video' || !variant.dot;
      if (variant.dot) els.captionDot.style.backgroundImage = `url("${variant.dot}")`;
      els.zoomOpen.hidden = view === 'video';
      for (const t of $$('[data-vant-thumb]')) t.setAttribute('aria-pressed', String(t === el));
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

    /* ---------- Ready-made alternative ---------- */

    // The layout's SKU must be this pack's SKU plus exactly the number of boxes (WNBL304 -> WNBL304/3)
    const sameBoxes = (layoutSku, boxes) => {
      const base = String(variant.sku || '').toUpperCase();
      const sku = String(layoutSku).toUpperCase();
      if (!base || !sku.startsWith(base)) return false;
      const rest = /^[/-]+(\d+)(?:-?[A-Z])?$/.exec(sku.slice(base.length));
      return Boolean(rest) && Number(rest[1]) === boxes;
    };

    const findMatch = (sum) => {
      if (sum.spare > 0 || variant.stock < sum.boxes) return null;
      let best = null;
      for (const layout of data.layouts || []) {
        if (layout.across !== plan.across || layout.high !== plan.high) continue;
        for (const [id, sku, price, colour] of layout.variants) {
          if (!sameBoxes(sku, sum.boxes) || price >= variant.price * sum.boxes) continue;
          if (!best || price < best.price) best = { id, price, colour, name: layout.name, url: layout.url };
        }
      }
      return best;
    };

    /* ---------- Drawing the page from the choices ---------- */

    const swatchesAdded = new Set();

    const renderFinish = () => {
      for (const btn of $$('[data-vant-fabric]')) btn.setAttribute('aria-pressed', String(btn.dataset.vantFabric === variant.fabric));
      for (const note of $$('[data-vant-fabric-note]')) note.hidden = note.dataset.vantFabricNote !== variant.fabric;
      for (const btn of $$('[data-vant-colour]')) {
        btn.hidden = btn.dataset.fabric !== variant.fabric;
        btn.setAttribute('aria-pressed', String(Number(btn.dataset.vantColour) === variant.id));
      }
      const out = variant.stock < 1;
      els.id.value = variant.id;
      setText(els.price, money(variant.price));
      setText($('[data-vant-fabric-label]'), fabricName(variant));
      setText($('[data-vant-colour-label]'), `${variant.colour}${out ? ' (sold out)' : ''}`);

      // Swatch: add the exact match, or send people to the swatch page when there isn't one in stock
      const added = swatchesAdded.has(variant.swatchVariant);
      els.swatchAdd.hidden = !variant.swatchVariant || added;
      els.swatchLink.hidden = Boolean(variant.swatchVariant);
      els.swatchAdded.hidden = !added;
      setText($('[data-vant-swatch-name]'), spoken());
      els.swatchLink.href = `${data.swatchUrl}?colour=${encodeURIComponent(variant.swatchHandle || variant.key)}`;

      setThumb('pack', variant.img && sized(variant.img, 300));
      const room = variant.room || thumb('room').dataset.src;
      setThumb('room', room && sized(room, 300));
      setThumb('fabric', variant.closeup && sized(variant.closeup, 400, 300));
      root.style.setProperty('--pk-fabric', variant.closeup ? `url("${sized(variant.closeup, 400, 300)}")` : 'none');
      showView();

      let notice = '';
      if (missing) {
        notice = `We couldn’t find “${missing}” at ${data.width}cm. ${spoken()} is shown instead.`;
      } else if (out) {
        const other = (data.widths || []).find((w) => w.id !== data.productId && w.finishes[finishCode(variant)] === 1);
        notice = `${spoken()} is sold out at ${data.width}cm. Choose another finish${other ? `, or switch to ${other.name}` : ''}.`;
      }
      setText(els.notice, notice);
      els.notice.hidden = !notice;

      // Anything else on the page that names the colour
      for (const el of document.querySelectorAll('[data-vant-colour-name]')) setText(el, variant.colour);
    };

    // "Only 1 box of Micro Suede Charcoal Grey is available at 91cm."
    const shortage = () =>
      `Only ${boxWord(variant.stock)} of ${spoken()} ${variant.stock === 1 ? 'is' : 'are'} available at ${data.width}cm.`;

    const renderQty = ({ keepField = false } = {}) => {
      const out = variant.stock < 1;
      const short = !out && qty > variant.stock;
      const total = money(variant.price * qty);
      if (!keepField) els.qty.value = qty;
      els.qty.setAttribute('aria-invalid', String(short));
      for (const btn of $$('[data-vant-qty]')) btn.disabled = Number(btn.dataset.vantQty) < 0 ? qty <= 1 : qty >= data.maxBoxes;
      setText(els.total, total);
      setText(els.totalText, `${boxWord(qty)} · ${panelWord(qty * PANELS_PER_BOX)}`);

      els.stock.hidden = !short;
      setText(els.stock, short ? `${shortage()} Lower the quantity or choose another finish.` : '');
      els.add.disabled = out || short;
      setText(els.addLabel, out ? 'Sold out' : short ? `Only ${boxWord(variant.stock)} available` : `${data.addLabel} — ${total}`);
      els.barAdd.disabled = out || short;
      setText(els.barLabel, out ? 'Sold out' : short ? `Only ${variant.stock} left` : data.addLabel);
      setText(els.barName, label());
      setText(els.barPrice, `${boxWord(qty)} · ${total}`);

      els.applied.hidden = !applied;
      if (applied) {
        const sum = work(applied);
        const same = sum.boxes === qty;
        const size = `${applied.across} across × ${applied.high} high`;
        const spare = sum.spare ? `, ${sum.spare} spare` : '';
        setText(els.appliedText, same ? `Your plan: ${size}, ${panelWord(sum.used)} used${spare}.` : `Your ${size} plan needs ${boxWord(sum.boxes)}.`);
        els.appliedUse.hidden = same;
        setText(els.appliedUse, `Use ${boxWord(sum.boxes)}`);
      }
    };

    const renderPlan = () => {
      const sum = work(plan);
      const size = `${cm(sum.width)} × ${cm(sum.height)}cm`;
      const out = variant.stock < 1;
      const short = variant.stock < sum.boxes;
      for (const btn of $$('[data-vant-across]')) btn.setAttribute('aria-pressed', String(Number(btn.dataset.vantAcross) === plan.across));
      for (const btn of $$('[data-vant-high]')) btn.setAttribute('aria-pressed', String(Number(btn.dataset.vantHigh) === plan.high));

      els.board.style.setProperty('--ratio', (sum.width / sum.height).toFixed(4));
      els.board.style.setProperty('--across', plan.across);
      while (els.panels.children.length > sum.used) els.panels.lastElementChild.remove();
      while (els.panels.children.length < sum.used) els.panels.append(document.createElement('i'));
      setText($('[data-vant-rule-across]'), `≈ ${cm(sum.width)}cm`);
      setText($('[data-vant-rule-high]'), `≈ ${cm(sum.height)}cm`);
      els.wall.setAttribute('aria-label', `${panelWord(plan.across)} across and ${plan.high} high in ${spoken()}, about ${size.replace('×', 'by')}`);
      setText(els.planNote, (els.planNote.dataset.text || '').replace('[finish]', spoken()));
      setText($('[data-vant-plan-finish]'), `${data.width}cm · ${spoken()}`);

      setText($('[data-vant-plan-boxes]'), `${boxWord(sum.boxes)} · ${panelWord(sum.delivered)}`);
      setText($('[data-vant-plan-price]'), money(variant.price * sum.boxes));
      setText($('[data-vant-plan-size]'), `About ${size}`);
      setText($('[data-vant-count="used"]'), String(sum.used));
      setText($('[data-vant-count="boxes"]'), String(sum.boxes));
      setText($('[data-vant-count="delivered"]'), String(sum.delivered));
      setText($('[data-vant-count="spare"]'), sum.spare ? String(sum.spare) : 'None');
      els.planSpare.hidden = !sum.spare;
      setText(els.planSpare, sum.spare ? `This size uses ${sum.used} of the ${sum.delivered} panels, so ${sum.spare} will be spare. We sell panels in boxes of four.` : '');

      els.planStock.hidden = !short;
      setText(els.planStock, out ? `${spoken()} is sold out at ${data.width}cm. Choose another finish.` : short ? `${shortage()} This plan needs ${sum.boxes}.` : '');
      els.use.disabled = short;
      const inUse = applied && applied.across === plan.across && applied.high === plan.high && qty === sum.boxes;
      setText(els.use, out ? 'Sold out' : short ? `Only ${boxWord(variant.stock)} available` : inUse ? `Using ${boxWord(sum.boxes)}` : `Use ${boxWord(sum.boxes)}`);
      els.planNext.hidden = short;

      const found = findMatch(sum);
      els.match.hidden = !found;
      if (found) {
        const renamed = handleize(found.colour) !== handleize(variant.colour) ? ` (listed there as ${found.colour})` : '';
        setText(els.matchText, `The ready-made ${found.name} has the same ${sum.used} panels in ${spoken()}${renamed}.`);
        setText(els.matchLink, `View ${found.name} · ${money(found.price)}, ${money(variant.price * sum.boxes - found.price)} less`);
        els.matchLink.href = `${found.url}?variant=${found.id}`;
      }
    };

    // The address keeps the choices, so refreshing, sharing or switching width loses nothing
    const writeChoices = (search) => {
      for (const key of ['variant', 'colour', 'boxes', 'plan', 'plan_used']) search.delete(key);
      if (qty > 1) search.set('boxes', qty);
      if (planTouched) search.set('plan', `${plan.across}x${plan.high}`);
      if (applied && planTouched && applied.across === plan.across && applied.high === plan.high) search.set('plan_used', '1');
    };

    const renderWidths = () => {
      for (const link of $$('[data-vant-width]')) {
        const url = new URL(link.href, window.location.origin);
        const viewParam = url.searchParams.get('view');
        url.search = window.location.search;
        writeChoices(url.searchParams);
        if (viewParam) url.searchParams.set('view', viewParam);
        else url.searchParams.delete('view');
        url.searchParams.set('colour', variant.key);
        link.href = url.pathname + url.search;

        const width = (data.widths || []).find((w) => String(w.id) === link.dataset.vantWidth);
        const small = link.querySelector('[data-vant-width-out]');
        const state = width && width.finishes[finishCode(variant)];
        const text = !width || state === 1 ? '' : state === 0 ? `${spoken()} sold out` : `Not made in ${spoken()}`;
        setText(small, text);
        small.hidden = !text;
      }
    };

    const syncUrl = () => {
      const url = new URL(window.location.href);
      writeChoices(url.searchParams);
      url.searchParams.set('variant', variant.id);
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    };

    const say = (text) => {
      els.status.textContent = text;
    };
    const totalLine = () => `${boxWord(qty)}, ${money(variant.price * qty)}`;

    const render = ({ finish = false, url = true, keepField = false } = {}) => {
      if (finish) renderFinish();
      renderQty({ keepField });
      renderPlan();
      renderWidths();
      if (url) {
        els.error.hidden = true;
        syncUrl();
      }
    };

    /* ---------- Choosing ---------- */

    const pick = (next) => {
      if (!next) return;
      variant = next;
      chosen = true;
      missing = '';
      // A new finish always starts on the exact product photo
      view = 'pack';
      render({ finish: true });
      const stockLine = variant.stock < 1 ? 'sold out' : qty > variant.stock ? shortage() : totalLine();
      say(`${spoken()}, ${stockLine}`);
    };
    for (const btn of $$('[data-vant-fabric]')) {
      btn.addEventListener('click', () => {
        const fabric = btn.dataset.vantFabric;
        if (fabric === variant.fabric) return;
        const inFabric = variants.filter((v) => v.fabric === fabric);
        pick(inFabric.find((v) => v.colour === variant.colour && v.stock > 0) || inFabric.find((v) => v.stock > 0) || inFabric[0]);
      });
    }
    for (const btn of $$('[data-vant-colour]')) {
      btn.addEventListener('click', () => pick(variants.find((v) => v.id === Number(btn.dataset.vantColour))));
    }

    const setQty = (value, options) => {
      qty = cleanQty(value);
      render(options);
      say(variant.stock > 0 && qty > variant.stock ? shortage() : totalLine());
    };
    for (const btn of $$('[data-vant-qty]')) {
      btn.addEventListener('click', () => setQty(qty + Number(btn.dataset.vantQty)));
    }
    els.qty.addEventListener('input', () => {
      if (els.qty.value.trim() !== '') setQty(els.qty.value, { keepField: true });
    });
    els.qty.addEventListener('change', () => setQty(els.qty.value));

    const pickPlan = (change) => {
      const next = { ...plan, ...change };
      if (!offered(next)) return;
      plan = next;
      planTouched = true;
      render();
      const sum = work(plan);
      const spare = sum.spare ? `, ${sum.spare} spare` : ', none spare';
      say(`${plan.across} across, ${plan.high} high: ${boxWord(sum.boxes)}, ${panelWord(sum.used)} used${spare}, ${money(variant.price * sum.boxes)}`);
    };
    for (const btn of $$('[data-vant-across]')) btn.addEventListener('click', () => pickPlan({ across: Number(btn.dataset.vantAcross) }));
    for (const btn of $$('[data-vant-high]')) btn.addEventListener('click', () => pickPlan({ high: Number(btn.dataset.vantHigh) }));

    const goTo = (target, focus, block = 'start') => {
      target.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block });
      focus.focus({ preventScroll: true });
    };

    els.use.addEventListener('click', () => {
      const sum = work(plan);
      if (variant.stock < sum.boxes) return;
      planTouched = true;
      applied = { ...plan };
      qty = sum.boxes;
      render();
      say(`${totalLine()} ready to add to your basket`);
      goTo(els.form, els.add, 'center');
    });
    els.appliedUse.addEventListener('click', () => {
      setQty(work(applied).boxes);
      els.qty.focus({ preventScroll: true });
    });
    for (const link of $$('[data-vant-plan-open]')) {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        if (applied && link.closest('[data-vant-applied]')) {
          plan = { ...applied };
          render();
        }
        goTo(els.plan, els.planTitle);
      });
    }
    const change = $('[data-vant-change]');
    change.addEventListener('click', (event) => {
      event.preventDefault();
      const choose = root.querySelector('.vant-pk__choose');
      goTo(choose, choose.querySelector('a, button'));
    });

    /* ---------- Basket ---------- */

    // One lock for the main button, the phone bar and the swatch, so a double tap or a held Enter key adds once
    let busy = false;
    const once = async (button, workToDo, fallbackMessage) => {
      if (busy) return;
      busy = true;
      els.error.hidden = true;
      const buttons = [button, els.add, els.barAdd];
      for (const b of buttons) b.setAttribute('aria-busy', 'true');
      const settle = new Promise((resolve) => setTimeout(resolve, 700));
      try {
        await workToDo();
      } catch (error) {
        els.error.textContent = (error && error.isCartError && error.message) || fallbackMessage;
        els.error.hidden = false;
        // The phone bar can be used from anywhere on the page: bring the reason into view
        if (button === els.barAdd) els.error.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' });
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

    const addBoxes = (button) => {
      setQty(els.qty.value);
      if (qty > variant.stock) return;
      if (!window.VantCart) {
        if (!busy) els.form.submit();
        busy = true;
        return;
      }
      const line = { id: variant.id, quantity: qty };
      once(
        button,
        async () => {
          try {
            await window.VantCart.add([line], els.add);
          } catch (error) {
            if (error && error.isCartError) error.message = `${error.message.replace(/\.?\s*$/, '.')} Your finish, plan and quantity are still here.`;
            throw error;
          }
        },
        'Sorry, that could not be added. Your finish, plan and quantity are still here. Please try again.'
      );
    };
    els.form.addEventListener('submit', (event) => {
      event.preventDefault();
      addBoxes(els.add);
    });
    els.barAdd.addEventListener('click', () => addBoxes(els.barAdd));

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

    /* ---------- Zoom ---------- */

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
      // The larger file is only fetched once someone asks for it
      const img = new Image();
      img.alt = els.img.alt;
      const src = els.img.dataset.shown || els.img.currentSrc;
      img.src = view === 'fabric' ? src : sized(src, 2400);
      els.zoomStage.replaceChildren(img);
      els.zoomCaption.textContent = els.caption.textContent;
      setZoomed(false);
    };

    if (els.img && typeof els.zoom.showModal === 'function') {
      // On phones vant-back-close.js steps back in history as a dialog closes, which can drop focus: put it back.
      const returnFocus = () => {
        if (!els.zoom.open) els.zoomOpen.focus({ preventScroll: true });
      };
      els.zoomOpen.addEventListener('click', () => {
        fillZoom();
        els.zoom.showModal();
        document.documentElement.setAttribute('scroll-lock', '');
      });
      // Escape closes this first, not a basket drawer left open behind it
      els.zoom.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') event.stopPropagation();
      });
      els.zoom.addEventListener('close', () => {
        document.documentElement.removeAttribute('scroll-lock');
        els.zoomStage.replaceChildren();
        returnFocus();
        const waiting = new AbortController();
        window.addEventListener('popstate', () => requestAnimationFrame(returnFocus), { once: true, signal: waiting.signal });
        setTimeout(() => waiting.abort(), 1000);
      });
      els.zoom.addEventListener('click', (event) => {
        if (event.target === els.zoom || event.target.closest('[data-vant-dialog-close]')) els.zoom.close();
      });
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
    } else {
      els.zoomOpen.hidden = true;
    }

    // The page arrives already showing this finish, so don't fetch its photo a second time
    if (els.img && variant.id === Number(els.id.value)) els.img.dataset.shown = variant.img;
    const fixUrl = (!linked && chosen) || (params.has('variant') && !linked);
    render({ finish: true, url: fixUrl });
  };

  const start = () => document.querySelectorAll('[data-vant-pack]').forEach(init);
  start();
  document.addEventListener('shopify:section:load', start);
})();
