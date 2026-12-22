import { useEffect, useState } from "react";

import type { UpdateNotice } from "../../types/interfaces";
import { clippyApi } from "../clippyApi";
import { useTranslation } from "../contexts/useTranslation";

// Outlives the bubble, which is created anew each time it opens
let dismissed: string | undefined;

const getId = (notice: UpdateNotice) => `${notice.kind} ${notice.version}`;

/**
 * Tells about a new version, below the header in every view. "Later" hides it
 * until the next start or the next version.
 */
export const UpdateHint: React.FC = () => {
  const { t } = useTranslation();
  const [notice, setNotice] = useState<UpdateNotice | undefined>();

  useEffect(() => {
    clippyApi.getUpdateNotice().then(setNotice);
    clippyApi.offUpdateNotice();
    clippyApi.onUpdateNotice(setNotice);

    return () => clippyApi.offUpdateNotice();
  }, []);

  if (!notice || getId(notice) === dismissed) {
    return null;
  }

  const isReady = notice.kind === "ready";

  return (
    <div className="update-hint" role="status">
      <span>
        {isReady
          ? t("update.noticeReady")
          : t("update.available", { version: notice.version || "" })}
      </span>
      <div className="update-hint-buttons">
        <button onClick={() => clippyApi.applyUpdate()}>
          {t(isReady ? "update.restart" : "update.openPage")}
        </button>
        <button
          onClick={() => {
            dismissed = getId(notice);
            setNotice(undefined);
          }}
        >
          {t("update.later")}
        </button>
      </div>
    </div>
  );
};
