interface PagesViewProps {
  children: React.ReactNode;
}

export function PagesView({ children }: PagesViewProps) {
  return <div className="pages-view-content">{children}</div>;
}
