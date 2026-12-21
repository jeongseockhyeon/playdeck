import { create } from 'zustand';
import type { InstallationStatus, LibrarySortField, SortDirection } from '@shared/library/types';
import type { PlatformKey } from '@shared/platforms/types';

export type NavSection = 'library' | 'statistics' | 'favorites' | 'collections' | 'settings';

export interface UiState {
  activeNav: NavSection;
  isSidebarCollapsed: boolean;
  searchQuery: string;
  sortBy: LibrarySortField;
  sortDirection: SortDirection;
  platformFilter: PlatformKey | 'all';
  statusFilter: InstallationStatus | 'all';
  selectedCollectionId: string | null;
  selectedGameId: string | null;
  libraryScrollTop: number;
  setActiveNav: (nav: NavSection) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setSearchQuery: (query: string) => void;
  setSortBy: (sortBy: LibrarySortField) => void;
  setSortDirection: (direction: SortDirection) => void;
  setPlatformFilter: (platform: PlatformKey | 'all') => void;
  setStatusFilter: (status: InstallationStatus | 'all') => void;
  setSelectedCollectionId: (collectionId: string | null) => void;
  setSelectedGameId: (gameId: string | null) => void;
  setLibraryScrollTop: (scrollTop: number) => void;
  resetLibraryFilters: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  activeNav: 'library',
  isSidebarCollapsed: false,
  searchQuery: '',
  sortBy: 'NAME',
  sortDirection: 'ASC',
  platformFilter: 'all',
  statusFilter: 'all',
  selectedCollectionId: null,
  selectedGameId: null,
  libraryScrollTop: 0,
  setActiveNav: (activeNav) => set({ activeNav }),
  toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ isSidebarCollapsed: collapsed }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setSortBy: (sortBy) => set({ sortBy }),
  setSortDirection: (sortDirection) => set({ sortDirection }),
  setPlatformFilter: (platformFilter) => set({ platformFilter }),
  setStatusFilter: (statusFilter) => set({ statusFilter }),
  setSelectedCollectionId: (selectedCollectionId) => set({ selectedCollectionId }),
  setSelectedGameId: (selectedGameId) => set({ selectedGameId }),
  setLibraryScrollTop: (libraryScrollTop) => set({ libraryScrollTop }),
  resetLibraryFilters: () =>
    set({
      searchQuery: '',
      sortBy: 'NAME',
      sortDirection: 'ASC',
      platformFilter: 'all',
      statusFilter: 'all'
    })
}));
