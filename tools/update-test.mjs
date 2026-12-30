// Installs the published version and updates it: to the version just built, and
// from there to a later one that the test makes up. In between it offers a
// damaged package and interrupts an update. Used by the workflow on Windows.
//
//   node tools/update-test.mjs <published setup> <folder of the new installer>
//
// Not for your own computer: it replaces the installed Clippy.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { connect, getPages, isMain, until, wait } from "./devtools.mjs";

if (process.platform !== "win32" || !process.env.CI) {
  throw new Error("Only for the workflow, it replaces the installed Clippy");
}

const [publishedSetup, newFolder] = process.argv.slice(2);
const PORT = 9378;
const root = path.join(process.env.LOCALAPPDATA, "Clippy");
const updateExe = path.join(root, "Update.exe");
const temp = mkdtempSync(path.join(tmpdir(), "clippy-update-"));
const started = Date.now();
const failed = [];

function check(name, isOk, details = "") {
  if (!isOk) failed.push(name);
  console.log(isOk ? "ok    " : "FAILED", name, details, `(${Math.round((Date.now() - started) / 1000)} s)`);
}

const find = (folder, end) =>
  path.join(folder, readdirSync(folder, { recursive: true }).find((file) => file.endsWith(end)));
const getVersion = (text) => text.match(/Clippy-(\d+\.\d+\.\d+)-full\.nupkg/)[1];
const isNewer = (version, other) => version.localeCompare(other, "en", { numeric: true }) > 0;
const getFolder = (version) => path.join(root, `app-${version}`);
const countFiles = (folder) =>
  existsSync(folder) ? readdirSync(folder, { recursive: true }).length : 0;
const getLocalReleases = () => readFileSync(path.join(root, "packages", "RELEASES"), "utf8");

/** The versions that are running, by their folder. The icon's program is none. */
function getRunning() {
  const paths = execFileSync("powershell", [
    "-NoProfile",
    "-Command",
    "Get-Process Clippy -ErrorAction SilentlyContinue | ForEach-Object { $_.Path }; exit 0",
  ]).toString();

  return [...new Set([...paths.matchAll(/\\app-([\d.]+)\\/g)].map(([, version]) => version))].join();
}

function kill(...names) {
  for (const name of names) {
    try {
      execFileSync("taskkill", ["/F", "/T", "/IM", name], { stdio: "ignore" });
    } catch {
      // Is not running
    }
  }
}

async function install(setup) {
  execFileSync(setup, ["--silent"], { timeout: 180000 });
  await until(() => getLocalReleases().includes("-full.nupkg"), 60000);
  // The setup may still be busy with the shortcuts
  await wait(5000);

  return getVersion(getLocalReleases());
}

/** Starts Clippy like the icons on the desktop and in the start menu do */
async function start() {
  spawn(
    path.join(root, "Clippy.exe"),
    [`--remote-debugging-port=${PORT}`, `--update-feed=http://127.0.0.1:${server.address().port}`],
    { stdio: "ignore", detached: true },
  ).on("error", (error) => console.log("The icon:", error.message)).unref();

  const page = await until(async () => (await getPages(PORT)).find(isMain), 45000);

  if (!page) {
    return undefined;
  }

  const main = await connect(page);
  await until(() => main.run("!!window.clippy"));

  return main;
}

async function stop() {
  kill("Clippy.exe", "ClippyTray.exe");
  await until(() => !getRunning());
  await wait(1000);
}

const hasSettings = async (app) =>
  (await app?.run("clippy.getState('settings.bubbleColor')")) === "yellow" &&
  (await app?.run("clippy.getState('settings.autoUpdate')")) === false;
const getStatus = async (app) => (await app.run("clippy.getUpdateStatus()"))?.state;

