/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  Play, 
  Pause, 
  Download, 
  Trash2, 
  Wifi, 
  WifiOff, 
  SkipBack, 
  SkipForward, 
  Volume2,
  Music,
  Heart,
  CloudDownload,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Song, OfflineSong } from './types';
import { downloadSong, deleteCachedSong, getOfflineSongs, isSongCached } from './lib/offline';

// --- Atmospheric Background Component ---
const Atmosphere = () => (
  <div className="fixed inset-0 -z-10 overflow-hidden bg-[#0a0502]">
    <motion.div 
      animate={{
        scale: [1, 1.2, 1],
        opacity: [0.3, 0.5, 0.3],
        x: [0, 50, 0],
        y: [0, 30, 0],
      }}
      transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
      className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] rounded-full bg-[#ff4e00] blur-[100px]"
    />
    <motion.div 
      animate={{
        scale: [1, 1.3, 1],
        opacity: [0.2, 0.4, 0.2],
        x: [0, -40, 0],
        y: [0, -60, 0],
      }}
      transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
      className="absolute bottom-[-10%] right-[-10%] w-[70%] h-[70%] rounded-full bg-[#3a1510] blur-[120px]"
    />
    <div className="absolute inset-0 bg-black/40 backdrop-blur-[20px]" />
  </div>
);

