declare const __APP_VERSION__: string;

interface ShellInfo { id: 'powershell' | 'cmd' | 'wsl'; name: string; distro?: string; isDefault?: boolean }
interface SessionStarted { id: string; profileId: string; pid: number }
interface Window { plainTerminal: {
  onWindowShape(callback: (square: boolean) => void): void;
  onWindowState(callback: (maximized: boolean) => void): void;
  controlWindow(action: 'minimize' | 'toggle-maximize' | 'close'): void;
  onQuitRequest(callback: () => void): void;
  respondToQuit(approved: boolean): void;
  setLanguage(language: 'en' | 'zh-CN'): void;
  startup(): Promise<{ administrator: boolean; allowElevation: boolean; profile: 'powershell' | 'cmd' }>;
  openAdministrator(profile: 'powershell' | 'cmd'): Promise<'launched' | 'cancelled' | 'failed'>;
  createSession(options: { id: string; profileId: string; distro?: string; cwd?: string; cols: number; rows: number }): Promise<SessionStarted>;
  write(id: string, data: string): void; resize(id: string, cols: number, rows: number): void; close(id: string): void;
  listShells(): Promise<ShellInfo[]>; platform(): Promise<string>; readClipboard(): Promise<string>; writeClipboard(text: string): void;
  onData(callback: (value: { id: string; data: string }) => void): () => void;
  onExit(callback: (value: { id: string; exitCode: number; signal?: number }) => void): () => void;
} }
