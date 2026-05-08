interface PageTab {
  id: string;
  label: string;
  count?: number;
}

interface PageTabsProps {
  tabs: PageTab[];
  value: string;
  onChange: (tabId: string) => void;
}

export function PageTabs({ onChange, tabs, value }: PageTabsProps) {
  return (
    <nav aria-label="Page sections" className="page-tabs">
      {tabs.map((tab) => (
        <button
          className={`page-tab ${value === tab.id ? "is-active" : ""}`}
          key={tab.id}
          onClick={() => onChange(tab.id)}
          type="button"
        >
          <span>{tab.label}</span>
          {typeof tab.count === "number" ? <span className="page-tab-count">{tab.count}</span> : null}
        </button>
      ))}
    </nav>
  );
}
