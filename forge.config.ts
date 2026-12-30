import { Walker, DepType, type Module } from "flora-colossus";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import path from "path";
import dotenv from "dotenv";
import os from "os";
import type { ForgeConfig } from "@electron-forge/shared-types";
import { MakerSquirrel } from "@electron-forge/maker-squirrel";
import { MakerZIP } from "@electron-forge/maker-zip";
import { MakerDeb } from "@electron-forge/maker-deb";
import { MakerRpm } from "@electron-forge/maker-rpm";
import { VitePlugin } from "@electron-forge/plugin-vite";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import { FuseV1Options, FuseVersion } from "@electron/fuses";

// eslint-disable-next-line @typescript-eslint/no-var-requires
const packageJson = require("./package.json");
dotenv.config();

let nativeModuleDependenciesToPackage: string[] = [];

const FLAGS = {
  // This fork has no signing certificates, so signing is opt-in
  IS_CODESIGNING_ENABLED: process.env.IS_CODESIGNING_ENABLED === "true",
  SIGNTOOL_PATH:
    process.env.SIGNTOOL_PATH ||
    path.join(
      __dirname,
      "Microsoft.Windows.SDK.BuildTools/bin/10.0.26100.0/x64/signtool.exe",
    ),
  AZURE_CODE_SIGNING_DLIB:
    process.env.AZURE_CODE_SIGNING_DLIB ||
    path.join(
      __dirname,
      "Microsoft.Trusted.Signing.Client/bin/x64/Azure.CodeSigning.Dlib.dll",
    ),
  AZURE_METADATA_JSON_PATH:
    process.env.AZURE_METADATA_JSON ||
    path.resolve(__dirname, "trusted-signing-metadata.json"),
  AZURE_TENANT_ID: process.env.AZURE_TENANT_ID,
  AZURE_CLIENT_ID: process.env.AZURE_CLIENT_ID,
  AZURE_CLIENT_SECRET: process.env.AZURE_CLIENT_SECRET,
  APPLE_ID: process.env.APPLE_ID || "felix@felixrieseberg.com",
  APPLE_ID_PASSWORD: process.env.APPLE_ID_PASSWORD,
};

const EXTERNAL_DEPENDENCIES = ["electron-log"];

// The languages of the interface. Chromium brings texts in more than 50 and
// falls back to "en-US".
const LOCALES = ["en-US.pak", "de.pak"];

const windowsSign: any = {
  signToolPath: FLAGS.SIGNTOOL_PATH,
  signWithParams: `/v /dlib ${FLAGS.AZURE_CODE_SIGNING_DLIB} /dmdf ${FLAGS.AZURE_METADATA_JSON_PATH}`,
  timestampServer: "http://timestamp.acs.microsoft.com",
  hashes: ["sha256"],
};

// Shows the icon next to the clock, see src/main/tray-helper.ts
const TRAY_HELPER = path.join(__dirname, "out", "helper", "ClippyTray.exe");

// The tools of Squirrel, with a program of our own behind the icons on the
// desktop and in the start menu, see src/native/start.cs
const SQUIRREL_TOOLS = path.join(__dirname, "out", "squirrel");

setup();

