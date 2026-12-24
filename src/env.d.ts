interface ShellInfo { id: string; name: string }
interface SessionStarted { id: string; profileId: string; pid: number }
interface Window { plainTerminal: {
  createSession(options: { id: string; profileId: string; cols: number; rows: number }): Promise<SessionStarted>;
  write(id: string, data: string): void; resize(id: string, cols: number, rows: number): void; close(id: string): void;
  listShells(): Promise<ShellInfo[]>; platform(): Promise<string>;
  onData(callback: (value: { id: string; data: string }) => void): () => void;
  onExit(callback: (value: { id: string; exitCode: number; signal?: number }) => void): () => void;
} }
