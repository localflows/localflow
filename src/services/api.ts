import {
  mockAppSettings,
  mockProjectSnapshot,
  mockProjects,
  mockTemplates,
  mockWorkspaceMeta,
  mockWorkspaces,
} from "@/constants/mockData";
import type {
  AIExecution,
  AIPreview,
  AgentBridgeStatus,
  AgentBridgeSyncResult,
  AppSettings,
  Attachment,
  Card,
  Column,
  AddChecklistItemInput,
  AddColumnInput,
  ChecklistItem,
  CreateAttachmentInput,
  CreateCardInput,
  CreateNoteInput,
  CreateProjectInput,
  CreateWorkspaceInput,
  DeleteCardInput,
  DeleteChecklistItemInput,
  DeleteColumnInput,
  DeletePageInput,
  DuplicatePageInput,
  MoveCardInput,
  MovePageInput,
  Note,
  McpSetupInfo,
  PageTreeNode,
  Project,
  ProjectSnapshot,
  RenamePageInput,
  Template,
  RenameColumnInput,
  ToggleChecklistItemInput,
  TogglePageCollapseInput,
  UpdateAppSettingsInput,
  UpdateCardInput,
  UpdateNoteInput,
  WorkspaceMeta,
  WorkspaceSummary,
} from "@/types";
import type { BuildAIPreviewInput, ExecuteAIPreviewInput } from "@/types/api";

type CommandArgs = Record<string, unknown> | undefined;
type Handler = (args?: CommandArgs) => unknown;

interface ProjectRecord {
  snapshot: ProjectSnapshot;
}

interface WorkspaceStore {
  meta: WorkspaceMeta;
  templates: Template[];
  projects: ProjectRecord[];
  collapsedPages?: Record<string, boolean>;
}

interface ProfileStore {
  appSettings: AppSettings;
  recentWorkspaces: WorkspaceSummary[];
}

const CURRENT_WORKSPACE_KEY = "localflow.currentWorkspacePath";
const PROFILE_KEY = "localflow.profile";
const WORKSPACE_PREFIX = "localflow.workspace.";
const STORAGE_VERSION_KEY = "localflow.storageVersion";
const STORAGE_VERSION = 2; // bump to clear stale data after layout change

// Clear stale localStorage if storage version changed
if (typeof window !== "undefined") {
  const stored = window.localStorage.getItem(STORAGE_VERSION_KEY);
  if (stored !== String(STORAGE_VERSION)) {
    const keys = Object.keys(window.localStorage).filter((k) => k.startsWith("localflow."));
    for (const key of keys) window.localStorage.removeItem(key);
    window.localStorage.setItem(STORAGE_VERSION_KEY, String(STORAGE_VERSION));
  }
}

function now() {
  return new Date().toISOString();
}

function makeId(prefix: string) {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function normalizeTemplate(template: Template): Template {
  return {
    ...template,
    pageKind:
      template.pageKind ??
      (template.config.columns.length === 0 ? "document" : "board"),
  };
}

function normalizeTemplates(templates: Template[]): Template[] {
  return templates.map(normalizeTemplate);
}

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") {
    return clone(fallback);
  }

  const raw = window.localStorage.getItem(key);

  if (!raw) {
    return clone(fallback);
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    return clone(fallback);
  }
}

function writeStorage<T>(key: string, value: T) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(key, JSON.stringify(value));
}

function seedWorkspaceStore(name = mockWorkspaceMeta.name): WorkspaceStore {
  return {
    meta: {
      ...clone(mockWorkspaceMeta),
      id: makeId("workspace"),
      name,
      createdAt: now(),
      updatedAt: now(),
    },
    templates: normalizeTemplates(clone(mockTemplates)),
    projects: [
      {
        snapshot: {
          ...clone(mockProjectSnapshot),
          template: mockProjectSnapshot.template
            ? normalizeTemplate(clone(mockProjectSnapshot.template))
            : null,
          project: {
            ...clone(mockProjects[0]),
            id: makeId("project"),
            name: `${name} MVP`,
            parentId: null,
            position: 0,
            pageKind: "board",
            icon: null,
            createdAt: now(),
            updatedAt: now(),
          },
          board: {
            ...clone(mockProjectSnapshot.board),
            id: makeId("board"),
            projectId: "",
            createdAt: now(),
            updatedAt: now(),
          },
          columns: clone(mockProjectSnapshot.columns).map((column) => ({
            ...column,
            id: makeId("column"),
            projectId: "",
            boardId: "",
            createdAt: now(),
            updatedAt: now(),
          })),
          cards: [],
          notes: [],
          attachments: [],
          aiExecutions: [],
          activity: [],
          stats: { cards: 0, completed: 0, inProgress: 0, overdue: 0 },
        },
      },
    ],
    collapsedPages: {},
  };
}

