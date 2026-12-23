/**
 * A safe area around the parts that a pointer hover keeps open. When the pointer leaves a part, the part stays open
 * while the pointer is near it. The part closes only after the pointer moves out of the safe area, or out of the
 * window. A user can then overshoot an edge, for example to grab a resize divider or a scroll bar, and the part
 * stays open.
 *
 * `PointerSafeArea` is a class for a controller that shares one area across several elements. Example: the sidebar
 * preview, where the edge, the top bar control, and the panel share one close timer.
 *
 * The libraries do not give this area. The UI SDK `createSafeArea` and the bits-ui `SafePolygon` are internal, and
 * they cover only the path from a trigger to its popup, as a triangle. They do not cover a pointer that leaves the
 * popup itself. `HoverMenu` gets the bits-ui area through the hover card, so it does not use this module.
 * `ExpandableNotice` closes at the moment the pointer leaves it, by design, so it does not use this module.
 *
 * Rules:
 * - Use this safe area for a hover part that the user must reach past its edge, for example a panel with a resize
 *   divider or a scroll bar. Use the same margin for all parts that use it.
 * - If a library part gives its own safe area, use the library part. Example: the bits-ui hover card. (AGENTS.md)
 * - Ignore touch pointers. A touch has no hover.
 * - Remove the window listeners and the timer when the pointer enters again, when the part closes, and when the
 *   owner stops. (handbook/development/memory.md)
 * - Keep this module general. It has no product words and no imports of an area or the shell. (AGENTS.md)
 *
 * Not here:
 * - The decision to close. The owner gives it in `onExit`.
 * - The decision to open. The owner opens the part on its own events.
 *
 * @module
 */
/** The distance in CSS pixels around a part where the pointer keeps the part open. */
export const POINTER_SAFE_MARGIN_PX = 24;

type SafeAreaOptions = {
    /** Closes the part. It runs after the pointer leaves the safe area, and after the delay. */
    onExit: () => void;
    /** The time in milliseconds after the pointer leaves the safe area, before `onExit`. */
    delay?: number;
};

/** Watches the pointer after it leaves a part, and calls `onExit` when the pointer is no longer near the part. */
export class PointerSafeArea {
    readonly #onExit: () => void;
    readonly #delay: number;
    #elements: readonly Element[] = [];
    #timer = 0;
    #watching = false;

    constructor({ onExit, delay = 0 }: SafeAreaOptions) {
        this.#onExit = onExit;
        this.#delay = delay;
    }

    /** Starts the watch after a pointer leave. The safe area is around each of the `elements`. */
    watch = (elements: readonly (Element | false | null | undefined)[], event: PointerEvent): void => {
        this.#elements = elements.filter((element): element is Element => element instanceof Element);
        if (!this.#watching) {
            window.addEventListener("pointermove", this.#move);
            document.documentElement.addEventListener("pointerleave", this.#schedule);
            this.#watching = true;
        }
        this.#move(event);
    };

    /** Stops the watch with no call to `onExit`. */
    cancel = (): void => {
        window.clearTimeout(this.#timer);
        this.#timer = 0;
        if (!this.#watching) return;
        window.removeEventListener("pointermove", this.#move);
        document.documentElement.removeEventListener("pointerleave", this.#schedule);
        this.#watching = false;
    };

    #move = (event: PointerEvent): void => {
        if (!this.#near(event.clientX, event.clientY)) {
            this.#schedule();
            return;
        }
        window.clearTimeout(this.#timer);
        this.#timer = 0;
    };

    #schedule = (): void => {
        if (this.#timer) return;
        this.#timer = window.setTimeout(() => {
            this.cancel();
            this.#onExit();
        }, this.#delay);
    };

    #near(pointerX: number, pointerY: number): boolean {
        const margin = POINTER_SAFE_MARGIN_PX;
        return this.#elements.some((element) => {
            const { left, right, top, bottom } = element.getBoundingClientRect();
            const inX = pointerX >= left - margin && pointerX <= right + margin;
            return inX && pointerY >= top - margin && pointerY <= bottom + margin;
        });
    }
}
