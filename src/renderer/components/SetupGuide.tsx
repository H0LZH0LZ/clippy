import { ProviderSetup, KeyStorageNote } from "./ProviderSetup";
import { useTranslation } from "../contexts/useTranslation";

/**
 * Shown instead of the chat until the first API key has been saved.
 */
export const SetupGuide: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div>
      <strong>{t("setup.welcome")}</strong>
      <p>{t("setup.homage")}</p>
      <p>{t("setup.intro")}</p>

      <ProviderSetup provider="claude" showModel={false} guideOpen />
      <ProviderSetup provider="gemini" showModel={false} guideOpen />
      <ProviderSetup provider="openai" showModel={false} guideOpen />

      <KeyStorageNote />
      <p>{t("setup.outro")}</p>
    </div>
  );
};
