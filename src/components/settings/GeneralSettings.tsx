import type { AppSettings } from "@/types";

interface GeneralSettingsProps {
  settings: AppSettings;
}

export function GeneralSettings({ settings }: GeneralSettingsProps) {
  return (
    <div className="stack">
      <article className="config-item">
        <h3>Theme</h3>
        <p>{settings.theme}</p>
      </article>
      <article className="config-item">
        <h3>Trusted mode</h3>
        <p>{settings.trustedMode ? "Enabled" : "Disabled"}</p>
      </article>
    </div>
  );
}
