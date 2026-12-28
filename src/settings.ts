import type { ITheme } from '@xterm/xterm';

const en = {
  terminalFont: 'Terminal font', cjkFont: 'Chinese font', yahei: 'Microsoft YaHei', dengxian: 'DengXian', simsun: 'SimSun', fontSize: 'Font size', fontHint: 'Applies to terminal input and output. If a font is missing, a local fallback is used.',
  settings: 'Settings', language: 'Language', theme: 'Color theme', opacity: 'Background opacity',
  opacityHint: '0% is transparent; 100% is opaque. Text and controls stay readable.', frost: 'Enable frosted glass', frostHint: 'Uses Windows Acrylic (Windows 11 22H2 or later). Windows controls the blur; the opacity slider adjusts only the window tint.',
  restore: 'Restore appearance defaults', save: 'Save', closeSettings: 'Close settings', teal: 'Deep teal', gray: 'Charcoal', blue: 'Midnight blue',
  red: 'Red', orange: 'Orange', yellow: 'Yellow', green: 'Green', indigo: 'Indigo', purple: 'Purple', azure: 'Blue',
  custom: 'Custom', customColor: 'Custom color', hexError: 'Enter a color like #D05080.',
  wslDistributions: 'WSL distributions', wslRefresh: 'Refresh WSL list', wslEmpty: 'No WSL distributions found', history: 'Recent sessions', historyEmpty: 'No recent WSL directories', removeHistory: 'Remove from history', wslLoading: 'Looking for distributions…', wslUnavailable: 'Could not list WSL distributions.', wslDefault: 'Default', sessions: 'Terminal sessions', terminal: 'Terminal session', newTab: 'New PowerShell tab', shells: 'Choose a shell', newSession: 'New session',
  powershell: 'PowerShell', cmd: 'CMD', wsl: 'WSL', close: 'Close tab', local: 'Local terminal', pty: 'Local PTY',
  administrator: 'Administrator', adminPowerShell: 'PowerShell (Admin)', adminCmd: 'CMD (Admin)',
  adminError: 'Could not open an administrator window.',
  cancel: 'Cancel', quit: 'Quit Plain Terminal', quitPrompt: 'This will stop all running terminal sessions.', quitAction: 'Quit',
  exited: 'Exited', empty: 'No session', closePrompt: 'Close this session and stop its shell?',
  clipboardMenu: 'Terminal clipboard', copySelection: 'Copy', pasteClipboard: 'Paste',
  pastePrompt: 'The clipboard contains line breaks. Pasting may run commands immediately. Continue?',
  launchError: 'Could not start the shell', wslHint: 'Check that the selected WSL distribution is still registered.',
  exitCode: 'Process exited with code',
};
const zh: typeof en = {
  terminalFont: '终端字体', cjkFont: '中文字体', yahei: '微软雅黑', dengxian: '等线', simsun: '宋体', fontSize: '字号', fontHint: '同时应用于终端输入和输出。系统未安装所选字体时，使用本机备用字体。',
  settings: '设置', language: '界面语言', theme: '颜色主题', opacity: '背景不透明度',
  opacityHint: '0% 为透明，100% 为不透明。文字和控件不受影响。', frost: '启用磨砂效果', frostHint: '使用 Windows 原生 Acrylic（Windows 11 22H2 或更新版）。模糊由系统控制，上方滑块只调整窗口底色。',
  restore: '恢复默认外观', save: '保存', closeSettings: '关闭设置', teal: '深青', gray: '深灰', blue: '深蓝',
  red: '红', orange: '橙', yellow: '黄', green: '绿', indigo: '靛', purple: '紫', azure: '蓝',
  custom: '自定义', customColor: '自定义颜色', hexError: '请输入类似 #D05080 的颜色。',
  wslDistributions: 'WSL 发行版', wslRefresh: '刷新 WSL 列表', wslEmpty: '未找到 WSL 发行版', history: '最近会话', historyEmpty: '暂无 WSL 目录历史', removeHistory: '从历史移除', wslLoading: '正在查找发行版…', wslUnavailable: '无法读取 WSL 发行版列表。', wslDefault: '默认', sessions: '终端会话列表', terminal: '终端会话', newTab: '新建 PowerShell 标签页', shells: '选择 Shell', newSession: '新建会话',
  powershell: 'PowerShell', cmd: '命令提示符', wsl: 'WSL', close: '关闭标签页', local: '本地终端', pty: '本地 PTY',
  administrator: '管理员', adminPowerShell: 'PowerShell（管理员）', adminCmd: 'CMD（管理员）',
  adminError: '无法打开管理员窗口。',
  cancel: '取消', quit: '退出 Plain Terminal', quitPrompt: '退出将结束所有正在运行的终端会话。', quitAction: '退出',
  exited: '已退出', empty: '无会话', closePrompt: '关闭此会话并结束 Shell？',
  clipboardMenu: '终端剪贴板', copySelection: '复制', pasteClipboard: '粘贴',
  pastePrompt: '剪贴板含换行，粘贴可能立即执行命令。是否继续？',
  launchError: '无法启动 Shell', wslHint: '请确认所选 WSL 发行版仍已注册。',
  exitCode: '进程已退出，退出码',
};
export type Language = 'en' | 'zh-CN';
const presets = {
  teal: '#529c91', gray: '#838a99', blue: '#3b619f', red: '#e4515e', orange: '#e88940',
  yellow: '#d7b13b', green: '#56ae52', azure: '#43a1ee', indigo: '#6570df', purple: '#a163d4',
};
type Theme = keyof typeof presets | 'custom';
const fonts = ['Cascadia Code', 'Cascadia Mono', 'Consolas', 'Courier New'] as const;
type Font = typeof fonts[number];
const isFont = (value: unknown): value is Font => fonts.some(font => font === value);
const isFontSize = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 10 && value <= 32;
const chineseFonts = {
  yahei: ['Microsoft YaHei', '微软雅黑'],
  dengxian: ['DengXian', '等线'],
  simsun: ['SimSun', '宋体'],
} as const;
type ChineseFont = keyof typeof chineseFonts;
const chineseFontChoices = ['yahei', 'dengxian', 'simsun'] as const;
const isChineseFont = (value: unknown): value is ChineseFont => chineseFontChoices.some(font => font === value);
type Preferences = { language: Language; theme: Theme; opacity: number; frost: boolean; customColor: string; font: Font; chineseFont: ChineseFont; fontSize: number };
const defaults: Preferences = { language: 'en', theme: 'teal', opacity: 35, frost: false, customColor: '#c86b9c', font: 'Cascadia Code', chineseFont: 'yahei', fontSize: 14 };
const isTheme = (value: unknown): value is Theme => typeof value === 'string' && (value === 'custom' || Object.hasOwn(presets, value));
const isHex = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const key = 'plain-terminal.preferences';
function load(): Preferences {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? '{}');
    return {
      language: value?.language === 'zh-CN' ? 'zh-CN' : defaults.language,
      theme: isTheme(value?.theme) ? value.theme : defaults.theme,
      font: isFont(value?.font) ? value.font : defaults.font,
      chineseFont: isChineseFont(value?.chineseFont) ? value.chineseFont : defaults.chineseFont,
      fontSize: isFontSize(value?.fontSize) ? value.fontSize : defaults.fontSize,
      customColor: isHex(value?.customColor) ? value.customColor : defaults.customColor,
      opacity: Number.isInteger(value?.opacity) && value.opacity >= 0 && value.opacity <= 100 ? value.opacity : defaults.opacity,
      frost: value?.frost === true,
    };
  } catch { return { ...defaults }; }
}
let preferences = load();
export const t = (name: keyof typeof en): string => (preferences.language === 'zh-CN' ? zh : en)[name];
function palette(color = preferences.theme === 'custom' ? preferences.customColor : presets[preferences.theme]) {
  const rgb = [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16));
  const mix = (base: number[], amount: number) => rgb.map((channel, i) => Math.round(base[i]! * (1 - amount) + channel * amount));
  const hex = (base: number[], amount: number) => '#' + mix(base, amount).map(channel => channel.toString(16).padStart(2, '0')).join('');
  const dark = [12, 15, 21];
  return {
    surface: mix(dark, .24).join(' '), toolbar: mix(dark, .12).join(' '), popup: mix(dark, .25).join(' '),
    foreground: hex([246, 249, 252], .09), accent: hex([245, 245, 250], .54),
    selection: hex(dark, .45), inactiveSelection: hex(dark, .29),
  };
}
export function terminalTheme(): ITheme {
  const colors = palette();
  return { background: '#00000000', foreground: colors.foreground, cursor: colors.accent, selectionBackground: colors.selection, selectionInactiveBackground: colors.inactiveSelection, black: '#15211f', red: '#f28b82', green: '#a9d6a0', yellow: '#f2ce8b', blue: '#8db9ee', magenta: '#d4a5e7', cyan: '#83d4d0', white: '#dae8e5', brightBlack: '#78918d', brightWhite: '#ffffff' };
}

