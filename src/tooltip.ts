/** Shared tooltip for dynamically created controls and for modal dialogs. */
export function installTooltips() {
  const tip = document.createElement('div');
  tip.className = 'app-tooltip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  let target: HTMLElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const find = (node: EventTarget | null) => node instanceof Element ? node.closest<HTMLElement>('[data-tooltip]') : null;
  function hide() {
    clearTimeout(timer);
    target = undefined;
    tip.hidden = true;
    tip.remove();
  }
  function queue(next: HTMLElement) {
    if (target === next) return;
    hide();
    target = next;
    timer = setTimeout(() => {
      if (target !== next || !next.isConnected || !next.getClientRects().length || !next.dataset.tooltip) return;
      tip.textContent = next.dataset.tooltip;
      (next.closest('dialog') ?? document.body).append(tip);
      tip.hidden = false;
      const anchor = next.getBoundingClientRect();
      const { width, height } = tip.getBoundingClientRect();
      const x = anchor.left + (anchor.width - width) / 2;
      const y = anchor.bottom + 7 + height <= innerHeight - 8 ? anchor.bottom + 7 : anchor.top - height - 7;
      tip.style.left = `${Math.max(8, Math.min(innerWidth - width - 8, x))}px`;
      tip.style.top = `${Math.max(8, Math.min(innerHeight - height - 8, y))}px`;
    }, 350);
  }
  document.addEventListener('pointerover', event => {
    const next = find(event.target);
    if (next && event.pointerType !== 'touch') queue(next);
  });
  document.addEventListener('pointerout', event => {
    if (target && find(event.target) === target && find(event.relatedTarget) !== target) hide();
  });
  document.addEventListener('focusin', event => {
    const next = find(event.target);
    if (next && event.target instanceof Element && event.target.matches(':focus-visible')) queue(next);
  });
  document.addEventListener('focusout', event => { if (target && find(event.target) === target) hide(); });
  document.addEventListener('pointerdown', hide);
  document.addEventListener('scroll', hide, true);
  document.addEventListener('close', hide, true);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  window.addEventListener('blur', hide);
  window.addEventListener('resize', hide);
  const observer = new MutationObserver(() => {
    if (target && (!target.isConnected || !target.getClientRects().length)) hide();
    else if (target && !tip.hidden && tip.textContent !== target.dataset.tooltip) hide();
  });
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'data-tooltip'] });
}
