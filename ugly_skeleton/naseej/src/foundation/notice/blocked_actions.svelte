<!-- @component List the actions a rule holds back, each with what a person can do about it. -->
<script lang="ts">
  /** An action held back for now, with each reason in every locale. */
  type HeldAction = Readonly<{ id: string; label: string; reasons: readonly Readonly<{ key: string; label: Readonly<Record<string, string>> }>[] }>

  let { actions, heading, locale }: {
    /** Refused for now, never for a missing grant. */ actions: readonly HeldAction[]
    /** Says that the list is about unavailable actions. */ heading: string
    /** Language of the reasons. */ locale: string
  } = $props()
  const id = $props.id()
</script>

{#if actions.length}
  <div class="min-w-0 py-1">
    <p id={id} class="text-xs text-muted-foreground rtl:text-sm">{heading}</p>
    <ul aria-labelledby={id} class="mt-1 grid gap-1">
      {#each actions as action (action.id)}
        <li class="min-w-0 wrap-anywhere">
          <bdi class="font-medium text-muted-foreground">{action.label}</bdi>
          {#each action.reasons as reason (reason.key)}
            <span class="block text-foreground">{reason.label[locale]}</span>
          {/each}
        </li>
      {/each}
    </ul>
  </div>
{/if}
