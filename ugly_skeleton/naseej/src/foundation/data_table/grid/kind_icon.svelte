<!-- @component The icon of one kind of column. It is decorative. The menu and the forms name the kind. -->
<script lang="ts">
  import type { KindId } from '../base/dataset'
  import { CalendarIcon, CheckSquareIcon, ClockIcon, HashtagIcon, TextFontIcon, TagIcon } from '../../icon/index.js'
  const icons = { text: TextFontIcon, number: HashtagIcon, boolean: CheckSquareIcon, date: CalendarIcon, choice: TagIcon, time: ClockIcon }
  let { kind }: { /** The kind to show. */ kind: KindId } = $props()
  const Icon = $derived(icons[kind])
</script>
<Icon/>
