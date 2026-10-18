# Renderer boundaries

- App.vue: composition-only entry shell.
- ClipboardWorkspace.vue: connects bridge state, workspace modes and modal commands.
- WorkspaceHeader.vue: traffic actions and typed recent/archive/settings navigation.
- ClipList.vue / ClipRow.vue: accessible content-first selection, six escaped preview types and list-relative scrolling.
- SelectionBar.vue: selected metadata and typed copy/archive/edit/delete actions.
- ClipEditor.vue: isolated create/edit draft, validated save payloads; background pushes never replace draft.
- MonacoField.vue: bundled editor and worker lifecycle.
- ModalSheet.vue: focus trap, restoration and close interaction.
- SettingsPanel.vue: native settings/runtime and custom CSS draft.
- useClipboard.ts: single native-state owner, subscriptions and awaited mutations.
- useWorkspaceKeyboard.ts: scoped keyboard commands without stealing controls' Enter behavior.
- domain/clips.ts: pure computed-filter and validation building blocks.

Props flow down; typed emits flow up. No browser storage, seed data, network or browser clipboard fallback. Import limits are not present in shared/contract.ts; renderer must not invent limits.