function fontStack(font: Font, chineseFont: ChineseFont = preferences.chineseFont) {
  return [...new Set([font, 'Cascadia Mono', 'Consolas', 'Courier New', ...chineseFonts[chineseFont], ...chineseFonts.yahei])].map(name => `"${name}"`).join(', ') + ', monospace';
}
export function terminalFontOptions() {
  return { fontFamily: fontStack(preferences.font), fontSize: preferences.fontSize };
}

export function initSettings(onChange: (changes: { language: boolean; theme: boolean; font: boolean }) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#settings-dialog')!;
  const button = document.querySelector<HTMLButtonElement>('#settings-button')!;
  const languageSelect = document.querySelector<HTMLDivElement>('#language-select')!;
  const languageTrigger = languageSelect.querySelector<HTMLButtonElement>('.custom-select-trigger')!;
  const languageMenu = languageSelect.querySelector<HTMLDivElement>('.custom-select-menu')!;
  const languageOptions = [...languageMenu.querySelectorAll<HTMLButtonElement>('[role="option"]')];
  const grid = document.querySelector('#theme-grid')!;
  const customRow = document.querySelector<HTMLElement>('#custom-theme-row')!;
  const picker = document.querySelector<HTMLInputElement>('#custom-color')!;
  const hex = document.querySelector<HTMLInputElement>('#custom-hex')!;
  const swatches = new Map<Theme, HTMLInputElement>();
  for (const name of [...Object.keys(presets), 'custom'].filter(isTheme)) {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'theme';
    radio.value = name;
    const caption = document.createElement('span');
    caption.dataset.i18n = name;
    if (name !== 'custom') label.style.setProperty('--swatch', presets[name]);
    label.append(radio, caption);
    grid.append(label);
    swatches.set(name, radio);
    radio.addEventListener('change', () => { if (radio.checked) update({ theme: name }); });
  }
  const opacity = document.querySelector<HTMLInputElement>('#settings-opacity')!;
  const value = document.querySelector<HTMLOutputElement>('#opacity-value')!;
  const frost = document.querySelector<HTMLInputElement>('#settings-frost')!;
  const fontGroup = document.querySelector('#font-options')!;
  const fontSize = document.querySelector<HTMLInputElement>('#settings-font-size')!;
  const sizeValue = document.querySelector<HTMLOutputElement>('#font-size-value')!;
  function addFontOptions<T extends string>(group: Element, name: string, choices: readonly T[], captionFor: (value: T, caption: HTMLElement) => void, change: (value: T) => void) {
    const options = new Map<T, HTMLInputElement>();
    for (const font of choices) {
      const label = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = name;
      radio.value = font;
      const caption = document.createElement('span');
      captionFor(font, caption);
      label.append(radio, caption);
      group.append(label);
      options.set(font, radio);
      radio.addEventListener('change', () => { if (radio.checked) change(font); });
    }
    return options;
  }
  const fontOptions = addFontOptions(fontGroup, 'terminal-font', fonts, (font, caption) => {
    caption.textContent = font;
    caption.style.fontFamily = fontStack(font);
  }, font => update({ font }));
  const chineseFontOptions = addFontOptions(document.querySelector('#chinese-font-options')!, 'chinese-font', chineseFontChoices, (font, caption) => {
    caption.dataset.i18n = font;
    caption.style.fontFamily = chineseFonts[font].map(name => `"${name}"`).join(', ') + ', sans-serif';
  }, chineseFont => update({ chineseFont }));
  let appliedFrost: boolean | undefined;
  function apply(languageChanged: boolean, themeChanged: boolean, fontChanged: boolean) {
    const root = document.documentElement;
    root.lang = preferences.language;
    fontOptions.get(preferences.font)!.checked = true;
    chineseFontOptions.get(preferences.chineseFont)!.checked = true;
    fontSize.value = String(preferences.fontSize);
    sizeValue.value = `${preferences.fontSize} px`;
    if (themeChanged) {
      const colors = palette();
      root.style.setProperty('--surface', colors.surface);
      root.style.setProperty('--toolbar', colors.toolbar);
      root.style.setProperty('--popup', colors.popup);
      root.style.setProperty('--ink', colors.foreground);
      root.style.setProperty('--accent', colors.accent);
    }
    root.style.setProperty('--custom-swatch', preferences.customColor);
    swatches.get(preferences.theme)!.checked = true;
    customRow.hidden = preferences.theme !== 'custom';
    picker.value = preferences.customColor;
    hex.value = preferences.customColor.toUpperCase();
    hex.setCustomValidity('');
    root.style.setProperty('--background-opacity', String(preferences.opacity / 100));
    languageSelect.dataset.value = preferences.language;
    languageTrigger.querySelector('span')!.textContent = preferences.language === 'zh-CN' ? '简体中文' : 'English';
    languageOptions.forEach(option => option.setAttribute('aria-selected', String(option.dataset.value === preferences.language)));
    opacity.value = String(preferences.opacity);
    value.value = `${preferences.opacity}%`;
    frost.checked = preferences.frost;
    if (appliedFrost !== preferences.frost) {
      appliedFrost = preferences.frost;
      window.plainTerminal.setFrost(preferences.frost);
    }
    if (languageChanged) {
      window.plainTerminal.setLanguage(preferences.language);
      document.querySelectorAll<HTMLElement>('[data-i18n], [data-i18n-label]').forEach(element => {
        if (element.dataset.i18n) element.textContent = t(element.dataset.i18n as keyof typeof en);
        if (element.dataset.i18nLabel) {
          const label = t(element.dataset.i18nLabel as keyof typeof en);
          element.setAttribute('aria-label', label);
          if (element instanceof HTMLButtonElement) element.title = element.id === 'add-tab' ? `${label} (Ctrl+Shift+T)` : label;
        }
      });
    }
    onChange({ language: languageChanged, theme: themeChanged, font: fontChanged });
  }
  let beforePreview: Preferences | undefined;
  function applyPreferences(next: Preferences) {
    const previous = preferences;
    preferences = next;
    apply(previous.language !== next.language, previous.theme !== next.theme || previous.customColor !== next.customColor,
      previous.font !== next.font || previous.chineseFont !== next.chineseFont || previous.fontSize !== next.fontSize);
  }
  function update(patch: Partial<Preferences>) {
    applyPreferences({ ...preferences, ...patch });
  }
  button.addEventListener('click', () => {
    if (beforePreview) return;
    beforePreview = preferences;
    dialog.returnValue = 'cancel';
    dialog.showModal();
  });
  for (const selector of ['#settings-close', '#settings-cancel']) {
    document.querySelector(selector)!.addEventListener('click', () => dialog.close('cancel'));
  }
  dialog.addEventListener('close', () => {
    closeLanguageMenu();
    if (!beforePreview) return;
    if (dialog.returnValue === 'save') {
      try { localStorage.setItem(key, JSON.stringify(preferences)); }
      catch (error) { console.warn('Could not save preferences', error); }
    } else {
      applyPreferences(beforePreview);
    }
    beforePreview = undefined;
  });
  function closeLanguageMenu(restoreFocus = false) {
    languageMenu.hidden = true;
    languageTrigger.ariaExpanded = 'false';
    if (restoreFocus) languageTrigger.focus();
  }
  function openLanguageMenu() {
    languageMenu.hidden = false;
    languageTrigger.ariaExpanded = 'true';
    languageOptions.find(option => option.dataset.value === preferences.language)?.focus();
  }
  languageTrigger.addEventListener('click', () => languageMenu.hidden ? openLanguageMenu() : closeLanguageMenu());
  languageMenu.addEventListener('click', event => {
    const option = (event.target as HTMLElement).closest<HTMLButtonElement>('[role="option"]');
    if (!option) return;
    update({ language: option.dataset.value === 'zh-CN' ? 'zh-CN' : 'en' });
    closeLanguageMenu(true);
  });
  languageTrigger.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openLanguageMenu();
    }
  });
  languageMenu.addEventListener('keydown', event => {
    const current = languageOptions.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step) {
      event.preventDefault();
      languageOptions[(current + step + languageOptions.length) % languageOptions.length]?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeLanguageMenu(true);
    } else if (event.key === 'Tab') {
      closeLanguageMenu(true);
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!languageSelect.contains(event.target as Node)) closeLanguageMenu();
  });
  picker.addEventListener('input', () => update({ customColor: picker.value }));
  hex.addEventListener('input', () => {
    const text = hex.value.trim();
    const color = text.startsWith('#') ? text : `#${text}`;
    hex.setCustomValidity(isHex(color) ? '' : t('hexError'));
    if (isHex(color)) update({ customColor: color.toLowerCase() });
  });
  fontSize.addEventListener('input', () => {
    const size = fontSize.valueAsNumber;
    if (isFontSize(size)) update({ fontSize: size });
  });
  opacity.addEventListener('input', () => update({ opacity: Number(opacity.value) }));
  frost.addEventListener('change', () => update({ frost: frost.checked }));
  document.querySelector('#settings-restore')!.addEventListener('click', () => update({ theme: defaults.theme, opacity: defaults.opacity, frost: defaults.frost, customColor: defaults.customColor, font: defaults.font, chineseFont: defaults.chineseFont, fontSize: defaults.fontSize }));
  apply(true, true, true);
  return dialog;
}
