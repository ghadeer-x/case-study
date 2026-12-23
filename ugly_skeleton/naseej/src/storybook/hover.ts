import { HOVER_MENU_OPEN_DELAY_MS } from "../foundation/menu/base/menu_timing.js";

/** Two times the open delay, so that a slow test browser also passes the delay before the assertion. */
const PAST_OPEN_DELAY_MS = HOVER_MENU_OPEN_DELAY_MS * 2;

/** Waits longer than the open delay of a `HoverMenu`. Use it before you assert that a menu did not open. */
export function pastOpenDelay(): Promise<void> {
    return new Promise((resolve) => {
        setTimeout(resolve, PAST_OPEN_DELAY_MS);
    });
}
