import React, { createContext, useContext, useEffect, useState } from "react";
import { clippyApi } from "../clippyApi";
import { useChat } from "./ChatContext";

export type BubbleView =
  | "chat"
  | "chats"
  | "settings"
  | "settings-general"
  | "settings-appearance"
  | "settings-provider"
  | "settings-parameters"
  | "settings-advanced"
  | "settings-about";

type BubbleViewContextType = {
  currentView: BubbleView;
  setCurrentView: (view: BubbleView) => void;
};

const BubbleViewContext = createContext<BubbleViewContextType | undefined>(
  undefined,
);

export const BubbleViewProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [currentView, setCurrentView] = useState<BubbleView>("chat");
  const { setIsChatWindowOpen } = useChat();

  useEffect(() => {
    clippyApi.offSetBubbleView();
    clippyApi.onSetBubbleView((view: BubbleView) => {
      // Chosen in the menu, which also works while the bubble is closed
      setCurrentView(view);
      setIsChatWindowOpen(true);
    });

    return () => {
      clippyApi.offSetBubbleView();
    };
  }, [setIsChatWindowOpen]);

  return (
    <BubbleViewContext.Provider value={{ currentView, setCurrentView }}>
      {children}
    </BubbleViewContext.Provider>
  );
};

export const useBubbleView = () => {
  const context = useContext(BubbleViewContext);
  if (context === undefined) {
    throw new Error("useBubbleView must be used within a BubbleViewProvider");
  }
  return context;
};
