/**
 * Homepage behaviour: hero photos, width comparison and fabric picker.
 * Each is a small custom element, so theme editor reloads start and stop cleanly.
 */
class HomeElement extends HTMLElement {
  connectedCallback() {
    this.stop = new AbortController();
    this.start(this.stop.signal);
    // Theme editor: selecting a block shows it
    this.addEventListener(
      'shopify:block:select',
      (event) => {
        const item = event.target instanceof Element ? event.target.closest('[data-index]') : null;
        if (item instanceof HTMLElement) this.show(Number(item.dataset.index));
      },
      { signal: this.stop.signal }
    );
  }

  disconnectedCallback() {
    this.stop?.abort();
    this.watcher?.disconnect();
  }

  start(_signal) {}

  show(_index) {}
}

class HomeSlides extends HomeElement {
  start(signal) {
    this.slides = [...this.querySelectorAll('[data-slide]')];
    this.index = Math.max(0, this.slides.findIndex((slide) => !slide.hidden));
    const controls = this.querySelector('[data-controls]');
    if (this.slides.length < 2 || !(controls instanceof HTMLElement)) return;
    controls.hidden = false;
    for (const button of controls.querySelectorAll('button')) {
      button.addEventListener(
        'click',
        () => {
          this.show(this.index + Number(button.dataset.step));
          const status = this.querySelector('[data-status]');
          const image = this.slides[this.index].querySelector('img');
          if (status) status.textContent = `${status.dataset.label} ${this.index + 1} / ${this.slides.length}. ${image?.alt || ''}`;
        },
        { signal }
      );
    }
  }

  show(index) {
    const total = this.slides.length;
    if (!total) return;
    this.index = (index + total) % total;
    this.slides.forEach((slide, i) => (slide.hidden = i !== this.index));
    const count = this.querySelector('[data-count]');
    if (count) count.textContent = String(this.index + 1).padStart(2, '0');
  }
}

class HomeWidths extends HomeElement {
  start(signal) {
    this.tabs = [...this.querySelectorAll('[data-tab]')];
    this.tabs.forEach((tab, i) => {
      tab.addEventListener(
        'click',
        () => {
          this.show(i);
          const status = this.querySelector('[data-status]');
          const result = this.querySelector(`[data-result][data-index="${i}"]`);
          if (status) status.textContent = result?.getAttribute('data-summary') || '';
        },
        { signal }
      );
    });
    const tabs = this.querySelector('[data-tabs]');
    if (tabs instanceof HTMLElement) tabs.hidden = false;

    // Fetch the other pictures as the comparison comes into view, so switching is instant
    const load = () => {
      for (const image of this.querySelectorAll('[data-scene] img[loading="lazy"]')) image.setAttribute('loading', 'eager');
    };
    if ('IntersectionObserver' in window) {
      this.watcher = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          this.watcher?.disconnect();
          load();
        },
        { rootMargin: '300px 0px' }
      );
      this.watcher.observe(this);
    } else {
      load();
    }
  }

  show(index) {
    if (!this.tabs[index]) return;
    this.tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === index)));
    for (const part of this.querySelectorAll('[data-scene], [data-result]')) {
      if (part instanceof HTMLElement) part.hidden = Number(part.dataset.index) !== index;
    }
  }
}

class HomeFabric extends HomeElement {
  start(signal) {
    this.chips = [...this.querySelectorAll('[data-chip]')];
    this.samples = [...this.querySelectorAll('[data-sample]')];
    const row = this.querySelector('[data-chips]');
    if (row instanceof HTMLElement) row.hidden = false;
    this.chips.forEach((chip, i) => chip.addEventListener('click', () => this.show(i), { signal }));
  }

  show(index) {
    const chip = this.chips[index];
    if (!chip) return;
    this.chips.forEach((other, i) => other.setAttribute('aria-pressed', String(i === index)));
    // The chosen sample goes on top, with the next ones showing beneath it
    const rest = this.samples.map((_, i) => i).filter((i) => i !== index);
    const place = new Map([
      [index, 'front'],
      [rest[0], 'middle'],
      [rest[2] ?? rest[1], 'back'],
    ]);
    this.samples.forEach((sample, i) => (sample.dataset.place = place.get(i) || 'away'));
    const link = this.querySelector('[data-link]');
    const name = this.querySelector('[data-label]');
    if (link instanceof HTMLAnchorElement && chip.dataset.url) link.href = chip.dataset.url;
    if (name) name.textContent = chip.dataset.name || '';
  }
}

const elements = { 'vant-home-slides': HomeSlides, 'vant-home-widths': HomeWidths, 'vant-home-fabric': HomeFabric };
for (const [name, element] of Object.entries(elements)) {
  if (!customElements.get(name)) customElements.define(name, element);
}
