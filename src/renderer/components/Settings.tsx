import { useEffect, useState } from "react";

import { TabList } from "./TabList";
import { BubbleView, useBubbleView } from "../contexts/BubbleViewContext";
import { BubbleWindowBottomBar } from "./BubbleWindowBottomBar";
import { SettingsAdvanced } from "./SettingsAdvanced";
import { SettingsAppearance } from "./SettingsAppearance";
import { SettingsAbout } from "./SettingsAbout";
import { SettingsParameters } from "./SettingsParameters";
import { SettingsProvider } from "./SettingsProvider";
import { useTranslation } from "../contexts/useTranslation";

export type SettingsTab =
  | "appearance"
  | "provider"
  | "parameters"
  | "advanced"
  | "about";

export type SettingsProps = {
  onClose: () => void;
};

export const Settings: React.FC<SettingsProps> = ({ onClose }) => {
  const { currentView, setCurrentView } = useBubbleView();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<SettingsTab>(
    bubbleViewToSettingsTab(currentView),
  );

  useEffect(() => {
    const newTab = bubbleViewToSettingsTab(currentView);

    if (newTab !== activeTab) {
      setActiveTab(newTab);
    }
  }, [currentView, activeTab]);

  const tabs = [
    {
      label: t("tab.appearance"),
      key: "appearance",
      content: <SettingsAppearance />,
    },
    {
      label: t("tab.provider"),
      key: "provider",
      content: <SettingsProvider />,
    },
    {
      label: t("tab.parameters"),
      key: "parameters",
      content: <SettingsParameters />,
    },
    {
      label: t("tab.advanced"),
      key: "advanced",
      content: <SettingsAdvanced />,
    },
    { label: t("tab.about"), key: "about", content: <SettingsAbout /> },
  ];

  return (
    <>
      <TabList
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={(tab) => setCurrentView(`settings-${tab}` as BubbleView)}
      />
      <BubbleWindowBottomBar>
        <button onClick={onClose}>{t("chats.backToChat")}</button>
      </BubbleWindowBottomBar>
    </>
  );
};

/**
 * Converts a BubbleView to a SettingsTab.
 *
 * @param view - The BubbleView to convert.
 * @returns The SettingsTab.
 */
function bubbleViewToSettingsTab(view: BubbleView): SettingsTab {
  if (!view || !view.includes("settings")) {
    return "appearance";
  }

  const settingsTab = view.replace(/settings-?/, "");
  const settingsTabs = [
    "appearance",
    "provider",
    "parameters",
    "advanced",
    "about",
  ] as const;

  if (settingsTabs.includes(settingsTab as SettingsTab)) {
    return settingsTab as SettingsTab;
  }

  return "appearance";
}
