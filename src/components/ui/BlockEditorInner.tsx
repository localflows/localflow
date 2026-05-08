import { useEffect, useRef, useState } from "react";
import {
  useCreateBlockNote,
  useComponentsContext,
  FormattingToolbarController,
  FormattingToolbar,
  BasicTextStyleButton,
  TextAlignButton,
  ColorStyleButton,
  NestBlockButton,
  UnnestBlockButton,
  CreateLinkButton,
} from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import { MessageSquareQuote } from "lucide-react";
import "@blocknote/mantine/style.css";
import type { BlockEditorHandle } from "./BlockEditor";

interface BlockEditorProps {
  initialContent: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  editable?: boolean;
  onEditorReady?: (handle: BlockEditorHandle) => void;
  onAnnotateSelection?: (text: string) => void;
}

function findTextInDOM(container: HTMLElement, searchText: string): Range | null {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const lower = searchText.toLowerCase();
  let fullText = "";
  const nodes: { node: Text; start: number }[] = [];
  let textNode: Text | null;
  while ((textNode = walker.nextNode() as Text | null)) {
    nodes.push({ node: textNode, start: fullText.length });
    fullText += textNode.textContent || "";
  }
  const matchIdx = fullText.toLowerCase().indexOf(lower);
  if (matchIdx === -1) return null;
  const matchEnd = matchIdx + searchText.length;
  let startNode: Text | null = null;
  let startOffset = 0;
  let endNode: Text | null = null;
  let endOffset = 0;
  for (const { node, start } of nodes) {
    const nodeEnd = start + (node.textContent?.length || 0);
    if (!startNode && matchIdx >= start && matchIdx < nodeEnd) {
      startNode = node;
      startOffset = matchIdx - start;
    }
    if (matchEnd > start && matchEnd <= nodeEnd) {
      endNode = node;
      endOffset = matchEnd - start;
      break;
    }
  }
  if (startNode && endNode) {
    const range = document.createRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);
    return range;
  }
  return null;
}

function AnnotateButton({ onAnnotate }: { onAnnotate: (text: string) => void }) {
  const Components = useComponentsContext();
  if (!Components) return null;
  return (
    <Components.FormattingToolbar.Button
      mainTooltip="Annotate selection"
      onClick={() => {
        const sel = window.getSelection();
        const text = sel?.toString().trim();
        if (text) onAnnotate(text);
      }}
    >
      <MessageSquareQuote size={14} />
    </Components.FormattingToolbar.Button>
  );
}

/** Observe the document element class to detect theme changes */
function useTheme(): "light" | "dark" {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof document === "undefined") return "dark";
    return document.documentElement.classList.contains("light") ? "light" : "dark";
  });

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setTheme(document.documentElement.classList.contains("light") ? "light" : "dark");
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return theme;
}

function BlockEditorInner({
  initialContent,
  onChange,
  editable = true,
  onEditorReady,
  onAnnotateSelection,
}: BlockEditorProps) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onAnnotateRef = useRef(onAnnotateSelection);
  onAnnotateRef.current = onAnnotateSelection;

  // Track whether initial content has been loaded — suppress onChange until then
  const isLoadedRef = useRef(false);

  const theme = useTheme();

  const editor = useCreateBlockNote({
    domAttributes: {
      editor: { class: "localflow-editor" },
    },
  });

  // Load initial markdown content
  useEffect(() => {
    isLoadedRef.current = false;

    if (!initialContent?.trim()) {
      isLoadedRef.current = true;
      return;
    }

    async function load() {
      const blocks = await editor.tryParseMarkdownToBlocks(initialContent);
      editor.replaceBlocks(editor.document, blocks);
      // Mark as loaded — now onChange can fire
      isLoadedRef.current = true;
    }
    load();
  }, [editor, initialContent]);

  // Expose editor handle
  useEffect(() => {
    if (!onEditorReady) return;
    const handle: BlockEditorHandle = {
      getSelectedText: () => editor.getSelectedText() || "",
      focusTextInEditor: (text: string) => {
        if (!text) return;
        const editorEl = document.querySelector(".localflow-editor") as HTMLElement | null;
        if (!editorEl) return;
        const range = findTextInDOM(editorEl, text);
        if (!range) return;

        const tempSpan = document.createElement("span");
        range.insertNode(tempSpan);
        tempSpan.scrollIntoView({ behavior: "smooth", block: "center" });
        tempSpan.remove();

        const sel = window.getSelection();
        if (sel) {
          const freshRange = findTextInDOM(editorEl, text);
          if (freshRange) {
            sel.removeAllRanges();
            sel.addRange(freshRange);
          }
        }

        const blockEl = range.startContainer.parentElement?.closest("[data-node-type]") as HTMLElement | null;
        if (blockEl) {
          blockEl.classList.add("note-block-highlight");
          setTimeout(() => blockEl.classList.remove("note-block-highlight"), 3000);
        }
      },
    };
    onEditorReady(handle);
  }, [editor, onEditorReady]);

  const handleAnnotate = (text: string) => {
    onAnnotateRef.current?.(text);
    window.getSelection()?.removeAllRanges();
  };

  return (
    <BlockNoteView
      editor={editor}
      editable={editable}
      theme={theme}
      formattingToolbar={false}
      onChange={async () => {
        // Don't emit onChange until initial content is loaded
        if (!isLoadedRef.current) return;
        const md = await editor.blocksToMarkdownLossy(editor.document);
        onChangeRef.current(md);
      }}
    >
      <FormattingToolbarController
        formattingToolbar={() => (
          <FormattingToolbar>
            <BasicTextStyleButton basicTextStyle="bold" key="bold" />
            <BasicTextStyleButton basicTextStyle="italic" key="italic" />
            <BasicTextStyleButton basicTextStyle="underline" key="underline" />
            <BasicTextStyleButton basicTextStyle="strike" key="strike" />
            <BasicTextStyleButton basicTextStyle="code" key="code" />
            <TextAlignButton textAlignment="left" key="alignLeft" />
            <TextAlignButton textAlignment="center" key="alignCenter" />
            <TextAlignButton textAlignment="right" key="alignRight" />
            <ColorStyleButton key="colors" />
            <NestBlockButton key="nest" />
            <UnnestBlockButton key="unnest" />
            <CreateLinkButton key="link" />
            {onAnnotateSelection && (
              <AnnotateButton key="annotate" onAnnotate={handleAnnotate} />
            )}
          </FormattingToolbar>
        )}
      />
    </BlockNoteView>
  );
}

export default BlockEditorInner;
