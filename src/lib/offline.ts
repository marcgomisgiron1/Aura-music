import { Song, OfflineSong } from '../types';

const CACHE_NAME = 'aura-music-cache-v1';
const METADATA_KEY = 'aura-music-metadata';

// Save metadata to localStorage because Cache API only stores Request/Response
const saveMetadata = (songs: OfflineSong[]) => {
  localStorage.setItem(METADATA_KEY, JSON.stringify(songs));
};

const getMetadata = (): OfflineSong[] => {
  const data = localStorage.getItem(METADATA_KEY);
  return data ? JSON.parse(data) : [];
};

export const downloadSong = async (song: Song): Promise<void> => {
  const cache = await caches.open(CACHE_NAME);
  
  // Fetch and cache the audio
  await cache.add(song.previewUrl);
  
  // Fetch and cache the artwork
  await cache.add(song.artwork);

  // Update metadata
  const metadata = getMetadata();
  const exists = metadata.find(s => s.id === song.id);
  
  if (!exists) {
    const offlineSong: OfflineSong = {
      ...song,
      isCached: true,
      cachedAt: Date.now()
    };
    saveMetadata([...metadata, offlineSong]);
  }
};

export const deleteCachedSong = async (songId: number): Promise<void> => {
  const metadata = getMetadata();
  const song = metadata.find(s => s.id === songId);
  
  if (song) {
    const cache = await caches.open(CACHE_NAME);
    await cache.delete(song.previewUrl);
    await cache.delete(song.artwork);
    
    saveMetadata(metadata.filter(s => s.id !== songId));
  }
};

export const getOfflineSongs = (): OfflineSong[] => {
  return getMetadata();
};

export const isSongCached = (songId: number): boolean => {
  return getMetadata().some(s => s.id === songId);
};
