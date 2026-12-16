import type { DiscoveredGameCandidate, PlatformKey } from '@shared/platforms/types';

export type InstallationSourceType = 'PLATFORM' | 'MANUAL';
export type InstallationStatus = 'INSTALLED' | 'MISSING' | 'UNVERIFIED';
export type LaunchStatus = 'AVAILABLE' | 'UNAVAILABLE' | 'UNKNOWN';

export interface GameInstallationDto {
  id: string;
  gameId: string;
  platformId: string | null;
  platformKey: PlatformKey;
  sourceType: InstallationSourceType;
  platformGameId: string | null;
  installationPath: string;
  executablePath: string | null;
  launchOptions: string | null;
  workingDirectory: string | null;
  installationStatus: InstallationStatus;
  launchStatus: LaunchStatus;
  lastVerifiedAt: string | null;
}

export interface GameSummaryDto {
  id: string;
  title: string;
  defaultInstallationId: string | null;
  isFavorite: boolean;
  coverImagePath: string | null;
  installations: GameInstallationDto[];
  collectionIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type LibrarySortField = 'NAME' | 'CREATED_AT' | 'UPDATED_AT';
export type SortDirection = 'ASC' | 'DESC';

export interface LibraryQueryOptions {
  search?: string;
  favoritesOnly?: boolean;
  collectionId?: string;
  platformKey?: PlatformKey;
  installationStatus?: InstallationStatus;
  sortBy?: LibrarySortField;
  sortDirection?: SortDirection;
}

export interface ManualGameRegistrationInput {
  title: string;
  executablePath: string;
  launchOptions?: string | null;
  workingDirectory?: string | null;
  artworkPath?: string | null;
}

export interface CollectionDto {
  id: string;
  name: string;
  description: string | null;
  sortOrder: number;
  gameCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCollectionInput {
  name: string;
  description?: string | null;
}

export interface DiscoveryAmbiguityCandidate {
  candidate: DiscoveredGameCandidate;
  matchingGames: Array<{
    gameId: string;
    title: string;
    hasManualInstallation: boolean;
  }>;
  reason: 'TITLE_MATCH_EXISTING_GAME' | 'SIMILAR_MANUAL_GAME';
}

export interface ResolveDiscoveryAmbiguityInput {
  candidate: DiscoveredGameCandidate;
  resolution: 'LINK_TO_EXISTING' | 'CREATE_SEPARATE';
  targetGameId?: string;
}

export interface DiscoverySyncReport {
  addedCount: number;
  updatedCount: number;
  markedMissingCount: number;
  preservedManualCount: number;
  ambiguousCandidates: DiscoveryAmbiguityCandidate[];
}
