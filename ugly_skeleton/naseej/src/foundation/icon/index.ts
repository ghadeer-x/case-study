/**
 * The Naseej icon catalog. Application code imports icons only from this module.
 *
 * Each name tells what the icon shows, not where the application uses it.
 * To add an icon, add one export here. Do not import an icon package in application code.
 */

// Hugeicons names an icon `CheckmarkCircle02Icon`.
// cspell:words Checkmark

import type { Component } from "svelte";
import MarkIcon from "./mark_icon.svelte";
import SidebarIcon from "./sidebar_icon.svelte";
import ZenIcon from "./zen_icon.svelte";
import {
    AlertCircleIcon as AlertCircleIconData,
    ArrowExpandDiagonal01Icon,
    ArrowLeftDoubleIcon,
    ArrowRight01Icon,
    ArrowRightDoubleIcon,
    ArrowShrink02Icon,
    ArrowUpDownIcon as ArrowUpDownIconData,
    Calendar03Icon,
    ChartLineIcon as ChartLineIconData,
    CheckmarkSquare02Icon,
    ArrowAllDirectionIcon,
    ArrowDown01Icon,
    ArrowLeft01Icon,
    ArrowRight02Icon,
    ArrowUp01Icon,
    CheckmarkCircle02Icon,
    CircleArrowUp01Icon,
    CloudOffIcon as CloudOffIconData,
    CodeIcon as CodeIconData,
    Clock01Icon,
    FitToScreenIcon as FitToScreenIconData,
    Key01Icon,
    ZoomInAreaIcon,
    ZoomOutAreaIcon,
    Copy01Icon,
    Database01Icon,
    Delete02Icon,
    FileImportIcon as FileImportIconData,
    FileExportIcon as FileExportIconData,
    FileTextIcon as FileTextIconData,
    FlashIcon as FlashIconData,
    GridTableIcon as GridTableIconData,
    GripVerticalIcon as GripVerticalIconData,
    HashtagIcon as HashtagIconData,
    HighlighterIcon as HighlighterIconData,
    HistoryIcon as HistoryIconData,
    hugeicon,
    Image01Icon,
    KeyboardIcon as KeyboardIconData,
    Layers01Icon,
    Layout01Icon,
    Link04Icon,
    ListFilterIcon as ListFilterIconData,
    LockIcon as LockIconData,
    ListChecksIcon as ListChecksIconData,
    ListIcon as ListIconData,
    ListOrderedIcon as ListOrderedIconData,
    MessageSquareTextIcon as MessageSquareTextIconData,
    MonitorIcon as MonitorIconData,
    Moon01Icon,
    MoveHorizontalIcon as MoveHorizontalIconData,
    MoreHorizontalSquare01Icon as MoreHorizontalIconData,
    MultiplicationSignCircleIcon,
    MultiplicationSignIcon,
    Note01Icon,
    PencilEdit02Icon,
    PinIcon as PinIconData,
    PlusSignIcon,
    PuzzleIcon,
    QuoteIcon as QuoteIconData,
    Redo03Icon,
    Refresh01Icon,
    Search01Icon,
    ServerStack01Icon,
    Settings02Icon,
    SlidersHorizontalIcon as SlidersHorizontalIconData,
    Tick02Icon,
    SparklesIcon as SparklesIconData,
    SquareArrowRightExitIcon as SquareArrowRightExitData,
    Sun01Icon,
    Table01Icon,
    Tag01Icon,
    TextAlignCenterIcon as TextAlignCenterIconData,
    TextAlignLeftIcon as TextAlignLeftIconData,
    TextAlignRightIcon as TextAlignRightIconData,
    TextBoldIcon as TextBoldIconData,
    TextClearIcon as TextClearIconData,
    TextFontIcon as TextFontIconData,
    TextColorIcon as TextColorIconData,
    TextItalicIcon as TextItalicIconData,
    TextStrikethroughIcon as TextStrikethroughIconData,
    TextUnderlineIcon as TextUnderlineIconData,
    Undo03Icon,
    Upload01Icon,
    UserGroupIcon as UserGroupIconData,
    ViewIcon as ViewIconData,
    ViewOffIcon as ViewOffIconData,
} from "../../vendor/hugeicons/index.js";

