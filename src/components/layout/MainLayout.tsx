import type { PropsWithChildren, ReactNode } from "react";

interface MainLayoutProps extends PropsWithChildren {
  sidebar: ReactNode;
  header: ReactNode;
  flush?: boolean;
}

export function MainLayout({ children, header, sidebar, flush }: MainLayoutProps) {
  return (
    <div className="app-shell">
      {sidebar}
      <div className="main">
        {header}
        <main className={flush ? "content content-flush" : "content"}>{children}</main>
      </div>
    </div>
  );
}
