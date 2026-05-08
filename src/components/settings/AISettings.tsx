import type { AppSettings } from "@/types";

interface AISettingsProps {
  settings: AppSettings;
}

export function AISettings({ settings }: AISettingsProps) {
  return (
    <div className="stack">
      {settings.aiProviders.map((provider) => (
        <article className="config-item" key={provider.provider}>
          <h3>{provider.provider}</h3>
          <p>{provider.commandPath}</p>
          <p>
            {provider.enabled ? "Enabled" : "Disabled"} · timeout {provider.timeoutSeconds}s
          </p>
        </article>
      ))}
    </div>
  );
}
