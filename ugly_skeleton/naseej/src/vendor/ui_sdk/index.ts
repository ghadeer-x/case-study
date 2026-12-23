/**
 * The adapter for `@ui-sdk`. Naseej imports the `@ui-sdk` parts that it uses only from this module.
 *
 * To use another `@ui-sdk` part in Naseej, export it here first.
 */
export { announce } from "@ui-sdk/core";
export type { ButtonActionDetails } from "@ui-sdk/core/button";
export { Button } from "@ui-sdk/svelte/button";
export {
    createMenuController, Menu, MenuTrigger, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuCheckboxItem,
    MenuItemIndicator, MenuRadioGroup, MenuRadioItem, MenuSeparator,
    MenuSub, MenuSubContent, MenuSubTrigger,
} from "@ui-sdk/svelte/menu";
export {
    Command, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput,
    CommandItem, CommandList, CommandPage, CommandShortcut, createCommandController,
} from "@ui-sdk/svelte/command";
export {
    Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle,
} from "@ui-sdk/svelte/dialog";
export {
    createResizableController,
    Resizable,
    type ResizableController,
    ResizableHandle,
    type ResizableLayoutChangeDetails,
    type ResizableLayoutCommitDetails,
    ResizablePanel,
    type ResizableSize,
    type ResizableStorage,
} from "@ui-sdk/svelte/resizable";
export {
    ScrollArea,
    ScrollAreaContent,
    ScrollAreaScrollbar,
    ScrollAreaThumb,
    type ScrollAreaType,
    ScrollAreaViewport,
} from "@ui-sdk/svelte/scroll-area";
export {
    createCellRange, createGridFocus, createInlineEdit, createSelection, byCell, byCellRange, cellsToText, isRTL,
    selects, textToCells, type CellBounds, type CellRange, type GridCell, type InlineEditReason,
} from "@ui-sdk/core";
export {
    createParts, usePart, usePrimitive, type PrimitiveHandle,
} from "@ui-sdk/svelte/primitive";
export {
    createReorder, createResize, createTreeReorder, definePrimitive,
    type ReorderDraft, type ReorderMessage, type ResizeBox, type ResizeDraft, type TreeReorderDraft,
    type TreeReorderMessage, type TreeReorderRow,
} from "@ui-sdk/core";
export {
    Calendar, CalendarDay, CalendarGrid, CalendarHeading, CalendarNext, CalendarPrevious, CalendarWeekday,
    CalendarWeekdays, CalendarWeeks,
} from "@ui-sdk/svelte/calendar";
export { Checkbox, CheckboxIndicator } from "@ui-sdk/svelte/checkbox";
export { isISODate } from "@ui-sdk/svelte/date";
export { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/svelte/collapsible";
export { parseColor, convertColor } from "@ui-sdk/svelte/color";
export {
    ColorPicker, ColorPickerArea, ColorPickerAreaThumb, ColorPickerInput, ColorPickerSlider, ColorPickerSliderThumb,
    ColorPickerSwatch, ColorPickerSwatches, ColorPickerSwatchItem,
} from "@ui-sdk/svelte/color-picker";
export {
    Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList,
} from "@ui-sdk/svelte/combobox";
export { FileInput, FileInputDropzone, FileInputTrigger } from "@ui-sdk/svelte/file-input";
export { Switch, SwitchThumb } from "@ui-sdk/svelte/switch";
export { Meter, MeterIndicator, MeterTrack } from "@ui-sdk/svelte/meter";
export { Progress, ProgressIndicator, ProgressTrack } from "@ui-sdk/svelte/progress";
export { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/svelte/radio";
export { Select, SelectContent, SelectItem, SelectItemIndicator, SelectLabel, SelectTrigger, SelectValue } from "@ui-sdk/svelte/select";
export { Slider, SliderControl, SliderIndicator, SliderThumb, SliderTrack } from "@ui-sdk/svelte/slider";
export { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/svelte/popover";
export { Toolbar, ToolbarButton, ToolbarSeparator, createToolbarController } from "@ui-sdk/svelte/toolbar";
export { Toggle } from "@ui-sdk/svelte/toggle";
export { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/svelte/tooltip";
export {
    TriggerMenu, TriggerMenuContent, TriggerMenuEmpty, TriggerMenuGroup, TriggerMenuGroupLabel,
    TriggerMenuItem, TriggerMenuList, TriggerMenuStatus, type TextEditorAdapter, type TriggerDefinition,
    type TriggerMenuSelectDetails, type EditorChange, type TextRange, type TokenInsert,
} from "@ui-sdk/svelte/trigger-menu";
export { Drawer, DrawerBackdrop, DrawerContent, DrawerTitle } from "@ui-sdk/svelte/drawer";
export { Tree, TreeItem, TreeItemIndicator, TreeItemLabel, visibleTreeRows } from "@ui-sdk/svelte/tree";
export {
    createMove, createRovingFocus, createViewport, css, live, spatialMove,
    type CanvasRect, type MoveDraft, type MoveMessage, type MoveReason, type MovePoint, type Viewport,
} from "@ui-sdk/core";
