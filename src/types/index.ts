export type Priority = "low" | "medium" | "high" | "critical";
export type ThemeMode = "light" | "dark" | "system";
export type AIProvider = "codex" | "claude_code";
export type PageKind = "board" | "document";
export type AppView = "home" | "pages" | "boards" | "links" | "notes" | "settings" | "activity" | "bridge";
export type AIActionType =
  | "task_breakdown"
  | "implementation_plan"
  | "summarize_status"
  | "draft_prompt"
  | "review_files"
  | "release_checklist";

export interface WorkspaceSummary {
  id: string;
  name: string;
  path: string;
  lastOpenedAt: string;
}

export interface WorkspaceMeta {
  id: string;
  name: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateLabel {
  name: string;
  color: string;
}

export interface StarterTask {
  title: string;
  description?: string;
  priority?: Priority;
  checklist?: string[];
}

export interface TemplateConfig {
  columns: string[];
  labels: TemplateLabel[];
  taskTypes?: string[];
  checklistPresets?: Record<string, string[]>;
  documentSections?: string[];
  starterTasks?: StarterTask[];
}

export interface Template {
  id: string;
  name: string;
  description: string;
  type: "builtin" | "custom";
  pageKind: PageKind;
  config: TemplateConfig;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  templateId: string | null;
  parentId: string | null;
  position: number;
  pageKind: PageKind;
  icon: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PageTreeNode {
  id: string;
  name: string;
  pageKind: PageKind;
  icon: string | null;
  parentId: string | null;
  position: number;
  hasChildren: boolean;
  isCollapsed: boolean;
  templateName: string | null;
  updatedAt: string;
}

export interface Board {
  id: string;
  projectId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Column {
  id: string;
  boardId: string;
  projectId: string;
  name: string;
  position: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AddColumnInput {
  projectId: string;
  name: string;
}

export interface RenameColumnInput {
  projectId: string;
  columnId: string;
  name: string;
}

export interface DeleteColumnInput {
  projectId: string;
  columnId: string;
}

export interface Label {
  id: string;
  projectId: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface ChecklistItem {
  id: string;
  cardId: string;
  content: string;
  isCompleted: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface Card {
  id: string;
  columnId: string;
  projectId: string;
  title: string;
  description: string;
  priority: Priority;
  dueDate: string | null;
  position: number;
  isArchived: boolean;
  labels: Label[];
  checklistItems: ChecklistItem[];
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  projectId: string;
  cardId: string | null;
  title: string;
  content: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface Attachment {
  id: string;
  projectId: string;
  cardId: string | null;
  filename: string;
  filePath: string;
  fileSize: number;
  mimeType: string | null;
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  projectId: string;
  cardId: string | null;
  entityType: "project" | "board" | "column" | "card" | "note" | "attachment" | "ai_execution";
  entityId: string;
  action: string;
  details: Record<string, unknown> | null;
  createdAt: string;
}

export interface AIExecution {
  id: string;
  projectId: string;
  cardId: string | null;
  provider: AIProvider;
  actionType: AIActionType;
  inputPrompt: string;
  contextRefs: string[];
  resolvedCommand: string[];
  dryRun: boolean;
  approvalMode: "user_prompt" | "trusted_mode";
  approvedByUser: boolean;
  output: string | null;
  exitStatus: number | null;
  errorMessage: string | null;
  executionTimeMs: number | null;
  executedAt: string | null;
  createdAt: string;
}

export interface AIProviderConfig {
  provider: AIProvider;
  commandPath: string;
  enabled: boolean;
  timeoutSeconds: number;
}

export interface AppSettings {
  aiProviders: AIProviderConfig[];
  trustedMode: boolean;
  theme: ThemeMode;
}

export interface ProjectStats {
  cards: number;
  completed: number;
  inProgress: number;
  overdue: number;
}

export interface ProjectSnapshot {
  project: Project;
  template: Template | null;
  board: Board;
  columns: Column[];
  cards: Card[];
  notes: Note[];
  attachments: Attachment[];
  aiExecutions: AIExecution[];
  activity: ActivityEvent[];
  stats: ProjectStats;
}

export interface AIPreview {
  id: string;
  provider: AIProvider;
  actionType: AIActionType;
  prompt: string;
  contextRefs: string[];
  command: string[];
  dryRun: boolean;
}

export interface AgentBridgeStatus {
  workspacePath: string;
  bridgeDir: string;
  inboxDir: string;
  archiveDir: string;
  contextFile: string;
  docsDir: string;
  pendingFiles: string[];
}

export interface AgentBridgeSyncResult {
  status: AgentBridgeStatus;
  appliedOperations: number;
  updatedDocs: number;
  archivedFiles: string[];
}

export interface McpSetupInfo {
  workspacePath: string | null;
  usesRecentWorkspace: boolean;
  command: string;
  args: string[];
  commandSource: string;
  commandExists: boolean;
  codexConfigPath: string;
  claudeConfigPath: string;
  claudePermissionsPath: string;
  codexToml: string;
  claudeJson: string;
  notes: string[];
}

export interface CreateWorkspaceInput {
  name: string;
  path: string;
}

export interface CreateProjectInput {
  name: string;
  description: string;
  templateId: string | null;
  parentId?: string | null;
}

export interface RenamePageInput {
  pageId: string;
  name: string;
}

export interface MovePageInput {
  pageId: string;
  parentId: string | null;
  position?: number;
}

export interface DeletePageInput {
  pageId: string;
}

export interface DuplicatePageInput {
  pageId: string;
}

export interface TogglePageCollapseInput {
  pageId: string;
  collapsed: boolean;
}

export interface CreateCardInput {
  projectId: string;
  columnId: string;
  title: string;
  description: string;
  priority: Priority;
  dueDate: string | null;
}

export interface UpdateCardInput {
  projectId: string;
  cardId: string;
  title?: string;
  description?: string;
  priority?: Priority;
  dueDate?: string | null;
}

export interface AddChecklistItemInput {
  projectId: string;
  cardId: string;
  content: string;
}

export interface ToggleChecklistItemInput {
  projectId: string;
  cardId: string;
  itemId: string;
  isCompleted: boolean;
}

export interface DeleteChecklistItemInput {
  projectId: string;
  cardId: string;
  itemId: string;
}

export interface MoveCardInput {
  projectId: string;
  cardId: string;
  columnId: string;
}

export interface DeleteCardInput {
  projectId: string;
  cardId: string;
}

export interface CreateNoteInput {
  projectId: string;
  cardId: string | null;
  title: string;
  content: string;
}

export interface UpdateNoteInput {
  projectId: string;
  noteId: string;
  title?: string;
  content?: string;
}

export interface DeleteNoteInput {
  projectId: string;
  noteId: string;
}

export interface CreateAttachmentInput {
  projectId: string;
  cardId: string | null;
  filename: string;
  filePath: string;
  fileSize: number;
  mimeType: string | null;
}

export interface UpdateAppSettingsInput {
  aiProviders: AIProviderConfig[];
  trustedMode: boolean;
  theme: ThemeMode;
}
