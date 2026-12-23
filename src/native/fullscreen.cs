using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
/// <summary>
/// Tells Clippy when another program fills the whole screen Clippy is on: writes
/// "1" when that starts and "0" when it ends. Electron cannot see the windows of
/// other programs. Compiled by forge.config.ts with the compiler that is part of
/// Windows, so only the language version of that one can be used here.
///
///   fullscreen.exe (window of Clippy) (process of Clippy)
///
/// It looks once a second, which takes a few microseconds, and ends together
/// with Clippy.
/// </summary>
static class Fullscreen {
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
    // Sizes are rounded with a display scaling like 125%
    return rect.Left <= info.Screen.Left + 1 && rect.Top <= info.Screen.Top + 1 && rect.Right >= info.Screen.Right - 1 && rect.Bottom >= info.Screen.Bottom - 1;
  }

  static void Main(string[] arguments) {
    long clippy = long.Parse(arguments[0]);
    int app = int.Parse(arguments[1]);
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
