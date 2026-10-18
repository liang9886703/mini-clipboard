export type ClipType = 'text' | 'code' | 'markdown' | 'config' | 'image' | 'file';
export interface ClipItem { id: string; type: ClipType; title: string; text: string; html?: string; mime?: string; assetName?: string; assetSize?: number; previewUrl?: string; filePaths?: string[]; tags: string[]; archived: boolean; createdAt: number; updatedAt: number; source: string; }
export interface AppSettings { captureEnabled: boolean; shortcut: string; customCss: string; historyLimit: number; hideOnCopy: boolean; }
export interface RuntimeInfo { platform: string; appVersion: string; dataDir: string; shortcutRegistered: boolean; nativeFiles: boolean; captureError?: string; }
export interface AppState { items: ClipItem[]; settings: AppSettings; runtime: RuntimeInfo; }
export interface CreateClipInput { type: 'text' | 'code' | 'markdown' | 'config'; title?: string; text: string; tags?: string[]; }
export interface UpdateClipInput { title?: string; text?: string; tags?: string[]; archived?: boolean; }
export interface ClipboardApi {
 getState(): Promise<AppState>;
 createClip(input: CreateClipInput): Promise<AppState>;
 updateClip(id: string, input: UpdateClipInput): Promise<AppState>;
 deleteClip(id: string): Promise<AppState>;
 copyClip(id: string): Promise<{ok: boolean; message: string}>;
 importFiles(): Promise<AppState>;
 importDropped(files: File[]): Promise<AppState>;
 captureNow(): Promise<AppState>;
 updateSettings(patch: Partial<AppSettings>): Promise<AppState>;
 exportData(): Promise<{canceled: boolean; path?: string}>;
 openDataFolder(): Promise<void>;
 windowAction(action: 'hide' | 'minimize' | 'toggleSize' | 'quit'): Promise<void>;
 onStateChanged(callback: (state: AppState) => void): () => void;
 onWindowShown(callback: () => void): () => void;
}
declare global { interface Window { xiaoxiao: ClipboardApi; } }
