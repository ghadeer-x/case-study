<!-- @component Confirm one destructive change. The text names what disappears and how much of it. -->
<script lang="ts">
  import TableDialog from './table_dialog.svelte'
  import type { Translate } from '../labels'
  import { PrimaryButton, SecondaryButton } from '../../button/index.js'

  let { title, body, t, confirm, close }: {
    /** What will be deleted. */ title: string
    /** What that means. */ body: string
    /** Table texts. */ t: Translate
    /** Delete it. */ confirm: () => void
    /** Keep it. */ close: () => void
  } = $props()
</script>

<TableDialog {title} {t} {close} width="26rem" initialFocus="[data-cancel]">
  <p class="text-muted-foreground">{body}</p>
  {#snippet actions()}
    <SecondaryButton data-cancel size="sm" label={t('cancel')} onclick={close}/>
    <PrimaryButton size="sm" intent="destructive" label={t('delete')} onclick={() => { confirm(); close() }}/>
  {/snippet}
</TableDialog>
