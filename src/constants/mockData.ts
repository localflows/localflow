import type {
  AIExecution,
  AIPreview,
  AppSettings,
  Board,
  Card,
  Column,
  Note,
  Project,
  ProjectSnapshot,
  Template,
  WorkspaceMeta,
  WorkspaceSummary,
} from "@/types";
import type { BuildAIPreviewInput } from "@/types/api";

const stamp = {
  morning: "2026-03-16T08:00:00.000Z",
  midday: "2026-03-16T11:30:00.000Z",
  evening: "2026-03-16T16:15:00.000Z",
};

export const LOCALFLOW_HOME = "~/.localflow";
export const LOCALFLOW_WORKSPACES_DIR = `${LOCALFLOW_HOME}/workspaces`;

export const mockWorkspaces: WorkspaceSummary[] = [
  {
    id: "workspace-gravitr",
    name: "gravitr",
    path: `${LOCALFLOW_WORKSPACES_DIR}/gravitr`,
    lastOpenedAt: stamp.midday,
  },
];

export const mockWorkspaceMeta: WorkspaceMeta = {
  id: "workspace-gravitr",
  name: "gravitr",
  schemaVersion: 1,
  createdAt: stamp.morning,
  updatedAt: stamp.midday,
};

export const mockTemplates: Template[] = [
  {
    id: "template-software-project",
    name: "Software Project",
    description: "Starter board for shipping a product with implementation and review stages.",
    type: "builtin",
    pageKind: "board",
    createdAt: stamp.morning,
    updatedAt: stamp.morning,
    config: {
      columns: ["Backlog", "Todo", "In Progress", "Review", "Done"],
      labels: [
        { name: "backend", color: "#785c37" },
        { name: "frontend", color: "#4f6d5d" },
        { name: "docs", color: "#8b4a41" },
      ],
      starterTasks: [
        {
          title: "Wire workspace persistence boundary",
          description: "Split portable workspace data from machine-local app profile data.",
          priority: "high",
        },
      ],
      documentSections: ["Requirements", "Implementation Notes", "Release Checklist"],
    },
  },
  {
    id: "template-bug-tracker",
    name: "Bug Tracker",
    description: "Issue board with triage and verification stages.",
    type: "builtin",
    pageKind: "board",
    createdAt: stamp.morning,
    updatedAt: stamp.morning,
    config: {
      columns: ["Inbox", "Triaged", "Fixing", "Verifying", "Closed"],
      labels: [],
    },
  },
  {
    id: "template-prd-document",
    name: "PRD",
    description: "Structured document page for product requirements.",
    type: "builtin",
    pageKind: "document",
    createdAt: stamp.morning,
    updatedAt: stamp.morning,
    config: {
      columns: [],
      labels: [],
      documentSections: ["Overview", "Goals", "Requirements", "Open Questions"],
    },
  },
  {
    id: "template-architecture-doc",
    name: "Architecture Doc",
    description: "Technical design and implementation record.",
    type: "builtin",
    pageKind: "document",
    createdAt: stamp.morning,
    updatedAt: stamp.morning,
    config: {
      columns: [],
      labels: [],
      documentSections: ["Problem", "Constraints", "Proposed Design", "Tradeoffs", "Rollout"],
    },
  },
];

export const mockProjects: Project[] = [
  {
    id: "project-gravitr-platform",
    name: "gravitr_platform",
    description: "AI agent orchestration platform — engine, operator, webapp, plugins, infra.",
    templateId: "template-software-project",
    parentId: null,
    position: 0,
    pageKind: "board",
    icon: null,
    createdAt: stamp.morning,
    updatedAt: stamp.midday,
  },
];

const board: Board = {
  id: "board-main",
  projectId: "project-gravitr-platform",
  name: "Main Board",
  createdAt: stamp.morning,
  updatedAt: stamp.midday,
};

const columns: Column[] = [
  "Backlog",
  "Todo",
  "In Progress",
  "Review",
  "Done",
].map((name, index) => ({
  id: `column-${name.toLowerCase().replace(/\s+/g, "-")}`,
  boardId: board.id,
  projectId: board.projectId,
  name,
  position: index,
  isArchived: false,
  createdAt: stamp.morning,
  updatedAt: stamp.midday,
}));

const labels = {
  backend: { id: "label-backend", projectId: board.projectId, name: "backend", color: "#785c37", createdAt: stamp.morning },
  frontend: { id: "label-frontend", projectId: board.projectId, name: "frontend", color: "#4f6d5d", createdAt: stamp.morning },
  docs: { id: "label-docs", projectId: board.projectId, name: "docs", color: "#8b4a41", createdAt: stamp.morning },
};

