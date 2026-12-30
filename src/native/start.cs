// The program behind the icons on the desktop and in the start menu. It starts
// the newest installed version and replaces the one that comes with Squirrel,
// see forge.config.ts.
//
// The original takes the folder with the highest version. After an update that
// was interrupted, for example by turning off the computer, that is a folder
// with half of the files. Squirrel lists a version in "packages\RELEASES" only
// once all of its files are written, so this one follows the list.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;

static class Start {
  [DllImport("user32.dll")]
  static extern bool AllowSetForegroundWindow(int processId);

  static int Main() {
    string self = Assembly.GetExecutingAssembly().Location;
    string root = Path.GetDirectoryName(self);
    string name = Path.GetFileName(self);
    string program = FindNewest(root, name, ReadList(root)) ??
      // Without a readable list, any version is better than none
      FindNewest(root, name, ReadFolders(root));

    if (program == null) {
      return 1;
    }

    ProcessStartInfo info = new ProcessStartInfo(program, GetArguments());
    info.UseShellExecute = false;
    info.WorkingDirectory = Path.GetDirectoryName(program);

    try {
      using (Process process = Process.Start(info)) {
        AllowSetForegroundWindow(process.Id);
        process.WaitForInputIdle(5000);
      }
    } catch (InvalidOperationException) {
      // It has already quit, because Clippy was running before
    } catch (System.ComponentModel.Win32Exception) {
      return 1;
    }

    return 0;
  }

  static string FindNewest(string root, string name, List<Version> versions) {
    versions.Sort();
    versions.Reverse();

    foreach (Version version in versions) {
      string program = Path.Combine(root, "app-" + version, name);

      if (File.Exists(program)) {
        return program;
      }
    }

    return null;
  }

  static List<Version> ReadList(string root) {
    List<Version> versions = new List<Version>();

    try {
      string list = File.ReadAllText(Path.Combine(root, "packages", "RELEASES"));

      foreach (Match match in Regex.Matches(list, @"-(\d+\.\d+\.\d+)-(?:full|delta)\.nupkg")) {
        versions.Add(new Version(match.Groups[1].Value));
      }
    } catch (IOException) {
    } catch (UnauthorizedAccessException) {
    }

    return versions;
  }

  static List<Version> ReadFolders(string root) {
    List<Version> versions = new List<Version>();

    foreach (string folder in Directory.GetDirectories(root, "app-*")) {
      Version version;

      if (Version.TryParse(Path.GetFileName(folder).Substring(4), out version)) {
        versions.Add(version);
      }
    }

    return versions;
  }

  // Exactly as they were given, with all quotation marks
  static string GetArguments() {
    string line = Environment.CommandLine;
    int end = line.StartsWith("\"") ? line.IndexOf('"', 1) + 1 : line.IndexOf(' ');

    return end <= 0 ? "" : line.Substring(end).TrimStart();
  }
}
