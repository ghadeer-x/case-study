# Naseej

Naseej is the a27 design system, published in the workspace as the package `@a27/naseej`. It is the only part of the code that imports external UI packages, and it imports nothing from the app. In Naseej, only the `vendor` folder imports them. This document describes the code as it is now. If this document and the code do not agree, the code is correct. Then, correct this document.

## Folder structure

```text
src/
├── _index.md
├── locale.ts            `bindLocale`: the host app gives Naseej its locale
├── foundation/          The a27 API. Application code imports only from this folder.
│   ├── ai_elements/     Composable AI chat parts modeled on shadcn-svelte AI Elements (Message, PromptInput, Suggestions, Tool, ChainOfThought, Sources, Confirmation, ModelSelector)
│   ├── breadcrumb/      The breadcrumb parts, with a necessary translated label and an accessible current page
│   ├── button/          Named actions and ContentButton for rows with supporting information
│   ├── calendar/        DateField for typed dates and local times, CalendarButton and a month grid
│   ├── chart/           Chart for 23 views, with selection by mark ID
│   ├── checkbox/        CheckField for labelled options and mixed selection, plus the checkbox parts
│   ├── color_field/     ColorField for swatches, hue, shade and exact hex entry
│   ├── command_palette/ The command palette dialog, its groups, and its rows, with translated text
│   ├── data_table/      An editable table with CSV import and export, search, filters, sorting and column controls
│   ├── dialog/          Modal confirmation, form and keyboard focus parts
│   ├── disclosure/      Show or hide a named section while preserving drafts
│   ├── drag/            SDK reorder, tree movement and proportional resize gestures
│   ├── drawer/          Responsive side panels with focus containment
│   ├── file_field/      FileField for choosing a local file or dropping it on a named target
│   ├── menu/            The menus of links: ClickMenu for all users, HoverMenu as a pointer shortcut
│   ├── icon/            The icon catalog, the custom icons, and `markIcon` for a text mark
│   ├── kbd/             The key caps of a shortcut, for example ⌘ K
│   ├── meter/           Read-only indicators for built-in controls
│   ├── notice/          A full-width notice that expands in place to show details and controls
│   ├── pagination/      Previous, Next, the announced range and a page size selector
│   ├── popover/         Anchored panels for keyboard, pointer and virtual targets
│   ├── progress/        Progress for named tasks with a measured or unknown duration
│   ├── resizable/       Panels, layout commits and resize handles
│   ├── safe_area/       The pointer safe area that keeps a hover part open near its edges
│   ├── scroll_area/     A scroll area with thin scroll bars and edge fades
│   ├── select/          Select for a single choice with a shadcn Maia popup and UI SDK keyboard behavior
│   ├── sidebar/         A sidebar panel with a header, a scroll area, a footer, a resize divider, and a list of links
│   ├── slider/          Keyboard and pointer input for numeric reader controls
│   ├── text_field/      Input and Textarea for single-line and multiline text
│   ├── toast/           The Toaster and the functions that show toast messages
│   ├── toolbar/         Grouped actions, focus and keyboard navigation
│   ├── trigger_menu/    Search suggestions anchored to the active input
│   └── tooltip/         The tooltip parts and the app tooltip provider with the open delay
├── shadcn/registry.json  Installed components, copied styles and their direct consumers
├── storybook/           Story helpers for Naseej controls, and the text of the Naseej stories
├── styles/naseej.css    The Tailwind tokens and sources. The host imports it after Tailwind.
└── vendor/              External code and adapters. Only Naseej imports from this folder.
    ├── bits_ui/         The adapter for the `bits-ui` parts that no shadcn file gives correctly
    ├── cn/              The class merge utility used by shadcn
    ├── hugeicons/       The adapter for the Hugeicons icon data and the icon component
    ├── layerchart/      Responsive SVG plots and scales for the shadcn chart container
    ├── papaparse/       The adapter for the Papa Parse CSV reader and writer
    ├── shadcn/          The shadcn-svelte source that the shadcn CLI adds
    ├── sonner/          The adapter for the Sonner Toaster and toast functions
    ├── tanstack/        The adapter for the TanStack Table parts that sort, page and arrange columns
    └── ui_sdk/          The adapter for the `@ui-sdk` parts that Naseej uses
```

## Rules

