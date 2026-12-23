/** Exercise the same popup and option a reader uses, including inside dialogs. @module */
import type { StoryContext } from '@storybook/svelte-vite'
import { waitFor, within } from 'storybook/test'

/** Choose a value or find an option by its visible label. */
export async function choose(user: StoryContext['userEvent'], trigger: HTMLElement, choice: string | RegExp) {
  await user.click(trigger)
  const option = await waitFor(() => {
    const list = trigger.ownerDocument.getElementById(trigger.getAttribute('aria-controls') ?? '')
    if (!list) throw Error('The select did not open')
    if (typeof choice !== 'string') return within(list).getByRole('option', { name: choice })
    const match = within(list).getAllByRole('option').find(item => item.dataset.value === choice)
    if (!match) throw Error('No visible option for ' + choice)
    return match
  })
  await user.click(option)
}
