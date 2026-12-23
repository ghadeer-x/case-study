/**
 * Single vendor adapter boundary for `svelte-sonner`.
 * Foundation toast components import `svelte-sonner` only through this module.
 * @module
 */
import { Toaster, toast } from "svelte-sonner";

export { Toaster, toast };

export function activeToastCount(): number {
  return toast.getActiveToasts().length;
}

export function dismissAllToasts(): void {
  toast.dismiss();
}
