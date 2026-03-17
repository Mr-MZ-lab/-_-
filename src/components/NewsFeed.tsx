import React from 'react';
import { NewsItem } from '../types';
import { formatDistanceToNow } from 'date-fns';
import { faIR } from 'date-fns/locale';
import { Newspaper, ExternalLink, Clock, Share2 } from 'lucide-react';
import { Language, translations } from '../translations';

interface NewsFeedProps {
  news: NewsItem[];
  lang: Language;
}

export const NewsFeed: React.FC<NewsFeedProps> = ({ news, lang }) => {
  const t = translations[lang];

  return (
    <div className={`flex flex-col h-full bg-[#0a0a0a] border-emerald-500/20 w-80 ${lang === 'fa' ? 'border-r' : 'border-l'}`}>
      <div className="p-4 border-b border-emerald-500/20 flex items-center justify-between bg-emerald-500/5">
        <h2 className="text-emerald-500 font-mono font-bold tracking-widest text-sm flex items-center gap-2">
          <Newspaper className="w-4 h-4" />
          {t.globalNews}
        </h2>
        <span className="text-emerald-500/50 font-mono text-[10px]">{news.length} {t.active}</span>
      </div>
      
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {news.length === 0 ? (
          <div className="p-8 text-center text-emerald-500/30 font-mono text-xs italic">
            {t.waitingData}
          </div>
        ) : (
          <div className="divide-y divide-emerald-500/10">
            {news.map((item, i) => (
              <div
                key={i}
                className="w-full p-4 text-start transition-all hover:bg-emerald-500/5 group relative overflow-hidden"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold font-mono tracking-tighter px-1 rounded bg-emerald-500/20 text-emerald-400">
                        {item.source.toUpperCase()}
                      </span>
                      {item.country && (
                        <span className="text-[10px] font-mono text-emerald-500/60 border border-emerald-500/20 px-1 rounded">
                          {item.country}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-emerald-500/40 font-mono flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDistanceToNow(new Date(item.pubDate), { addSuffix: true, locale: lang === 'fa' ? faIR : undefined })}
                    </span>
                  </div>
                  
                  <h3 className="text-xs text-emerald-100 font-bold leading-tight group-hover:text-emerald-400 transition-colors">
                    {lang === 'fa' && item.titleFa ? item.titleFa : item.title}
                  </h3>
                  
                  <p className="text-[10px] text-emerald-100/60 leading-relaxed line-clamp-2">
                    {lang === 'fa' && item.contentFa ? item.contentFa : item.contentSnippet}
                  </p>
                  
                  <div className="flex justify-between items-center">
                    <button 
                      onClick={async () => {
                        const text = `${item.title}\n${item.link}\n${t.socialHashtags}`;
                        if (navigator.share) {
                          try {
                            await navigator.share({ title: item.title, text: text, url: item.link });
                          } catch (err: any) {
                            if (err.name !== 'AbortError') {
                              console.error("Share failed:", err);
                            }
                          }
                        } else {
                          navigator.clipboard.writeText(text);
                        }
                      }}
                      className="flex items-center gap-1 text-[9px] text-emerald-500/50 hover:text-emerald-500 transition-colors font-mono"
                    >
                      <Share2 className="w-2 h-2" />
                      {t.share}
                    </button>
                    <a 
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[9px] text-emerald-500/50 hover:text-emerald-500 transition-colors font-mono"
                    >
                      {t.viewSource}
                      <ExternalLink className="w-2 h-2" />
                    </a>
                  </div>
                </div>
                
                {/* Scanning line effect on hover */}
                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-emerald-500/5 to-transparent h-1 w-full -translate-y-full group-hover:animate-scan" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
