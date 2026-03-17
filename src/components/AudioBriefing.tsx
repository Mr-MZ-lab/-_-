import React, { useState, useRef, useEffect } from 'react';
import { Headphones, Play, Pause, X, Loader2, Volume2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Language, translations } from '../translations';
import { generateAudioSummary } from '../services/geminiService';
import { Alert } from '../types';

interface AudioBriefingProps {
  items: Alert[];
  lang: Language;
  onClose: () => void;
}

export const AudioBriefing: React.FC<AudioBriefingProps> = ({ items, lang, onClose }) => {
  const t = translations[lang];
  const [isGenerating, setIsGenerating] = useState(true);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [script, setScript] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const generate = async () => {
      try {
        const result = await generateAudioSummary(items, lang);
        setAudioUrl(result.audioUrl);
        setScript(result.script);
      } catch (error) {
        console.error("Failed to generate audio summary:", error);
      } finally {
        setIsGenerating(false);
      }
    };

    generate();
  }, [items, lang]);

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="fixed bottom-24 right-6 w-80 bg-black border border-emerald-500/30 rounded-xl shadow-[0_0_30px_rgba(16,185,129,0.2)] overflow-hidden z-[5000]"
    >
      <div className="p-4 border-b border-emerald-500/20 flex items-center justify-between bg-emerald-500/5">
        <div className="flex items-center gap-2 text-emerald-500 font-mono text-xs font-bold uppercase tracking-widest">
          <Headphones className="w-4 h-4" />
          {t.audioBriefing}
        </div>
        <button onClick={onClose} className="text-emerald-500/50 hover:text-emerald-500 transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-6 flex flex-col items-center gap-4">
        {isGenerating ? (
          <div className="flex flex-col items-center gap-3 py-4">
            <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
            <span className="text-[10px] text-emerald-500/60 font-mono uppercase animate-pulse">
              {t.generatingAudio}
            </span>
          </div>
        ) : audioUrl ? (
          <>
            <div className="relative group">
              <div className="absolute inset-0 bg-emerald-500/20 rounded-full blur-xl group-hover:blur-2xl transition-all" />
              <button
                onClick={togglePlay}
                className="relative w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center text-black hover:scale-105 transition-transform shadow-[0_0_20px_rgba(16,185,129,0.4)]"
              >
                {isPlaying ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
              </button>
            </div>

            <div className="w-full space-y-2">
              <div className="flex items-center justify-between text-[8px] font-mono text-emerald-500/40 uppercase">
                <span>{isPlaying ? 'Broadcasting' : 'Ready'}</span>
                <Volume2 className="w-3 h-3" />
              </div>
              <div className="h-1 w-full bg-emerald-500/10 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-emerald-500"
                  animate={isPlaying ? { x: ['-100%', '100%'] } : { x: '0%' }}
                  transition={isPlaying ? { duration: 2, repeat: Infinity, ease: "linear" } : {}}
                />
              </div>
            </div>

            {script && (
              <div className="w-full max-h-32 overflow-y-auto custom-scrollbar p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-lg">
                <p className="text-[10px] text-emerald-100/60 font-mono leading-relaxed italic">
                  "{script}"
                </p>
              </div>
            )}

            <audio
              ref={audioRef}
              src={audioUrl}
              onEnded={() => setIsPlaying(false)}
              className="hidden"
            />
          </>
        ) : (
          <div className="text-[10px] text-red-500/60 font-mono py-4">
            Failed to generate briefing.
          </div>
        )}
      </div>

      <div className="px-4 py-2 bg-emerald-500/5 border-t border-emerald-500/10 flex justify-center">
        <span className="text-[8px] text-emerald-500/30 font-mono uppercase tracking-tighter">
          Tactical Audio Synthesis // v2.5-flash-tts
        </span>
      </div>
    </motion.div>
  );
};