// --- Main App Component ---
export default function App() {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Song[]>([]);
  const [offlineSongs, setOfflineSongs] = useState<OfflineSong[]>([]);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [activeTab, setActiveTab] = useState<'explore' | 'offline'>('explore');
  const [isDownloading, setIsDownloading] = useState<number | null>(null);
  const [volume, setVolume] = useState(0.8);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Sync online status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Load offline songs on start
  useEffect(() => {
    setOfflineSongs(getOfflineSongs());
  }, []);

  // Sync playback on song change
  useEffect(() => {
    const audio = audioRef.current;
    if (audio && currentSong) {
      // Importante: No recargar si es el mismo URL para evitar cortes
      if (audio.src !== currentSong.previewUrl) {
        setIsLoading(true);
        audio.src = currentSong.previewUrl;
        audio.load();
      }
      
      audio.volume = volume;
      
      if (isPlaying) {
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(error => {
            console.error("Error al reproducir:", error);
            setIsPlaying(false);
          });
        }
      }
    }
  }, [currentSong]);

  // Sincronizar estado de play/pause
  useEffect(() => {
    const audio = audioRef.current;
    if (audio && currentSong) {
      if (isPlaying) {
        audio.play().catch(() => setIsPlaying(false));
      } else {
        audio.pause();
      }
    }
  }, [isPlaying]);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
      setIsLoading(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return '0:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    try {
      const response = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(searchQuery)}&media=music&entity=song&limit=50`);
      const data = await response.json();
      
      const mappedSongs: Song[] = data.results.map((item: any) => ({
        id: item.trackId,
        title: item.trackName,
        artist: item.artistName,
        album: item.collectionName,
        artwork: item.artworkUrl100.replace('100x100', '600x600'),
        previewUrl: item.previewUrl,
        duration: item.trackTimeMillis / 1000
      }));
      
      setSearchResults(mappedSongs);
      setActiveTab('explore');
    } catch (err) {
      console.error("Search failed", err);
    }
  };

  const handleDownload = async (song: Song) => {
    setIsDownloading(song.id);
    try {
      await downloadSong(song);
      setOfflineSongs(getOfflineSongs());
    } finally {
      setIsDownloading(null);
    }
  };

  const handleDelete = async (id: number) => {
    await deleteCachedSong(id);
    setOfflineSongs(getOfflineSongs());
    if (currentSong?.id === id) {
      setIsPlaying(false);
      setCurrentSong(null);
    }
  };

  const togglePlay = (song: Song) => {
    if (currentSong?.id === song.id) {
      setIsPlaying(!isPlaying);
    } else {
      setCurrentSong(song);
      setIsPlaying(true);
    }
  };

  return (
    <div id="aura-app" className="min-h-screen text-white/90 selection:bg-[#ff4e00]/30 font-sans">
      <Atmosphere />
      <audio 
        id="audio-source"
        ref={audioRef} 
        crossOrigin="anonymous"
        onEnded={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onWaiting={() => setIsLoading(true)}
        onCanPlay={() => setIsLoading(false)}
      />

      {/* Header */}
      <header id="header" className="sticky top-0 z-50 px-6 py-4 flex items-center justify-between backdrop-blur-md bg-black/40 border-b border-white/5">
        <div id="logo-section" className="flex items-center gap-2 cursor-pointer" onClick={() => setActiveTab('explore')}>
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#ff4e00] to-[#3a1510] flex items-center justify-center shadow-lg">
            <Music className="w-6 h-6 text-white" />
          </div>
          <span className="font-display text-2xl tracking-tighter uppercase hidden sm:block">Aura</span>
        </div>

        <form id="search-section" onSubmit={handleSearch} className="flex-1 max-w-xl mx-4 group">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 group-focus-within:text-[#ff4e00] transition-colors" />
            <input 
              id="search-input"
              type="text"
              placeholder="Encuentra tu próxima obsesión..."
              className="w-full bg-white/5 border border-white/10 rounded-full py-2.5 pl-10 pr-4 outline-none focus:border-[#ff4e00]/50 focus:bg-white/10 transition-all placeholder:text-white/20 text-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              disabled={!isOnline && activeTab === 'explore'}
            />
          </div>
        </form>

        <div id="nav-buttons" className="flex items-center gap-4 text-xs font-bold uppercase tracking-widest">
          <button 
            id="btn-explore"
            onClick={() => setActiveTab('explore')}
            className={`px-4 py-2 rounded-full transition-all border ${activeTab === 'explore' ? 'bg-white/10 border-white/20 text-white' : 'border-transparent text-white/40 hover:text-white'}`}
          >
            Explorar
          </button>
          <button 
            id="btn-offline"
            onClick={() => setActiveTab('offline')}
            className={`px-4 py-2 rounded-full transition-all flex items-center gap-2 border ${activeTab === 'offline' ? 'bg-white/10 border-white/20 text-white' : 'border-transparent text-white/40 hover:text-white'}`}
          >
            Biblioteca
            {offlineSongs.length > 0 && (
              <span className="bg-[#ff4e00] text-[10px] px-1.5 rounded-full">
                {offlineSongs.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Grid */}
      <main id="main-content" className="max-w-7xl mx-auto px-6 pt-10 pb-40">
        <div id="view-header" className="mb-10">
          <h1 className="text-4xl font-display uppercase tracking-wider">
            {activeTab === 'explore' 
              ? (searchResults.length > 0 ? `Resultados: ${searchQuery}` : "Tendencias Globales") 
              : "Canciones Guardadas"}
          </h1>
          <div className="w-20 h-1 bg-[#ff4e00] mt-4 rounded-full" />
        </div>

        {!isOnline && activeTab === 'explore' && searchResults.length === 0 && (
          <div id="offline-empty-state" className="flex flex-col items-center justify-center py-24 text-center gap-6">
            <WifiOff className="w-16 h-16 text-white/20 animate-pulse" />
            <div className="max-w-xs">
              <h2 className="text-xl font-bold uppercase">Sin Conexión</h2>
              <p className="text-white/40 text-sm mt-2 font-medium">Conéctate a internet para descubrir música nueva o reproduce lo que ya tienes guardado.</p>
            </div>
            <button 
              onClick={() => setActiveTab('offline')}
              className="px-8 py-3 bg-[#ff4e00] text-black font-black uppercase text-xs tracking-widest rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-all"
            >
              Ir a mi biblioteca
            </button>
          </div>
        )}

        <div id="music-grid" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-8">
          <AnimatePresence mode="popLayout">
            {(activeTab === 'explore' ? searchResults : offlineSongs).map((song, i) => {
              const cached = isSongCached(song.id);
              const active = currentSong?.id === song.id;

              return (
                <motion.div 
                  id={`song-${song.id}`}
                  key={song.id}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ delay: i * 0.04 }}
                  className="group relative cursor-pointer"
                  onClick={() => togglePlay(song)}
                >
                  <div id={`cover-container-${song.id}`} className="aspect-square rounded-[2rem] overflow-hidden relative shadow-2xl bg-white/5 border border-white/5 group-hover:border-[#ff4e00]/50 transition-all duration-500">
                    <img 
                      src={song.artwork} 
                      alt={song.title} 
                      loading="lazy"
                      className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 ${active && isPlaying ? 'brightness-110 saturate-150' : 'brightness-90 group-hover:brightness-100'}`}
                    />
                    
                    <div id={`overlay-${song.id}`} className={`absolute inset-0 bg-black/40 transition-opacity flex items-center justify-center ${active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                      <div className="w-16 h-16 rounded-full bg-[#ff4e00] text-white flex items-center justify-center scale-90 group-hover:scale-100 transition-all shadow-2xl shadow-[#ff4e00]/40">
                        {active && isPlaying ? (
                          isLoading ? <Loader2 className="w-8 h-8 animate-spin" /> : <Pause className="w-8 h-8 fill-current" />
                        ) : <Play className="w-8 h-8 ml-1 fill-current" />}
                      </div>
                    </div>

                    <div className="absolute bottom-4 left-4 right-4 flex justify-between items-center opacity-0 group-hover:opacity-100 transition-opacity translate-y-2 group-hover:translate-y-0 duration-300">
                      <span className="bg-black/60 backdrop-blur-md px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider text-white/60">
                        HD Preview
                      </span>
                    </div>

                    {cached && (
                      <div id={`cached-icon-${song.id}`} className="absolute top-4 right-4 bg-green-500/90 p-1.5 rounded-full shadow-lg border border-white/20">
                        <CloudDownload className="w-3.5 h-3.5 text-white" />
                      </div>
                    )}
                  </div>

                  <div id={`info-${song.id}`} className="mt-4 px-2">
                    <h3 className="font-bold text-sm truncate uppercase tracking-tight" title={song.title}>{song.title}</h3>
                    <p className="text-[10px] text-white/40 truncate font-black uppercase tracking-widest mt-1 group-hover:text-[#ff4e00] transition-colors">{song.artist}</p>
                  </div>

                  {/* Acciones flotantes */}
                  <div id={`actions-${song.id}`} className="absolute top-2 right-2 flex flex-col gap-2 p-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                    {activeTab === 'explore' ? (
                      !cached && (
                        <button 
                          id={`dl-action-${song.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownload(song);
                          }}
                          disabled={isDownloading === song.id}
                          className="w-8 h-8 rounded-full bg-black/60 backdrop-blur-xl flex items-center justify-center hover:bg-[#ff4e00] transition-all border border-white/10"
                        >
                          {isDownloading === song.id ? (
                             <Loader2 className="w-4 h-4 animate-spin text-white" />
                          ) : (
                            <Download className="w-4 h-4 text-white" />
                          )}
                        </button>
                      )
                    ) : (
                      <button 
                        id={`delete-action-${song.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(song.id);
                        }}
                        className="w-8 h-8 rounded-full bg-black/60 backdrop-blur-xl flex items-center justify-center hover:bg-red-500 transition-all border border-white/10"
                      >
                        <Trash2 className="w-4 h-4 text-white" />
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </main>

      {/* Sticky Player Component */}
      <AnimatePresence>
        {currentSong && (
          <motion.footer 
            id="player-hub"
            initial={{ y: 200 }}
            animate={{ y: 0 }}
            className="fixed bottom-0 left-0 right-0 z-50 px-6 pb-8 pointer-events-none"
          >
            <div id="player-glass" className="max-w-4xl mx-auto glass-dark rounded-[2.5rem] p-4 flex flex-col md:flex-row items-center justify-between gap-6 shadow-[0_50px_100px_-20px_rgba(0,0,0,0.8)] border border-white/10 pointer-events-auto">
              
              {/* Info */}
              <div id="player-song-info" className="flex items-center gap-4 flex-1 w-full md:w-auto">
                <div className="w-14 h-14 rounded-2xl overflow-hidden border border-white/10 shadow-lg">
                  <img src={currentSong.artwork} alt="" className={`w-full h-full object-cover ${isPlaying ? 'scale-105' : ''} transition-transform duration-1000`} />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-sm truncate uppercase tracking-tighter">{currentSong.title}</h4>
                  <p className="text-[10px] text-[#ff4e00] font-black uppercase tracking-widest truncate">{currentSong.artist}</p>
                </div>
                <button className="text-white/20 hover:text-red-500 transition-colors ml-auto hidden lg:block">
                  <Heart className="w-5 h-5 fill-current" />
                </button>
              </div>

              {/* Controls Engine */}
              <div id="player-controls" className="flex flex-col items-center gap-3 flex-[2] w-full max-w-sm">
                <div className="flex items-center gap-6">
                  <button className="text-white/40 hover:text-white transition-colors"><SkipBack className="w-5 h-5" /></button>
                  <button 
                    id="master-btn"
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center hover:scale-110 active:scale-95 transition-all shadow-xl"
                  >
                    {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : (isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-0.5" />)}
                  </button>
                  <button className="text-white/40 hover:text-white transition-colors"><SkipForward className="w-5 h-5" /></button>
                </div>
                
                <div className="w-full flex items-center gap-3 group/progress">
                  <span className="text-[9px] font-mono text-white/30 w-8 text-right font-bold">{formatTime(currentTime)}</span>
                  <div className="flex-1 relative h-6 flex items-center">
                    <input 
                      id="progress-slider"
                      type="range" 
                      min="0" 
                      max={duration || 1} 
                      step="0.01"
                      value={currentTime}
                      onChange={handleSeek}
                      className="absolute inset-0 w-full h-1 bg-white/5 rounded-full appearance-none cursor-pointer accent-[#ff4e00] z-20 group-hover/progress:h-2 opacity-0 hover:opacity-100"
                    />
                    <div className="absolute inset-0 w-full h-1 bg-white/10 rounded-full group-hover/progress:h-2 transition-all" />
                    <div 
                      className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-[#ff4e00] rounded-full group-hover/progress:h-2 transition-all"
                      style={{ width: `${(currentTime / (duration || 1)) * 100}%` }}
                    />
                  </div>
                  <span className="text-[9px] font-mono text-white/30 w-8 font-bold">{formatTime(duration)}</span>
                </div>
              </div>

              {/* Volume & Sync Status */}
              <div id="player-extras" className="flex items-center gap-6 flex-1 justify-end hidden md:flex">
                <div className="flex items-center gap-3">
                  <Volume2 className="w-4 h-4 text-white/20" />
                  <input 
                    id="volume-control"
                    type="range" 
                    min="0" 
                    max="1" 
                    step="0.01" 
                    value={volume}
                    onChange={(e) => setVolume(parseFloat(e.target.value))}
                    className="w-20 h-1 accent-[#ff4e00]"
                  />
                </div>
                <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 text-[9px] font-black uppercase tracking-widest border border-white/5 ${isOnline ? 'text-green-500' : 'text-red-500 animate-pulse'}`}>
                  {isOnline ? 'Direct' : 'Local'}
                </div>
              </div>
            </div>
          </motion.footer>
        )}
      </AnimatePresence>
    </div>
  );
}
