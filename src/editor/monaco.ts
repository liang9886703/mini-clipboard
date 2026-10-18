import * as monaco from 'monaco-editor/editor/editor.api';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import JsonWorker from 'monaco-editor/language/json/json.worker?worker';
import 'monaco-editor/language/json/monaco.contribution';
import 'monaco-editor/languages/definitions/javascript/register';
import 'monaco-editor/languages/definitions/markdown/register';

self.MonacoEnvironment = { getWorker: (_moduleId: string, label: string) => label === 'json' ? new JsonWorker() : new EditorWorker() };
monaco.editor.defineTheme('mint-candy', { base: 'vs', inherit: true, rules: [], colors: { 'editor.background': '#F9FCF4', 'editor.foreground': '#304A40', 'editorLineNumber.foreground': '#9AADA0', 'editor.selectionBackground': '#DCE8DD', 'editorCursor.foreground': '#356B53', 'editor.lineHighlightBackground': '#EDF3E8' } });
export function createEditor(container: HTMLElement, value: string, language: string) {
  const model = monaco.editor.createModel(value, language);
  const editor = monaco.editor.create(container, { model, theme: 'mint-candy', automaticLayout: true, minimap: { enabled: false }, fontFamily: 'SFMono-Regular, Menlo, monospace', fontSize: 12, lineHeight: 20, lineNumbersMinChars: 2, scrollBeyondLastLine: false, wordWrap: 'on', folding: false, padding: { top: 10, bottom: 10 }, renderLineHighlight: 'none', overviewRulerLanes: 0, hideCursorInOverviewRuler: true, fixedOverflowWidgets: false, tabSize: 2, accessibilitySupport: 'on', ariaLabel: '内容', scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6 } });
  return { model, editor, onChange: (callback: () => void) => model.onDidChangeContent(callback), setLanguage: (next: string) => monaco.editor.setModelLanguage(model, next) };
}
