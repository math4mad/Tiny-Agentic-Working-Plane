import { createApp } from './bridge.js';
import * as appMod from './src/main.js';

const FRONTEND = "http://127.0.0.1:5173";
const RESOURCES = null;
const EXECUTABLES = null;

const app = await createApp({
  htmlPath: FRONTEND,
  title: "Working Plane",
  size: "1180x760",
  version: "0.1.0",
  tinyjsVersion: "v0.76.1",
  id: "com.workingplane.desktop",
  resourcesPath: RESOURCES,
  executablesPath: EXECUTABLES,
  api: appMod.api ?? {},
  onMenu: appMod.onMenu,
  onTray: appMod.onTray,
  onHotkey: appMod.onHotkey,
  onContextMenu: appMod.onContextMenu,
  onSystem: appMod.onSystem,
  onOpenUrl: appMod.onOpenUrl,
  onOpenFiles: appMod.onOpenFiles,
  onNotificationClick: appMod.onNotificationClick,
  onNotificationAction: appMod.onNotificationAction,
  onMediaKey: appMod.onMediaKey,
  onWindowClosed: appMod.onWindowClosed,
  onWindowState: appMod.onWindowState,
  onClipboardChange: appMod.onClipboardChange,
  onUpdateAvailable: appMod.onUpdateAvailable,
  onAudioTap: appMod.onAudioTap,
  onLocale: appMod.onLocale,
  onNavigate: appMod.onNavigate,
  onDownload: appMod.onDownload,
  onWindowOpen: appMod.onWindowOpen,
  onBeforeQuit: appMod.onBeforeQuit,
  onQuit: appMod.onQuit,
  url: null,
  downloads: null,
  popups: null,
  apiAccess: null,
  inject: null,
  chrome: {"frame":false,"windowControlsPos":{"x":18,"y":18}},
  update: null,
  activation: null,
  mainWindow: true,
  readAccess: null,
  userAgent: null,
  audioTap: null,
  windowPlacement: null,
  contextMenu: false,
  browserAccelerators: false,
  debug: false,
  about: null,
  urlScheme: "working-plane",
  fileExtensions: null,
  openFolders: false,
  permissions: null,
  offscreenRescue: null,
  rememberWindows: true,
  embedHosts: null,
});
if (appMod.init) appMod.init(app);

const launcherSt = await app.done;
if (launcherSt?.term_signal || launcherSt?.exit_status) {
  console.error('tinyjs: webview launcher ' + (launcherSt.term_signal
    ? 'killed by ' + launcherSt.term_signal
    : 'exited with status ' + launcherSt.exit_status));
  tjs.exit(launcherSt.exit_status || 1);
}
tjs.exit(0);
