import {
  BrowserWindow,
  clipboard,
  Menu,
  MenuItemConstructorOptions,
  shell,
} from "electron";

import { translate, TranslationKey } from "../i18n";
import { getStateManager } from "./state";

/**
 * The right-click menu for text: corrections, cut, copy, paste and search
 */
export function setupContextMenu(browserWindow: BrowserWindow) {
  const { webContents } = browserWindow;

  webContents.on("context-menu", (_event, params) => {
    // Read each time, so the menu follows the language chosen in the settings
    const { language } = getStateManager().store.get("settings");
    const t = (key: TranslationKey) => translate(language, key);
    const { editFlags, isEditable, linkURL, misspelledWord } = params;
    const selection = params.selectionText.trim();
    const groups: MenuItemConstructorOptions[][] = [];

    if (isEditable && misspelledWord) {
      groups.push(
        params.dictionarySuggestions.map((suggestion) => ({
          label: suggestion,
          click: () => webContents.replaceMisspelling(suggestion),
        })),
        [
          {
            label: t("menu.learnSpelling"),
            click: () =>
              webContents.session.addWordToSpellCheckerDictionary(
                misspelledWord,
              ),
          },
        ],
      );
    }

    if (selection) {
      groups.push([
        {
          label: t("menu.searchWithGoogle"),
          click: () => {
            const url = new URL("https://www.google.com/search");

            url.searchParams.set("q", selection);
            shell.openExternal(url.toString());
          },
        },
      ]);
    }

    if (isEditable) {
      groups.push([
        {
          label: t("menu.cut"),
          enabled: editFlags.canCut && !!selection,
          click: () => webContents.cut(),
        },
        {
          label: t("menu.copy"),
          enabled: editFlags.canCopy && !!selection,
          click: () => webContents.copy(),
        },
        {
          label: t("menu.paste"),
          enabled: editFlags.canPaste,
          click: () => webContents.paste(),
        },
        {
          label: t("menu.selectAll"),
          click: () => webContents.selectAll(),
        },
      ]);
    } else if (selection) {
      groups.push([
        { label: t("menu.copy"), click: () => webContents.copy() },
      ]);
    }

    if (linkURL) {
      groups.push([
        {
          label: t("menu.copyLink"),
          click: () => void clipboard.writeText(linkURL),
        },
      ]);
    }

    const template = groups
      .filter((group) => group.length > 0)
      .flatMap((group, index) =>
        index > 0 ? [{ type: "separator" as const }, ...group] : group,
      );

    if (template.length > 0) {
      Menu.buildFromTemplate(template).popup({ window: browserWindow });
    }
  });
}
