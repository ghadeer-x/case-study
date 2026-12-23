# a27 Ugly skeleton

Systems thinking designs the repeatable environment and feedback loop; "starting ugly" lowers the friction to enter that system without waiting for perfection; and Ericsson's deliberate practice ensures the iterations inside that system actually push your limits and build skill.

## Walkthrough

This repository is a **local frontend-only simulation** (browser IndexedDB) built to validate product concepts, ontology boundaries, business rules, and multi-tenant workflows before enforcement moves to a server

### Try the charts on the welcome Page

Open **Welcome to a27** and look below *A page that belongs to you*. If the Page predates the example, choose the chart icon **Add sample database** in the header. You can undo the insertion.

1. In **Covenant limits**, choose **Effective terms timeline** and select 30 June 2026. The source row shows which clause sets the limit. Switch to **Table**, edit a value and return to **Chart**. Search and filters apply across all pages of the table.
2. Choose **Pricing grid** and **Pricing intervals**. Try leverage of 1.99×, 2.00× and 3.00×. The [FAC-005 example](../../deliverables/docs/WORKFLOW_AND_SCENARIOS.md#fac-005) changes the margin from 2.75% to 3.05% and then 3.40%. Select a band to inspect its bounds.
3. Choose **Evidence by case**. Select a conflict in FAC-004 to inspect the field. The eight external cases show **Not assessed** because they lack field-level evaluation labels.
4. Use **Chart type** to explore [all 23 views](../doc/database_plan.md#welcome-page-database). **Chart settings** lets you choose the columns for each view. If your table lacks the right columns, choose **Open matching example**.
5. Choose **My CSV file** to import your own rows. Set the appropriate number and date column types during import. Reopen the Page to find your last source and its saved view.

The examples are editable copies of [evaluation data](../../deliverables/docs/WORKFLOW_AND_SCENARIOS.md) or tables marked **Illustrative data**. Page views and extraction quality use sample measurements. Dexie saves each table together with its chart settings in this browser for the current person and workspace. Edits leave Suite records untouched.

### Simulate an inbound webhook

Enter the simulation as **Najd Root**. Open **Settings → Integrations → Add webhook**, name it **Credit scores**, and test the sample. Grant access to **Najd User**, save, and choose **Send simulated event**. The welcome Page database lists the source for both users. Sending the same event again keeps the row count at one.

See the [tenant integrations plan](../doc/integrations_plan.md) for the full two-tab walkthrough, sharing rules and future work. The simulation runs locally with synthetic events. It has no public URL.

### Work with the editor

1. Open **Pages and commands** to create or switch pages. Use Back and Forward for visits. Rename the active page in the header. Move it in the sidebar without modifying its contents.
2. Type `/` in a paragraph to insert a block. Use the grip for block actions and select text to format it. **Formatting tools** opens a wider toolbar.
3. Press **⌘⇧P** on macOS or **Ctrl+Shift+P** on Windows and Linux for the [command palette](../doc/command_palette.md). It suggests actions for the current selection. Search for a page by title. Press **Enter** to open it or **Tab** to browse its actions. **Backspace** in an empty action search returns to the previous results.
4. In **Page settings**, use Outline to navigate and Style to assign a reusable role. **Use these styles for new pages** pins the saved version for blank pages. Later changes and imports keep their own styles. Preview opens a separate reader. Its interactive controls keep trial values private. Escape returns to the mounted editors.
5. Select **Collaborate** and disconnect. Edit each replica, reconnect and try Undo on only one author. Each receiver commits the incoming change before acknowledging delivery. Open **Review** to choose which tasks inherit a check after a split. If one author deleted or split a block the other edited, compare the original with both drafts. Keep the merge or append a recovered copy before proposing a revision.
6. Open **Review** to propose a revision, compare it with its base and accept or reject it. Restoring a revision verifies a recovery copy before replacing the draft. New edits remain separate from accepted revisions.
7. **Import AsciiDoc** creates a new page from pasted text or a chosen file. An existing import with a known base offers a separate comparison before replacement. **Export** offers AsciiDoc, native JSON, static HTML and browser print.
8. Open **Activity** from the sidebar or command palette to see recent changes across pages. Rename a page, edit the text and undo the edit. The rename stays in place. The edit and its reversal both appear in Activity.

## Boundaries and limits

The [AsciiDoc codec](src/areas/page/adapters/interchange/asciidoc_codec.ts) handles a conservative subset. Unsupported constructs remain inert source. The codec normalizes line endings and whitespace between blocks. Native JSON retains additional formatting. Math displays escaped expression text. The browser never executes arbitrary scripts or edits the source file.

The [deferred adapters](../doc/page_adapters.md) keep AI assistance, team publication, remote synchronization, file authority and production publishing unavailable. The built-in reader controls and local text tools work without a provider. Each replica keeps up to 250 undo and redo groups within an estimated 32 MiB budget for the mounted editing session. Simulated permissions refresh across tabs. Concurrent editing across tabs or devices remains outside this release.

## Architecture


```mermaid
flowchart TD
  Client[Client composition] --> Workbench[Workspace and Workbench]
  Client --> Page[Page Editor, Viewer and Revision History]
  Client --> History[History]
  Client --> Activity[Activity]
  Client --> Palette[Commands area]
  Client --> Storage[Database · Storage Explorer]
  Client --> Suites[Suite Database Explorer]
  Suites --> SDK[Ontology SDK]
  SDK --> Tables[Database · Logical tables and graph]
  Tables --> Catalog[Suite Management · Installed catalog and grants]
  Tables --> Stores[(Dexie)]
  Client --> Work[Work · My Work and Calendar]
  Work --> SDK
  Storage --> Stores
  Workbench --> Input[Foundation registry and keyboard]
  Page --> Input
  History --> Input
  Activity --> Input
  Palette --> Input
  Workbench --> WorkspaceService
  Page --> PageApplicationService
  Page --> PageCompositionService
  PageApplicationService --> Engine[Page Engine]
  PageApplicationService --> PageUoW[Page Unit of Work]
  WorkspaceService --> WorkbenchUoW[Workbench Unit of Work]
  PageUoW --> Transactions[Foundation Dexie transactions]
  WorkbenchUoW --> Transactions
  Transactions -->|After commit| Events[core events]
  Events -->|Refresh| Activity
```

## Source map

- [Workspace](src/areas/workbench/public_api.ts) owns visits, placements, layout and preferences.
- [Page](src/areas/page/public_api.ts) owns the editor, viewer, draft replicas and revision review. The [Page Engine](src/areas/page/domain/page_engine/) validates authored changes. [Composition](src/areas/page/domain/page_composition/) arranges view slots and fallbacks.
- [History](src/areas/history/public_api.ts) groups local edits, checks whether each change can still be reversed and supplies the controls and shortcuts for the active replica.
- [Activity](src/areas/activity/public_api.ts) presents a [read-only timeline](../doc/page_history.md#workspace-activity) of committed changes from Page and Workspace. It reads the existing local records.
- [Commands](src/areas/commands/public_api.ts) ranks actions and page results using context supplied by the other areas. The [core command registry](../packages/core/src/command_registry/index.ts) routes an invocation to its owner. [Foundation](src/foundation/) also supplies shortcut resolution, transaction handling and locale registration.
- [Naseej](../packages/naseej/src/_index.md) provides public UI SDK controls. Product components use Tailwind utilities. See the [geometry exceptions](../doc/editor_ui_primitives.md#tailwind-and-exceptions).
- [Tests](tests/_index.md) cover approval cases, stories and offline browser workflows.

## References

[Tiptap documentation](https://tiptap.dev/docs), [Notion-like editor feature reference](https://tiptap.dev/docs/ui-components/templates/notion-like-editor), [shadcn-svelte](https://www.shadcn-svelte.com/), [Dexie](https://dexie.org/), [Yjs](https://docs.yjs.dev/), [AsciiDoc language](https://docs.asciidoctor.org/asciidoc/latest/).
