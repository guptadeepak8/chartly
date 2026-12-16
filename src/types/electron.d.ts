export interface WindowState {
  isMaximized: boolean;
  isFullScreen: boolean;
  isKiosk: boolean;
}

export interface ElectronAPI {
  platform: string;
  minimize: () => Promise<void>;
  toggleMaximize: () => Promise<void>;
  close: () => Promise<void>;
  toggleFullScreen: () => Promise<boolean>;
  toggleKiosk: () => Promise<boolean>;
  exitKioskOrFullScreen: () => Promise<void>;
  getWindowState: () => Promise<WindowState>;
  onWindowStateChange: (callback: (state: WindowState) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export {};
