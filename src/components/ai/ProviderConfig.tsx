import type { AIProviderConfig } from "@/types";

interface ProviderConfigProps {
  provider: AIProviderConfig;
}

export function ProviderConfig({ provider }: ProviderConfigProps) {
  return (
    <article className="config-item">
      <h3>{provider.provider}</h3>
      <p>{provider.commandPath}</p>
    </article>
  );
}
