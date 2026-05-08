import { lazy, Suspense } from "react";

export interface BlockEditorHandle {
  getSelectedText: () => string;
  focusTextInEditor: (text: string) => void;
}

interface BlockEditorProps {
  initialContent: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  editable?: boolean;
  onEditorReady?: (handle: BlockEditorHandle) => void;
  /** Called when user selects text and clicks the floating "Annotate" button */
  onAnnotateSelection?: (text: string) => void;
}

const BlockEditorInner = lazy(() => import("./BlockEditorInner"));

export function BlockEditor(props: BlockEditorProps) {
  return (
    <Suspense fallback={<div className="skeleton" style={{ height: 200, borderRadius: "var(--radius)" }} />}>
      <BlockEditorInner {...props} />
    </Suspense>
  );
}

export type { BlockEditorProps };
