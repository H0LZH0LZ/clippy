import { execFile } from "child_process";
import path from "path";

import { getLogger } from "./logger";

// Where Windows 11 remembers which icons always show next to the clock
const SETTINGS_KEY = "HKCU\\Control Panel\\NotifyIconSettings";
// Windows adds a new icon to the list a moment after it has appeared. Until it
// is pinned it is missing next to the clock, so this should not take long.
const ATTEMPTS = 60;
const ATTEMPT_DELAY = 250;

export type IconEntry = {
  key: string;
  executable: string;
  // Undefined until the user has decided
  isPromoted?: boolean;
};

/**
 * Windows remembers the icon by the path of the program. The helper always has
 * the same one, but the versions before it showed the icon themselves, each
 * from a folder of its own. This takes over the choice made for the last one.
 *
 * @param executable The program that shows the icon
 */
export async function keepTrayIconVisible(executable: string) {
  if (process.platform !== "win32") {
    return;
  }

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, ATTEMPT_DELAY));

    const entries = await getEntries();
    const own = findEntry(entries, executable);

    if (!own) {
      continue;
    }

    if (shouldPromote(entries, executable)) {
      await runReg([
        "add",
        own.key,
        "/v",
        "IsPromoted",
        "/t",
        "REG_DWORD",
        "/d",
        "1",
        "/f",
      ])
        .then(() => getLogger().info("Tray: icon stays next to the clock"))
        .catch((error) => getLogger().warn("Tray: could not pin", error));
    }

    return;
  }
}

/**
 * True if the user has not decided for this version yet, but wanted to see the
 * icon of the latest one before it
 */
export function shouldPromote(
  entries: IconEntry[],
  executable: string,
): boolean {
  const own = findEntry(entries, executable);

  if (!own || own.isPromoted !== undefined) {
    return false;
  }

  // "...\\Clippy\\app-0.5.74\\Clippy.exe" and "...\\Clippy\\ClippyTray.exe"
  const getInstallation = (file: string) =>
    file.toLowerCase().replace(/\\(app-[^\\]+\\)?[^\\]+$/, "");
  const [previous] = entries
    .filter(
      (entry) =>
        entry !== own &&
        entry.isPromoted !== undefined &&
        getInstallation(entry.executable) === getInstallation(executable),
    )
    .sort((a, b) =>
      b.executable.localeCompare(a.executable, "en", { numeric: true }),
    );

  return previous?.isPromoted === true;
}

/**
 * Only asks for the two values that are needed. The list also holds a picture
 * of each icon, and "reg" takes more than ten seconds to print them all.
 */
async function getEntries(): Promise<IconEntry[]> {
  const outputs = await Promise.all(
    ["ExecutablePath", "IsPromoted"].map((name) =>
      runReg(["query", SETTINGS_KEY, "/s", "/v", name]).catch(() => ""),
    ),
  );

  return parseEntries(outputs.join("\r\n"));
}

/**
 * Read the output of "reg query". The values of a key may be spread over
 * several blocks.
 */
export function parseEntries(output: string): IconEntry[] {
  const entries = new Map<string, IconEntry>();

  for (const block of output.split(/\r?\n(?=HKEY_)/)) {
    const key = /^HKEY_[^\r\n]+/m.exec(block)?.[0];

    if (!key) {
      continue;
    }

    const entry = entries.get(key) || { key, executable: "" };
    const executable = /^\s+ExecutablePath\s+REG_SZ\s+([^\r\n]+)/m.exec(block);
    const promoted = /^\s+IsPromoted\s+REG_DWORD\s+0x(\w+)/m.exec(block);

    if (executable) {
      entry.executable = executable[1];
    }

    if (promoted) {
      entry.isPromoted = parseInt(promoted[1], 16) !== 0;
    }

    entries.set(key, entry);
  }

  return [...entries.values()].filter(({ executable }) => executable);
}

function findEntry(entries: IconEntry[], executable: string) {
  return entries.find(
    (entry) => entry.executable.toLowerCase() === executable.toLowerCase(),
  );
}

function runReg(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      path.join(process.env.SystemRoot || "C:\\Windows", "System32", "reg.exe"),
      args,
      { windowsHide: true, timeout: 10000, maxBuffer: 8 * 1024 * 1024 },
      (error, stdout) => (error ? reject(error) : resolve(stdout)),
    );
  });
}