export const mockCards: Card[] = [
  {
    id: "card-vault-eso",
    columnId: "column-backlog",
    projectId: board.projectId,
    title: "wire vault to external secrets operator",
    description: "connect vault (10.0.0.130) to ESO for proper secret management in staging.",
    priority: "high",
    dueDate: null,
    position: 0,
    isArchived: false,
    labels: [labels.backend],
    checklistItems: [],
    createdAt: stamp.morning,
    updatedAt: stamp.midday,
  },
  {
    id: "card-token-budget",
    columnId: "column-backlog",
    projectId: board.projectId,
    title: "implement token/cost budget system",
    description: "extends existing usage tracking with configurable limits per tenant.",
    priority: "medium",
    dueDate: null,
    position: 1,
    isArchived: false,
    labels: [labels.backend],
    checklistItems: [],
    createdAt: stamp.morning,
    updatedAt: stamp.midday,
  },
  {
    id: "card-event-bus",
    columnId: "column-todo",
    projectId: board.projectId,
    title: "design internal event bus",
    description: "prerequisite for watcher agents — consider redis pub/sub or PG LISTEN/NOTIFY.",
    priority: "high",
    dueDate: null,
    position: 0,
    isArchived: false,
    labels: [labels.backend],
    checklistItems: [],
    createdAt: stamp.morning,
    updatedAt: stamp.midday,
  },
  {
    id: "card-production-overlay",
    columnId: "column-todo",
    projectId: board.projectId,
    title: "set up production kustomize overlay",
    description: "HPA, higher resource limits, production TLS and DNS.",
    priority: "medium",
    dueDate: null,
    position: 1,
    isArchived: false,
    labels: [labels.docs],
    checklistItems: [],
    createdAt: stamp.morning,
    updatedAt: stamp.midday,
  },
  {
    id: "card-chatflow-opt",
    columnId: "column-in-progress",
    projectId: board.projectId,
    title: "chatflow optimization — persistent SSE",
    description: "run source filter (migration 051), in-memory event store, skip S3 for streaming.",
    priority: "critical",
    dueDate: "2026-03-18T00:00:00.000Z",
    position: 0,
    isArchived: false,
    labels: [labels.backend, labels.frontend],
    checklistItems: [
      {
        id: "check-chat-1",
        cardId: "card-chatflow-opt",
        content: "in-memory event store for SSE",
        isCompleted: true,
        position: 0,
        createdAt: stamp.morning,
        updatedAt: stamp.midday,
      },
      {
        id: "check-chat-2",
        cardId: "card-chatflow-opt",
        content: "persistent SSE per conversation",
        isCompleted: false,
        position: 1,
        createdAt: stamp.morning,
        updatedAt: stamp.midday,
      },
    ],
    createdAt: stamp.morning,
    updatedAt: stamp.midday,
  },
  {
    id: "card-plugin-registry",
    columnId: "column-review",
    projectId: board.projectId,
    title: "plugin registry admin publish endpoint",
    description: "multipart upload, idempotency, cache invalidation — testing in staging.",
    priority: "high",
    dueDate: "2026-03-17T00:00:00.000Z",
    position: 0,
    isArchived: false,
    labels: [labels.backend],
    checklistItems: [],
    createdAt: stamp.morning,
    updatedAt: stamp.evening,
  },
  {
    id: "card-platform-docs",
    columnId: "column-done",
    projectId: board.projectId,
    title: "platform documentation — 15 docs + diagrams",
    description: "comprehensive docs under /docs covering all subsystems.",
    priority: "medium",
    dueDate: null,
    position: 0,
    isArchived: false,
    labels: [labels.docs],
    checklistItems: [],
    createdAt: stamp.morning,
    updatedAt: stamp.evening,
  },
  {
    id: "card-staging-deploy",
    columnId: "column-done",
    projectId: board.projectId,
    title: "staging deployment — flux cd + cert-manager",
    description: "staging.gravitr.com live with TLS, all services running.",
    priority: "medium",
    dueDate: null,
    position: 1,
    isArchived: false,
    labels: [labels.backend, labels.docs],
    checklistItems: [],
    createdAt: stamp.morning,
    updatedAt: stamp.evening,
  },
];

