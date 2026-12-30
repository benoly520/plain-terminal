import type { Terminal } from '@xterm/xterm';
import { t } from './settings';

export function cdCompletion(terminal: Terminal, send: (input: string) => void, usable: () => boolean) {
  const menu = document.createElement('div');
  menu.className = 'cd-completion';
  menu.setAttribute('role', 'listbox');
  menu.hidden = true;
  // Keep Readline focus while using the menu scrollbar.
  menu.addEventListener('mousedown', event => {
    if (event.target !== menu) event.preventDefault();
  });
  document.querySelector('.window')!.append(menu);
  let ready = false, revision = 0, selected = 0, count = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let request: number | undefined;
  let kind: 'cd' | 'cmd' | 'arg' = 'cd';
  let applying = false;
  let executeAfterApply = false;
  let applyTimer: ReturnType<typeof setTimeout> | undefined;
  let queued = false;
  function dismiss() {
    clearTimeout(timer);
    queued = false;
    executeAfterApply = false;
    revision++;
    menu.hidden = true;
  }
  function choose(index: number) {
    selected = Math.max(0, Math.min(index, count - 1));
    for (const [i, item] of [...menu.children].entries()) item.setAttribute('aria-selected', String(i === selected));
  }
  function scheduleQuery() {
    if (!ready || applying || !usable()) return;
    if (request !== undefined) { queued = true; return; }
    const snapshot = revision;
    timer = setTimeout(() => {
      if (snapshot !== revision || !ready || !usable()) return;
      request = snapshot;
      send('\x1b[99;777~');
    }, 180);
  }
  const parser = terminal.parser.registerOscHandler(777, data => {
    if (data === 'ready') {
      clearTimeout(applyTimer);
      dismiss(); ready = true; request = undefined; applying = false;
    } else if (data === 'applied' || data === 'rejected') {
      clearTimeout(applyTimer);
      const execute = applying && executeAfterApply && data === 'applied' && ready && usable();
      applying = false;
      executeAfterApply = false;
      if (execute) { ready = false; send('\r'); }
    } else if (data.startsWith('cd;') || data.startsWith('cmd;') || data.startsWith('arg;')) {
      const valid = request === revision;
      request = undefined;
      if (queued) { queued = false; scheduleQuery(); }
      const nextKind = data.startsWith('cd;') ? 'cd' : data.startsWith('arg;') ? 'arg' : 'cmd';
      const payload = data.slice(nextKind.length + 1);
      if (!valid || !ready || !usable() || data.length > 400_000 || !payload) return true;
      try {
        const labels = payload.split(';').map(decodeURIComponent);
        if (labels.length > 32 || labels.some(x => nextKind !== 'cd'
          ? !/^[a-zA-Z0-9_][a-zA-Z0-9_.+-]*$/.test(x)
          : !x.endsWith('/') || /[\x00-\x1f\x7f]/.test(x))) return true;
        kind = nextKind;
        const cursor = terminal.textarea?.getBoundingClientRect();
        if (!cursor) return true;
        menu.setAttribute('aria-label', t(kind === 'cd' ? 'directorySuggestions' : 'commandSuggestions'));
        menu.style.maxHeight = `${Math.max(48, Math.floor(innerHeight * 0.55))}px`;
        menu.style.fontFamily = terminal.options.fontFamily ?? 'monospace';
        menu.style.fontSize = `${terminal.options.fontSize ?? 14}px`;
        menu.replaceChildren(...labels.map(label => {
          const row = document.createElement('div');
          row.setAttribute('role', 'option');
          const displayLabel = kind === 'cd' ? label.slice(0, -1) || label : label;
          row.textContent = row.dataset.tooltip = displayLabel;
          return row;
        }));
        count = labels.length; choose(0);
        menu.hidden = false;
        menu.scrollTop = 0;
        const { width, height } = menu.getBoundingClientRect();
        menu.style.left = `${Math.max(8, Math.min(cursor.left, innerWidth - width - 8))}px`;
        menu.style.top = `${Math.max(8, Math.min(innerHeight - height - 8, cursor.bottom + height + 8 <= innerHeight ? cursor.bottom + 4 : cursor.top - height - 4))}px`;
      } catch { /* Invalid terminal report. */ }
    }
    return true;
  });
  return {
    dismiss,
    input(data: string) {
      dismiss();
      // After accepting a line or invoking another interactive mode, wait for the next Bash prompt.
      if (/[\r\n\x01-\x07\x0b-\x1a\x1c-\x1f]/.test(data)) ready = false;
      if (!/[\x00-\x1f]/.test(data)) scheduleQuery();
    },
    key(event: KeyboardEvent) {
      if (event.type !== 'keydown') return false;
      if (event.isComposing || event.keyCode === 229) { dismiss(); return false; }
      if (applying) {
        if (event.key === 'Enter' || event.key === 'Tab') return true;
        dismiss();
        if (event.key === 'Escape') return true;
        return false;
      }
      if (!menu.hidden && usable() && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          choose(selected + (event.key === 'ArrowDown' ? 1 : -1));
          menu.children[selected]?.scrollIntoView({ block: 'nearest' });
          return true;
        }
        if (event.key === 'PageDown' || event.key === 'PageUp') {
          choose(selected + (event.key === 'PageDown' ? 8 : -8));
          menu.children[selected]?.scrollIntoView({ block: 'nearest' });
          return true;
        }
        if (event.key === 'Home' || event.key === 'End') {
          choose(event.key === 'Home' ? 0 : count - 1);
          menu.children[selected]?.scrollIntoView({ block: 'nearest' });
          return true;
        }
        if (event.key === 'Tab' || event.key === 'Enter') {
          dismiss(); applying = true;
          executeAfterApply = kind === 'cd' && event.key === 'Enter';
          applyTimer = setTimeout(() => {
            applying = false; executeAfterApply = false; ready = false;
          }, 2000);
          send(`\x1b[99;${778 + selected}~`);
          return true;
        }
        if (event.key === 'Escape') { dismiss(); return true; }
      }
      dismiss();
      return false;
    },
    dispose() { dismiss(); clearTimeout(applyTimer); parser.dispose(); menu.remove(); },
  };
}
