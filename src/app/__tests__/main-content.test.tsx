import { test, expect, vi, beforeEach, afterEach } from "vitest";
import { useEffect } from "react";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MainContent } from "../main-content";

// Counts how many times each panel has been mounted. The whole point of the
// fix is that toggling tabs must NOT re-mount the preview or the editor.
const mountCounts = vi.hoisted(() => ({
  preview: 0,
  editor: 0,
  fileTree: 0,
}));

vi.mock("@/lib/contexts/file-system-context", () => ({
  FileSystemProvider: ({ children }: any) => <>{children}</>,
}));

vi.mock("@/lib/contexts/chat-context", () => ({
  ChatProvider: ({ children }: any) => <>{children}</>,
}));

vi.mock("@/components/ui/resizable", () => ({
  ResizablePanelGroup: ({ children, className }: any) => (
    <div className={className}>{children}</div>
  ),
  ResizablePanel: ({ children }: any) => <div>{children}</div>,
  ResizableHandle: () => <div data-testid="resizable-handle" />,
}));

vi.mock("@/components/chat/ChatInterface", () => ({
  ChatInterface: () => <div data-testid="chat-interface" />,
}));

vi.mock("@/components/HeaderActions", () => ({
  HeaderActions: () => <div data-testid="header-actions" />,
}));

vi.mock("@/components/preview/PreviewFrame", () => ({
  PreviewFrame: () => {
    useEffect(() => {
      mountCounts.preview++;
    }, []);
    return <div data-testid="preview-frame" />;
  },
}));

vi.mock("@/components/editor/CodeEditor", () => ({
  CodeEditor: () => {
    useEffect(() => {
      mountCounts.editor++;
    }, []);
    return <div data-testid="code-editor" />;
  },
}));

vi.mock("@/components/editor/FileTree", () => ({
  FileTree: () => {
    useEffect(() => {
      mountCounts.fileTree++;
    }, []);
    return <div data-testid="file-tree" />;
  },
}));

function tab(name: "Preview" | "Code") {
  return screen.getByRole("tab", { name });
}

function panelFor(testId: string) {
  const panel = screen.getByTestId(testId).closest('[role="tabpanel"]');
  if (!panel) {
    throw new Error(`${testId} is not rendered inside a tabpanel`);
  }
  return panel;
}

beforeEach(() => {
  mountCounts.preview = 0;
  mountCounts.editor = 0;
  mountCounts.fileTree = 0;
});

afterEach(() => {
  cleanup();
});

test("renders both toggle buttons with Preview active by default", () => {
  render(<MainContent />);

  expect(tab("Preview").getAttribute("data-state")).toBe("active");
  expect(tab("Code").getAttribute("data-state")).toBe("inactive");
  expect(panelFor("preview-frame").getAttribute("data-state")).toBe("active");
  expect(panelFor("code-editor").getAttribute("data-state")).toBe("inactive");
});

test("clicking Code activates the code panel and deactivates the preview panel", async () => {
  const user = userEvent.setup();
  render(<MainContent />);

  await user.click(tab("Code"));

  expect(tab("Code").getAttribute("data-state")).toBe("active");
  expect(tab("Preview").getAttribute("data-state")).toBe("inactive");
  expect(panelFor("code-editor").getAttribute("data-state")).toBe("active");
  expect(panelFor("preview-frame").getAttribute("data-state")).toBe("inactive");
});

test("clicking Preview switches back", async () => {
  const user = userEvent.setup();
  render(<MainContent />);

  await user.click(tab("Code"));
  await user.click(tab("Preview"));

  expect(tab("Preview").getAttribute("data-state")).toBe("active");
  expect(panelFor("preview-frame").getAttribute("data-state")).toBe("active");
  expect(panelFor("code-editor").getAttribute("data-state")).toBe("inactive");
});

test("both panels stay in the DOM regardless of which tab is active", async () => {
  const user = userEvent.setup();
  render(<MainContent />);

  expect(screen.getByTestId("preview-frame")).toBeTruthy();
  expect(screen.getByTestId("code-editor")).toBeTruthy();
  expect(screen.getByTestId("file-tree")).toBeTruthy();

  await user.click(tab("Code"));

  expect(screen.getByTestId("preview-frame")).toBeTruthy();
  expect(screen.getByTestId("code-editor")).toBeTruthy();
  expect(screen.getByTestId("file-tree")).toBeTruthy();
});

test("toggling back and forth never re-mounts the preview or the editor", async () => {
  const user = userEvent.setup();
  render(<MainContent />);

  expect(mountCounts.preview).toBe(1);
  expect(mountCounts.editor).toBe(1);
  expect(mountCounts.fileTree).toBe(1);

  for (let i = 0; i < 3; i++) {
    await user.click(tab("Code"));
    await user.click(tab("Preview"));
  }

  // Re-mounting is what made the preview flash blank and Monaco re-initialize,
  // which is why the toggle felt like it wasn't working.
  expect(mountCounts.preview).toBe(1);
  expect(mountCounts.editor).toBe(1);
  expect(mountCounts.fileTree).toBe(1);
});

test("each tab is wired to its own panel for assistive tech", async () => {
  const user = userEvent.setup();
  render(<MainContent />);

  const previewTab = tab("Preview");
  const previewPanel = panelFor("preview-frame");
  expect(previewPanel.getAttribute("aria-labelledby")).toBe(previewTab.id);
  expect(previewTab.getAttribute("aria-controls")).toBe(previewPanel.id);

  await user.click(tab("Code"));

  const codeTab = tab("Code");
  const codePanel = panelFor("code-editor");
  expect(codePanel.getAttribute("aria-labelledby")).toBe(codeTab.id);
  expect(codeTab.getAttribute("aria-controls")).toBe(codePanel.id);
});
