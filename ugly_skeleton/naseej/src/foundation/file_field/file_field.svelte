<!-- @component Choose a local file for immediate reading. Supply a drop hint to accept drag and drop as well. -->
<script lang="ts">
  import { FileInput, FileInputDropzone, FileInputTrigger } from '../../vendor/ui_sdk/index.js'
  import { buttonVariants } from '../../vendor/shadcn/components/ui/button/index.js'
  import { UploadIcon } from '../icon/index.js'

  let { label, accept, fileName, dropHint, disabled, onFile, onReject }: {
    /** The visible action that opens the system picker. */ label: string
    /** Comma-separated MIME types or extensions the reader accepts. */ accept: string
    /** The filename the reader is previewing, if shown beside the button. */ fileName?: string
    /** A translated instruction for a drop target surrounding the trigger. */ dropHint?: string
    /** Prevent selection while the surrounding action is locked. */ disabled?: boolean
    /** Read the selected file. The picker stays empty so a retry can choose it again. */ onFile: (file: File) => void
    /** Tell the reader which file failed the picker checks. */ onReject: (file: File) => void
  } = $props()
  const id = $props.id()
</script>

<FileInput {accept} {disabled} announcement={() => null} class="min-w-0"
  onValueChange={([file], details) => {
    // The reader owns the file. Retaining it in the picker would suppress a repeat choice.
    details.cancel()
    if (file && !details.rejected.length) onFile(file)
  }}
  onReject={([rejected]) => { if (rejected) onReject(rejected.file) }}>
  {#if dropHint}
    <FileInputDropzone class="relative grid justify-items-center gap-2 rounded-lg border border-dashed border-border px-4 py-8 text-center hover:bg-muted/50 data-dragging:border-ring data-dragging:bg-muted/60 data-drag-reject:border-destructive">
      <FileInputTrigger data-file-trigger aria-describedby={id}
        class={buttonVariants({ variant: 'ghost', class: 'h-auto max-w-full cursor-pointer flex-col gap-2 rounded-lg whitespace-normal text-muted-foreground after:absolute after:inset-0 rtl:text-base' })}>
        <UploadIcon class="size-6"/>
        <span class="font-medium text-foreground">{label}</span>
      </FileInputTrigger>
      <span {id} class="text-xs text-muted-foreground rtl:text-sm">{dropHint}</span>
    </FileInputDropzone>
  {:else}
    <div class="flex min-w-0 flex-wrap items-center gap-2">
      <FileInputTrigger data-file-trigger aria-describedby={fileName ? id : undefined}
        class={buttonVariants({ variant: 'outline', class: 'h-auto min-h-10 max-w-full cursor-pointer py-2 whitespace-normal rtl:text-base pointer-coarse:min-h-11' })}>
        <UploadIcon/>{label}
      </FileInputTrigger>
      <span {id} role="status" class="min-w-0 truncate text-sm text-muted-foreground rtl:text-base"><bdi>{fileName ?? ''}</bdi></span>
    </div>
  {/if}
</FileInput>