function normalizeProject(project: Project): Project {
  return {
    ...project,
    parentId: project.parentId ?? null,
    position: project.position ?? 0,
    pageKind: project.pageKind ?? "board",
    icon: project.icon ?? null,
  };
}

function normalizeProjectRecord(record: ProjectRecord): ProjectRecord {
  const projectId = record.snapshot.project.id;
  const boardId = record.snapshot.board.id;
  const template = record.snapshot.template ? normalizeTemplate(record.snapshot.template) : null;
  const columns = record.snapshot.columns.map((column, index) => ({
    ...column,
    boardId,
    projectId,
    position: index,
  }));

  const columnMap = new Map(columns.map((column) => [column.name, column.id]));
  const snapshot: ProjectSnapshot = {
    ...record.snapshot,
    template,
    project: normalizeProject({
      ...record.snapshot.project,
      id: projectId,
    }),
    board: {
      ...record.snapshot.board,
      projectId,
    },
    columns,
    cards: record.snapshot.cards.map((card, index) => ({
      ...card,
      id: card.id || makeId("card"),
      projectId,
      columnId: card.columnId || columnMap.get("Backlog") || columns[0]?.id || "",
      position: index,
      labels: card.labels ?? [],
      checklistItems: card.checklistItems ?? [],
    })),
    notes: record.snapshot.notes.map((note, index) => ({
      ...note,
      id: note.id || makeId("note"),
      projectId,
      position: index,
    })),
    attachments: record.snapshot.attachments ?? [],
    aiExecutions: record.snapshot.aiExecutions ?? [],
    activity: record.snapshot.activity ?? [],
    stats: record.snapshot.stats,
  };

  snapshot.board.id = boardId;
  snapshot.columns = columns.map((column) => ({ ...column, boardId }));
  return { snapshot: recomputeSnapshot(snapshot) };
}

function normalizeProjectSnapshot(snapshot: ProjectSnapshot): ProjectSnapshot {
  return normalizeProjectRecord({ snapshot }).snapshot;
}

function loadProfile(): ProfileStore {
  const seeded = {
    appSettings: clone(mockAppSettings),
    recentWorkspaces: clone(mockWorkspaces),
  };

  return readStorage(PROFILE_KEY, seeded);
}

function saveProfile(profile: ProfileStore) {
  writeStorage(PROFILE_KEY, profile);
}

function workspaceKey(path: string) {
  return `${WORKSPACE_PREFIX}${path}`;
}

function asCommandArgs<T extends object>(input: T): Record<string, unknown> {
  return input as unknown as Record<string, unknown>;
}

function loadWorkspaceStore(path: string): WorkspaceStore {
  const seeded = seedWorkspaceStore(path.split("/").pop() || "LocalFlow");
  const store = readStorage(workspaceKey(path), seeded);

  return {
    ...store,
    templates: normalizeTemplates(store.templates),
    projects: store.projects.map(normalizeProjectRecord),
    collapsedPages: store.collapsedPages ?? {},
  };
}

function saveWorkspaceStore(path: string, workspace: WorkspaceStore) {
  writeStorage(workspaceKey(path), workspace);
}

function getCurrentWorkspacePath() {
  if (typeof window === "undefined") {
    return mockWorkspaces[0].path;
  }

  return window.localStorage.getItem(CURRENT_WORKSPACE_KEY) ?? mockWorkspaces[0].path;
}

function setCurrentWorkspacePath(path: string) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(CURRENT_WORKSPACE_KEY, path);
}

function recomputeSnapshot(snapshot: ProjectSnapshot): ProjectSnapshot {
  const cards = snapshot.cards
    .slice()
    .sort((left, right) => left.position - right.position)
    .map((card) => ({
      ...card,
      checklistItems: card.checklistItems
        .slice()
        .sort((left, right) => left.position - right.position),
    }));
  const completed = cards.filter((card) => {
    const column = snapshot.columns.find((item) => item.id === card.columnId);
    return column?.name === "Done";
  }).length;
  const inProgress = cards.filter((card) => {
    const column = snapshot.columns.find((item) => item.id === card.columnId);
    return column?.name === "In Progress";
  }).length;
  const overdue = cards.filter((card) => card.priority === "critical").length;

  return {
    ...snapshot,
    cards,
    stats: {
      cards: cards.length,
      completed,
      inProgress,
      overdue,
    },
  };
}

function fallbackBridgeStatus(path: string): AgentBridgeStatus {
  return {
    workspacePath: path,
    bridgeDir: `${path}/.localflow/agent-bridge`,
    inboxDir: `${path}/.localflow/agent-bridge/inbox`,
    archiveDir: `${path}/.localflow/agent-bridge/archive`,
    contextFile: `${path}/.localflow/agent-bridge/context.json`,
    docsDir: `${path}/docs`,
    pendingFiles: [],
  };
}

