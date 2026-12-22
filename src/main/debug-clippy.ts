import { app } from "electron";

import { ClippyDebugInfo } from "../types/interfaces";

/**
 * Get debug information about the environment the app runs in
 *
 * @returns {Promise<ClippyDebugInfo>} The debug information
 */
export async function getClippyDebugInfo(): Promise<ClippyDebugInfo> {
  return {
    platform: process.platform,
    arch: process.arch,
    versions: process.versions,
    checks: {},
    gpu: await app.getGPUInfo("basic"),
  };
}