- Application code imports from `@a27/naseej/foundation/<group>/index.js` and `@a27/naseej/locale` only. Stories may also import `@a27/naseej/storybook/...`.
- Naseej compiles its own Paraglide catalogs, listed in `../project.inlang`, into the ignored `paraglide/` folder. The app's `LocaleController` calls `bindLocale`, so Naseej and the app read the same locale. Naseej text uses its own keys. A story does not borrow app text.
- Run `pnpm --dir packages/naseej run check` and `pnpm --dir packages/naseej run test` from the repository root.
- Use the public pickers for every visible choice, date, time, color and file action. The UI SDK manages the open controls. File access uses the system chooser.
- `foundation` imports external code only from `vendor`.
- Only `vendor` imports an external UI package.
- If `foundation` needs another part of a package, export it from the adapter in `vendor` first.
- The app runs the [import boundary test](../../../app/tests/naseej_boundary.test.ts) with `pnpm test` from `app/`.
- The shadcn CLI adds new components in `vendor/shadcn`. The aliases are in `../components.json`. They use the `$naseej/*` path, which only the CLI reads. Change the imports that it adds to relative imports.
- `vendor` keeps the file names, the relative imports, and the code that the tool writes. Biome formats `vendor` and sorts its imports, but it does not lint it. `devctl lint file-names` does not examine the names. Then the next `shadcn-svelte add --overwrite` replaces the files and does not make a second copy.
- Do not change a file in `vendor`. Put each change in a `foundation` wrapper.

## Registry register

Update [the register](shadcn/registry.json) with each component or copied style change. Paths are relative to `packages/naseej/`. `registryDependencies` lists direct imports of other registry components. `usedBy` lists files outside the component that import it. An empty list means there are no direct consumers.

The [text field group](foundation/text_field/index.ts) exports `Input` and `Textarea`. The [button group](foundation/button/base/button.styles.ts) uses `buttonVariants`. The shared [shadcn utility](vendor/shadcn/utils.ts) re-exports [`cn`](vendor/cn/index.ts), which combines classes with `clsx` and resolves conflicts with `tailwind-merge`.

The [scroll area styles](foundation/scroll_area/scroll_area.styles.ts) record the source and copy date. The original registry files for 2026-12-07 are unavailable, so `sources` is empty. On the next copy, record each original file’s SHA-256 before adapting its classes, as required by the [component standard](../../../handbook/development/user_interface/component_usage.md#registry-register).

The [data table](foundation/data_table/index.ts) exports one component and `createDataTable`. Its [primitive](foundation/data_table/base/data_table.primitive.ts) owns cell focus, ranges, editing, selection and column gestures. The client supplies every text and keeps the controller while the table is off screen. The [table styles](foundation/data_table/base/data_table.styles.ts) name the registry components they come from.

The [chart](foundation/chart/index.ts) exports `Chart`, `ChartKind` and `ChartDatum`. The host supplies formatted values, labels and stable IDs. It keeps the rows behind each ID and handles selection. Chart chooses the [basic](foundation/chart/basic_chart.svelte), [series](foundation/chart/series/series_chart.svelte), [event](foundation/chart/events/event_chart.svelte) or [comparison](foundation/chart/comparisons/comparison_chart.svelte) component. The [welcome Page](../../../doc/database_plan.md#welcome-page-database) demonstrates all four families.

## Add a shadcn component

1. Run `pnpm exec shadcn-svelte add <component> --no-deps-install` in `packages/naseej/`.
2. Examine `package.json`. If the CLI replaced a `catalog:` version with a fixed version, undo that change. If the CLI added a package, add it to the `naseej` catalog in the repository root’s `pnpm-workspace.yaml`, and use `catalog:naseej`.
3. Examine the new files for these problems. Fix each problem in a `foundation` wrapper, not in `vendor`:
   - Fixed English text, for example an `aria-label` or `sr-only` text. Make the wrapper take a translated prop.
   - ARIA roles and attributes that do not agree with the element, for example `role="link"` on a `<span>`.
   - Direction: icons that must mirror in RTL, and `left` or `right` classes in place of `start` or `end`.
   - Icons. If a component imports an icon package directly, it is permitted in `vendor`. Do not use that icon in application code. Use the icon catalog.
4. Add a `foundation/<component>/index.ts` with a doc comment. Tell which parts the module exports, and why it does not export the other parts.
5. Add the folder to the folder structure in this document.
6. Add the license notice to `app/static/third_party_notices.txt` if the component adds a package.

## Icons

The catalog in [`foundation/icon/index.ts`](foundation/icon/index.ts) exports each icon by what it shows, for example `TagIcon` and `SearchIcon`.

- To add a Hugeicons icon, import its data from `vendor/hugeicons`, wrap it with `hugeicon()`, and export it from the catalog.
- To add a custom icon, add a Svelte file to `foundation/icon/` and export it from the catalog. Use a 24 × 24 grid and `currentColor`.
  - A stroke icon uses the Hugeicons style: a 1.5 stroke, and round caps and joins.
  - A filled icon can copy the weight of a stroke icon, for example `ToolboxIcon`, which copies a 2-unit stroke. A small mark can be a plain filled shape, for example `DotIcon`.
- An icon is decorative. The control that shows the icon gives the accessible name.
