import { useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import {
  HighlightStyle,
  StreamLanguage,
  syntaxHighlighting,
} from '@codemirror/language';
import { haskell } from '@codemirror/legacy-modes/mode/haskell';
import { lintGutter, linter, type Diagnostic } from '@codemirror/lint';
import { Prec } from '@codemirror/state';
import { keymap, EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { GhcDiagnostic } from '../lib/runner';

export interface HaskellEditorProps {
  value: string;
  onChange: (value: string) => void;
  diagnostics?: GhcDiagnostic[];
  onRunShortcut?: () => void;
  readOnly?: boolean;
  ariaLabel?: string;
}

const haskellLang = StreamLanguage.define(haskell);

const tokenHighlightStyle = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword, tags.controlKeyword], color: 'var(--syn-keyword)', fontWeight: '600' },
  { tag: [tags.string, tags.character], color: 'var(--syn-string)' },
  { tag: [tags.number, tags.float, tags.integer], color: 'var(--syn-number)' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: 'var(--syn-comment)', fontStyle: 'italic' },
  { tag: [tags.typeName, tags.className, tags.namespace, tags.tagName], color: 'var(--syn-type)' },
  { tag: [tags.definition(tags.variableName), tags.function(tags.variableName)], color: 'var(--syn-def)' },
  { tag: [tags.meta, tags.processingInstruction, tags.special(tags.string)], color: 'var(--syn-meta)' },
]);

const baseTheme = EditorView.theme({
  '&': {
    backgroundColor: 'var(--code-bg)',
    color: 'var(--code-fg)',
  },
  '.cm-content': {
    caretColor: 'var(--fg)',
    padding: '0.6rem 0',
  },
  '.cm-gutters': {
    backgroundColor: 'var(--bg-raised)',
    color: 'var(--faint)',
    borderRight: '1px solid var(--rule)',
  },
});

export function HaskellEditor({
  value,
  onChange,
  diagnostics = [],
  onRunShortcut,
  readOnly = false,
  ariaLabel = 'Haskell module editor',
}: HaskellEditorProps) {
  const extensions = useMemo(() => {
    const diagLinter = linter(
      (view) => {
        const mapped: Diagnostic[] = [];
        const doc = view.state.doc;
        for (const d of diagnostics) {
          const lineNo = Math.min(Math.max(1, d.line), doc.lines);
          const lineInfo = doc.line(lineNo);
          const colOffset = Math.min(Math.max(0, d.col - 1), Math.max(0, lineInfo.length));
          const from = lineInfo.from + colOffset;
          const to = Math.min(lineInfo.to, Math.max(from + 1, lineInfo.to));
          mapped.push({
            from,
            to,
            severity: d.severity,
            message: d.message,
          });
        }
        return mapped;
      },
      { delay: 0 },
    );

    // Must outrank the default keymap, where Mod-Enter inserts a blank line.
    const runKeymap = Prec.highest(
      keymap.of([
        {
          key: 'Mod-Enter',
          run: () => {
            if (onRunShortcut) {
              onRunShortcut();
              return true;
            }
            return false;
          },
        },
      ]),
    );

    return [
      haskellLang,
      syntaxHighlighting(tokenHighlightStyle),
      baseTheme,
      lintGutter(),
      diagLinter,
      runKeymap,
      EditorView.contentAttributes.of({ 'aria-label': ariaLabel }),
    ];
  }, [diagnostics, onRunShortcut, ariaLabel]);

  return (
    <div className="editor-wrap">
      <CodeMirror
        value={value}
        onChange={onChange}
        extensions={extensions}
        readOnly={readOnly}
        theme="none"
        onCreateEditor={(view) => {
          view.scrollDOM.setAttribute('tabindex', '0');
          view.scrollDOM.setAttribute('aria-label', `${ariaLabel} scroll region`);
        }}
        basicSetup={{
          lineNumbers: true,
          highlightActiveLineGutter: true,
          highlightActiveLine: true,
          foldGutter: false,
          autocompletion: false,
          bracketMatching: true,
          indentOnInput: true,
        }}
      />
    </div>
  );
}
