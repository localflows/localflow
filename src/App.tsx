import { startTransition, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { CardEditor } from "@/components/kanban/CardEditor";
import { KanbanBoard } from "@/components/kanban/KanbanBoard";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { Header } from "@/components/layout/Header";
import { MainLayout } from "@/components/layout/MainLayout";
import { Sidebar } from "@/components/layout/Sidebar";
import { ActivityFeed } from "@/components/page/ActivityFeed";
import { BoardNotes } from "@/components/page/BoardNotes";
import { DocumentPage } from "@/components/page/DocumentPage";
import { PageListPanel } from "@/components/page/PageListPanel";
import { PageTabs } from "@/components/page/PageTabs";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { GlobalSearch } from "@/components/search/GlobalSearch";
import { TemplatePicker } from "@/components/workspace/TemplatePicker";
import { WorkspaceSelector } from "@/components/workspace/WorkspaceSelector";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { ToastContainer } from "@/components/ui/Toast";
import { showToast } from "@/components/ui/showToast";
import { exportPageAsMarkdown } from "@/utils/exportMarkdown";
import { api } from "@/services/api";
import type {
  AgentBridgeStatus,
  AgentBridgeSyncResult,
  AppSettings,
  AppView,
  CreateAttachmentInput,
  CreateCardInput,
  CreateNoteInput,
  CreateProjectInput,
  CreateWorkspaceInput,
  MoveCardInput,
  Note,
  PageKind,
  PageTreeNode,
  ProjectSnapshot,
  Template,
  UpdateCardInput,
  UpdateNoteInput,
  WorkspaceSummary,
} from "@/types";

type PageSection = "activity" | "board" | "docs" | "document";

type SearchNavigationTarget = {
  pageId: string;
  cardId?: string | null;
  noteId?: string | null;
  section?: PageSection;
};

const BOARD_SECTIONS: PageSection[] = ["board", "docs", "activity"];
const DOCUMENT_SECTIONS: PageSection[] = ["document"];

async function callWithRefresh<T>(action: () => Promise<T>, refresh: () => Promise<void>) {
  const result = await action();
  await refresh();
  return result;
}

function errorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof Error) return cause.message;
  if (typeof cause === "string") return cause;
  return fallback;
}

function includesQuery(values: Array<string | null | undefined>, query: string) {
  if (query.length === 0) return true;
  return values.some((value) => value?.toLowerCase().includes(query));
}