function fallbackMcpSetupInfo(path: string): McpSetupInfo {
  const command = "localflow-mcp";
  const args: string[] = [];

  return {
    workspacePath: path,
    usesRecentWorkspace: true,
    command,
    args,
    commandSource: "path",
    commandExists: false,
    codexConfigPath: "~/.codex/config.toml",
    claudeConfigPath: "~/.claude.json",
    claudePermissionsPath: "~/.claude/settings.json",
    codexToml: `[mcp_servers.localflow]\ncommand = "${command}"\nargs = []\n`,
    claudeJson: JSON.stringify(
      {
        mcpServers: {
          localflow: {
            command,
            args,
            env: {},
            type: "stdio",
          },
        },
      },
      null,
      2,
    ),
    notes: [
      "Fallback mode cannot resolve the packaged MCP binary path, so the snippet assumes `localflow-mcp` is already on your PATH.",
      "LocalFlow launches MCP without a workspace argument and uses the most recently opened workspace as the default context.",
      "Restart Codex or Claude Code after updating the MCP config.",
    ],
  };
}

function withWorkspace<T>(fn: (path: string, profile: ProfileStore, store: WorkspaceStore) => T): T {
  const path = getCurrentWorkspacePath();
  const profile = loadProfile();
  const store = loadWorkspaceStore(path);
  const result = fn(path, profile, store);

  saveProfile(profile);
  saveWorkspaceStore(path, store);
  return result;
}

function requireProject(store: WorkspaceStore, projectId: string) {
  // Try exact match first
  let record = store.projects.find((item) => item.snapshot.project.id === projectId);

  // Fallback: search for a project that contains a card with this ID as projectId
  if (!record) {
    record = store.projects.find((item) =>
      item.snapshot.cards.some((card) => card.projectId === projectId),
    );
  }

  if (!record) {
    throw new Error(`Project not found: ${projectId}`);
  }

  return record;
}

/** Find a card by ID across all projects — ignores projectId entirely */
function findCard(store: WorkspaceStore, cardId: string) {
  for (const record of store.projects) {
    const card = record.snapshot.cards.find((c) => c.id === cardId);
    if (card) return { record, card };
  }
  throw new Error(`Card not found in any project: ${cardId}`);
}


function appendActivity(snapshot: ProjectSnapshot, action: string, entityType: string, entityId: string) {
  snapshot.activity.unshift({
    id: makeId("activity"),
    projectId: snapshot.project.id,
    cardId: entityType === "card" ? entityId : null,
    entityType: entityType as "project" | "board" | "column" | "card" | "note" | "attachment" | "ai_execution",
    entityId,
    action,
    details: null,
    createdAt: now(),
  });
}

function buildPreviewFromSettings(
  settings: AppSettings,
  input: BuildAIPreviewInput,
): AIPreview {
  const provider = settings.aiProviders.find((item) => item.provider === input.provider);
  const commandPath = provider?.commandPath || input.provider;
  const basePrompt =
    input.prompt ??
    `Create a ${input.actionType.replace(/_/g, " ")} response for project ${input.projectId}.`;
  const contextRefs = clone(input.contextRefs).filter(Boolean);
  const prompt =
    contextRefs.length === 0
      ? basePrompt
      : `${basePrompt}\n\nContext references:\n${contextRefs.map((item) => `- ${item}`).join("\n")}`;

  return {
    id: makeId("preview"),
    provider: input.provider,
    actionType: input.actionType,
    prompt,
    contextRefs,
    command:
      input.provider === "claude_code"
        ? [commandPath, "-p", "--output-format", "json", "--permission-mode", "plan", prompt]
        : [commandPath, "exec", "--json", "--skip-git-repo-check", "--sandbox", "read-only", prompt],
    dryRun: true,
  };
}