// Hugeicons icons.
export const AlertCircleIcon = hugeicon(AlertCircleIconData);
export const ArrowDownIcon = hugeicon(ArrowDown01Icon);
export const CloudOffIcon = hugeicon(CloudOffIconData);
export const CodeIcon = hugeicon(CodeIconData);
export const CrossIcon = hugeicon(MultiplicationSignIcon);
export const DatabaseIcon = hugeicon(Database01Icon);
export const FileImportIcon = hugeicon(FileImportIconData);
export const FileTextIcon = hugeicon(FileTextIconData);
export const GripVerticalIcon = hugeicon(GripVerticalIconData);
export const HighlighterIcon = hugeicon(HighlighterIconData);
export const HistoryIcon = hugeicon(HistoryIconData);
export const ImageIcon = hugeicon(Image01Icon);
export const ListIcon = hugeicon(ListIconData);
export const ListChecksIcon = hugeicon(ListChecksIconData);
export const ListOrderedIcon = hugeicon(ListOrderedIconData);
export const MessageSquareTextIcon = hugeicon(MessageSquareTextIconData);
export const MonitorIcon = hugeicon(MonitorIconData);
export const MoonIcon = hugeicon(Moon01Icon);
export const QuoteIcon = hugeicon(QuoteIconData);
export const RedoIcon = hugeicon(Redo03Icon);
export const SparklesIcon = hugeicon(SparklesIconData);
export const SunIcon = hugeicon(Sun01Icon);
export const TableIcon = hugeicon(Table01Icon);
export const TextAlignCenterIcon = hugeicon(TextAlignCenterIconData);
export const TextAlignLeftIcon = hugeicon(TextAlignLeftIconData);
export const TextAlignRightIcon = hugeicon(TextAlignRightIconData);
export const TextBoldIcon = hugeicon(TextBoldIconData);
export const TextClearIcon = hugeicon(TextClearIconData);
export const TextColorIcon = hugeicon(TextColorIconData);
export const TextItalicIcon = hugeicon(TextItalicIconData);
export const TextStrikethroughIcon = hugeicon(TextStrikethroughIconData);
export const TextUnderlineIcon = hugeicon(TextUnderlineIconData);
export const UndoIcon = hugeicon(Undo03Icon);
export const UploadIcon = hugeicon(Upload01Icon);
export const UserGroupIcon = hugeicon(UserGroupIconData);
export const ArrowUpIcon = hugeicon(ArrowUp01Icon);
/** An arrow that points to the end side in LTR. The caller mirrors it in RTL. */
export const ArrowEndIcon = hugeicon(ArrowRight02Icon);
export const CheckCircleIcon = hugeicon(CheckmarkCircle02Icon);
export const CrossCircleIcon = hugeicon(MultiplicationSignCircleIcon);
export const CircleArrowUpIcon = hugeicon(CircleArrowUp01Icon);
export const DeleteIcon = hugeicon(Delete02Icon);
export const FlashIcon = hugeicon(FlashIconData);
export const CopyLinkIcon = hugeicon(Link04Icon);
/** Three dots in a row. A button with this icon opens a menu of more actions. */
export const MoreHorizontalIcon = hugeicon(MoreHorizontalIconData);
export const PlusIcon = hugeicon(PlusSignIcon);
export const ExtensionsIcon = hugeicon(PuzzleIcon);
export const SummarizeIcon = hugeicon(Note01Icon);
export const HistoryNavigationIcon = hugeicon(ArrowLeft01Icon);
export const RefreshIcon = hugeicon(Refresh01Icon);
export const SearchIcon = hugeicon(Search01Icon);
export const TagIcon = hugeicon(Tag01Icon);
export const LayersIcon = hugeicon(Layers01Icon);
export const LayoutIcon = hugeicon(Layout01Icon);
export const KeyboardIcon = hugeicon(KeyboardIconData);
export const MoveIcon = hugeicon(ArrowAllDirectionIcon);
export const SettingsIcon = hugeicon(Settings02Icon);
export const SquareArrowRightExitIcon = hugeicon(SquareArrowRightExitData);
export const ArrowUpDownIcon = hugeicon(ArrowUpDownIconData);
export const CalendarIcon = hugeicon(Calendar03Icon);
export const CheckIcon = hugeicon(Tick02Icon);
export const CheckSquareIcon = hugeicon(CheckmarkSquare02Icon);
/** An arrow head that points to the end side in LTR. The caller mirrors it in RTL. */
export const ChevronEndIcon = hugeicon(ArrowRight01Icon);
/** Two arrow heads that point to the start side in LTR. The caller mirrors them in RTL. */
export const DoubleChevronStartIcon = hugeicon(ArrowLeftDoubleIcon);
/** Two arrow heads that point to the end side in LTR. The caller mirrors them in RTL. */
export const DoubleChevronEndIcon = hugeicon(ArrowRightDoubleIcon);
export const ClockIcon = hugeicon(Clock01Icon);
/** Shows the whole drawing in its frame. */
export const FitToScreenIcon = hugeicon(FitToScreenIconData);
export const KeyIcon = hugeicon(Key01Icon);
export const ZoomInIcon = hugeicon(ZoomInAreaIcon);
export const ZoomOutIcon = hugeicon(ZoomOutAreaIcon);
export const CopyIcon = hugeicon(Copy01Icon);
export const ExpandDiagonalIcon = hugeicon(ArrowExpandDiagonal01Icon);
export const FileExportIcon = hugeicon(FileExportIconData);
/** Rows and columns of a data table. */
export const GridTableIcon = hugeicon(GridTableIconData);
export const ChartLineIcon = hugeicon(ChartLineIconData);
export const HashtagIcon = hugeicon(HashtagIconData);
/** Three lines of decreasing length. */
export const ListFilterIcon = hugeicon(ListFilterIconData);
export const LockIcon = hugeicon(LockIconData);
/** Arrows to both sides, for a width. */
export const MoveHorizontalIcon = hugeicon(MoveHorizontalIconData);
export const PencilIcon = hugeicon(PencilEdit02Icon);
export const PinIcon = hugeicon(PinIconData);
export const ServerIcon = hugeicon(ServerStack01Icon);
export const ShrinkDiagonalIcon = hugeicon(ArrowShrink02Icon);
export const SlidersIcon = hugeicon(SlidersHorizontalIconData);
export const TextFontIcon = hugeicon(TextFontIconData);
export const ViewIcon = hugeicon(ViewIconData);
export const ViewOffIcon = hugeicon(ViewOffIconData);

