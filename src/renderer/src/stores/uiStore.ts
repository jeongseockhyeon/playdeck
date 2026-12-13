import { create } from 'zustand';

export type NavSection = 'library' | 'statistics' | 'favorites' | 'collections' | 'settings';

export interface UiState {
  activeNav: NavSection;
  isSidebarCollapsed: boolean;
  setActiveNav: (nav: NavSection) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  activeNav: 'library',
  isSidebarCollapsed: false,
  setActiveNav: (activeNav) => set({ activeNav }),
  toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ isSidebarCollapsed: collapsed })
}));