// Offers a version like GitHub does
let offer = {};
const requests = [];
const server = createServer((request, response) => {
  const file = new URL(request.url, "http://127.0.0.1").pathname.slice(1);
  const content = offer[file];
  requests.push(`${request.method} ${request.url} ${content?.length}`);
  response.writeHead(content ? 200 : 404, { "Content-Length": content?.length ?? 0 });
  response.end(content);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

try {
  const newReleases = find(newFolder, "RELEASES");
  const newVersion = getVersion(readFileSync(newReleases, "utf8"));
  const newPackage = path.join(path.dirname(newReleases), `Clippy-${newVersion}-full.nupkg`);

  // From the published version to this one. When a run is repeated, this one
  // may already be the published one.
  const oldVersion = await install(publishedSetup);
  console.log(`Published: ${oldVersion}, new: ${newVersion}`);

  if (isNewer(newVersion, oldVersion)) {
    const old = await start();
    check("the published version starts", !!old && getRunning() === oldVersion, getRunning());
    // Checks are started by the test, so that none is under way unexpectedly
    await old.run("clippy.setState('settings.autoUpdate', false)");
    await old.run("clippy.setState('settings.bubbleColor', 'yellow')");
    execFileSync(updateExe, ["--update", path.dirname(newReleases)], { timeout: 180000, stdio: "ignore" });
    check("it keeps running during the update", getRunning() === oldVersion, getRunning());
    await stop();
  } else {
    console.log("Already published, installing this one directly");
    await install(find(newFolder, "-setup-x64.exe"));
  }

  let app = await start();
  check("this version starts after the update", !!app && getRunning() === newVersion, getRunning());

  if (isNewer(newVersion, oldVersion)) {
    check("the settings are kept", await hasSettings(app));
  } else {
    await app.run("clippy.setState('settings.autoUpdate', false)");
    await app.run("clippy.setState('settings.bubbleColor', 'yellow')");
  }

  // A later version: the same package with a higher number
  const nextVersion = newVersion.replace(/\d+$/, (number) => Number(number) + 1);
  const nextName = `Clippy-${nextVersion}-full.nupkg`;
  const nextPackage = path.join(temp, nextName);
  mkdirSync(path.join(temp, "nuspec"));
  copyFileSync(newPackage, nextPackage);
  execFileSync("7z", ["e", nextPackage, "Clippy.nuspec", `-o${path.join(temp, "nuspec")}`], { stdio: "ignore" });
  const nuspec = path.join(temp, "nuspec", "Clippy.nuspec");
  const description = readFileSync(nuspec, "utf8");
  writeFileSync(nuspec, description.replace(`<version>${newVersion}</version>`, `<version>${nextVersion}</version>`));
  check("makes up a later version", readFileSync(nuspec, "utf8") !== description, nextVersion);
  execFileSync("7z", ["u", "-tzip", nextPackage, "Clippy.nuspec"], { cwd: path.dirname(nuspec), stdio: "ignore" });

  const good = readFileSync(nextPackage);
  const sha = createHash("sha1").update(good).digest("hex").toUpperCase();
  const RELEASES = Buffer.from(`${sha} ${nextName} ${good.length}`);
  const damaged = Buffer.from(good);
  damaged[damaged.length >> 1] ^= 0xff;

  // A damaged package
  offer = { RELEASES, [nextName]: damaged };
  await app.run("clippy.checkForUpdates()");
  check("offers the update", (await getStatus(app)) === "downloading", await getStatus(app));
  await until(async () => (await getStatus(app)) === "failed", 90000);
  check("refuses a damaged package", (await getStatus(app)) === "failed", await getStatus(app));
  check("has downloaded it", requests.some((request) => request.includes(nextName)), requests.join(", "));
  // Squirrel fails to delete the package because it still has it open. That does
  // no harm, the next attempt replaces it.
  check(
    "installs nothing of it",
    !existsSync(getFolder(nextVersion)) && !getLocalReleases().includes(nextVersion),
    `package left behind: ${existsSync(path.join(root, "packages", nextName))}`,
  );
  check("keeps running", getRunning() === newVersion && (await hasSettings(app)), getRunning());

  // An update that is interrupted while its files are written
  offer = { RELEASES, [nextName]: good };
  await app.run("clippy.checkForUpdates()");
  const end = Date.now() + 90000;
  while (countFiles(getFolder(nextVersion)) < 3 && Date.now() < end) await wait(20);
  kill("Update.exe");
  await until(async () => (await getStatus(app)) === "failed");
  const [written, all] = [nextVersion, newVersion].map((version) => countFiles(getFolder(version)));
  check("interrupts an update", written >= 3 && written < all, `${written} of ${all} files`);
  check("reports it", (await getStatus(app)) === "failed", await getStatus(app));
  check("keeps running after it", getRunning() === newVersion, getRunning());
  await stop();
  app = await start();
  check("the icon starts the complete version", !!app && getRunning() === newVersion, getRunning());
  check("the settings are still there", await hasSettings(app));

  // The next attempt succeeds
  if (!app) {
    throw new Error("Cannot go on without Clippy");
  }

  await app.run("clippy.checkForUpdates()");
  await until(async () => (await getStatus(app)) === "ready", 120000);
  check("the next attempt succeeds", (await getStatus(app)) === "ready", await getStatus(app));
  const files = [nextVersion, newVersion].map((version) => countFiles(getFolder(version)));
  check("the later version is complete", files[0] >= files[1], files.join(" and "));
  // Clippy quits, so there may be no answer
  await Promise.race([app.run("void clippy.applyUpdate()"), wait(2000)]);
  await until(() => getRunning() === nextVersion, 60000);
  check("restarts into the later version", getRunning() === nextVersion, getRunning());
  await stop();
  app = await start();
  check("the icon starts it, too", !!app && getRunning() === nextVersion, getRunning());
  check("the settings are kept again", await hasSettings(app));
} catch (error) {
  failed.push(error.message);
  console.log("FAILED", error);
} finally {
  kill("Clippy.exe", "ClippyTray.exe", "Update.exe");
  server.close();
}

const logs = [
  path.join(process.env.APPDATA, "Clippy", "logs", "main.log"),
  ...["Squirrel-Update.log", "SquirrelSetup.log"].map((name) => path.join(root, name)),
];

if (failed.length) {
  for (const log of logs.filter(existsSync)) {
    console.log(`--- ${log} (${statSync(log).size})`);
    console.log(readFileSync(log, "utf8").split("\n").slice(-25).join("\n"));
  }
}

console.log(`${failed.length} failed`, failed.join(", "));
process.exit(failed.length ? 1 : 0);
