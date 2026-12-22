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

  return new Promise((resolve) => {
    execFile(
      path.join(
        process.env.SystemRoot || "C:\\Windows",
        "System32",
        "WindowsPowerShell",
        "v1.0",
        "powershell.exe",
      ),
      ["-NoProfile", "-NonInteractive", "-Command", PRESS_WIN_H],
      { windowsHide: true, timeout: 10000 },
      (error) => {
        if (error) {
          getLogger().warn("Voice input: could not start voice typing", error);
        }

        resolve(!error);
      },
    );
  });
}
