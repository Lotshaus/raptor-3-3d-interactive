import { create } from 'zustand'
import type { PartId, ViewMode } from './types'

interface AppState {
  selected: PartId | null
  hovered: PartId | null
  viewMode: ViewMode
  /** 0.2 to 1 */
  throttle: number
  /** Combustion level: 1 = normal running, 0 = engine off. Only the test firing changes it. */
  burn: number
  /** Turbopump speed relative to nominal; null = derive it from the throttle */
  turbo: number | null
  /** Seconds relative to T-0 while a test firing runs, otherwise null */
  firingT: number | null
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
  burn: 1,
  turbo: null,
  firingT: null,
  resetCount: 0,
  select: (selected) => set({ selected, hovered: null }),
  hover: (hovered) => set({ hovered }),
  setViewMode: (viewMode) => set({ viewMode }),
  setThrottle: (value) =>
    set((s) => (s.firingT === null ? { throttle: Math.min(1, Math.max(0.2, value)) } : s)),
  reset: () => set((s) => ({ selected: null, hovered: null, resetCount: s.resetCount + 1 })),
}))