const fallbackHandlers: Record<string, Handler> = {
  list_recent_workspaces: () => loadProfile().recentWorkspaces,
  create_workspace: (args) => {
    const input = args as unknown as CreateWorkspaceInput;
    const profile = loadProfile();
    const workspace = {
      id: makeId("workspace"),
      name: input.name,
      path: input.path,
      lastOpenedAt: now(),
    };
    const store = seedWorkspaceStore(input.name);
    store.meta.id = workspace.id;
    store.meta.name = input.name;
    saveWorkspaceStore(input.path, store);
    profile.recentWorkspaces = [
      workspace,
      ...profile.recentWorkspaces.filter((item) => item.path !== workspace.path),
    ];
    saveProfile(profile);
    setCurrentWorkspacePath(workspace.path);
    return workspace;
  },
  open_workspace: (args) => {
    const requestedPath = typeof args?.path === "string" ? args.path : getCurrentWorkspacePath();
    const profile = loadProfile();
    const existing =
      profile.recentWorkspaces.find((workspace) => workspace.path === requestedPath) ??
      profile.recentWorkspaces[0];
    const workspace = {
      ...existing,
      lastOpenedAt: now(),
    };
    profile.recentWorkspaces = [
      workspace,
      ...profile.recentWorkspaces.filter((item) => item.path !== workspace.path),
    ];
    saveProfile(profile);
    setCurrentWorkspacePath(workspace.path);
    loadWorkspaceStore(workspace.path);
    return workspace;
  },
  get_workspace_meta: () => loadWorkspaceStore(getCurrentWorkspacePath()).meta,
  list_templates: () => normalizeTemplates(loadWorkspaceStore(getCurrentWorkspacePath()).templates),
  create_project: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as CreateProjectInput;
      const template = normalizeTemplate(
        store.templates.find((item) => item.id === input.templateId) ?? store.templates[0],
      );
      const isDocument = template?.pageKind === "document";
      const siblingCount = store.projects.filter(
        (r) => r.snapshot.project.parentId === (input.parentId ?? null),
      ).length;
      const project: Project = {
        id: makeId("project"),
        name: input.name,
        description: input.description,
        templateId: template?.id ?? null,
        parentId: input.parentId ?? null,
        position: siblingCount,
        pageKind: template?.pageKind ?? "board",
        icon: null,
        createdAt: now(),
        updatedAt: now(),
      };
      const boardId = makeId("board");
      const columns: Column[] = isDocument
        ? []
        : (template?.config.columns ?? ["Backlog", "Todo", "In Progress", "Review", "Done"]).map(
            (name, index) => ({
              id: makeId("column"),
              boardId,
              projectId: project.id,
              name,
              position: index,
              isArchived: false,
              createdAt: now(),
              updatedAt: now(),
            }),
          );
      const cards: Card[] = (isDocument ? [] : template?.config.starterTasks ?? []).map((task, index) => ({
        id: makeId("card"),
        projectId: project.id,
        columnId: columns[0]?.id ?? "",
        title: task.title,
        description: task.description ?? "",
        priority: task.priority ?? "medium",
        dueDate: null,
        position: index,
        isArchived: false,
        labels: [],
        checklistItems: (task.checklist ?? []).map((content, checklistIndex) => ({
          id: makeId("check"),
          cardId: "",
          content,
          isCompleted: false,
          position: checklistIndex,
          createdAt: now(),
          updatedAt: now(),
        })),
        createdAt: now(),
        updatedAt: now(),
      }));
      cards.forEach((card) => {
        card.checklistItems = card.checklistItems.map((item) => ({ ...item, cardId: card.id }));
      });
      const notes: Note[] = isDocument
        ? [
            {
              id: makeId("note"),
              projectId: project.id,
              cardId: null,
              title: template?.name ?? "Document",
              content: [
                `# ${project.name}`,
                "",
                ...(template?.config.documentSections ?? ["Overview"]).map(
                  (section) => `## ${section}\n`,
                ),
              ].join("\n"),
              position: 0,
              createdAt: now(),
              updatedAt: now(),
            },
          ]
        : (template?.config.documentSections ?? []).map((section, index) => ({
            id: makeId("note"),
            projectId: project.id,
            cardId: null,
            title: section,
            content: `# ${section}\n`,
            position: index,
            createdAt: now(),
            updatedAt: now(),
          }));
      const snapshot = recomputeSnapshot({
        project,
        template: template ?? null,
        board: {
          id: boardId,
          projectId: project.id,
          name: "Main Board",
          createdAt: now(),
          updatedAt: now(),
        },
        columns,
        cards,
        notes,
        attachments: [],
        aiExecutions: [],
        activity: [],
        stats: {
          cards: cards.length,
          completed: 0,
          inProgress: 0,
          overdue: 0,
        },
      });
      appendActivity(snapshot, "created", "project", project.id);
      store.projects.unshift({ snapshot });
      return project;
    }),
  list_projects: () =>
    loadWorkspaceStore(getCurrentWorkspacePath()).projects.map((item) => item.snapshot.project),
  get_project_snapshot: (args) => {
    const projectId = args?.projectId as string;
    const store = loadWorkspaceStore(getCurrentWorkspacePath());
    return clone(requireProject(store, projectId).snapshot);
  },
  get_page_tree: () => {
    const store = loadWorkspaceStore(getCurrentWorkspacePath());
    const parentIds = new Set(
      store.projects
        .map((r) => r.snapshot.project.parentId)
        .filter(Boolean),
    );
    return store.projects
      .map((r) => {
        const p = r.snapshot.project;
        return {
          id: p.id,
          name: p.name,
          pageKind: p.pageKind ?? "board",
          icon: p.icon ?? null,
          parentId: p.parentId ?? null,
          position: p.position ?? 0,
          hasChildren: parentIds.has(p.id),
          isCollapsed: store.collapsedPages?.[p.id] ?? false,
          templateName: r.snapshot.template?.name ?? null,
          updatedAt: p.updatedAt,
        } satisfies PageTreeNode;
      })
      .sort((a, b) => (a.parentId ?? "").localeCompare(b.parentId ?? "") || a.position - b.position);
  },
  rename_page: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as RenamePageInput;
      const record = requireProject(store, input.pageId);
      record.snapshot.project.name = input.name;
      record.snapshot.project.updatedAt = now();
      return clone(record.snapshot.project);
    }),
  move_page: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as MovePageInput;
      const record = requireProject(store, input.pageId);
      record.snapshot.project.parentId = input.parentId;
      if (input.position !== undefined) {
        record.snapshot.project.position = input.position;
      }
      record.snapshot.project.updatedAt = now();
      return clone(record.snapshot.project);
    }),
  delete_page: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as DeletePageInput;
      const toRemove = new Set<string>();
      const queue = [input.pageId];
      while (queue.length > 0) {
        const id = queue.pop()!;
        toRemove.add(id);
        for (const r of store.projects) {
          if (r.snapshot.project.parentId === id) {
            queue.push(r.snapshot.project.id);
          }
        }
      }
      store.projects = store.projects.filter((r) => !toRemove.has(r.snapshot.project.id));
      return true;
    }),
  duplicate_page: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as DuplicatePageInput;
      const source = clone(requireProject(store, input.pageId).snapshot);
      const newId = makeId("project");
      source.project.id = newId;
      source.project.name = `${source.project.name} (copy)`;
      source.project.createdAt = now();
      source.project.updatedAt = now();
      source.board.id = makeId("board");
      source.board.projectId = newId;
      source.columns = source.columns.map((c) => ({ ...c, id: makeId("column"), boardId: source.board.id, projectId: newId }));
      source.cards = source.cards.map((c) => ({ ...c, id: makeId("card"), projectId: newId }));
      source.notes = source.notes.map((n) => ({ ...n, id: makeId("note"), projectId: newId }));
      source.activity = [];
      source.aiExecutions = [];
      source.attachments = [];
      store.projects.push({ snapshot: source });
      return source.project;
    }),
  toggle_page_collapse: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as TogglePageCollapseInput;
      if (!store.collapsedPages) store.collapsedPages = {};
      if (input.collapsed) {
        store.collapsedPages[input.pageId] = true;
      } else {
        delete store.collapsedPages[input.pageId];
      }
      return true;
    }),
  add_column: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as { projectId: string; name: string };
      const record = store.projects[0] ?? requireProject(store, input.projectId);
      const column: Column = {
        id: makeId("column"),
        boardId: record.snapshot.board.id,
        projectId: input.projectId,
        name: input.name,
        position: record.snapshot.columns.length,
        isArchived: false,
        createdAt: now(),
        updatedAt: now(),
      };
      record.snapshot.columns.push(column);
      record.snapshot = recomputeSnapshot(record.snapshot);
      return clone(column);
    }),
  rename_column: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as { projectId: string; columnId: string; name: string };
      // Find project containing this column
      const record = store.projects.find((p) => p.snapshot.columns.some((c) => c.id === input.columnId)) ?? requireProject(store, input.projectId);
      const col = record.snapshot.columns.find((c) => c.id === input.columnId);
      if (!col) throw new Error(`Column not found: ${input.columnId}`);
      col.name = input.name;
      col.updatedAt = now();
      return clone(col);
    }),
  delete_column: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as { projectId: string; columnId: string };
      const record = store.projects.find((p) => p.snapshot.columns.some((c) => c.id === input.columnId)) ?? requireProject(store, input.projectId);
      // Move cards from deleted column to the first remaining column
      const remaining = record.snapshot.columns.filter((c) => c.id !== input.columnId);
      if (remaining.length === 0) throw new Error("Cannot delete the last column");
      const targetCol = remaining[0];
      for (const card of record.snapshot.cards) {
        if (card.columnId === input.columnId) card.columnId = targetCol.id;
      }
      record.snapshot.columns = remaining;
      record.snapshot = recomputeSnapshot(record.snapshot);
      return true;
    }),
  create_card: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as CreateCardInput;
      const record = requireProject(store, input.projectId);
      const position =
        record.snapshot.cards.filter((card) => card.columnId === input.columnId).length;
      const card: Card = {
        id: makeId("card"),
        projectId: input.projectId,
        columnId: input.columnId,
        title: input.title,
        description: input.description,
        priority: input.priority,
        dueDate: input.dueDate,
        position,
        isArchived: false,
        labels: [],
        checklistItems: [],
        createdAt: now(),
        updatedAt: now(),
      };
      record.snapshot.cards.push(card);
      appendActivity(record.snapshot, "created", "card", card.id);
      record.snapshot = recomputeSnapshot(record.snapshot);
      return card;
    }),
  update_card: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as UpdateCardInput;
      const record = requireProject(store, input.projectId);
      const card = record.snapshot.cards.find((item) => item.id === input.cardId);

      if (!card) {
        throw new Error(`Card not found: ${input.cardId}`);
      }

      if (typeof input.title === "string") card.title = input.title;
      if (typeof input.description === "string") card.description = input.description;
      if (typeof input.priority === "string") card.priority = input.priority;
      if ("dueDate" in input) card.dueDate = input.dueDate ?? null;
      card.updatedAt = now();
      appendActivity(record.snapshot, "updated", "card", card.id);
      record.snapshot = recomputeSnapshot(record.snapshot);
      return clone(card);
    }),
  move_card: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as MoveCardInput;
      const record = requireProject(store, input.projectId);
      const card = record.snapshot.cards.find((item) => item.id === input.cardId);

      if (!card) {
        throw new Error(`Card not found: ${input.cardId}`);
      }

      card.columnId = input.columnId;
      card.position = record.snapshot.cards.filter((item) => item.columnId === input.columnId && item.id !== card.id).length;
      card.updatedAt = now();
      appendActivity(record.snapshot, "moved", "card", card.id);
      record.snapshot = recomputeSnapshot(record.snapshot);
      return clone(card);
    }),
  delete_card: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as DeleteCardInput;
      const record = requireProject(store, input.projectId);
      record.snapshot.cards = record.snapshot.cards.filter((card) => card.id !== input.cardId);
      record.snapshot.notes = record.snapshot.notes.filter((note) => note.cardId !== input.cardId);
      record.snapshot.attachments = record.snapshot.attachments.filter(
        (attachment) => attachment.cardId !== input.cardId,
      );
      appendActivity(record.snapshot, "deleted", "card", input.cardId);
      record.snapshot = recomputeSnapshot(record.snapshot);
      return true;
    }),
  add_checklist_item: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as { projectId: string; cardId: string; content: string };
      const { record, card } = findCard(store, input.cardId);
      const item = {
        id: makeId("check"),
        cardId: card.id,
        content: input.content,
        isCompleted: false,
        position: card.checklistItems.length,
        createdAt: now(),
        updatedAt: now(),
      };
      card.checklistItems.push(item);
      card.updatedAt = now();
      record.snapshot = recomputeSnapshot(record.snapshot);
      return clone(item);
    }),
  toggle_checklist_item: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as { projectId: string; cardId: string; itemId: string; isCompleted: boolean };
      const { record, card } = findCard(store, input.cardId);
      const item = card.checklistItems.find((i) => i.id === input.itemId);
      if (!item) throw new Error(`Checklist item not found: ${input.itemId}`);
      item.isCompleted = input.isCompleted;
      item.updatedAt = now();
      card.updatedAt = now();
      record.snapshot = recomputeSnapshot(record.snapshot);
      return clone(item);
    }),
  delete_checklist_item: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as { projectId: string; cardId: string; itemId: string };
      const { record, card } = findCard(store, input.cardId);
      card.checklistItems = card.checklistItems.filter((i) => i.id !== input.itemId);
      card.updatedAt = now();
      record.snapshot = recomputeSnapshot(record.snapshot);
      return true;
    }),
  create_note: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as CreateNoteInput;
      const record = requireProject(store, input.projectId);
      const note: Note = {
        id: makeId("note"),
        projectId: input.projectId,
        cardId: input.cardId,
        title: input.title,
        content: input.content,
        position: record.snapshot.notes.length,
        createdAt: now(),
        updatedAt: now(),
      };
      record.snapshot.notes.unshift(note);
      appendActivity(record.snapshot, "created", "note", note.id);
      return note;
    }),
  update_note: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as UpdateNoteInput;
      const record = requireProject(store, input.projectId);
      const note = record.snapshot.notes.find((item) => item.id === input.noteId);

      if (!note) {
        throw new Error(`Note not found: ${input.noteId}`);
      }

      if (typeof input.title === "string") note.title = input.title;
      if (typeof input.content === "string") note.content = input.content;
      note.updatedAt = now();
      appendActivity(record.snapshot, "updated", "note", note.id);
      return clone(note);
    }),
  delete_note: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as import("@/types").DeleteNoteInput;
      const record = requireProject(store, input.projectId);
      record.snapshot.notes = record.snapshot.notes.filter((n) => n.id !== input.noteId);
      appendActivity(record.snapshot, "deleted", "note", input.noteId);
      return true;
    }),
  create_attachment: (args) =>
    withWorkspace((_path, _profile, store) => {
      const input = args as unknown as CreateAttachmentInput;
      const record = requireProject(store, input.projectId);
      const attachment: Attachment = {
        id: makeId("attachment"),
        projectId: input.projectId,
        cardId: input.cardId,
        filename: input.filename,
        filePath: input.filePath,
        fileSize: input.fileSize,
        mimeType: input.mimeType,
        createdAt: now(),
      };
      record.snapshot.attachments.unshift(attachment);
      appendActivity(record.snapshot, "created", "attachment", attachment.id);
      return attachment;
    }),
  get_app_settings: () => loadProfile().appSettings,
  update_app_settings: (args) => {
    const profile = loadProfile();
    profile.appSettings = clone(args as unknown as UpdateAppSettingsInput);
    saveProfile(profile);
    return profile.appSettings;
  },
  build_ai_preview: (args) => {
    const settings = loadProfile().appSettings;
    return buildPreviewFromSettings(settings, args as unknown as BuildAIPreviewInput);
  },
  execute_ai_action: (args) =>
    withWorkspace((_path, profile, store) => {
      const input = args as unknown as ExecuteAIPreviewInput;
      const preview = buildPreviewFromSettings(profile.appSettings, input);
      const record = requireProject(store, input.projectId);
      const execution: AIExecution = {
        id: makeId("ai"),
        projectId: input.projectId,
        cardId: input.cardId ?? null,
        provider: input.provider,
        actionType: input.actionType,
        inputPrompt: preview.prompt,
        contextRefs: preview.contextRefs,
        resolvedCommand: preview.command,
        dryRun: false,
        approvalMode: profile.appSettings.trustedMode ? "trusted_mode" : "user_prompt",
        approvedByUser: input.approvedByUser,
        output: `Fallback execution recorded for ${record.snapshot.project.name}. Run the Tauri desktop app to execute the real local CLI command.`,
        exitStatus: 0,
        errorMessage: null,
        executionTimeMs: 12,
        executedAt: now(),
        createdAt: now(),
      };
      record.snapshot.aiExecutions.unshift(execution);
      appendActivity(record.snapshot, "created", "ai_execution", execution.id);
      return execution;
    }),
  get_agent_bridge_status: () => fallbackBridgeStatus(getCurrentWorkspacePath()),
  get_mcp_setup_info: () => fallbackMcpSetupInfo(getCurrentWorkspacePath()),
  install_mcp_integration: () => fallbackMcpSetupInfo(getCurrentWorkspacePath()),
  sync_agent_bridge: () => ({
    status: fallbackBridgeStatus(getCurrentWorkspacePath()),
    appliedOperations: 0,
    updatedDocs: 0,
    archivedFiles: [],
  } satisfies AgentBridgeSyncResult),
};

