/** Data that an owner can share with the client without exposing its editor or repository. @module */
export type CommandTarget = Readonly<{kind:string; id:string}>

export type ContextFrame = CommandTarget & Readonly<{
  label:string
  /** Ordered IDs of actions this owner recommends for the target. */
  capabilities:readonly string[]
}>

export type ContextSubject = Readonly<{
  frame:ContextFrame
  description:string
  defaultCommand:string
}>

export type CommandInvocation = Readonly<{target:CommandTarget}>
