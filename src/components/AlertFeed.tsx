import React from 'react';
import { Alert } from '../types';
import { formatDistanceToNow } from 'date-fns';
import { faIR } from 'date-fns/locale';
import { ShieldAlert, Radio, MapPin, Clock, Share2, Trash2, ExternalLink } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Language, translations } from '../translations';

import { motion, AnimatePresence } from 'motion/react';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface AlertFeedProps {
  alerts: Alert[];
  onSelect: (id: string) => void;
  selectedId?: string;
  lang: Language;
  onDelete?: (id: string) => void;
}

export const AlertFeed: React.FC<AlertFeedProps> = ({ alerts, onSelect, selectedId, lang, onDelete }) => {
  const t = translations[lang];
  const [filter, setFilter] = React.useState<string | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const categories = [
    'military', 'airstrike', 'artillery', 'explosion', 'troop_movement', 
    'government', 'protests', 'security', 'infrastructure', 'natural', 
    'naval', 'cyber', 'nuclear', 'evacuation', 'general'
  ];

  const getCategoryIcon = (type: string) => {
    switch (type) {
      case 'military': return '🔫';
      case 'airstrike': return '🚀';
      case 'artillery': return '🎯';
      case 'explosion': return '💥';
      case 'troop_movement': return '🪖';
      case 'government': return '📢';
      case 'protests': return '🚩';
      case 'security': return '🚓';
      case 'infrastructure': return '🚧';
      case 'natural': return '🔥';
      case 'naval': return '🚢';
      case 'cyber': return '💻';
      case 'nuclear': return '☢️';
      case 'evacuation': return '🏃';
      default: return 'ℹ️';
    }
  };

  const getCategoryColor = (type: string) => {
    switch (type) {
      case 'military':
      case 'airstrike':
      case 'artillery': return 'text-red-500 bg-red-500/20';
      case 'explosion':
      case 'natural': return 'text-orange-500 bg-orange-500/20';
      case 'government':
      case 'security': return 'text-blue-500 bg-blue-500/20';
      case 'protests':
      case 'infrastructure': return 'text-yellow-500 bg-yellow-500/20';
      case 'naval': return 'text-sky-500 bg-sky-500/20';
      case 'cyber': return 'text-purple-500 bg-purple-500/20';
      case 'nuclear': return 'text-amber-500 bg-amber-500/20';
      case 'evacuation': return 'text-emerald-500 bg-emerald-500/20';
      default: return 'text-emerald-500 bg-emerald-500/20';
    }
  };

  const filteredAlerts = filter 
    ? alerts.filter(a => a.type === filter)
    : alerts;

  const handleShare = async (e: React.MouseEvent, alert: Alert) => {
    e.stopPropagation();
    const reportText = `${alert.type.toUpperCase()}: ${lang === 'fa' && alert.summaryFa ? alert.summaryFa : alert.text}\n📍 ${alert.locations.map(l => l.name).join(', ')}\n🔗 ${window.location.origin}/alert/${alert.id}\n${t.socialHashtags}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: `SENTINEL_TACTICAL: ${alert.type.toUpperCase()}`,
          text: reportText,
          url: `${window.location.origin}/alert/${alert.id}`
        });
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error("Share failed:", err);
        }
      }
    } else {
      navigator.clipboard.writeText(reportText);
      setCopiedId(alert.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const getGuessedCountry = (alert: Alert) => {
    if (alert.country) return alert.country;
    if (alert.advancement?.country) return alert.advancement?.country;
    const text = alert.text.toLowerCase();
    if (text.includes('iran') || text.includes('ایران')) return 'Iran';
    if (text.includes('israel') || text.includes('اسرائیل')) return 'Israel';
    if (text.includes('lebanon') || text.includes('لبنان')) return 'Lebanon';
    if (text.includes('syria') || text.includes('سوریه')) return 'Syria';
    if (text.includes('iraq') || text.includes('عراق')) return 'Iraq';
    if (text.includes('yemen') || text.includes('یمن')) return 'Yemen';
    if (text.includes('usa') || text.includes('america') || text.includes('آمریکا')) return 'USA';
    if (text.includes('russia') || text.includes('روسیه')) return 'Russia';
    if (text.includes('ukraine') || text.includes('اوکراین')) return 'Ukraine';
    return null;
  };

  return (
    <div className={`flex flex-col h-full bg-[#0a0a0a] border-emerald-500/20 w-80 ${lang === 'fa' ? 'border-r' : 'border-l'}`}>
      <div className="p-4 border-b border-emerald-500/20 flex items-center justify-between bg-emerald-500/5">
        <h2 className="text-emerald-500 font-mono font-bold tracking-widest text-sm flex items-center gap-2">
          <Radio className="w-4 h-4 animate-pulse" />
          {t.liveIntel}
        </h2>
        <span className="text-emerald-500/50 font-mono text-[10px]">{filteredAlerts.length} {t.active}</span>
      </div>

      <div className="p-2 border-b border-emerald-500/10 flex gap-2 overflow-x-auto custom-scrollbar no-scrollbar">
        <button 
          onClick={() => setFilter(null)}
          className={cn(
            "px-2 py-1 rounded text-[9px] font-mono whitespace-nowrap transition-colors",
            filter === null ? "bg-emerald-500 text-black" : "bg-emerald-500/10 text-emerald-500/60 hover:bg-emerald-500/20"
          )}
        >
          {t.all}
        </button>
        {categories.map(cat => (
          <button 
            key={cat}
            onClick={() => setFilter(cat)}
            className={cn(
              "px-2 py-1 rounded text-[9px] font-mono whitespace-nowrap transition-colors flex items-center gap-1",
              filter === cat ? "bg-emerald-500 text-black" : "bg-emerald-500/10 text-emerald-500/60 hover:bg-emerald-500/20"
            )}
          >
            <span>{getCategoryIcon(cat)}</span>
            {lang === 'fa' ? (t.categories[cat] || cat) : (t.categories[cat] || cat).toUpperCase()}
          </button>
        ))}
      </div>
      
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {filteredAlerts.length === 0 ? (
          <div className="p-8 text-center text-emerald-500/30 font-mono text-xs italic">
            {t.waitingData}
          </div>
        ) : (
          <div className="divide-y divide-emerald-500/10">
            {filteredAlerts.sort((a, b) => b.timestamp?.seconds - a.timestamp?.seconds).map((alert) => (
              <div
                key={alert.id}
                onClick={() => onSelect(alert.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    onSelect(alert.id);
                  }
                }}
                className={cn(
                  "w-full p-4 text-start transition-all hover:bg-emerald-500/5 group relative overflow-hidden cursor-pointer outline-none",
                  selectedId === alert.id && (lang === 'fa' ? "bg-emerald-500/10 border-r-2 border-emerald-500" : "bg-emerald-500/10 border-l-2 border-emerald-500")
                )}
              >
                <div className="flex items-start gap-3 relative z-10">
                  <div className={cn(
                    "mt-1 p-1.5 rounded bg-opacity-20 flex items-center justify-center w-8 h-8 text-lg",
                    getCategoryColor(alert.type)
                  )}>
                    {getCategoryIcon(alert.type)}
                  </div>
                  
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className={cn(
                        "text-[10px] font-bold font-mono tracking-tighter px-1 rounded",
                        getCategoryColor(alert.type)
                      )}>
                        {lang === 'fa' ? (t.categories[alert.type] || alert.type) : (t.categories[alert.type] || alert.type).toUpperCase()}
                      </span>
                      {alert.severity && (
                        <span className={cn(
                          "text-[9px] font-mono px-1 rounded border uppercase font-bold",
                          alert.severity === 'critical' ? "bg-red-500 text-white border-red-600" :
                          alert.severity === 'high' ? "bg-orange-500/20 text-orange-400 border-orange-500/30" :
                          alert.severity === 'medium' ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" :
                          "bg-blue-500/20 text-blue-400 border-blue-500/30"
                        )}>
                          {alert.severity}
                        </span>
                      )}
                      {alert.confidence !== undefined && (
                        <div className="flex items-center gap-1" title="Confidence Score">
                          <div className="w-12 h-1 bg-emerald-500/10 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-emerald-500 transition-all duration-1000" 
                              style={{ width: `${alert.confidence * 100}%` }}
                            />
                          </div>
                          <span className="text-[8px] font-mono text-emerald-500/50">{(alert.confidence * 100).toFixed(0)}%</span>
                        </div>
                      )}
                      {getGuessedCountry(alert) && (
                        <span className="text-[10px] font-mono text-emerald-500/60 border border-emerald-500/20 px-1 rounded ml-1 mr-1">
                          {getGuessedCountry(alert)}
                        </span>
                      )}
                      <span className="text-[10px] text-emerald-500/40 font-mono flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {alert.timestamp ? formatDistanceToNow(alert.timestamp.seconds * 1000, { addSuffix: true, locale: lang === 'fa' ? faIR : undefined }) : t.justNow}
                      </span>
                    </div>
                    
                    <h3 className="text-xs font-bold text-emerald-100 font-mono">
                      {alert.title}
                    </h3>
                    <p className={cn(
                      "text-[11px] text-emerald-100/70 font-medium leading-relaxed",
                      selectedId !== alert.id && "line-clamp-2"
                    )}>
                      {lang === 'fa' && alert.summaryFa ? alert.summaryFa : alert.description || alert.text}
                    </p>
                    
                    <AnimatePresence>
                      {selectedId === alert.id && (
                        <motion.div 
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3, ease: "easeInOut" }}
                          className="pt-2 space-y-2 border-t border-emerald-500/10 mt-2 overflow-hidden"
                        >
                          {lang === 'fa' && alert.summaryFa && alert.text && (
                            <div className="space-y-1">
                              <span className="text-[8px] text-emerald-500/40 uppercase font-mono">{t.originalText}</span>
                              <p className="text-[10px] text-emerald-500/60 font-mono italic">{alert.text}</p>
                            </div>
                          )}
                          
                          <div className="flex flex-wrap gap-2">
                            {alert.sourceUrl && (
                              <a 
                                href={alert.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-1 px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded text-[9px] text-emerald-400 hover:bg-emerald-500/20 transition-colors"
                              >
                                <ExternalLink className="w-3 h-3" />
                                {t.viewSource}
                              </a>
                            )}
                            <div className="flex items-center gap-1 px-2 py-1 bg-emerald-500/5 border border-emerald-500/10 rounded text-[9px] text-emerald-500/40">
                              <Radio className="w-3 h-3" />
                              {alert.source}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                    
                    <div className="flex items-center gap-2 text-[10px] text-emerald-500/50 font-mono">
                      <MapPin className="w-3 h-3" />
                      {alert.locations.map(l => l.name).join(', ')}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 items-end">
                    <div className="flex items-center gap-1">
                      {alert.sourceUrl && (
                        <a 
                          href={alert.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-1 text-emerald-500/30 hover:text-emerald-500 transition-colors"
                          title={t.openSource}
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {copiedId === alert.id && (
                        <span className="text-[8px] text-emerald-400 font-mono animate-pulse uppercase">
                          {t.copied}
                        </span>
                      )}
                      <button 
                        onClick={(e) => handleShare(e, alert)}
                        className={cn(
                          "p-1 transition-colors",
                          copiedId === alert.id ? "text-emerald-400" : "text-emerald-500/30 hover:text-emerald-500"
                        )}
                        title={t.share}
                      >
                        {copiedId === alert.id ? <Clock className="w-3 h-3 animate-pulse" /> : <Share2 className="w-3 h-3" />}
                      </button>
                    </div>
                    {alert.source === 'MANUAL_INTEL' && onDelete && (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(alert.id);
                        }}
                        className="p-1 text-red-500/30 hover:text-red-500 transition-colors"
                        title={t.delete}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
                
                {/* Scanning line effect on hover */}
                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-emerald-500/5 to-transparent h-1 w-full -translate-y-full group-hover:animate-scan" />
              </div>
            ))}
          </div>
        )}
      </div>
      
      <div className="p-3 border-t border-emerald-500/20 bg-black">
        <div className="flex items-center gap-2 text-[10px] font-mono text-emerald-500/40">
          <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
          {t.systemStatus}: {t.nominal}
        </div>
      </div>
    </div>
  );
};
