import type { DeskId } from '../model'
import type { Desk } from './desk'
import { WIKIPEDIA_DESK } from './wikipedia.ts'
import { HACKER_NEWS_DESK } from './hackernews.ts'
import { GDELT_DESK } from './gdelt.ts'

export const DESKS: readonly Desk[] = [WIKIPEDIA_DESK, GDELT_DESK, HACKER_NEWS_DESK]

export function deskById(id: DeskId | undefined): Desk | undefined {
  return id ? DESKS.find(desk => desk.id === id) : undefined
}

export type { Desk, DeskContext, DeskResult } from './desk'
