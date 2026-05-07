export interface Song {
  id: number;
  title: string;
  artist: string;
  album: string;
  artwork: string;
  previewUrl: string;
  duration?: number;
}

export interface OfflineSong extends Song {
  isCached: boolean;
  cachedAt: number;
}
