/** Merge conditional shadcn classes with Tailwind precedence. @module */
import {clsx,type ClassValue} from 'clsx'
import {twMerge} from 'tailwind-merge'
export { tv } from 'tailwind-variants'
export function cn(...inputs:ClassValue[]){return twMerge(clsx(inputs))}
