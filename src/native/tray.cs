using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

// The name Windows shows in its settings and in the task manager
[assembly: AssemblyTitle("Clippy")]
[assembly: AssemblyProduct("Clippy")]

/// <summary>
/// Does two things for Clippy that Electron cannot do on Windows:
///
/// It shows the icon next to the clock. Windows remembers the place of an icon
/// and whether it is visible by the path of the program, and each version of
/// Clippy is installed into a folder of its own. This program stays in the same
/// place, so the icon does too.
///
/// It tells when another program fills the whole screen Clippy is on.
///
///   ClippyTray.exe (window of Clippy) (process of Clippy)
///
/// Writes "ready", "click 1", "click 0", "menu", "full 1" and "full 0", reads
/// "watch 1", "watch 0" and "back", which moves Clippy behind all others. A
/// click comes with whether there is a window Clippy could go behind. Ends together with Clippy. Compiled by forge.config.ts with the
/// compiler that is part of Windows, so only the language version of that one
/// can be used here.
/// </summary>
static class ClippyTray {
  delegate bool WindowVisitor(IntPtr window, IntPtr parameter);
  delegate IntPtr WindowProcedure(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);

  [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] struct MONITOR { public int Size; public RECT Screen; public RECT Work; public uint Flags; }
  [StructLayout(LayoutKind.Sequential)] struct MESSAGE { public IntPtr Window; public uint Id; public IntPtr WParam; public IntPtr LParam; public uint Time; public int X, Y; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct WINDOWCLASS {
    public uint Style; public WindowProcedure Procedure; public int ClassExtra, WindowExtra;
    public IntPtr Instance, Icon, Cursor, Background; public string Menu, Name;
  }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct ICONDATA {
    public int Size; public IntPtr Window; public uint Id, Flags, Message; public IntPtr Icon;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string Tip;
    public uint State, StateMask;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)] public string Info;
    public uint Version;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 64)] public string InfoTitle;
    public uint InfoFlags; public Guid Item; public IntPtr BalloonIcon;
  }

  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out RECT rect);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll")] static extern bool EnumWindows(WindowVisitor visitor, IntPtr parameter);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr window, int attribute, out int value, int size);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr window);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
  [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr monitor, ref MONITOR info);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder name, int length);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern ushort RegisterClass(ref WINDOWCLASS windowClass);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateWindowEx(uint exStyle, string windowClass, string name, uint style, int x, int y, int width, int height, IntPtr parent, IntPtr menu, IntPtr instance, IntPtr parameter);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr DefWindowProc(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern uint RegisterWindowMessage(string name);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetMessage(out MESSAGE message, IntPtr window, uint first, uint last);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr DispatchMessage(ref MESSAGE message);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool PostMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")] static extern void PostQuitMessage(int code);
  [DllImport("user32.dll")] static extern UIntPtr SetTimer(IntPtr window, UIntPtr id, uint interval, IntPtr procedure);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr LoadImage(IntPtr instance, IntPtr name, uint type, int width, int height, uint flags);
  [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int process);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string name);
  [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern bool Shell_NotifyIcon(uint action, ref ICONDATA data);

  const uint WM_CLOSE = 0x10, WM_TIMER = 0x113, WM_LBUTTONUP = 0x202, WM_LBUTTONDBLCLK = 0x203, WM_RBUTTONUP = 0x205;
  const uint WM_ICON = 0x8001, WM_WATCH = 0x8002, WM_BACK = 0x8003;
  const uint NIM_ADD = 0, NIM_DELETE = 2;

  static IntPtr clippy;
  static int app;
  static Process parent;
  static ICONDATA icon;
  static bool hasIcon, isWatching, isDoubleClick;
  static IntPtr covering = IntPtr.Zero;
  static uint taskbarCreated;
  // Must not be collected while Windows calls it
  static readonly WindowProcedure procedure = OnMessage;

  static bool IsFullscreen(IntPtr window, IntPtr monitor) {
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

  /// <summary>
  /// Whether Clippy is in front of the window of another program and would be
  /// covered by it, were it behind. The focus does not tell: a click on the
  /// icon has already taken it away.
  /// </summary>
  static bool CanGoBehind() {
    if (!IsWindowVisible(clippy)) return false;
    var own = new List<RECT>();
    var others = new List<RECT>();
    bool isCovered = false, hasOthersBelow = false;
    // From the topmost window down
    EnumWindows((window, parameter) => {
      RECT rect;
      int cloaked;
      uint process;
      if (!IsWindowVisible(window) || IsIconic(window) || !GetWindowRect(window, out rect)) return true;
      int style = GetWindowLong(window, -20);
      GetWindowThreadProcessId(window, out process);
      if (process == app) {
        own.Add(rect);
        if (others.Exists(other => IsOverlapping(rect, other))) isCovered = true;
        return true;
      }
      // Always on top, clicks go through it, or a small tool like a gadget
      if ((style & (0x8 | 0x20 | 0x80)) != 0) return true;
      // The desktop itself
      var name = new StringBuilder(256);
      GetClassName(window, name, name.Capacity);
      if (name.ToString() == "Progman" || name.ToString() == "WorkerW") return true;
      // On another virtual desktop
      if (DwmGetWindowAttribute(window, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
      others.Add(rect);
      if (own.Exists(mine => IsOverlapping(mine, rect))) hasOthersBelow = true;
      return true;
    }, IntPtr.Zero);
    return hasOthersBelow && !isCovered;
  }

  /// <summary>
  /// Windows reach a few invisible pixels further than they look
  /// </summary>
  static bool IsOverlapping(RECT a, RECT b) {
    return Math.Min(a.Right, b.Right) - Math.Max(a.Left, b.Left) > 16 &&
      Math.Min(a.Bottom, b.Bottom) - Math.Max(a.Top, b.Top) > 16;
  }

  /// <summary>
  /// Move Clippy and its bubble to the bottom, they keep their order
  /// </summary>
  static void SendBehind() {
    var own = new List<IntPtr>();
    EnumWindows((window, parameter) => {
      uint process;
      GetWindowThreadProcessId(window, out process);
      if (process == app && IsWindowVisible(window)) own.Add(window);
      return true;
    }, IntPtr.Zero);
    // Neither size nor place nor focus change
    foreach (IntPtr window in own) SetWindowPos(window, new IntPtr(1), 0, 0, 0, 0, 0x1 | 0x2 | 0x10);
  }

  static void LookForFullscreen() {
    IntPtr monitor = MonitorFromWindow(clippy, 2);
    IntPtr active = GetForegroundWindow();
    IntPtr found = IntPtr.Zero;
    if (IsFullscreen(active, monitor)) found = active;
    // Working on another screen does not end the video on this one
    else if (covering != IntPtr.Zero && MonitorFromWindow(active, 2) != monitor && IsFullscreen(covering, monitor)) found = covering;
    if ((found == IntPtr.Zero) != (covering == IntPtr.Zero)) Tell(found == IntPtr.Zero ? "full 0" : "full 1");
    covering = found;
  }

  static void Tell(string message) {
    try {
      Console.Out.WriteLine(message);
      Console.Out.Flush();
    } catch (System.IO.IOException) {
      PostQuitMessage(0);
    }
  }

  static IntPtr OnMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam) {
    if (message == WM_ICON) {
      uint mouse = (uint)lParam.ToInt64() & 0xFFFF;
      // The second click of two would undo the first one
      if (mouse == WM_LBUTTONDBLCLK) isDoubleClick = true;
      else if (mouse == WM_LBUTTONUP && isDoubleClick) isDoubleClick = false;
      else if (mouse == WM_LBUTTONUP || mouse == WM_RBUTTONUP) {
        // Only the program that was clicked may let another one come to the front
        AllowSetForegroundWindow(app);
        Tell(mouse == WM_RBUTTONUP ? "menu" : CanGoBehind() ? "click 1" : "click 0");
      }
      return IntPtr.Zero;
    }
    if (message == WM_WATCH) {
      isWatching = wParam != IntPtr.Zero;
      covering = IntPtr.Zero;
      return IntPtr.Zero;
    }
    if (message == WM_BACK) {
      SendBehind();
      return IntPtr.Zero;
    }
    if (message == WM_TIMER) {
      if (parent.HasExited) PostQuitMessage(0);
      // Right after signing in the taskbar may not be there yet
      if (!hasIcon) hasIcon = Shell_NotifyIcon(NIM_ADD, ref icon);
      if (isWatching) LookForFullscreen();
      return IntPtr.Zero;
    }
    if (message == WM_CLOSE) {
      PostQuitMessage(0);
      return IntPtr.Zero;
    }
    // The Explorer has been restarted and knows no icons
    if (message == taskbarCreated && taskbarCreated != 0) hasIcon = Shell_NotifyIcon(NIM_ADD, ref icon);
    return DefWindowProc(window, message, wParam, lParam);
  }

  static void Main(string[] arguments) {
    clippy = new IntPtr(long.Parse(arguments[0]));
    app = int.Parse(arguments[1]);
    parent = Process.GetProcessById(app);
    SetProcessDPIAware();

    IntPtr instance = GetModuleHandle(null);
    var windowClass = new WINDOWCLASS();
    windowClass.Procedure = procedure;
    windowClass.Instance = instance;
    windowClass.Name = "ClippyTray";
    RegisterClass(ref windowClass);
    // Never shown. It receives the clicks and the news about the taskbar.
    IntPtr window = CreateWindowEx(0, "ClippyTray", "ClippyTray", 0x80000000, 0, 0, 0, 0, IntPtr.Zero, IntPtr.Zero, instance, IntPtr.Zero);
    taskbarCreated = RegisterWindowMessage("TaskbarCreated");

    icon.Size = Marshal.SizeOf(icon);
    icon.Window = window;
    icon.Id = 1;
    // Message, icon and tooltip
    icon.Flags = 1 | 2 | 4;
    icon.Message = WM_ICON;
    icon.Icon = LoadImage(instance, new IntPtr(32512), 1, 32, 32, 0);
    icon.Tip = "Clippy";
    hasIcon = Shell_NotifyIcon(NIM_ADD, ref icon);
    Tell("ready");

    var reader = new Thread(() => {
      string line;
      while ((line = Console.In.ReadLine()) != null) {
        if (line == "watch 1") PostMessage(window, WM_WATCH, new IntPtr(1), IntPtr.Zero);
        if (line == "back") PostMessage(window, WM_BACK, IntPtr.Zero, IntPtr.Zero);
        if (line == "watch 0") PostMessage(window, WM_WATCH, IntPtr.Zero, IntPtr.Zero);
      }
      // Clippy has closed the connection
      PostMessage(window, WM_CLOSE, IntPtr.Zero, IntPtr.Zero);
    });
    reader.IsBackground = true;
    reader.Start();

    SetTimer(window, new UIntPtr(1), 1000, IntPtr.Zero);
    MESSAGE message;
    while (GetMessage(out message, IntPtr.Zero, 0, 0) > 0) DispatchMessage(ref message);
    Shell_NotifyIcon(NIM_DELETE, ref icon);
  }
}
