import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { AppSettings, UpdateAppSettingsInput } from "@/types";

interface SettingsPanelProps {
  settings: AppSettings | null;
  isSaving: boolean;
  onSave: (input: UpdateAppSettingsInput) => void | Promise<void>;
}

export function SettingsPanel({ isSaving, onSave, settings }: SettingsPanelProps) {
  const [draft, setDraft] = useState<UpdateAppSettingsInput | null>(settings);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Settings</h2>
          <p>Provider command paths and trusted mode are machine-local profile settings.</p>
        </div>
      </div>
      <div className="panel-body">
        {!draft ? (
          <div className="empty-state">Loading settings</div>
        ) : (
          <div className="stack">
            <div className="field">
              <label htmlFor="theme-mode">Theme</label>
              <select
                id="theme-mode"
                onChange={(event) =>
                  setDraft((current) =>
                    current
                      ? { ...current, theme: event.target.value as UpdateAppSettingsInput["theme"] }
                      : current,
                  )
                }
                value={draft.theme}
              >
                <option value="system">system</option>
                <option value="light">light</option>
                <option value="dark">dark</option>
              </select>
            </div>

            <label className="toggle-row">
              <input
                checked={draft.trustedMode}
                onChange={(event) =>
                  setDraft((current) =>
                    current ? { ...current, trustedMode: event.target.checked } : current,
                  )
                }
                type="checkbox"
              />
              <span>Trusted mode</span>
            </label>

            {draft.aiProviders.map((provider, index) => (
              <article className="config-item" key={provider.provider}>
                <h3>{provider.provider}</h3>
                <div className="stack">
                  <div className="field">
                    <label htmlFor={`${provider.provider}-path`}>Command path</label>
                    <input
                      id={`${provider.provider}-path`}
                      onChange={(event) =>
                        setDraft((current) => {
                          if (!current) {
                            return current;
                          }

                          const nextProviders = current.aiProviders.slice();
                          nextProviders[index] = {
                            ...nextProviders[index],
                            commandPath: event.target.value,
                          };
                          return { ...current, aiProviders: nextProviders };
                        })
                      }
                      type="text"
                      value={provider.commandPath}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`${provider.provider}-timeout`}>Timeout seconds</label>
                    <input
                      id={`${provider.provider}-timeout`}
                      min={5}
                      onChange={(event) =>
                        setDraft((current) => {
                          if (!current) {
                            return current;
                          }

                          const nextProviders = current.aiProviders.slice();
                          nextProviders[index] = {
                            ...nextProviders[index],
                            timeoutSeconds: Number(event.target.value) || 30,
                          };
                          return { ...current, aiProviders: nextProviders };
                        })
                      }
                      type="number"
                      value={provider.timeoutSeconds}
                    />
                  </div>
                  <label className="toggle-row">
                    <input
                      checked={provider.enabled}
                      onChange={(event) =>
                        setDraft((current) => {
                          if (!current) {
                            return current;
                          }

                          const nextProviders = current.aiProviders.slice();
                          nextProviders[index] = {
                            ...nextProviders[index],
                            enabled: event.target.checked,
                          };
                          return { ...current, aiProviders: nextProviders };
                        })
                      }
                      type="checkbox"
                    />
                    <span>Enabled</span>
                  </label>
                </div>
              </article>
            ))}

            <Button disabled={isSaving} onClick={() => onSave(draft)}>
              Save settings
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
