import { ProviderSetup, KeyStorageNote } from "./ProviderSetup";

/**
 * Shown instead of the chat until the first API key has been saved.
 */
export const SetupGuide: React.FC = () => {
  return (
    <div>
      <strong>Welcome to Clippy!</strong>
      <p>
        This app is a love letter and homage to the late, great Clippy, the
        assistant from Microsoft Office 1997. It is <i>not</i> affiliated,
        approved, or supported by Microsoft.
      </p>
      <p>
        Before we can chat, connect at least one AI service. You need an API key
        from Anthropic (Claude) or Google (Gemini). One is enough, and you can
        add the other later in Settings &gt; Provider.
      </p>

      <ProviderSetup provider="claude" showModel={false} guideOpen />
      <ProviderSetup provider="gemini" showModel={false} guideOpen />

      <KeyStorageNote />
      <p>
        As soon as a key is saved, the chat opens here. By the way, you can open
        or close this window by clicking right on Clippy's head.
      </p>
    </div>
  );
};