// Custom icons in the Hugeicons style.
export { default as DotIcon } from "./dot_icon.svelte";
export { default as RobotFaceIcon } from "./robot_face_icon.svelte";
export { default as ToolboxIcon } from "./toolbox_icon.svelte";
export { default as ZenIcon } from "./zen_icon.svelte";

/*
 * The sidebar icons call `SidebarIcon` as a function to set the `side` prop. This is the internal Svelte 5 call form
 * of a component, not a public API. A Svelte update can change it. `vendor/hugeicons/hugeicon.ts` uses the same form.
 * This form reads each prop once. Put a class that can change on the element that contains the icon.
 */

/** A sidebar at the start side: the left side in LTR, and the right side in RTL. */
export const SidebarStartIcon: Component = (internals) => SidebarIcon(internals, { side: "start" });
/** A sidebar at the end side: the right side in LTR, and the left side in RTL. */
export const SidebarEndIcon: Component = (internals) => SidebarIcon(internals, { side: "end" });

/** The zen icon with the focus dot always on. Use it for the toast that tells that zen mode started. */
export const ZenActiveIcon: Component = (internals) => ZenIcon(internals, { active: true });

/**
 * Makes an icon from a text mark, for example a symbol that the user selected for a record.
 * Use it where a Naseej part takes an icon, for example `<Link icon={markIcon("◈")} label="Personal" />`.
 */
export function markIcon(mark: string): Component {
    return (internals) => MarkIcon(internals, { mark });
}
