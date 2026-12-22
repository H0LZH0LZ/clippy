import { execFile } from "child_process";
import path from "path";

import { getLogger } from "./logger";
import { showChatWindow } from "./windows";

// Presses Win+H, the Windows shortcut for voice typing. Electron cannot send
// system shortcuts itself, so a hidden PowerShell process does it.
const PRESS_WIN_H = `
$keys = Add-Type -PassThru -Name Keys -Namespace Clippy -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);'
$none = [UIntPtr]::Zero
$keys::keybd_event(0x5B, 0, 0, $none)
$keys::keybd_event(0x48, 0, 0, $none)
$keys::keybd_event(0x48, 0, 2, $none)
$keys::keybd_event(0x5B, 0, 2, $none)
`;

// Closes the panel of Windows voice typing with its own close button. Windows
// keeps a closed panel around but hides it ("cloaked"), so that is checked.
const CLOSE_PANEL = `
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$api = Add-Type -PassThru -Name Windows -Namespace Clippy -MemberDefinition '[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string className, IntPtr title); [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr window, int attribute, out int value, int size);'
$element = [Windows.Automation.AutomationElement]
function New-IdCondition($id) { New-Object Windows.Automation.PropertyCondition $element::AutomationIdProperty, $id }
$none = [IntPtr]::Zero
$frame = $none
while (($frame = $api::FindWindowEx($none, $frame, 'ApplicationFrameWindow', $none)) -ne $none) {
  $cloaked = 0
  [void]$api::DwmGetWindowAttribute($frame, 14, [ref]$cloaked, 4)
  if ($cloaked -ne 0) { continue }
  $content = $api::FindWindowEx($frame, $none, 'Windows.UI.Core.CoreWindow', $none)
  if ($content -eq $none) { continue }
  $panel = $element::FromHandle($content).FindFirst('Children', (New-IdCondition 'Windows.Shell.InputApp.VoiceTypingUI'))
  if (-not $panel) { continue }
  $button = $panel.FindFirst('Descendants', (New-IdCondition 'CloseButton'))
  if ($button) {
    $button.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
    'closed'
  }
}
`;

/**
 * Run a script in a hidden PowerShell process
 *
 * @returns Its output, or null if it failed
 */
function runPowerShell(script: string): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(
      path.join(
        process.env.SystemRoot || "C:\\Windows",
        "System32",
        "WindowsPowerShell",
        "v1.0",
        "powershell.exe",
      ),
      ["-NoProfile", "-NonInteractive", "-Command", script],
      { windowsHide: true, timeout: 10000 },
      (error, stdout) => {
        if (error) {
          getLogger().warn("Voice input: PowerShell failed", error);
        }

        resolve(error ? null : `${stdout}`.trim());
      },
    );
  });
}

/**
 * Close the panel of Windows voice typing, if it is open
 *
 * @returns True if it was open
 */
export async function stopVoiceInput(): Promise<boolean> {
  return (
    process.platform === "win32" && !!(await runPowerShell(CLOSE_PANEL))
  );
}

/**
 * Put the cursor into the chat input and start Windows voice typing, which
 * then types what the user says. Does nothing on other systems or while the
 * chat input is not available, for example before an API key has been saved.
 *
 * @returns True if voice typing has been requested
 */
export async function startVoiceInput(): Promise<boolean> {
  if (process.platform !== "win32") {
    return false;
  }

  const chatWindow = showChatWindow();

  if (!chatWindow) {
    return false;
  }

  const isInputReady = await chatWindow.webContents.executeJavaScript(
    `(() => {
      const input = document.querySelector(".chat-input");
      input?.focus();
      return !!input && !input.disabled;
    })()`,
  );

  // Never press keys while another app has the focus
  if (!isInputReady || !chatWindow.isFocused()) {
    getLogger().info("Voice input: the chat input is not ready");
    return false;
  }

  return (await runPowerShell(PRESS_WIN_H)) !== null;
}