export default function App() {
  const [recentWorkspaces, setRecentWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [currentWorkspace, setCurrentWorkspace] = useState<WorkspaceSummary | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [pageTree, setPageTree] = useState<PageTreeNode[]>([]);
  const [workspaceSnapshots, setWorkspaceSnapshots] = useState<ProjectSnapshot[]>([]);
  const [currentPageId, setCurrentPageId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<ProjectSnapshot | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [selectedPageNoteId, setSelectedPageNoteId] = useState<string | null>(null);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [, setBridgeStatus] = useState<AgentBridgeStatus | null>(null);
  const [, setBridgeSyncResult] = useState<AgentBridgeSyncResult | null>(null);
  const [activeSection, setActiveSection] = useState<PageSection>("board");
  const [activeView, setActiveView] = useState<AppView>("pages");
  const [showNewPagePicker, setShowNewPagePicker] = useState(false);
  const [newPageKind, setNewPageKind] = useState<"board" | "document" | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const deferredSearch = useDeferredValue(search);
  const normalizedQuery = deferredSearch.trim().toLowerCase();
  const pageKind: PageKind | null = snapshot?.project.pageKind ?? null;

  // Keyboard shortcuts
  const handleShortcutSearch = useCallback(() => {
    setActiveView("links");
  }, []);

  const handleShortcutBack = useCallback(() => {
    if (selectedCardId) { setSelectedCardId(null); return; }
    if (activeView !== "home") { setActiveView("home"); }
  }, [selectedCardId, activeView]);

  useKeyboardShortcuts({
    onSearch: handleShortcutSearch,
    onBack: handleShortcutBack,
  });

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const shouldUseDark =
        appSettings?.theme === "dark" ||
        (appSettings?.theme !== "light" && media.matches);
      root.classList.toggle("dark", shouldUseDark);
      root.classList.toggle("light", !shouldUseDark);
    };
    applyTheme();
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [appSettings?.theme]);

  const pageNotes = useMemo(
    () => snapshot?.notes.filter((note) => note.cardId === null) ?? [],
    [snapshot],
  );
  const visiblePageNotes = useMemo(
    () => pageNotes.filter((note) => includesQuery([note.title, note.content], normalizedQuery)),
    [normalizedQuery, pageNotes],
  );
  const visibleSelectedCardNotes = useMemo(
    () =>
      snapshot?.notes.filter(
        (note) =>
          note.cardId === selectedCardId &&
          includesQuery([note.title, note.content], normalizedQuery),
      ) ?? [],
    [normalizedQuery, selectedCardId, snapshot],
  );
  const selectedCardAttachments = useMemo(
    () => snapshot?.attachments.filter((a) => a.cardId === selectedCardId) ?? [],
    [selectedCardId, snapshot],
  );
  const filteredBoardCards = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.cards.filter((card) => {
      const relatedNotes = snapshot.notes.filter((n) => n.cardId === card.id);
      const relatedAttachments = snapshot.attachments.filter((a) => a.cardId === card.id);
      return includesQuery(
        [card.title, card.description, ...relatedNotes.flatMap((n) => [n.title, n.content]), ...relatedAttachments.flatMap((a) => [a.filename, a.filePath])],
        normalizedQuery,
      );
    });
  }, [normalizedQuery, snapshot]);
  const selectedCard = useMemo(
    () => snapshot?.cards.find((card) => card.id === selectedCardId) ?? null,
    [selectedCardId, snapshot],
  );
  const allowedSections = pageKind === "document" ? DOCUMENT_SECTIONS : BOARD_SECTIONS;

  useEffect(() => {
    if (!allowedSections.includes(activeSection)) setActiveSection(allowedSections[0]);
  }, [activeSection, allowedSections]);

  useEffect(() => {
    const nextNoteId = visiblePageNotes[0]?.id ?? pageNotes[0]?.id ?? null;
    if (!selectedPageNoteId || !pageNotes.some((n) => n.id === selectedPageNoteId)) {
      setSelectedPageNoteId(nextNoteId);
      return;
    }
    if (normalizedQuery.length > 0 && !visiblePageNotes.some((n) => n.id === selectedPageNoteId)) {
      setSelectedPageNoteId(nextNoteId);
    }
  }, [normalizedQuery.length, pageNotes, selectedPageNoteId, visiblePageNotes]);

  async function hydrateWorkspaceSnapshots(tree: PageTreeNode[]) {
    if (tree.length === 0) {
      setWorkspaceSnapshots([]);
      return [];
    }

    const snapshots = await Promise.all(
      tree.map((node) => api.getProjectSnapshot(node.id)),
    );
    setWorkspaceSnapshots(snapshots);
    return snapshots;
  }

  function upsertWorkspaceSnapshot(nextSnapshot: ProjectSnapshot) {
    setWorkspaceSnapshots((current) => {
      const next = current.filter((item) => item.project.id !== nextSnapshot.project.id);
      return [...next, nextSnapshot];
    });
  }

  async function refreshPageTree(options?: { refreshSnapshots?: boolean }) {
    try {
      const tree = await api.getPageTree();
      setPageTree(tree);
      if (options?.refreshSnapshots) {
        await hydrateWorkspaceSnapshots(tree);
      }
      return tree;
    } catch {
      return [];
    }
  }

  async function refreshWorkspaceShell(path?: string) {
    const workspace = await api.openWorkspace(path);
    const [, nextTemplates, tree, nextBridgeStatus] = await Promise.all([
      api.getWorkspaceMeta(),
      api.listTemplates(),
      api.getPageTree(),
      api.getAgentBridgeStatus(),
    ]);
    const nextSnapshots = await hydrateWorkspaceSnapshots(tree);
    setCurrentWorkspace(workspace);
    setTemplates(nextTemplates);
    setPageTree(tree);
    setBridgeStatus(nextBridgeStatus);
    void api.installMcpIntegration().catch(() => undefined);

    const nextPageId = tree.find((n) => n.id === currentPageId)?.id ?? tree[0]?.id ?? null;
    setCurrentPageId(nextPageId);
    if (!nextPageId) {
      setSnapshot(null);
      setSelectedCardId(null);
      setSelectedPageNoteId(null);
      return;
    }
    const nextSnapshot =
      nextSnapshots.find((item) => item.project.id === nextPageId) ??
      (await api.getProjectSnapshot(nextPageId));
    setSnapshot(nextSnapshot);
    setSelectedCardId(null);
    setSelectedPageNoteId(nextSnapshot.notes.find((n) => n.cardId === null)?.id ?? null);
  }

  async function refreshCurrentPage() {
    if (!currentPageId) return;
    const [nextSnapshot, nextBridgeStatus] = await Promise.all([
      api.getProjectSnapshot(currentPageId),
      api.getAgentBridgeStatus(),
    ]);
    startTransition(() => {
      setSnapshot(nextSnapshot);
      setBridgeStatus(nextBridgeStatus);
      upsertWorkspaceSnapshot(nextSnapshot);
      if (selectedCardId && !nextSnapshot.cards.some((c) => c.id === selectedCardId))
        setSelectedCardId(null);
      if (selectedPageNoteId && !nextSnapshot.notes.some((n) => n.id === selectedPageNoteId))
        setSelectedPageNoteId(nextSnapshot.notes.find((n) => n.cardId === null)?.id ?? null);
    });
    await refreshPageTree();
  }

  async function bootstrap() {
    setLoading(true);
    setError(null);
    setBridgeSyncResult(null);
    try {
      const [settings, workspaces] = await Promise.all([api.getAppSettings(), api.listRecentWorkspaces()]);
      setAppSettings(settings);
      setRecentWorkspaces(workspaces);
      if (workspaces.length > 0) await refreshWorkspaceShell(workspaces[0].path);
    } catch (cause) {
      showToast(errorMessage(cause, "Failed to bootstrap LocalFlow."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void bootstrap(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleCreateWorkspace(input: CreateWorkspaceInput) {
    setSaving(true); setError(null); setBridgeSyncResult(null);
    try {
      const workspace = await api.createWorkspace(input);
      setRecentWorkspaces(await api.listRecentWorkspaces());
      await refreshWorkspaceShell(workspace.path);
    } catch (cause) {
      showToast(errorMessage(cause, "Failed to create workspace."));
    } finally { setSaving(false); }
  }

  async function handleSelectWorkspace(path?: string) {
    setLoading(true); setError(null); setBridgeSyncResult(null);
    try {
      await refreshWorkspaceShell(path);
      setRecentWorkspaces(await api.listRecentWorkspaces());
    } catch (cause) {
      showToast(errorMessage(cause, "Failed to open workspace."));
    } finally { setLoading(false); }
  }

  function handleShowWorkspaceSelector() {
    setCurrentWorkspace(null);
  }

  async function openPage(
    pageId: string,
    options?: {
      cardId?: string | null;
      noteId?: string | null;
      section?: PageSection;
      view?: AppView;
    },
  ) {
    setCurrentPageId(pageId);
    setLoading(true);
    setError(null);

    try {
      const nextSnapshot =
        workspaceSnapshots.find((item) => item.project.id === pageId) ??
        (await api.getProjectSnapshot(pageId));
      const defaultSection = nextSnapshot.project.pageKind === "document" ? "document" : "board";
      setSnapshot(nextSnapshot);
      upsertWorkspaceSnapshot(nextSnapshot);
      setSelectedCardId(options?.cardId ?? null);
      setSelectedPageNoteId(
        options?.noteId ??
          nextSnapshot.notes.find((n) => n.cardId === null)?.id ??
          nextSnapshot.notes[0]?.id ??
          null,
      );
      setActiveSection(options?.section ?? defaultSection);
      if (options?.view) {
        setActiveView(options.view);
      }
    } catch (cause) {
      showToast(errorMessage(cause, "Failed to load page."));
    } finally {
      setLoading(false);
    }
  }

  async function handleCreatePage(input: CreateProjectInput) {
    setSaving(true); setError(null);
    try {
      const project = await api.createProject(input);
      await refreshPageTree({ refreshSnapshots: true });
      await openPage(project.id, { view: "pages" });
    } catch (cause) {
      showToast(errorMessage(cause, "Failed to create page."));
    } finally { setSaving(false); }
  }

  async function handleSelectPage(pageId: string) {
    await openPage(pageId, { view: "pages" });
  }

  async function handleDeletePage(pageId: string) {
    setSaving(true); setError(null);
    try {
      await api.deletePage({ pageId });
      const tree = await refreshPageTree({ refreshSnapshots: true });
      if (currentPageId === pageId) {
        const nextId = tree[0]?.id ?? null;
        if (nextId) {
          await openPage(nextId, { view: "pages" });
        } else {
          setCurrentPageId(null);
          setSnapshot(null);
          setSelectedCardId(null);
          setSelectedPageNoteId(null);
        }
      }
    } catch (cause) {
      showToast(errorMessage(cause, "Failed to delete page."));
    } finally { setSaving(false); }
  }

  async function handleDuplicatePage(pageId: string) {
    setSaving(true); setError(null);
    try {
      const project = await api.duplicatePage({ pageId });
      await refreshPageTree({ refreshSnapshots: true });
      await openPage(project.id, { view: "pages" });
    } catch (cause) {
      showToast(errorMessage(cause, "Failed to duplicate page."));
    } finally { setSaving(false); }
  }

  async function handleChangeTheme(theme: import("@/types").ThemeMode) {
    if (!appSettings) return;
    const next = { ...appSettings, theme };
    setAppSettings(next);
    try { await api.updateAppSettings(next); }
    catch { /* theme applied optimistically */ }
  }

  async function handleToggleCollapse(pageId: string, collapsed: boolean) {
    try {
      await api.togglePageCollapse({ pageId, collapsed });
      setPageTree((prev) => prev.map((n) => (n.id === pageId ? { ...n, isCollapsed: collapsed } : n)));
    } catch { /* non-critical */ }
  }

  async function handleAddColumn(name: string) {
    if (!currentPageId) return;
    setSaving(true);
    try { await callWithRefresh(() => api.addColumn({ projectId: currentPageId, name }), refreshCurrentPage); }
    catch (cause) { showToast(errorMessage(cause, "Failed to add column.")); }
    finally { setSaving(false); }
  }

  async function handleRenameColumn(columnId: string, name: string) {
    if (!currentPageId) return;
    setSaving(true);
    try { await callWithRefresh(() => api.renameColumn({ projectId: currentPageId, columnId, name }), refreshCurrentPage); }
    catch (cause) { showToast(errorMessage(cause, "Failed to rename column.")); }
    finally { setSaving(false); }
  }

  async function handleDeleteColumn(columnId: string) {
    if (!currentPageId) return;
    setSaving(true);
    try { await callWithRefresh(() => api.deleteColumn({ projectId: currentPageId, columnId }), refreshCurrentPage); }
    catch (cause) { showToast(errorMessage(cause, "Failed to delete column.")); }
    finally { setSaving(false); }
  }

  async function handleCreateCard(input: CreateCardInput) {
    setSaving(true); setError(null);
    try {
      const card = await callWithRefresh(() => api.createCard(input), refreshCurrentPage);
      setSelectedCardId(card.id);
    } catch (cause) {
      showToast(errorMessage(cause, "Failed to create task."));
    } finally { setSaving(false); }
  }

  async function handleUpdateCard(input: UpdateCardInput) {
    setSaving(true); setError(null);
    try { await callWithRefresh(() => api.updateCard(input), refreshCurrentPage); }
    catch (cause) { showToast(errorMessage(cause, "Failed to update task.")); }
    finally { setSaving(false); }
  }

  async function handleMoveCard(input: MoveCardInput) {
    setSaving(true); setError(null);
    try { await callWithRefresh(() => api.moveCard(input), refreshCurrentPage); }
    catch (cause) { showToast(errorMessage(cause, "Failed to move task.")); }
    finally { setSaving(false); }
  }

  async function handleDeleteCard() {
    if (!currentPageId || !selectedCardId) return;
    setSaving(true); setError(null);
    try {
      await callWithRefresh(() => api.deleteCard({ projectId: currentPageId, cardId: selectedCardId }), refreshCurrentPage);
      setSelectedCardId(null);
    } catch (cause) {
      showToast(errorMessage(cause, "Failed to delete task."));
    } finally { setSaving(false); }
  }

  // Checklist operations — same pattern as handleUpdateCard / handleCreateCard
  async function handleAddChecklistItem(content: string) {
    if (!currentPageId || !selectedCardId) return;
    setSaving(true); setError(null);
    try { await callWithRefresh(() => api.addChecklistItem({ projectId: currentPageId, cardId: selectedCardId, content }), refreshCurrentPage); }
    catch (cause) { showToast(errorMessage(cause, "Failed to add checklist item.")); }
    finally { setSaving(false); }
  }

  async function handleToggleChecklistItem(itemId: string, isCompleted: boolean) {
    if (!currentPageId || !selectedCardId) return;
    setSaving(true); setError(null);
    try { await callWithRefresh(() => api.toggleChecklistItem({ projectId: currentPageId, cardId: selectedCardId, itemId, isCompleted }), refreshCurrentPage); }
    catch (cause) { showToast(errorMessage(cause, "Failed to update checklist.")); }
    finally { setSaving(false); }
  }

  async function handleDeleteChecklistItem(itemId: string) {
    if (!currentPageId || !selectedCardId) return;
    setSaving(true); setError(null);
    try { await callWithRefresh(() => api.deleteChecklistItem({ projectId: currentPageId, cardId: selectedCardId, itemId }), refreshCurrentPage); }
    catch (cause) { showToast(errorMessage(cause, "Failed to delete checklist item.")); }
    finally { setSaving(false); }
  }

  async function handleCreateNote(input: CreateNoteInput): Promise<Note | null> {
    setSaving(true); setError(null);
    try { return await callWithRefresh(() => api.createNote(input), refreshCurrentPage); }
    catch (cause) { showToast(errorMessage(cause, "Failed to create note.")); return null; }
    finally { setSaving(false); }
  }

  async function handleUpdateNote(input: UpdateNoteInput): Promise<Note | null> {
    setSaving(true); setError(null);
    try { return await callWithRefresh(() => api.updateNote(input), refreshCurrentPage); }
    catch (cause) { showToast(errorMessage(cause, "Failed to update note.")); return null; }
    finally { setSaving(false); }
  }

  async function handleDeleteNote(projectId: string, noteId: string) {
    setSaving(true); setError(null);
    try { await callWithRefresh(() => api.deleteNote({ projectId, noteId }), refreshCurrentPage); }
    catch (cause) { showToast(errorMessage(cause, "Failed to delete note.")); }
    finally { setSaving(false); }
  }

  async function handleCreateAttachment(input: CreateAttachmentInput) {
    setSaving(true); setError(null);
    try { await callWithRefresh(() => api.createAttachment(input), refreshCurrentPage); }
    catch (cause) { showToast(errorMessage(cause, "Failed to attach file.")); }
    finally { setSaving(false); }
  }

  async function handleOpenSearchResult(target: SearchNavigationTarget) {
    await openPage(target.pageId, {
      cardId: target.cardId,
      noteId: target.noteId,
      section: target.section,
      view: "pages",
    });
  }

  if (!currentWorkspace) {
    return (
      <WorkspaceSelector
        error={error}
        isLoading={loading || saving}
        onCreateWorkspace={handleCreateWorkspace}
        onOpenWorkspace={handleSelectWorkspace}
        workspaces={recentWorkspaces}
      />
    );
  }

  const tabs =
    pageKind === "document"
      ? []
      : [
          { id: "board", label: "Board", count: snapshot?.cards.length ?? 0 },
          { id: "docs", label: "Notes", count: pageNotes.length },
          { id: "activity", label: "Activity", count: snapshot?.activity.length ?? 0 },
        ];

  function renderPageContent() {
    if (!snapshot) {
      return (
        <section className="empty-page-state">
          <div className="empty-page-content">
            <h2>No page selected</h2>
            <p>Create a board or document page to get started.</p>
          </div>
        </section>
      );
    }

    if (pageKind === "document") {
      return (
        <DocumentPage
          emptyMessage={normalizedQuery.length > 0 ? "No notes match the current search." : "This page does not have any notes yet."}
          isSaving={saving} notes={visiblePageNotes}
          onCreateNote={async (input) => {
            const note = await handleCreateNote({ ...input, projectId: currentPageId ?? "", cardId: null });
            return note;
          }}
          onUpdateNote={(input) => handleUpdateNote({ ...input, projectId: currentPageId ?? "" })}
          onDeleteNote={(noteId) => handleDeleteNote(currentPageId ?? "", noteId)}
        />
      );
    }

    return (
      <>
        <PageTabs onChange={(tabId) => setActiveSection(tabId as PageSection)} tabs={tabs} value={activeSection} />

        {activeSection === "board" && !selectedCard && (
          <KanbanBoard cards={filteredBoardCards} columns={snapshot.columns} isLoading={loading} onCreateCard={handleCreateCard} onMoveCard={handleMoveCard} onSelectCard={setSelectedCardId} projectId={currentPageId} selectedCardId={selectedCardId} onAddColumn={handleAddColumn} onRenameColumn={handleRenameColumn} onDeleteColumn={handleDeleteColumn} />
        )}

        {activeSection === "board" && selectedCard && (
          <div className="task-page">
            <div className="task-page-content">
              <CardEditor
                attachments={selectedCardAttachments} card={selectedCard} isSaving={saving} notes={visibleSelectedCardNotes}
                onAddAttachment={(input) => handleCreateAttachment({ ...input, projectId: currentPageId ?? "", cardId: selectedCardId })}
                onCreateNote={(input) => { void handleCreateNote({ ...input, projectId: currentPageId ?? "", cardId: selectedCardId }); }}
                onDeleteCard={() => { void handleDeleteCard(); setSelectedCardId(null); }}
                onUpdateCard={(input) => handleUpdateCard({ ...input, projectId: currentPageId ?? "", cardId: selectedCardId ?? "" })}
                onDeleteNote={(noteId) => handleDeleteNote(currentPageId ?? "", noteId)}
                onUpdateNote={(input) => { void handleUpdateNote({ ...input, projectId: currentPageId ?? "" }); }}
                onAddChecklistItem={handleAddChecklistItem}
                onToggleChecklistItem={handleToggleChecklistItem}
                onDeleteChecklistItem={handleDeleteChecklistItem}
              />
            </div>
          </div>
        )}

        {activeSection === "docs" && (
          <BoardNotes
            notes={visiblePageNotes}
            isSaving={saving}
            onCreateNote={async (input) => {
              const note = await handleCreateNote({ ...input, projectId: currentPageId ?? "", cardId: null });
              return note;
            }}
            onUpdateNote={(input) => handleUpdateNote({ ...input, projectId: currentPageId ?? "" })}
            onDeleteNote={(noteId) => handleDeleteNote(currentPageId ?? "", noteId)}
          />
        )}

        {activeSection === "activity" && <ActivityFeed activity={snapshot.activity} executions={snapshot.aiExecutions} cards={snapshot.cards} notes={snapshot.notes} />}

      </>
    );
  }

  function renderContent() {
    switch (activeView) {
      case "home":
        return (
          <Dashboard
            workspaceName={currentWorkspace!.name}
            pageTree={pageTree}
            snapshots={workspaceSnapshots}
            onChangeView={setActiveView}
            onSelectPage={handleSelectPage}
            onNewPage={() => setShowNewPagePicker(true)}
          />
        );
      case "pages":
        return renderPageContent();
      case "links":
        return (
          <GlobalSearch
            snapshots={workspaceSnapshots}
            onOpenResult={handleOpenSearchResult}
          />
        );
      case "settings":
        return (
          <SettingsPage
            appSettings={appSettings}
            isSaving={saving}
            workspaceName={currentWorkspace?.name}
            onChangeTheme={handleChangeTheme}
            onExport={snapshot ? () => exportPageAsMarkdown(snapshot) : undefined}
          />
        );
      case "activity":
        return snapshot ? (
          <ActivityFeed activity={snapshot.activity} executions={snapshot.aiExecutions} cards={snapshot.cards} notes={snapshot.notes} />
        ) : (
          <div className="empty-page-state"><div className="empty-page-content"><h2>No activity</h2><p>Select a page first to see its history.</p></div></div>
        );
      default:
        return renderPageContent();
    }
  }

  return (
    <MainLayout
      flush={activeView === "pages"}
      sidebar={
        <Sidebar
          activeView={activeView}
          onChangeView={setActiveView}
          appSettings={appSettings}
          currentWorkspaceId={currentWorkspace.id}
          workspaces={recentWorkspaces}
          pageTree={pageTree}
          templates={templates}
          currentPageId={currentPageId}
          onSelectPage={handleSelectPage}
          onCreatePage={handleCreatePage}
          onDeletePage={handleDeletePage}
          onDuplicatePage={handleDuplicatePage}
          onToggleCollapse={handleToggleCollapse}
          onChangeTheme={handleChangeTheme}
          onNewWorkspace={handleShowWorkspaceSelector}
          onSelectWorkspace={handleSelectWorkspace}
        />
      }
      header={
        <Header
          activeView={activeView}
          currentProjectName={snapshot?.project.name ?? null}
          isLoading={loading || saving}
          onSearchChange={setSearch}
          onExport={snapshot ? () => exportPageAsMarkdown(snapshot) : undefined}
          pageKind={pageKind}
          search={search}
          workspaceName={currentWorkspace.name}
          selectedCardName={selectedCard?.title ?? null}
          onDeselectCard={() => setSelectedCardId(null)}
        />
      }
    >
      <div className={activeView === "pages" ? "content-with-panel" : "workspace-shell"}>
        {activeView === "pages" && (
          <PageListPanel
            pages={pageTree}
            currentPageId={currentPageId}
            filterKind={pageKind}
            onSelectPage={handleSelectPage}
            onNewPage={(kind) => { setNewPageKind(kind ?? null); setShowNewPagePicker(true); }}
            onNewChildPage={(_parentId, kind) => { setNewPageKind(kind ?? null); setShowNewPagePicker(true); }}
            onDuplicatePage={handleDuplicatePage}
            onDeletePage={handleDeletePage}
          />
        )}
        <div className="workspace-shell">
          <ToastContainer />
          {showNewPagePicker && (
            <TemplatePicker
              templates={templates}
              parentId={null}
              initialTab={newPageKind === "board" ? "boards" : newPageKind === "document" ? "documents" : undefined}
              onClose={() => { setShowNewPagePicker(false); setNewPageKind(null); }}
              onCreate={(input) => { void handleCreatePage(input); setShowNewPagePicker(false); setNewPageKind(null); }}
            />
          )}
          {renderContent()}
        </div>
      </div>
    </MainLayout>
  );
}