const config: ForgeConfig = {
  hooks: {
    prePackage: async () => {
      buildTrayHelper();
      buildSquirrelTools();
      nativeModuleDependenciesToPackage = Array.from(
        await getExternalNestedDependencies(EXTERNAL_DEPENDENCIES),
      );
    },
    packageAfterPrune: async (
      _forgeConfig,
      buildPath,
      _electronVersion,
      platform,
    ) => {
      removeUnusedLocales(buildPath, platform);

      const getItems = getItemsFromFolder(buildPath) ?? [];

      for (const item of getItems) {
        const DELETE_EMPTY_DIRECTORIES = true;

        if (item.empty === true) {
          if (DELETE_EMPTY_DIRECTORIES) {
            const pathToDelete = path.normalize(item.path);
            // one last check to make sure it is a directory and is empty
            const stats = fs.statSync(pathToDelete);
            if (!stats.isDirectory()) {
              // SKIPPING DELETION: pathToDelete is not a directory
              return;
            }
            const childItems = fs.readdirSync(pathToDelete);
            if (childItems.length !== 0) {
              // SKIPPING DELETION: pathToDelete is not empty
              return;
            }
            fs.rmdirSync(pathToDelete);
          }
        }
      }
    },
  },
  packagerConfig: {
    asar: true,
    extraResource: process.platform === "win32" ? [TRAY_HELPER] : [],
    ignore: (file) => {
      const filePath = file.toLowerCase().replace(/\\/g, "/");
      const result = {
        keep: false,
        log: true,
      };

      const foldersToIgnore = [
        "/@types/",
        "/test/",
        "/.github/",
        "/.git/",
        "/Microsoft.Trusted.Signing.Client/",
        "/Microsoft.Windows.SDK.BuildTools/",
        "/website/",
      ];

      const extensionsToIgnore = [
        ".DS_Store",
        ".gitignore",
        ".gitmodules",
        ".target.mk",
        ".config.gypi",
        ".o",
        ".obj",
        ".ts",
        ".tsbuildinfo",
        ".map",
        ".d",
        ".ts",
        ".ts.snap",
        ".cmake",
        ".cpp",
        ".h",
        ".md",
        ".nycrc",
        "tsconfig.json",
        ".travis.yml",
        ".eslintrc",
        ".markdown",
        "CHANGELOG.md",
        "README.md",
        "HISTORY.md",
        "GOVERNANCE.md",
        "CONTRIBUTING.md",
        "CODE_OF_CONDUCT.md",
        "SECURITY.md",
      ];

      // NOTE: must return false for empty string or nothing will be packaged
      if (filePath === "") result.keep = true;
      if (!result.keep && filePath === "/package.json") result.keep = true;
      if (!result.keep && filePath === "/node_modules") result.keep = true;
      if (!result.keep && filePath === "/.vite") result.keep = true;
      if (!result.keep && filePath.startsWith("/.vite/")) result.keep = true;
      if (!result.keep && filePath.startsWith("/node_modules/")) {
        if (foldersToIgnore.some((folder) => filePath.includes(folder))) {
          result.keep = false;
        } else {
          // check if matches any of the external dependencies
          for (const dep of nativeModuleDependenciesToPackage) {
            if (
              filePath === `/node_modules/${dep}/` ||
              filePath === `/node_modules/${dep}`
            ) {
              result.keep = true;
              break;
            }
            if (filePath === `/node_modules/${dep}/package.json`) {
              result.keep = true;
              break;
            }
            if (filePath.startsWith(`/node_modules/${dep}/`)) {
              result.keep = true;
              result.log = false;
              break;
            }
          }
        }
      }

      if (extensionsToIgnore.some((ext) => filePath.endsWith(ext))) {
        result.keep = false;
      }

      if (result.keep) {
        if (result.log) console.log("Keeping:", file);
        return false;
      }

      return true;
    },
    // Not the one of the original app, so both can be installed
    appBundleId: "com.h0lzh0lz.clippy",
    appCategoryType: "public.app-category.productivity",
    win32metadata: {
      CompanyName: "Felix Rieseberg",
      OriginalFilename: "Clippy",
    },
    osxSign: FLAGS.IS_CODESIGNING_ENABLED
      ? {
          identity: "Developer ID Application: Felix Rieseberg (LT94ZKYDCJ)",
        }
      : undefined,
    osxNotarize: FLAGS.IS_CODESIGNING_ENABLED
      ? {
          appleId: FLAGS.APPLE_ID,
          appleIdPassword: FLAGS.APPLE_ID_PASSWORD,
          teamId: "LT94ZKYDCJ",
        }
      : undefined,
    windowsSign: FLAGS.IS_CODESIGNING_ENABLED ? windowsSign : undefined,
    icon: path.resolve(__dirname, "assets/icon"),
    junk: true,
    overwrite: true,
    prune: true,
    osxUniversal: {
      mergeASARs: true,
    },
  },
  rebuildConfig: {},
  makers: [
    new MakerSquirrel(
      (arch) => ({
        name: "Clippy",
        vendorDirectory: SQUIRREL_TOOLS,
        authors: "Felix Rieseberg",
        exe: "Clippy.exe",
        noMsi: true,
        remoteReleases: "",
        iconUrl:
          "https://raw.githubusercontent.com/felixrieseberg/windows95/master/assets/icon.ico",
        // A transparent 1x1 image, so no splash screen shows during setup.
        // Without this option the maker falls back to its own spinner.
        loadingGif: "./assets/installer-blank.gif",
        setupExe: `Clippy-${packageJson.version}-setup-${arch}.exe`,
        setupIcon: path.resolve(__dirname, "assets", "icon.ico"),
        windowsSign: FLAGS.IS_CODESIGNING_ENABLED ? windowsSign : undefined,
      }),
      ["win32"],
    ),
    new MakerZIP({}, ["darwin", "win32"]),
    new MakerRpm({
      options: {
        icon: path.resolve(__dirname, "assets", "icon.png"),
        homepage: "https://h0lzh0lz.github.io/clippy/",
        categories: ["Utility"],
        // Starts without Wayland, see main.ts
        execArguments: ["--ozone-platform=x11"],
      },
    }),
    new MakerDeb({
      options: {
        icon: path.resolve(__dirname, "assets", "icon.png"),
        homepage: "https://h0lzh0lz.github.io/clippy/",
        categories: ["Utility"],
        // Starts without Wayland, see main.ts
        desktopTemplate: path.resolve(__dirname, "assets", "linux.desktop.ejs"),
      },
    }),
  ],
  plugins: [
    new VitePlugin({
      // `build` can specify multiple entry builds, which can be Main process, Preload scripts, Worker process, etc.
      // If you are familiar with Vite configuration, it will look really familiar.
      build: [
        {
          // `entry` is just an alias for `build.lib.entry` in the corresponding file of `config`.
          entry: "src/main/main.ts",
          config: "vite.main.config.ts",
          target: "main",
        },
        {
          entry: "src/renderer/preload.ts",
          config: "vite.preload.config.ts",
          target: "preload",
        },
      ],
      renderer: [
        {
          name: "main_window",
          config: "vite.renderer.config.ts",
        },
      ],
    }),
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: true,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: false,
    }),
  ],
};