let _tauriAvailable: boolean | null = null;

async function isTauriAvailable(): Promise<boolean> {
  if (_tauriAvailable !== null) return _tauriAvailable;
  try {
    const core = await import("@tauri-apps/api/core");
    // Check if we're actually in a Tauri context
    _tauriAvailable = typeof core.invoke === "function" && typeof (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ !== "undefined";
  } catch {
    _tauriAvailable = false;
  }
  return _tauriAvailable;
}

async function invokeOrFallback<T>(command: string, args?: CommandArgs): Promise<T> {
  const start = performance.now();
  let result: "success" | "error" = "success";

  try {
    if (await isTauriAvailable()) {
      try {
        const core = await import("@tauri-apps/api/core");
        return await core.invoke<T>(command, args);
      } catch (tauriErr) {
        // If the Tauri command doesn't exist, fall through to local handler
        const msg = tauriErr instanceof Error ? tauriErr.message : String(tauriErr);
        if (msg.includes("not found") || msg.includes("unknown command")) {
          const handler = fallbackHandlers[command];
          if (handler) return handler(args) as T;
        }
        throw tauriErr;
      }
    }

    const handler = fallbackHandlers[command];
    if (!handler) {
      throw new Error(`No fallback handler registered for command: ${command}`);
    }
    return handler(args) as T;
  } catch (err) {
    result = "error";
    throw err;
  } finally {
    // Log to MCP activity (lazy import to avoid circular deps)
    const duration = Math.round(performance.now() - start);
    import("./mcpActivityLog").then(({ logMcpCall }) => {
      logMcpCall(command, args ?? {}, result, duration);
    }).catch(() => {});
  }
}

export const api = {
  listRecentWorkspaces() {
    return invokeOrFallback<WorkspaceSummary[]>("list_recent_workspaces");
  },
  createWorkspace(input: CreateWorkspaceInput) {
    return invokeOrFallback<WorkspaceSummary>("create_workspace", asCommandArgs(input));
  },
  openWorkspace(path?: string) {
    return invokeOrFallback<WorkspaceSummary>("open_workspace", { path });
  },
  getWorkspaceMeta() {
    return invokeOrFallback<WorkspaceMeta>("get_workspace_meta");
  },
  listTemplates() {
    return invokeOrFallback<Template[]>("list_templates").then(normalizeTemplates);
  },
  createProject(input: CreateProjectInput) {
    return invokeOrFallback<Project>("create_project", asCommandArgs(input));
  },
  listProjects() {
    return invokeOrFallback<Project[]>("list_projects");
  },
  getProjectSnapshot(projectId: string) {
    return invokeOrFallback<ProjectSnapshot>("get_project_snapshot", { projectId }).then(
      normalizeProjectSnapshot,
    );
  },
  getPageTree() {
    return invokeOrFallback<PageTreeNode[]>("get_page_tree");
  },
  renamePage(input: RenamePageInput) {
    return invokeOrFallback<Project>("rename_page", asCommandArgs(input));
  },
  movePage(input: MovePageInput) {
    return invokeOrFallback<Project>("move_page", asCommandArgs(input));
  },
  deletePage(input: DeletePageInput) {
    return invokeOrFallback<boolean>("delete_page", asCommandArgs(input));
  },
  duplicatePage(input: DuplicatePageInput) {
    return invokeOrFallback<Project>("duplicate_page", asCommandArgs(input));
  },
  togglePageCollapse(input: TogglePageCollapseInput) {
    return invokeOrFallback<boolean>("toggle_page_collapse", asCommandArgs(input));
  },
  createCard(input: CreateCardInput) {
    return invokeOrFallback<Card>("create_card", asCommandArgs(input));
  },
  updateCard(input: UpdateCardInput) {
    return invokeOrFallback<Card>("update_card", asCommandArgs(input));
  },
  moveCard(input: MoveCardInput) {
    return invokeOrFallback<Card>("move_card", asCommandArgs(input));
  },
  addColumn(input: AddColumnInput) {
    return invokeOrFallback<Column>("add_column", asCommandArgs(input));
  },
  renameColumn(input: RenameColumnInput) {
    return invokeOrFallback<Column>("rename_column", asCommandArgs(input));
  },
  deleteColumn(input: DeleteColumnInput) {
    return invokeOrFallback<boolean>("delete_column", asCommandArgs(input));
  },
  deleteCard(input: DeleteCardInput) {
    return invokeOrFallback<boolean>("delete_card", asCommandArgs(input));
  },
  addChecklistItem(input: AddChecklistItemInput) {
    return invokeOrFallback<ChecklistItem>("add_checklist_item", asCommandArgs(input));
  },
  toggleChecklistItem(input: ToggleChecklistItemInput) {
    return invokeOrFallback<ChecklistItem>("toggle_checklist_item", asCommandArgs(input));
  },
  deleteChecklistItem(input: DeleteChecklistItemInput) {
    return invokeOrFallback<boolean>("delete_checklist_item", asCommandArgs(input));
  },
  createNote(input: CreateNoteInput) {
    return invokeOrFallback<Note>("create_note", asCommandArgs(input));
  },
  updateNote(input: UpdateNoteInput) {
    return invokeOrFallback<Note>("update_note", asCommandArgs(input));
  },
  deleteNote(input: import("@/types").DeleteNoteInput) {
    return invokeOrFallback<boolean>("delete_note", asCommandArgs(input));
  },
  createAttachment(input: CreateAttachmentInput) {
    return invokeOrFallback<Attachment>("create_attachment", asCommandArgs(input));
  },
  getAppSettings() {
    return invokeOrFallback<AppSettings>("get_app_settings");
  },
  updateAppSettings(input: UpdateAppSettingsInput) {
    return invokeOrFallback<AppSettings>("update_app_settings", asCommandArgs(input));
  },
  buildAIPreview(input: BuildAIPreviewInput) {
    return invokeOrFallback<AIPreview>("build_ai_preview", asCommandArgs(input));
  },
  executeAIAction(input: ExecuteAIPreviewInput) {
    return invokeOrFallback<AIExecution>("execute_ai_action", asCommandArgs(input));
  },
  getAgentBridgeStatus() {
    return invokeOrFallback<AgentBridgeStatus>("get_agent_bridge_status");
  },
  getMcpSetupInfo() {
    return invokeOrFallback<McpSetupInfo>("get_mcp_setup_info");
  },
  installMcpIntegration() {
    return invokeOrFallback<McpSetupInfo>("install_mcp_integration");
  },
  syncAgentBridge() {
    return invokeOrFallback<AgentBridgeSyncResult>("sync_agent_bridge");
  },
  async getWorkspaceActivity(): Promise<import("@/types").ActivityEvent[]> {
    const store = loadWorkspaceStore(getCurrentWorkspacePath());
    const all: import("@/types").ActivityEvent[] = [];
    for (const record of store.projects) {
      all.push(...record.snapshot.activity);
    }
    return all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
  async searchWorkspace(query: string): Promise<import("@/types").PageTreeNode[]> {
    const tree = await this.getPageTree();
    const q = query.trim().toLowerCase();
    if (!q) return tree;
    return tree.filter((node) => node.name.toLowerCase().includes(q));
  },
};
