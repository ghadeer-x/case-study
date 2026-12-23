/**
 * The Naseej breadcrumb. Application code imports the breadcrumb parts only from this module.
 *
 * Put the parts in this order: `Breadcrumb` > `BreadcrumbList` > `BreadcrumbItem` > `BreadcrumbLink` or
 * `BreadcrumbPage`. Put a `BreadcrumbSeparator` between two items.
 *
 * - `Breadcrumb` needs a translated `label`.
 * - The parts follow the `dir` of the document. Set `dir` on `Breadcrumb` only if the breadcrumb has a different
 *   direction.
 * - The default separator is an arrow that mirrors in RTL. To use a different separator, give it as the child.
 * - The module does not export the shadcn ellipsis. Its "More" label is fixed English text, and its `aria-hidden`
 *   hides that label from screen readers. Add a Naseej ellipsis when the application needs one.
 */

export { default as Breadcrumb } from "./breadcrumb.svelte";
export { default as BreadcrumbPage } from "./breadcrumb_page.svelte";
export {
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbSeparator,
} from "../../vendor/shadcn/components/ui/breadcrumb/index.js";
