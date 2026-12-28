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
  /** The flight list is open in the side panel */
  flightsOpen: boolean
  /** Increments on every reset so the camera flies home even when nothing is selected */
  resetCount: number
  select: (id: PartId) => void
  hover: (id: PartId | null) => void
  setViewMode: (mode: ViewMode) => void
  setThrottle: (value: number) => void
  setFlightsOpen: (open: boolean) => void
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
  flightsOpen: false,
  resetCount: 0,
  // The firing panel has no way back from a selected part, so the selection is locked while it is open
  select: (selected) => set((s) => (s.firingT === null ? { selected, hovered: null } : s)),
  hover: (hovered) => set({ hovered }),
  setViewMode: (viewMode) => set({ viewMode }),
  setThrottle: (value) =>
    set((s) => (s.firingT === null ? { throttle: Math.min(1, Math.max(0.2, value)) } : s)),
  setFlightsOpen: (flightsOpen) => set({ flightsOpen }),
  reset: () => set((s) => ({ selected: null, hovered: null, resetCount: s.resetCount + 1 })),
}))