export default config;

/**
 * Helper functions
 */

function getItemsFromFolder(
  filePath: string,
  totalCollection: {
    path: string;
    type: "directory" | "file";
    empty: boolean;
  }[] = [],
) {
  try {
    const normalizedPath = path.normalize(filePath);
    const childItems = fs.readdirSync(normalizedPath);
    const getItemStats = fs.statSync(normalizedPath);

    if (getItemStats.isDirectory()) {
      totalCollection.push({
        path: normalizedPath,
        type: "directory",
        empty: childItems.length === 0,
      });
    }

    childItems.forEach((childItem) => {
      const childItemNormalizedPath = path.join(normalizedPath, childItem);
      const childItemStats = fs.statSync(childItemNormalizedPath);

      if (childItemStats.isDirectory()) {
        getItemsFromFolder(childItemNormalizedPath, totalCollection);
      } else {
        totalCollection.push({
          path: childItemNormalizedPath,
          type: "file",
          empty: false,
        });
      }
    });
  } catch {
    return;
  }

  return totalCollection;
}

/**
 * Gets all the production dependencies of the given node module names.
 *
 * @param nodeModuleNames
 * @param includeNestedDeps
 * @returns
 */
async function getExternalNestedDependencies(
  nodeModuleNames: string[],
): Promise<Set<string>> {
  const projectRoot = path.normalize(__dirname);
  const foundModules = new Set(nodeModuleNames);

  for (const external of nodeModuleNames) {
    type MyPublicClass<T> = {
      [P in keyof T]: T[P];
    };

    type MyPublicWalker = MyPublicClass<Walker> & {
      modules: Module[];
      walkDependenciesForModule: (
        moduleRoot: string,
        depType: DepType,
      ) => Promise<void>;
    };

    const moduleRoot = path.join(projectRoot, "node_modules", external);
    const walker = new Walker(moduleRoot) as unknown as MyPublicWalker;

    walker.modules = [];
    await walker.walkDependenciesForModule(moduleRoot, DepType.PROD);

    walker.modules
      .filter((dep) => (dep.depType as number) === DepType.PROD)
      .map((dep) => dep.name.split("/")[0])
      .forEach((name) => foundModules.add(name));
  }

  return foundModules;
}

