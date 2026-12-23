/** Shared Tailwind colors for the standalone editor and the Naseej story frame. @module */
const paper='light-dark(#ffffff,#202422)'
const ink='light-dark(#252d2a,#eef1ef)'
const muted='light-dark(#f1f3ef,#2b312e)'
const border='light-dark(#e3e6e1,#39423d)'
const primary='light-dark(#216147,#9edcb9)'
export default {
 theme:{extend:{colors:{
   background:paper,foreground:ink,primary,
   page:'light-dark(#ffffff,#191919)',
   'page-ink':'light-dark(#252529,#f1f1f2)',
   'page-muted':'light-dark(#f5f5f6,#262627)',
   'page-secondary':'light-dark(#66666e,#b5b5bd)',
   'page-line':'light-dark(#e7e7ea,#363639)',
   'page-accent':'light-dark(#7041d8,#b39aff)',
   'page-on-accent':'light-dark(#ffffff,#1f1336)',
   'page-hover':'light-dark(#f2edff,#342945)',
   'primary-foreground':'light-dark(#ffffff,#10291f)',
   secondary:muted,'secondary-foreground':ink,muted,
   'muted-foreground':'light-dark(#58675e,#b1bdb6)',
   border,input:border,ring:primary,destructive:'light-dark(#a43135,#ffa8a5)',
   accent:'light-dark(#e1efe8,#254437)','accent-foreground':primary,
   popover:paper,'popover-foreground':ink,
   'ui-canvas':'light-dark(#f9f9f6,#191d1b)','ui-surface-1':paper,
   'ui-surface-2':muted, 'ui-link':primary,
   'ui-button-destructive':'light-dark(#a43135,#ffa8a5)','ui-button-destructive-on-fill':'light-dark(#ffffff,#3b0c0e)',
   'ui-button-destructive-tint':'light-dark(#f8e6e6,#42201f)','ui-red-on-tint':'light-dark(#8a2226,#ffc4c1)',
   // Series that tell groups apart, such as owners in a diagram. Always pair them with a written name.
   'ui-series-1':'light-dark(#2b67a8,#8cbcf0)','ui-series-2':'light-dark(#a85400,#f5b26b)',
   'ui-series-3':'light-dark(#7041d8,#b39aff)','ui-series-4':'light-dark(#216147,#9edcb9)',
   'ui-series-5':'light-dark(#66706b,#a9b3ae)',
   sidebar:paper,'sidebar-foreground':ink,'sidebar-border':border,
   'sidebar-accent':muted,'sidebar-accent-foreground':ink,'sidebar-ring':primary,
 }}}
}
