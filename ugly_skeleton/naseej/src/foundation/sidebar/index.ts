/**
 * The sidebar parts. Import them as one namespace, as in shadcn:
 *
 * ```svelte
 * import * as Sidebar from "./index.js";
 *
 * <Sidebar.Root ...>
 *     <Sidebar.Header>...</Sidebar.Header>
 *     <Sidebar.Content>
 *         <Sidebar.Group>
 *             <Sidebar.List><Sidebar.Link ... /><Sidebar.Button ... /></Sidebar.List>
 *         </Sidebar.Group>
 *     </Sidebar.Content>
 *     <Sidebar.Footer>...</Sidebar.Footer>
 * </Sidebar.Root>
 * ```
 *
 * `Root`, `Header`, `Content`, `Footer`, `List`, `Link`, and `Button` are Naseej parts. The other parts are the shadcn parts. These
 * shadcn parts do not read the sidebar context, so `Root` does not mount the shadcn provider. The caller owns the width
 * and the layout of the panel.
 */

export { default as Root } from "./sidebar.svelte";
export { default as Button } from "./sidebar_button.svelte";
export { default as Content } from "./sidebar_content.svelte";
export { default as Footer } from "./sidebar_footer.svelte";
export { default as Header } from "./sidebar_header.svelte";
export { default as Link, sidebarRowCorners } from "./sidebar_link.svelte";
export { default as List } from "./sidebar_list.svelte";
export {
    Group,
    GroupContent,
    GroupLabel,
    Separator,
} from "../../vendor/shadcn/components/ui/sidebar/index.js";