export const mockNotes: Note[] = [
  {
    id: "note-architecture",
    projectId: board.projectId,
    cardId: null,
    title: "architecture_overview",
    content:
      "# architecture_overview\n\nthe system follows a modular, event-driven design:\n\n- **gravitr-engine** (Go) — API + worker + execution engine\n- **gravitr-operator** (Next.js) — operator dashboard, proxies to engine\n- **gravitr-webapp** — public-facing chat/run interface\n- **gravitr-plugin-registry** — Go service, Postgres + S3\n- **gravitr-platform** — Kustomize manifests, Flux CD GitOps\n- **gravitr-infra** — Terraform + Ansible\n\n## staging\n- URL: staging.gravitr.com\n- RKE2 cluster: 10.0.0.100-102\n- PostgreSQL: 10.0.0.110\n- SeaweedFS: 10.0.0.120\n- Vault: 10.0.0.130",
    position: 0,
    createdAt: stamp.morning,
    updatedAt: stamp.midday,
  },
  {
    id: "note-next-steps",
    projectId: board.projectId,
    cardId: null,
    title: "next_steps",
    content:
      "# next_steps\n\n- [ ] wire vault → ESO for secret management\n- [ ] production kustomize overlay\n- [ ] token/cost budget system\n- [ ] internal event bus (watcher agents prereq)\n- [ ] public status S3 caching (TTL cache if traffic grows)\n- [ ] chat webapp persistence (sessionStorage → DB)",
    position: 1,
    createdAt: stamp.morning,
    updatedAt: stamp.evening,
  },
];

export const mockAIExecutions: AIExecution[] = [
  {
    id: "ai-exec-1",
    projectId: board.projectId,
    cardId: "card-event-bus",
    provider: "claude_code",
    actionType: "implementation_plan",
    inputPrompt: "design an internal event bus for watcher agents using redis pub/sub or PG LISTEN/NOTIFY",
    contextRefs: [
      "gravitr/engine/runner/",
      "gravitr/engine/agents/",
      "docs/07-Execution-Engine.md",
    ],
    resolvedCommand: ["claude", "-p", "--output-format", "json", "design event bus..."],
    dryRun: true,
    approvalMode: "user_prompt",
    approvedByUser: false,
    output: null,
    exitStatus: null,
    errorMessage: null,
    executionTimeMs: null,
    executedAt: null,
    createdAt: stamp.midday,
  },
];

export const mockProjectSnapshot: ProjectSnapshot = {
  project: mockProjects[0],
  template: mockTemplates[0],
  board,
  columns,
  cards: mockCards,
  notes: mockNotes,
  attachments: [],
  aiExecutions: mockAIExecutions,
  activity: [
    {
      id: "activity-1",
      projectId: board.projectId,
      cardId: "card-chatflow-opt",
      entityType: "card",
      entityId: "card-chatflow-opt",
      action: "updated",
      details: { field: "checklist", item: "in-memory event store for SSE", completed: true },
      createdAt: stamp.evening,
    },
    {
      id: "activity-2",
      projectId: board.projectId,
      cardId: "card-plugin-registry",
      entityType: "card",
      entityId: "card-plugin-registry",
      action: "moved",
      details: { from: "in_progress", to: "review" },
      createdAt: stamp.midday,
    },
    {
      id: "activity-3",
      projectId: board.projectId,
      cardId: "card-staging-deploy",
      entityType: "card",
      entityId: "card-staging-deploy",
      action: "completed",
      details: { column: "done" },
      createdAt: stamp.morning,
    },
  ],
  stats: {
    cards: mockCards.length,
    completed: mockCards.filter((card) => card.columnId === "column-done").length,
    inProgress: mockCards.filter((card) => card.columnId === "column-in-progress").length,
    overdue: mockCards.filter((card) => card.priority === "critical").length,
  },
};

export const mockAppSettings: AppSettings = {
  aiProviders: [
    {
      provider: "codex",
      commandPath: "/usr/local/bin/codex",
      enabled: true,
      timeoutSeconds: 120,
    },
    {
      provider: "claude_code",
      commandPath: "/usr/local/bin/claude",
      enabled: true,
      timeoutSeconds: 120,
    },
  ],
  trustedMode: false,
  theme: "dark",
};

export function buildMockPreview(input: BuildAIPreviewInput): AIPreview {
  const prompt =
    input.prompt ??
    `Create a ${input.actionType.replace(/_/g, " ")} plan for project ${input.projectId}.`;

  const executable =
    input.provider === "claude_code"
      ? mockAppSettings.aiProviders[1].commandPath
      : mockAppSettings.aiProviders[0].commandPath;

  return {
    id: `preview-${input.provider}-${input.actionType}`,
    provider: input.provider,
    actionType: input.actionType,
    prompt,
    contextRefs: input.contextRefs,
    command:
      input.provider === "claude_code"
        ? [executable, "-p", "--output-format", "json", "--permission-mode", "plan", prompt]
        : [executable, "exec", "--json", "--skip-git-repo-check", "--sandbox", "read-only", prompt],
    dryRun: true,
  };
}

export function cloneMock<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
