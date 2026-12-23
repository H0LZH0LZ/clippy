import { ChildProcess, spawn } from "child_process";
import path from "path";

import { getLogger } from "./logger";
import { getStateManager } from "./state";
import {
  getMainWindow,
  hideForFullscreen,
  showAfterFullscreen,
} from "./windows";

/**
 * Hides Clippy while another program fills the whole screen it is on, like the
 * taskbar does. Electron cannot see the windows of other programs, so a hidden
 * PowerShell process looks once a second. It only runs while the setting is on
 * and ends together with the app.
 */
const WATCH = (window: string, pid: number) => `
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
public static class ClippyFullscreen {
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] struct MONITOR { public int Size; public RECT Screen; public RECT Work; public uint Flags; }
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out RECT rect);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr window);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
  [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr monitor, ref MONITOR info);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder name, int length);

  static bool IsFullscreen(IntPtr window, IntPtr monitor, uint app) {
    if (window == IntPtr.Zero || !IsWindowVisible(window) || IsIconic(window)) return false;
    if (MonitorFromWindow(window, 2) != monitor) return false;
    uint process;
    GetWindowThreadProcessId(window, out process);
    if (process == app) return false;
    var name = new StringBuilder(256);
    GetClassName(window, name, name.Capacity);
    // The desktop, the start menu, the task view and the lock screen
    switch (name.ToString()) {
      case "Progman": case "WorkerW": case "Shell_TrayWnd": case "Windows.UI.Core.CoreWindow":
      case "XamlExplorerHostIslandWindow": case "MultitaskingViewFrame": case "ForegroundStaging": return false;
    }
    // A maximized window covers the screen as well if the taskbar hides itself
    if (IsZoomed(window) && (GetWindowLong(window, -16) & 0xC00000) == 0xC00000) return false;
    RECT rect;
    var info = new MONITOR();
    info.Size = Marshal.SizeOf(info);
    if (!GetWindowRect(window, out rect) || !GetMonitorInfo(monitor, ref info)) return false;
    return rect.Left <= info.Screen.Left && rect.Top <= info.Screen.Top && rect.Right >= info.Screen.Right && rect.Bottom >= info.Screen.Bottom;
  }

  public static void Watch(long clippy, int app) {
    var parent = Process.GetProcessById(app);
    IntPtr covering = IntPtr.Zero;
    do {
      IntPtr monitor = MonitorFromWindow(new IntPtr(clippy), 2);
      IntPtr active = GetForegroundWindow();
      IntPtr found = IntPtr.Zero;
      if (IsFullscreen(active, monitor, (uint)app)) found = active;
      // Working on another screen does not end the video on this one
      else if (covering != IntPtr.Zero && MonitorFromWindow(active, 2) != monitor && IsFullscreen(covering, monitor, (uint)app)) found = covering;
      if ((found == IntPtr.Zero) != (covering == IntPtr.Zero)) {
        Console.Out.WriteLine(found == IntPtr.Zero ? "0" : "1");
        Console.Out.Flush();
      }
      covering = found;
    } while (!parent.WaitForExit(1000));
  }
}
'@
[ClippyFullscreen]::Watch(${window}, ${pid})
`;

let watcher: ChildProcess | undefined;

/**
 * Start or stop watching, depending on the setting
 */
export function updateFullscreenWatcher() {
  const isWanted =
    process.platform === "win32" &&
    !!getStateManager().store.get("settings").hideOnFullscreen;

  if (isWanted && !watcher) {
    start();
  } else if (!isWanted && watcher) {
    const old = watcher;

    watcher = undefined;
    old.kill();
    showAfterFullscreen();
  }
}

function start() {
  const window = getMainWindow();

  if (!window || window.isDestroyed()) {
    return;
  }

  const handle = window.getNativeWindowHandle().readBigUInt64LE().toString();
  const script = Buffer.from(WATCH(handle, process.pid), "utf16le");
  const child = spawn(
    path.join(
      process.env.SystemRoot || "C:\\Windows",
      "System32",
      "WindowsPowerShell",
      "v1.0",
      "powershell.exe",
    ),
    [
      "-NoProfile",
      "-NonInteractive",
      "-EncodedCommand",
      script.toString("base64"),
    ],
    { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] },
  );

  watcher = child;
  child.stdout.on("data", (data: Buffer) => {
    const state = data.toString().trim().split(/\s+/).pop();

    // What a stopped one still says does not count
    if (child !== watcher) {
      return;
    }

    if (state === "1") {
      hideForFullscreen();
    } else if (state === "0") {
      showAfterFullscreen();
    }
  });
  child.on("error", (error) =>
    getLogger().warn("Fullscreen: could not start watching", error),
  );
  child.on("exit", (code) => {
    if (child === watcher) {
      watcher = undefined;
      showAfterFullscreen();
      getLogger().warn(`Fullscreen: watching ended with code ${code}`);
    }
  });
  getLogger().info("Fullscreen: watching");
}
