import { create } from 'zustand'
import type { PartId, ViewMode } from './types'

interface AppState {
  selected: PartId | null
  hovered: PartId | null
  viewMode: ViewMode
  /** 0.2 to 1 */
  throttle: number
  /** Increments on every reset so the camera flies home even when nothing is selected */
  resetCount: number
  select: (id: PartId) => void
  hover: (id: PartId | null) => void
  setViewMode: (mode: ViewMode) => void
  setThrottle: (value: number) => void
  reset: () => void
}

export const useApp = create<AppState>((set) => ({
  selected: null,
  hovered: null,
  viewMode: 'pbr',
  throttle: 1,
  resetCount: 0,
  select: (selected) => set({ selected, hovered: null }),
  hover: (hovered) => set({ hovered }),
  setViewMode: (viewMode) => set({ viewMode }),
  setThrottle: (value) => set({ throttle: Math.min(1, Math.max(0.2, value)) }),
  reset: () => set((s) => ({ selected: null, hovered: null, resetCount: s.resetCount + 1 })),
}))
