import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Upload, Play, Pause, SkipBack, SkipForward, Download, Mic, Music, Edit3, Clock, Check, Trash2, Keyboard, Plus, Crosshair, Sparkles, FileText } from 'lucide-react';
import { LyricLine, AppMode, AudioMetadata } from './types';
import { transcribeAudio, generateLrcFromAudioAndText } from './services/geminiService';
import { formatLrcTime, formatDisplayTime, generateLrcFileContent, parseTimeString, parseLrcFile } from './utils/timeUtils';
import { Button } from './components/Button';
import { AudioVisualizer } from './components/AudioVisualizer';

// Sample placeholder lyrics
const PLACEHOLDER_LYRICS = `(Paste lyrics here, Upload a file, or use AI to Transcribe)
Line 1
Line 2
Line 3...`;

export default function App() {
  // --- State ---
  const [mode, setMode] = useState<AppMode>(AppMode.UPLOAD);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioMeta, setAudioMeta] = useState<AudioMetadata | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [lyrics, setLyrics] = useState<LyricLine[]>([]);
  const [rawText, setRawText] = useState("");
  const [activeLineIndex, setActiveLineIndex] = useState<number>(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isAutoSyncing, setIsAutoSyncing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isTextDragging, setIsTextDragging] = useState(false);

  // --- Refs ---
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lyricListRef = useRef<HTMLDivElement>(null);
  const activeLineRef = useRef<HTMLDivElement>(null);
  const lyricsFileInputRef = useRef<HTMLInputElement>(null);

  // --- Effects ---
  
  // Prevent default browser drag & drop behavior globally
  useEffect(() => {
    const preventDefault = (e: DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener('dragover', preventDefault);
    window.addEventListener('drop', preventDefault);
    return () => {
      window.removeEventListener('dragover', preventDefault);
      window.removeEventListener('drop', preventDefault);
    };
  }, []);

  // --- Audio Handling ---
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      processFile(event.target.files[0]);
    }
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith('audio/')) {
      alert("Please upload a valid audio file.");
      return;
    }
    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    
    audio.onloadedmetadata = () => {
      setAudioMeta({
        name: file.name,
        duration: audio.duration,
        url: url,
        type: file.type
      });
      setAudioFile(file);
      setMode(AppMode.EDIT_TEXT);
    };
  };

  const togglePlay = useCallback(() => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  }, [isPlaying]);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      const time = audioRef.current.currentTime;
      setCurrentTime(time);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  // --- Audio Drag & Drop Handlers ---
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  // --- Text Drag & Drop Handlers ---
  const handleTextDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsTextDragging(true);
  };

  const handleTextDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsTextDragging(false);
  };

  const handleTextDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsTextDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      
      // Basic text file validation
      if (
        file.type.startsWith('text/') || 
        file.name.toLowerCase().endsWith('.txt') || 
        file.name.toLowerCase().endsWith('.lrc') ||
        file.name.toLowerCase().endsWith('.md')
      ) {
         const reader = new FileReader();
         reader.onload = (ev) => {
           const text = ev.target?.result;
           if (typeof text === 'string') {
             setRawText(text);
           }
         };
         reader.readAsText(file);
      }
    }
  };

  // --- Lyric Handling ---
  const handleLyricsFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result;
      if (typeof text === 'string') {
        setRawText(text);
      }
    };
    reader.readAsText(file);
  };

  const handleTranscribe = async () => {
    if (!audioFile) return;
    setIsTranscribing(true);
    try {
      const text = await transcribeAudio(audioFile);
      setRawText(text.trim());
    } catch (error) {
      alert("Failed to transcribe. Please try again or check your API Key.");
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleAutoSync = async () => {
    if (!audioFile || !rawText.trim()) return;
    
    setIsAutoSyncing(true);
    try {
      const lrcContent = await generateLrcFromAudioAndText(audioFile, rawText);
      const parsedLyrics = parseLrcFile(lrcContent);
      
      if (parsedLyrics.length === 0) {
        alert("AI could not generate valid LRC content. Please try manual sync.");
        return;
      }

      setLyrics(parsedLyrics);
      setActiveLineIndex(0);
      setMode(AppMode.SYNC);
    } catch (error) {
      alert("Auto-sync failed. Please try again.");
      console.error(error);
    } finally {
      setIsAutoSyncing(false);
    }
  };

  const parseRawTextToLyrics = () => {
    const lines = rawText.split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0);
    
    const newLyrics: LyricLine[] = lines.map((text, i) => ({
      id: `line-${i}-${Date.now()}`,
      text,
      time: null
    }));

    setLyrics(newLyrics);
    setActiveLineIndex(0);
    setMode(AppMode.SYNC);
  };

  const stampCurrentLine = useCallback(() => {
    if (mode !== AppMode.SYNC || lyrics.length === 0) return;
    
    // Don't stamp if finished
    if (activeLineIndex >= lyrics.length) return;

    setLyrics(prev => {
      const next = [...prev];
      next[activeLineIndex] = {
        ...next[activeLineIndex],
        time: currentTime
      };
      return next;
    });

    // Move to next line
    if (activeLineIndex < lyrics.length - 1) {
      setActiveLineIndex(prev => prev + 1);
      // Ensure we scroll the new active line into view
      setTimeout(() => {
        activeLineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 50);
    }
  }, [mode, lyrics.length, activeLineIndex, currentTime]);

  const setLineTime = (index: number, time: number) => {
     setLyrics(prev => {
      const next = [...prev];
      next[index].time = time;
      return next;
    });
  };

  const handleManualTimeInput = (index: number, value: string) => {
    // Only update if it's a valid change or empty
    const seconds = parseTimeString(value);
    setLyrics(prev => {
        const next = [...prev];
        next[index].time = seconds;
        return next;
    });
  };

  const addNewLine = (index: number) => {
    setLyrics(prev => {
      const newLine: LyricLine = {
        id: `line-new-${Date.now()}`,
        text: "",
        time: null
      };
      const next = [...prev];
      next.splice(index + 1, 0, newLine);
      return next;
    });
  };

  const deleteLine = (index: number) => {
    setLyrics(prev => prev.filter((_, i) => i !== index));
    if (activeLineIndex >= index && activeLineIndex > 0) {
      setActiveLineIndex(prev => prev - 1);
    }
  };

  const resetSync = () => {
    if(confirm("Reset all timestamps?")) {
      setLyrics(prev => prev.map(l => ({ ...l, time: null })));
      setActiveLineIndex(0);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        setCurrentTime(0);
      }
    }
  };

  const downloadLrc = () => {
    const content = generateLrcFileContent(lyrics, { title: audioMeta?.name });
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (audioMeta?.name || 'lyrics').replace(/\.[^/.]+$/, "") + ".lrc";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // --- Keyboard Shortcuts ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid triggering when typing in inputs
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'Enter') {
        e.preventDefault();
        stampCurrentLine();
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setActiveLineIndex(prev => Math.max(0, prev - 1));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setActiveLineIndex(prev => Math.min(lyrics.length - 1, prev + 1));
      } else if (e.code === 'ArrowLeft') {
         if (audioRef.current) audioRef.current.currentTime -= 2;
      } else if (e.code === 'ArrowRight') {
         if (audioRef.current) audioRef.current.currentTime += 2;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, stampCurrentLine, lyrics.length]);


  // --- Render Helpers ---

  // Scroll active line into view when index changes
  useEffect(() => {
    if (mode === AppMode.SYNC && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLineIndex, mode]);

  const handleDragOverWrapper = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="bg-indigo-600 p-1.5 rounded-lg">
              <Music className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
              LRC Studio AI
            </h1>
          </div>
          {audioMeta && (
            <div className="text-sm text-slate-400 hidden sm:block truncate max-w-xs">
              {audioMeta.name}
            </div>
          )}
          <div className="flex items-center space-x-4">
             {mode !== AppMode.UPLOAD && (
               <Button variant="ghost" size="sm" onClick={() => {
                 setMode(AppMode.UPLOAD);
                 setAudioFile(null);
                 setAudioMeta(null);
                 setLyrics([]);
                 setRawText("");
                 setIsPlaying(false);
               }}>
                 New Project
               </Button>
             )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-4 md:p-6 flex flex-col">
        
        {/* MODE: UPLOAD */}
        {mode === AppMode.UPLOAD && (
          <div className="flex-1 flex flex-col items-center justify-center min-h-[60vh]">
            <div 
              className={`w-full max-w-xl p-12 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center transition-colors cursor-pointer
                ${isDragging ? 'border-indigo-500 bg-indigo-500/10' : 'border-slate-700 hover:border-indigo-400 hover:bg-slate-800'}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <input 
                type="file" 
                id="audio-upload" 
                className="hidden" 
                accept="audio/*"
                onChange={handleFileChange}
              />
              <label htmlFor="audio-upload" className="flex flex-col items-center cursor-pointer w-full h-full">
                <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mb-6 shadow-lg shadow-indigo-900/20">
                  <Upload className="w-10 h-10 text-indigo-400" />
                </div>
                <h2 className="text-2xl font-bold mb-2 text-center">Upload Audio File</h2>
                <p className="text-slate-400 text-center mb-8">Drag & drop MP3, WAV, or OGG here</p>
                <Button>Select File</Button>
              </label>
            </div>
          </div>
        )}

        {/* MODE: EDIT TEXT */}
        {mode === AppMode.EDIT_TEXT && (
          <div className="flex-1 flex flex-col max-w-3xl mx-auto w-full animate-fade-in">
            <h2 className="text-2xl font-bold mb-6 flex items-center">
              <Edit3 className="mr-2" /> Prepare Lyrics
            </h2>
            
            <div className="bg-slate-800 rounded-xl p-6 shadow-xl border border-slate-700 flex-1 flex flex-col">
              <div className="flex flex-col sm:flex-row justify-between items-center mb-4 gap-3">
                 <label className="text-sm font-medium text-slate-300 self-start sm:self-center">
                   Lyrics Source
                 </label>
                 <div className="flex space-x-2 w-full sm:w-auto">
                    <input 
                      type="file" 
                      ref={lyricsFileInputRef}
                      className="hidden" 
                      accept=".txt,.lrc"
                      onChange={handleLyricsFileChange}
                    />
                    <Button 
                      variant="secondary" 
                      size="sm" 
                      className="flex-1 sm:flex-none text-slate-300 border border-slate-600 hover:bg-slate-700"
                      onClick={() => lyricsFileInputRef.current?.click()}
                    >
                       <FileText className="w-4 h-4 mr-2" />
                       Upload Text
                    </Button>
                    <Button 
                      variant="secondary" 
                      size="sm" 
                      onClick={handleTranscribe} 
                      isLoading={isTranscribing}
                      disabled={isAutoSyncing}
                      className="flex-1 sm:flex-none text-indigo-300 border border-indigo-900/50 hover:bg-indigo-900/20"
                    >
                      <Mic className="w-4 h-4 mr-2" />
                      AI Transcribe
                    </Button>
                 </div>
              </div>

              <textarea 
                className={`flex-1 w-full bg-slate-900 border rounded-lg p-4 text-base leading-relaxed focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none font-sans min-h-[300px] transition-all
                    ${isTextDragging ? 'border-indigo-500 bg-indigo-500/10 ring-2 ring-indigo-500/50' : 'border-slate-700'}
                `}
                placeholder={isTextDragging ? "Drop lyrics file here..." : PLACEHOLDER_LYRICS}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                spellCheck={false}
                onDragOver={handleTextDragOver}
                onDragLeave={handleTextDragLeave}
                onDrop={handleTextDrop}
              />

              <div className="mt-6 flex flex-col sm:flex-row justify-end gap-3">
                <Button 
                    variant="primary"
                    onClick={handleAutoSync}
                    disabled={!rawText.trim() || isTranscribing}
                    isLoading={isAutoSyncing}
                    className="w-full sm:w-auto bg-purple-600 hover:bg-purple-700"
                >
                    <Sparkles className="mr-2 w-4 h-4" />
                    AI Auto-Sync
                </Button>

                <Button 
                  variant="secondary"
                  onClick={parseRawTextToLyrics}
                  disabled={!rawText.trim() || isTranscribing || isAutoSyncing}
                  className="w-full sm:w-auto"
                >
                  Start Manual Sync <Clock className="ml-2 w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* MODE: SYNC */}
        {mode === AppMode.SYNC && (
          <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-140px)]">
            
            {/* Left Panel: Player & Active Control */}
            <div className="lg:w-1/3 flex flex-col gap-4">
              {/* Visualizer Card */}
              <div className="bg-slate-800 rounded-xl p-6 shadow-lg border border-slate-700">
                 <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center space-x-3 overflow-hidden">
                       <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center shrink-0">
                          <Music className="w-5 h-5 text-white" />
                       </div>
                       <div className="min-w-0">
                          <div className="font-bold truncate">{audioMeta?.name}</div>
                          <div className="text-xs text-slate-400 font-mono">
                            {formatDisplayTime(currentTime)} / {formatDisplayTime(audioMeta?.duration || 0)}
                          </div>
                       </div>
                    </div>
                 </div>

                 <AudioVisualizer audioElement={audioRef.current} isPlaying={isPlaying} />

                 {/* Slider */}
                 <input 
                    type="range"
                    min={0}
                    max={audioMeta?.duration || 100}
                    value={currentTime}
                    onChange={handleSeek}
                    className="w-full mt-4 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400"
                 />
                 
                 {/* Transport Controls */}
                 <div className="flex justify-center items-center mt-6 space-x-6">
                    <button onClick={() => { if(audioRef.current) audioRef.current.currentTime -= 5 }} className="text-slate-400 hover:text-white transition">
                      <SkipBack className="w-6 h-6" />
                    </button>
                    <button 
                      onClick={togglePlay}
                      className="w-16 h-16 bg-indigo-600 hover:bg-indigo-500 rounded-full flex items-center justify-center shadow-lg shadow-indigo-500/30 transition-all transform hover:scale-105 active:scale-95"
                    >
                      {isPlaying ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
                    </button>
                    <button onClick={() => { if(audioRef.current) audioRef.current.currentTime += 5 }} className="text-slate-400 hover:text-white transition">
                      <SkipForward className="w-6 h-6" />
                    </button>
                 </div>
              </div>

              {/* Action Card */}
              <div className="bg-gradient-to-br from-indigo-900/50 to-slate-800 rounded-xl p-6 border border-indigo-500/30 flex-1 flex flex-col justify-center items-center text-center">
                 <div className="text-sm text-indigo-300 font-medium mb-2 tracking-wider uppercase">Active Line</div>
                 <div className="text-2xl font-bold text-white mb-6 min-h-[4rem] flex items-center justify-center break-words w-full">
                   {lyrics[activeLineIndex]?.text || <span className="text-slate-500 italic">End of lyrics</span>}
                 </div>
                 
                 <Button onClick={stampCurrentLine} size="lg" className="w-full shadow-lg shadow-indigo-900/50 py-4 text-xl">
                   Stamp Time <span className="ml-2 text-xs bg-indigo-800 px-2 py-0.5 rounded text-indigo-200">ENTER</span>
                 </Button>
                 
                 <div className="mt-4 text-xs text-slate-400 flex items-center space-x-4">
                   <span className="flex items-center"><Keyboard className="w-3 h-3 mr-1" /> Space: Play/Pause</span>
                   <span className="flex items-center"><Keyboard className="w-3 h-3 mr-1" /> Arrows: Navigate</span>
                 </div>
              </div>
            </div>

            {/* Right Panel: List */}
            <div className="lg:w-2/3 bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden shadow-xl">
              <div className="p-4 border-b border-slate-700 flex justify-between items-center bg-slate-800 z-10">
                <h3 className="font-bold flex items-center"><Check className="w-4 h-4 mr-2 text-green-400" /> Lyric Synchronization</h3>
                <div className="flex space-x-2">
                  <Button variant="secondary" size="sm" onClick={resetSync}>Reset</Button>
                  <Button variant="ghost" size="sm" onClick={() => setMode(AppMode.EDIT_TEXT)}>Edit Text</Button>
                  <Button variant="primary" size="sm" onClick={downloadLrc}>
                    <Download className="w-4 h-4 mr-2" /> Export .LRC
                  </Button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1 relative" ref={lyricListRef}>
                {lyrics.map((line, index) => {
                  const isActive = index === activeLineIndex;
                  const isSynced = line.time !== null;
                  
                  return (
                    <div 
                      key={line.id}
                      ref={isActive ? activeLineRef : null}
                      className={`
                        group flex items-center p-2 rounded-lg transition-all
                        ${isActive ? 'bg-indigo-600/20 border border-indigo-500/50 lyric-active' : 'hover:bg-slate-700/50 border border-transparent'}
                      `}
                      onClick={() => {
                        setActiveLineIndex(index);
                        // Optional: Seek to line on click
                        // if (line.time !== null && audioRef.current) {
                        //   audioRef.current.currentTime = line.time;
                        // }
                      }}
                    >
                      {/* Time Controls */}
                      <div className="flex items-center space-x-1 mr-2">
                         <div className="relative">
                            <input 
                                type="text"
                                className={`w-24 bg-slate-900 border ${isActive ? 'border-indigo-500' : 'border-slate-700'} rounded px-2 py-1 text-xs font-mono focus:ring-1 focus:ring-indigo-500 focus:outline-none text-center`}
                                placeholder="--:--.--"
                                value={line.time !== null ? formatLrcTime(line.time).replace(/[\[\]]/g, '') : ''}
                                onChange={(e) => {
                                    // Controlled input usually needs local state for smooth typing, 
                                    // but we rely on blur/enter to parse final value.
                                }}
                                onBlur={(e) => handleManualTimeInput(index, e.target.value)}
                                onKeyDown={(e) => {
                                    if(e.key === 'Enter') {
                                        e.currentTarget.blur();
                                    }
                                }}
                            />
                         </div>
                         
                         {/* Set to Current Time Button */}
                         <button 
                            className="p-1.5 text-slate-500 hover:text-indigo-400 hover:bg-slate-700 rounded transition-colors"
                            title="Set to current player time"
                            onClick={(e) => {
                                e.stopPropagation();
                                setLineTime(index, currentTime);
                            }}
                         >
                             <Crosshair className="w-3.5 h-3.5" />
                         </button>
                      </div>

                      {/* Text */}
                      <div className="flex-1">
                        <input 
                          className={`
                            bg-transparent w-full border-none focus:ring-0 p-0 
                            ${isActive ? 'text-white font-medium' : 'text-slate-300'}
                          `}
                          value={line.text}
                          onChange={(e) => {
                            const newText = e.target.value;
                            setLyrics(prev => prev.map((l, i) => i === index ? { ...l, text: newText } : l));
                          }}
                        />
                      </div>

                      {/* Actions */}
                      <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                         <button 
                            onClick={(e) => { e.stopPropagation(); addNewLine(index); }}
                            className="p-1.5 text-slate-500 hover:text-green-400 hover:bg-slate-700 rounded"
                            title="Add line below"
                         >
                             <Plus className="w-4 h-4" />
                         </button>
                         <button 
                            onClick={(e) => { e.stopPropagation(); deleteLine(index); }}
                            className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-slate-700 rounded"
                            title="Delete line"
                         >
                           <Trash2 className="w-4 h-4" />
                         </button>
                      </div>
                    </div>
                  );
                })}
                
                {/* Pad bottom for scrolling */}
                <div className="h-48 flex items-center justify-center text-slate-600 text-sm cursor-pointer hover:text-indigo-400" onClick={() => addNewLine(lyrics.length - 1)}>
                   <Plus className="w-4 h-4 mr-2" /> Add line at end
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Hidden Audio Element */}
      {audioMeta && (
        <audio 
          ref={audioRef} 
          src={audioMeta.url} 
          onTimeUpdate={handleTimeUpdate}
          onEnded={() => setIsPlaying(false)}
        />
      )}
    </div>
  );
}