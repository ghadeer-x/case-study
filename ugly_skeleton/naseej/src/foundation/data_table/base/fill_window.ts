/** Take the rest of the page out of reach while the table fills the window. @module */

/** Everything outside `element` becomes inert until the returned function runs. Live regions keep speaking. */
export function isolateFromPage(element: HTMLElement) {
  const changed: HTMLElement[] = []
  for (let child = element; child.parentElement && child !== document.body; child = child.parentElement) {
    for (const sibling of child.parentElement.children) {
      if (sibling === child || !(sibling instanceof HTMLElement) || sibling.inert || sibling.matches('[aria-live],[role=status],[role=alert]')) continue
      sibling.inert = true
      changed.push(sibling)
    }
  }
  return () => {
    for (const sibling of changed) sibling.inert = false
  }
}