/**
 * Leave out the texts of Chromium in languages Clippy does not have. On macOS
 * they are folders that belong to the signed framework, so they stay.
 *
 * @param buildPath The folder "resources/app" of the package
 */
function removeUnusedLocales(buildPath: string, platform: string) {
  if (platform === "darwin") {
    return;
  }

  const folder = path.resolve(buildPath, "..", "..", "locales");
  const files = fs.readdirSync(folder);

  if (!LOCALES.every((locale) => files.includes(locale))) {
    throw new Error(`Missing languages in ${folder}`);
  }

  files
    .filter((file) => !LOCALES.includes(file))
    .forEach((file) => fs.rmSync(path.join(folder, file)));
  console.log(`Removed ${files.length - LOCALES.length} unused languages`);
}

function buildTrayHelper() {
  compile("tray.cs", TRAY_HELPER);
}

function buildSquirrelTools() {
  if (process.platform !== "win32") {
    return;
  }

  fs.cpSync(
    path.join(__dirname, "node_modules", "electron-winstaller", "vendor"),
    SQUIRREL_TOOLS,
    { recursive: true },
  );
  // Squirrel copies it into the package and gives it the icon of the app
  compile("start.cs", path.join(SQUIRREL_TOOLS, "StubExecutable.exe"));
}

/**
 * Compile a program of ours with the compiler every Windows has
 */
function compile(source: string, output: string) {
  if (process.platform !== "win32") {
    return;
  }

  fs.mkdirSync(path.dirname(output), { recursive: true });
  execFileSync(
    path.join(
      process.env.SystemRoot || "C:\\Windows",
      "Microsoft.NET/Framework64/v4.0.30319/csc.exe",
    ),
    [
      "/nologo",
      "/optimize",
      // No console window
      "/target:winexe",
      "/platform:x64",
      `/out:${output}`,
      `/win32icon:${path.join(__dirname, "assets", "icon.ico")}`,
      path.join(__dirname, "src", "native", source),
    ],
    { stdio: "inherit" },
  );
}

/**
 * Setup function to run before packaging
 */
function setup() {
  if (process.platform !== "win32") {
    return;
  }

  // Setup TEMP
  process.env.TEMP = process.env.TMP = path.join(
    os.homedir(),
    "AppData",
    "Local",
    "Temp",
  );

  if (!FLAGS.IS_CODESIGNING_ENABLED) {
    return;
  }

  // Ensure windows codesigning files exist
  if (!fs.existsSync(FLAGS.SIGNTOOL_PATH)) {
    console.warn("SignTool path does not exist");
  }
  if (!fs.existsSync(FLAGS.AZURE_CODE_SIGNING_DLIB)) {
    console.warn("Azure codesigning DLib path does not exist");
  }

  // Write Azure codesigning metadata
  fs.writeFileSync(
    FLAGS.AZURE_METADATA_JSON_PATH,
    JSON.stringify(
      {
        Endpoint:
          process.env.AZURE_CODE_SIGNING_ENDPOINT ||
          "https://wcus.codesigning.azure.net",
        CodeSigningAccountName: process.env.AZURE_CODE_SIGNING_ACCOUNT_NAME,
        CertificateProfileName:
          process.env.AZURE_CODE_SIGNING_CERTIFICATE_PROFILE_NAME,
      },
      null,
      2,
    ),
  );
}
