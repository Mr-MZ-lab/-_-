import React, { useState, useEffect } from 'react';
import { db, auth } from './firebase';
import { collection, onSnapshot, query, orderBy, limit, addDoc, serverTimestamp, doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { TacticalMap } from './components/TacticalMap';
import { AlertFeed } from './components/AlertFeed';
import { NewsFeed } from './components/NewsFeed';
import { Alert, NewsItem } from './types';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { AudioBriefing } from './components/AudioBriefing';
import { Radar, Shield, Activity, Globe, Settings, User, ExternalLink, X, Radio, Newspaper, Share2, Terminal, Calendar, Filter, Target, Languages, Headphones } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { extractAlertData, searchRealTimeIntel, translateNews } from './services/geminiService';
import { BrowserRouter, Routes, Route, useParams, useNavigate } from 'react-router-dom';
import { translations, Language } from './translations';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
}

function Dashboard({ lang, setLang }: { lang: Language, setLang: (l: Language) => void }) {
  const t = translations[lang];
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [activeTab, setActiveTab] = useState<'intel' | 'news'>('intel');
  const [selectedAlertId, setSelectedAlertId] = useState<string>();
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [hotspots, setHotspots] = useState<{ name: string, count: number }[]>([]);
  const [showDangerZones, setShowDangerZones] = useState(true);
  const [showFeed, setShowFeed] = useState(true);
  const [isGlobalView, setIsGlobalView] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState<string>('middle_east');
  const [showSystemLog, setShowSystemLog] = useState(true);
  const [showAudioBriefing, setShowAudioBriefing] = useState(false);
  const [showUserCard, setShowUserCard] = useState(false);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedCountry, setSelectedCountry] = useState<string>('');
  const [focusCountry, setFocusCountry] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [showFocusMenu, setShowFocusMenu] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [command, setCommand] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [systemLogs, setSystemLogs] = useState<{ msg: string, time: string }[]>([]);
  const navigate = useNavigate();

  const addLog = (msg: string) => {
    setSystemLogs(prev => [{ msg, time: new Date().toLocaleTimeString() }, ...prev].slice(0, 5));
  };

  useEffect(() => {
    if (alerts.length > 0) {
      const catName = t.categories[alerts[0].type] || alerts[0].type;
      addLog(`${lang === 'fa' ? 'دریافت_اطلاعات_جدید' : 'NEW_INTEL_RECEIVED'}: ${lang === 'fa' ? catName : catName.toUpperCase()}`);
    }
  }, [alerts.length, lang, t.categories]);

  useEffect(() => {
    addLog(lang === 'fa' ? 'توالی_بوت_سیستم_کامل_شد' : 'SYSTEM_BOOT_SEQUENCE_COMPLETE');
    addLog(lang === 'fa' ? 'موتور_ژئواسپشیال_آنلاین' : 'GEOSPATIAL_ENGINE_ONLINE');
  }, [lang]);

  useEffect(() => {
    // Calculate Hotspots
    const counts: Record<string, number> = {};
    alerts.forEach(alert => {
      alert.locations.forEach(loc => {
        counts[loc.name] = (counts[loc.name] || 0) + 1;
      });
    });
    const sorted = Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    setHotspots(sorted);
  }, [alerts]);

  const handleDeleteAlert = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'alerts', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `alerts/${id}`);
    }
  };

  const handleExecute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim() || isProcessing) return;

    setIsProcessing(true);
    try {
      // Use searchRealTimeIntel for accurate, grounded information
      const result = await searchRealTimeIntel(command);
      if (result && result.locations && result.locations.length > 0) {
        await addDoc(collection(db, 'alerts'), {
          title: result.title || "Search Result",
          description: result.description || result.text || command,
          text: result.text || command,
          source: result.source || 'OSINT_SEARCH',
          sourceUrl: result.sourceUrl || '',
          timestamp: serverTimestamp(),
          type: result.type || 'general',
          severity: result.severity || 'medium',
          confidence: result.confidence || 0.8,
          summaryFa: result.summaryFa,
          locations: result.locations
        });
        setCommand('');
      } else {
        // Fallback to simple extraction if search fails or returns no locations
        const extracted = await extractAlertData(command);
        if (extracted && extracted.locations.length > 0) {
          await addDoc(collection(db, 'alerts'), {
            title: extracted.title || "Manual Intel",
            description: extracted.description || command,
            text: command,
            source: 'MANUAL_INTEL',
            timestamp: serverTimestamp(),
            type: extracted.type || 'general',
            severity: extracted.severity || 'medium',
            confidence: extracted.confidence || 0.7,
            summaryFa: extracted.summaryFa,
            locations: extracted.locations
          });
          setCommand('');
        }
      }
    } catch (error) {
      console.error("Manual execution failed:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        setIsAuthReady(true);
      } else {
        signInAnonymously(auth).catch((err) => {
          if (err.code === 'auth/admin-restricted-operation') {
            console.info("Anonymous auth is disabled in Firebase Console. Operating in guest mode.");
          } else {
            console.warn("Auth initialization issue:", err.message);
          }
          // If anonymous auth fails, we still set ready so the app can show public data
          setIsAuthReady(true);
        });
      }
    });
    return () => unsubscribeAuth();
  }, []);

  // Simulated Auto-Collector (Regional Focus) - REMOVED to save quota
  /*
  useEffect(() => {
    ...
  }, [isAuthReady]);
  */

  // Regional Intelligence Collector
  useEffect(() => {
    if (!isAuthReady) return;
    const pollRegional = async () => {
      try {
        const REGION_QUERIES: Record<string, string> = {
          global: "latest military and tactical news globally, major conflicts and wars",
          middle_east: "latest military and tactical news in Middle East, Iran, Israel, Gaza, Lebanon",
          europe: "latest military and tactical news in Europe, Ukraine, Russia conflict",
          asia: "latest military and tactical news in Asia, Taiwan, South China Sea, Korea",
          africa: "latest military and tactical news in Africa, Sudan, Congo, Sahel region conflicts",
          americas: "latest military and tactical news in Americas, cartel conflicts, border security"
        };

        const queryStr = REGION_QUERIES[selectedRegion] || REGION_QUERIES.global;
        const result = await searchRealTimeIntel(queryStr);
        if (result && result.locations && result.locations.length > 0) {
          const alertId = `search_${result.source}_${result.text.slice(0, 20)}`.replace(/[^a-zA-Z0-9]/g, '_');
          const docRef = doc(db, 'processed_ids', alertId);
          let docSnap;
          try {
            docSnap = await getDoc(docRef);
          } catch (e) {
            handleFirestoreError(e, OperationType.GET, `processed_ids/${alertId}`);
            return;
          }
          
          if (docSnap && !docSnap.exists()) {
            try {
              await addDoc(collection(db, 'alerts'), {
                title: result.title || "Regional Intel",
                description: result.description || result.text,
                text: result.text,
                source: result.source || 'GLOBAL_OSINT',
                sourceUrl: result.sourceUrl || '',
                timestamp: serverTimestamp(),
                type: result.type || 'general',
                severity: result.severity || 'medium',
                confidence: result.confidence || 0.9,
                summaryFa: result.summaryFa,
                locations: result.locations
              });
              await setDoc(docRef, { processed: true, timestamp: serverTimestamp() });
            } catch (e) {
              handleFirestoreError(e, OperationType.CREATE, 'alerts');
            }
          }
        }
      } catch (error) {
        console.error("Regional Polling error:", error);
      }
    };

    pollRegional();
    const interval = setInterval(pollRegional, 900000); // Poll every 15 minutes instead of 5
    return () => clearInterval(interval);
  }, [isAuthReady, selectedRegion]);

  // RSS News Collector
  useEffect(() => {
    const fetchNews = async () => {
      try {
        const response = await fetch('/api/rss-intel');
        if (response.ok) {
          const data = await response.json();
          setNews(data);
          
          // Process news for country extraction and translation
          const topNews = data.slice(0, 20);
          const processedData = await translateNews(topNews);
          if (processedData && processedData.length > 0) {
            setNews(prev => prev.map((item, idx) => {
              if (idx < processedData.length) {
                return {
                  ...item,
                  titleFa: processedData[idx].titleFa,
                  contentFa: processedData[idx].contentFa,
                  country: processedData[idx].country
                };
              }
              return item;
            }));
          }
        }
      } catch (e) {
        console.error("Error fetching RSS news:", e);
      }
    };

    fetchNews();
    const interval = setInterval(fetchNews, 300000); // Poll every 5 minutes
    return () => clearInterval(interval);
  }, [lang]); // Added lang as dependency to trigger translation on language switch

  useEffect(() => {
    const processExistingNews = async () => {
      // Check if there are any untranslated or untagged items in the top 20
      const needsProcessing = news.slice(0, 20).filter(item => (lang === 'fa' && !item.titleFa) || !item.country).length;
      
      if (news.length > 0 && needsProcessing > 0) {
        const topNews = news.slice(0, 20);
        const processedData = await translateNews(topNews);
        if (processedData && processedData.length > 0) {
          setNews(prev => prev.map((item, idx) => {
            if (idx < processedData.length) {
              return {
                ...item,
                titleFa: processedData[idx].titleFa,
                contentFa: processedData[idx].contentFa,
                country: processedData[idx].country
              };
            }
            return item;
          }));
        }
      }
    };
    processExistingNews();
  }, [lang, news.length]);

  useEffect(() => {
    if (!isAuthReady) return;
    const q = query(collection(db, 'alerts'), orderBy('timestamp', 'desc'), limit(50));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const alertData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Alert[];
      setAlerts(alertData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'alerts');
    });
    return () => unsubscribe();
  }, [isAuthReady]);

  // Get unique countries from alerts and news for the filter dropdown
  const availableCountries = Array.from(new Set([
    ...alerts.map(a => {
      if (a.country) return a.country;
      if (a.advancement?.country) return a.advancement?.country;
      // Fallback guessing for existing data
      const text = a.text.toLowerCase();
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
    }).filter(Boolean),
    ...news.map(n => n.country).filter(Boolean)
  ])).sort() as string[];

  const filteredAlerts = alerts.filter(alert => {
    let country = alert.country || alert.advancement?.country;
    if (!country) {
      const text = alert.text.toLowerCase();
      if (text.includes('iran') || text.includes('ایران')) country = 'Iran';
      else if (text.includes('israel') || text.includes('اسرائیل')) country = 'Israel';
      else if (text.includes('lebanon') || text.includes('لبنان')) country = 'Lebanon';
      else if (text.includes('syria') || text.includes('سوریه')) country = 'Syria';
      else if (text.includes('iraq') || text.includes('عراق')) country = 'Iraq';
      else if (text.includes('yemen') || text.includes('یمن')) country = 'Yemen';
      else if (text.includes('usa') || text.includes('america') || text.includes('آمریکا')) country = 'USA';
      else if (text.includes('russia') || text.includes('روسیه')) country = 'Russia';
      else if (text.includes('ukraine') || text.includes('اوکراین')) country = 'Ukraine';
    }

    if (selectedCountry && country !== selectedCountry) return false;
    if (!alert.timestamp) return true;
    const alertDate = new Date(alert.timestamp.seconds * 1000);
    if (startDate) {
      const start = new Date(startDate);
      if (!isNaN(start.getTime()) && alertDate < start) return false;
    }
    if (endDate) {
      const end = new Date(endDate);
      if (!isNaN(end.getTime())) {
        // If it's just a date (no T or time is 00:00 and we want end of day)
        // But our inputs now always provide time.
        if (!endDate.includes('T') || endDate.endsWith('T')) {
          end.setHours(23, 59, 59, 999);
        }
        if (alertDate > end) return false;
      }
    }
    return true;
  });

  const filteredNews = news.filter(item => {
    if (selectedCountry && item.country !== selectedCountry) return false;
    return true;
  });

  return (
    <div className={`flex h-screen w-screen bg-[#050505] text-emerald-100 font-sans overflow-hidden ${lang === 'fa' ? 'rtl' : 'ltr'}`} dir={lang === 'fa' ? 'rtl' : 'ltr'}>
      {/* Sidebar Navigation */}
      <div className={`w-16 hidden md:flex flex-col items-center py-6 border-emerald-500/20 bg-black gap-8 relative overflow-hidden ${lang === 'fa' ? 'border-l' : 'border-r'}`}>
        {/* Tactical Scan Line */}
        <div className="absolute inset-0 pointer-events-none opacity-10">
          <div className="w-full h-1 bg-emerald-500 animate-scan shadow-[0_0_15px_rgba(16,185,129,0.5)]" />
        </div>
        
        <div className="p-2 bg-emerald-500/10 rounded-lg border border-emerald-500/30 relative z-10">
          <Radar className="w-6 h-6 text-emerald-500" />
        </div>
        <div className="flex flex-col gap-6 flex-1">
          <button 
            title={t.regionalFocus} 
            onClick={() => setShowFocusMenu(!showFocusMenu)}
            className={`p-2 transition-colors rounded-md ${focusCountry ? 'text-emerald-500 bg-emerald-500/10 border border-emerald-500/20' : 'text-emerald-500/50 hover:text-emerald-500'}`}
          >
            <Target className={`w-5 h-5 ${focusCountry ? 'animate-pulse' : ''}`} />
          </button>
          <button 
            title={t.intelFeed} 
            onClick={() => { setActiveTab('intel'); setShowFeed(true); }}
            className={`p-2 transition-colors rounded-md ${activeTab === 'intel' && showFeed ? 'text-emerald-500 bg-emerald-500/10 border border-emerald-500/20' : 'text-emerald-500/50 hover:text-emerald-500'}`}
          >
            <Radio className="w-5 h-5" />
          </button>
          <button 
            title={t.globalNewsTitle} 
            onClick={() => { setActiveTab('news'); setShowFeed(true); }}
            className={`p-2 transition-colors rounded-md ${activeTab === 'news' && showFeed ? 'text-emerald-500 bg-emerald-500/10 border border-emerald-500/20' : 'text-emerald-500/50 hover:text-emerald-500'}`}
          >
            <Newspaper className="w-5 h-5" />
          </button>
          <button 
            title={t.globalMap} 
            onClick={() => setIsGlobalView(!isGlobalView)}
            className={`p-2 transition-colors rounded-md ${isGlobalView ? 'text-emerald-500 bg-emerald-500/10 border border-emerald-500/20' : 'text-emerald-500/50 hover:text-emerald-500'}`}
          >
            <Globe className="w-5 h-5" />
          </button>
          <button 
            title={t.securityProtocols} 
            onClick={() => setShowDangerZones(!showDangerZones)}
            className={`p-2 transition-colors rounded-md ${showDangerZones ? 'text-emerald-500 bg-emerald-500/10 border border-emerald-500/20' : 'text-emerald-500/50 hover:text-emerald-500'}`}
          >
            <Shield className="w-5 h-5" />
          </button>
          <button 
            title={t.activityLogs} 
            onClick={() => setShowFeed(!showFeed)}
            className={`p-2 transition-colors rounded-md ${showFeed ? 'text-emerald-500 bg-emerald-500/10 border border-emerald-500/20' : 'text-emerald-500/50 hover:text-emerald-500'}`}
          >
            <Activity className="w-5 h-5" />
          </button>
          <button 
            title={t.generateAudioBriefing} 
            onClick={() => setShowAudioBriefing(true)}
            className={`p-2 transition-colors rounded-md ${showAudioBriefing ? 'text-emerald-500 bg-emerald-500/10 border border-emerald-500/20' : 'text-emerald-500/50 hover:text-emerald-500'}`}
          >
            <Headphones className="w-5 h-5" />
          </button>
          <button 
            title={t.systemLog} 
            onClick={() => setShowSystemLog(!showSystemLog)}
            className={`p-2 transition-colors rounded-md ${showSystemLog ? 'text-emerald-500 bg-emerald-500/10 border border-emerald-500/20' : 'text-emerald-500/50 hover:text-emerald-500'}`}
          >
            <Terminal className="w-5 h-5" />
          </button>
        </div>
        <div className="flex flex-col gap-6 pb-2">
          <button 
            title={t.switchLanguage} 
            onClick={() => setLang(lang === 'en' ? 'fa' : 'en')}
            className="p-2 text-emerald-500/50 hover:text-emerald-500 transition-colors"
          >
            <Settings className="w-5 h-5" />
          </button>
          <div 
            onClick={() => setShowUserCard(!showUserCard)}
            className={`w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${showUserCard ? 'border-emerald-500 bg-emerald-500/20' : 'border-emerald-500/30 bg-emerald-500/10 hover:border-emerald-500'}`}
          >
            <User className="w-4 h-4 text-emerald-500/70" />
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col relative">
        <header className="h-14 border-b border-emerald-500/20 flex items-center justify-between px-4 md:px-6 bg-black/50 backdrop-blur-md z-[4000]">
          <div className="flex items-center gap-4">
            <div className="md:hidden">
              <button 
                onClick={() => setShowFeed(!showFeed)}
                className="p-2 text-emerald-500 hover:bg-emerald-500/10 rounded-md"
              >
                <Activity className="w-5 h-5" />
              </button>
            </div>
            <h1 className="font-mono font-bold tracking-[0.1em] md:tracking-[0.2em] text-emerald-500 text-sm md:text-lg">{t.title}</h1>
            <div className="hidden md:block h-4 w-[1px] bg-emerald-500/30" />
            <div className="hidden md:flex items-center gap-4 text-[10px] font-mono text-emerald-500/60">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                {t.region}: {t.regions[selectedRegion]}
              </div>
              <div className="hidden lg:flex items-center gap-2 border-l border-emerald-500/10 pl-4">
                <span className="text-[8px] opacity-50">{t.threat_level}:</span>
                <span className="text-orange-500 font-bold">{t.elevated}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 md:gap-6 font-mono text-[9px] md:text-[10px] text-emerald-500/40">
            <div className="hidden xl:flex items-center gap-4 mr-4">
              <div className="flex flex-col items-end">
                <span className="text-[8px] opacity-50">{t.signal_strength}</span>
                <span className="text-emerald-500 font-bold">98%</span>
              </div>
              <div className="flex flex-col items-end border-l border-emerald-500/10 pl-4">
                <span className="text-[8px] opacity-50">{t.systemStatus}</span>
                <span className="text-emerald-400 font-bold uppercase">{t.operational}</span>
              </div>
            </div>
            <div className="relative">
              <button 
                onClick={() => setShowSettings(!showSettings)}
                className={`p-1.5 border rounded transition-all flex items-center gap-2 ${showSettings ? 'bg-emerald-500 border-emerald-500 text-black' : 'border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/10'}`}
                title={t.settings}
              >
                <Languages className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.settings}</span>
              </button>

              <AnimatePresence>
                {showSettings && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                    className={`absolute top-full mt-2 ${lang === 'fa' ? 'left-0' : 'right-0'} z-[3000] w-48 bg-black border border-emerald-500/30 rounded-lg shadow-[0_0_30px_rgba(16,185,129,0.2)] overflow-hidden`}
                  >
                    <div className="p-3 border-b border-emerald-500/20 bg-emerald-500/5">
                      <span className="text-[10px] font-mono font-bold text-emerald-500 uppercase tracking-widest">{t.settings}</span>
                    </div>
                    <div className="p-2 space-y-2">
                      <div className="flex flex-col gap-1">
                        <label className="text-[8px] font-mono text-emerald-500/50 uppercase">{t.language}</label>
                        <div className="grid grid-cols-2 gap-1">
                          <button
                            onClick={() => { setLang('en'); setShowSettings(false); }}
                            className={`px-2 py-1.5 rounded text-[9px] font-mono transition-colors ${lang === 'en' ? 'bg-emerald-500 text-black' : 'bg-emerald-500/10 text-emerald-500/60 hover:bg-emerald-500/20'}`}
                          >
                            ENGLISH
                          </button>
                          <button
                            onClick={() => { setLang('fa'); setShowSettings(false); }}
                            className={`px-2 py-1.5 rounded text-[9px] font-mono transition-colors ${lang === 'fa' ? 'bg-emerald-500 text-black' : 'bg-emerald-500/10 text-emerald-500/60 hover:bg-emerald-500/20'}`}
                          >
                            فارسی
                          </button>
                        </div>
                      </div>
                      
                      <div className="pt-2 border-t border-emerald-500/10">
                        <button
                          onClick={() => { setSystemLogs([]); setShowSettings(false); }}
                          className="w-full text-start px-2 py-1.5 rounded text-[9px] font-mono text-emerald-500/60 hover:bg-emerald-500/10 transition-colors flex items-center gap-2"
                        >
                          <Activity className="w-3 h-3" />
                          {lang === 'fa' ? 'پاکسازی گزارش‌ها' : 'CLEAR_LOGS'}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="hidden sm:block">{t.systemTime}: {new Date().toLocaleTimeString()}</div>
          </div>
        </header>

        {/* Regional Focus Menu */}
        <AnimatePresence>
          {showFocusMenu && (
            <motion.div
              initial={{ opacity: 0, x: lang === 'fa' ? 20 : -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: lang === 'fa' ? 20 : -20 }}
              className={`absolute top-24 ${lang === 'fa' ? 'right-20' : 'left-20'} z-[2000] w-48 bg-black border border-emerald-500/30 rounded-lg shadow-[0_0_30px_rgba(16,185,129,0.2)] overflow-hidden`}
            >
              <div className="p-3 border-b border-emerald-500/20 bg-emerald-500/5 flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold text-emerald-500 uppercase tracking-widest">{t.regionalFocus}</span>
                <button onClick={() => setShowFocusMenu(false)} className="text-emerald-500/50 hover:text-emerald-500">
                  <X className="w-3 h-3" />
                </button>
              </div>
              <div className="p-2 max-h-64 overflow-y-auto custom-scrollbar space-y-1">
                <button
                  onClick={() => { setFocusCountry(''); setSelectedCountry(''); setShowFocusMenu(false); }}
                  className={`w-full text-start px-3 py-2 rounded text-[10px] font-mono transition-colors ${
                    focusCountry === '' 
                      ? 'bg-emerald-500 text-black' 
                      : 'text-emerald-500/60 hover:bg-emerald-500/10'
                  }`}
                >
                  {t.all.toUpperCase()} (GLOBAL)
                </button>
                {availableCountries.map(country => (
                  <button
                    key={country}
                    onClick={() => { setFocusCountry(country); setSelectedCountry(country); setShowFocusMenu(false); }}
                    className={`w-full text-start px-3 py-2 rounded text-[10px] font-mono transition-colors ${
                      focusCountry === country 
                        ? 'bg-emerald-500 text-black' 
                        : 'text-emerald-500/60 hover:bg-emerald-500/10'
                    }`}
                  >
                    {country.toUpperCase()}
                  </button>
                ))}
              </div>
              {focusCountry && (
                <div className="p-2 bg-emerald-500/10 border-t border-emerald-500/20">
                  <div className="flex items-center gap-2 text-[8px] font-mono text-emerald-500/70">
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping" />
                    {t.focusMode.toUpperCase()}: {focusCountry.toUpperCase()}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <main className="flex-1 flex overflow-hidden p-2 md:p-4 gap-2 md:gap-4">
          <AnimatePresence mode="wait">
            {showFeed && (
              <motion.div
                initial={{ width: 0, opacity: 0, x: lang === 'fa' ? 50 : -50 }}
                animate={{ width: typeof window !== 'undefined' && window.innerWidth < 768 ? '100%' : 320, opacity: 1, x: 0 }}
                exit={{ width: 0, opacity: 0, x: lang === 'fa' ? 50 : -50 }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className={`relative z-20 h-full flex-shrink-0 shadow-[0_0_30px_rgba(16,185,129,0.05)] tactical-border rounded-lg overflow-hidden ${typeof window !== 'undefined' && window.innerWidth < 768 ? 'absolute inset-0 bg-black z-50' : ''}`}
              >
                {typeof window !== 'undefined' && window.innerWidth < 768 && (
                  <button 
                    onClick={() => setShowFeed(false)}
                    className="absolute top-4 right-4 z-50 p-2 bg-emerald-500/20 rounded-full text-emerald-500"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
                {activeTab === 'intel' ? (
                  <div className="flex flex-col h-full">
                    {/* Date Filter Bar */}
                    <div className="p-3 border-b border-emerald-500/20 bg-emerald-500/5">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2 text-[10px] font-mono text-emerald-500 font-bold">
                          <Filter className="w-3 h-3" /> {t.filterByDate}
                        </div>
                        {(startDate || endDate || selectedCountry) && (
                          <button 
                            onClick={() => { setStartDate(''); setEndDate(''); setSelectedCountry(''); }}
                            className="text-[8px] font-mono text-red-400 hover:text-red-300 transition-colors"
                          >
                            {t.clearFilter}
                          </button>
                        )}
                      </div>
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex flex-col gap-1">
                            <label className="text-[8px] font-mono text-emerald-500/50">{t.startDate}</label>
                            <div className="flex flex-col gap-1">
                              <input 
                                type="date" 
                                value={startDate.split('T')[0]}
                                onChange={(e) => {
                                  const time = startDate.split('T')[1] || '00:00';
                                  setStartDate(`${e.target.value}T${time}`);
                                }}
                                className="w-full bg-black/50 border border-emerald-500/20 rounded px-2 py-1 text-[9px] font-mono text-emerald-100 outline-none focus:border-emerald-500/50 transition-colors"
                              />
                              <input 
                                type="time" 
                                value={startDate.split('T')[1] || '00:00'}
                                onChange={(e) => {
                                  const date = startDate.split('T')[0] || new Date().toISOString().split('T')[0];
                                  setStartDate(`${date}T${e.target.value}`);
                                }}
                                className="w-full bg-black/50 border border-emerald-500/20 rounded px-2 py-1 text-[9px] font-mono text-emerald-100 outline-none focus:border-emerald-500/50 transition-colors"
                              />
                            </div>
                          </div>
                          <div className="flex flex-col gap-1">
                            <label className="text-[8px] font-mono text-emerald-500/50">{t.endDate}</label>
                            <div className="flex flex-col gap-1">
                              <input 
                                type="date" 
                                value={endDate.split('T')[0]}
                                onChange={(e) => {
                                  const time = endDate.split('T')[1] || '23:59';
                                  setEndDate(`${e.target.value}T${time}`);
                                }}
                                className="w-full bg-black/50 border border-emerald-500/20 rounded px-2 py-1 text-[9px] font-mono text-emerald-100 outline-none focus:border-emerald-500/50 transition-colors"
                              />
                              <input 
                                type="time" 
                                value={endDate.split('T')[1] || '23:59'}
                                onChange={(e) => {
                                  const date = endDate.split('T')[0] || new Date().toISOString().split('T')[0];
                                  setEndDate(`${date}T${e.target.value}`);
                                }}
                                className="w-full bg-black/50 border border-emerald-500/20 rounded px-2 py-1 text-[9px] font-mono text-emerald-100 outline-none focus:border-emerald-500/50 transition-colors"
                              />
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex flex-col gap-1">
                          <label className="text-[8px] font-mono text-emerald-500/50">{t.filterByCountry}</label>
                          <div className="relative">
                            <select
                              value={selectedCountry}
                              onChange={(e) => setSelectedCountry(e.target.value)}
                              className="w-full bg-black/50 border border-emerald-500/20 rounded px-2 py-1.5 text-[9px] font-mono text-emerald-100 outline-none focus:border-emerald-500/50 transition-colors appearance-none cursor-pointer"
                            >
                              <option value="" className="bg-[#0a0a0a]">{t.all}</option>
                              {availableCountries.map(country => (
                                <option key={country} value={country} className="bg-[#0a0a0a]">
                                  {country.toUpperCase()}
                                </option>
                              ))}
                            </select>
                            <div className="absolute inset-y-0 right-2 flex items-center pointer-events-none text-emerald-500/50">
                              <Filter className="w-2.5 h-2.5" />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <AlertFeed 
                        alerts={filteredAlerts} 
                        onSelect={(id) => { setSelectedAlertId(id); if (typeof window !== 'undefined' && window.innerWidth < 768) setShowFeed(false); }} 
                        selectedId={selectedAlertId}
                        lang={lang}
                        onDelete={handleDeleteAlert}
                      />
                    </div>
                  </div>
                ) : (
                  <NewsFeed news={filteredNews} lang={lang} />
                )}
              </motion.div>
            )}
          </AnimatePresence>
          
          <div className="flex-1 relative flex flex-col gap-4">
            <div className="flex-1 relative rounded-lg border border-emerald-500/20 overflow-hidden shadow-[0_0_20px_rgba(16,185,129,0.05)]">
              {/* Region Selector */}
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1002] flex gap-2 overflow-x-auto no-scrollbar max-w-[90%] px-2">
                {Object.entries(t.regions).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setSelectedRegion(key)}
                    className={`px-3 py-1 rounded-full border text-[9px] font-mono whitespace-nowrap transition-all backdrop-blur-md ${
                      selectedRegion === key 
                        ? 'bg-emerald-500 text-black border-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]' 
                        : 'bg-black/40 text-emerald-500/60 border-emerald-500/20 hover:border-emerald-500/50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <TacticalMap 
                alerts={filteredAlerts} 
                selectedAlertId={selectedAlertId} 
                lang={lang} 
                isGlobalView={isGlobalView} 
                selectedRegion={selectedRegion}
                showHUD={showSystemLog}
                focusCountry={focusCountry}
              />
              
              {/* Tactical HUD Overlays */}
              <div className="absolute inset-0 pointer-events-none z-[1001]">
                {/* Corner Accents */}
                <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-emerald-500/30" />
                <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-emerald-500/30" />
                <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-emerald-500/30" />
                <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-emerald-500/30" />
                
                {/* Crosshair */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 flex items-center justify-center opacity-20">
                  <div className="w-full h-[1px] bg-emerald-500" />
                  <div className="h-full w-[1px] bg-emerald-500 absolute" />
                  <div className="w-4 h-4 border border-emerald-500 rounded-full absolute" />
                </div>
              </div>

              {/* Hotspots Overlay */}
              <AnimatePresence>
                {showDangerZones && (
                  <motion.div 
                    key="danger-zones-panel"
                    initial={{ opacity: 0, x: lang === 'fa' ? -20 : 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: lang === 'fa' ? -20 : 20 }}
                    className={`absolute top-4 z-[1002] bg-black/80 border border-emerald-500/30 p-3 rounded-lg backdrop-blur-sm w-48 ${lang === 'fa' ? 'left-4' : 'right-4'}`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono text-emerald-500 font-bold mb-2 border-b border-emerald-500/20 pb-1">
                      <div className="flex items-center gap-2">
                        <Activity className="w-3 h-3" /> {t.dangerZones}
                      </div>
                      <button onClick={() => setShowDangerZones(false)} className="hover:text-red-500 transition-colors">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="space-y-2">
                      {hotspots.map((spot, i) => (
                        <div key={i} className="flex justify-between items-center text-[10px] font-mono">
                          <span className="text-emerald-100/70">{spot.name}</span>
                          <span className="bg-red-500/20 text-red-400 px-1.5 rounded border border-red-500/30">
                            {spot.count} {t.active}
                          </span>
                        </div>
                      ))}
                      {hotspots.length === 0 && (
                        <div className="text-[9px] text-emerald-500/30 italic">{t.waitingData}</div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Command Input Overlay */}
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[1002] w-full max-w-xl px-4">
                <form onSubmit={handleExecute} className="relative group">
                  <div className="absolute -inset-1 bg-emerald-500/20 rounded-lg blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
                  <div className="relative flex items-center bg-black/80 border border-emerald-500/30 rounded-lg backdrop-blur-md overflow-hidden">
                    <div className="pl-4 pr-2 text-emerald-500/50">
                      <Radar className={`w-4 h-4 ${isProcessing ? 'animate-spin' : ''}`} />
                    </div>
                    <input 
                      type="text"
                      value={command}
                      onChange={(e) => setCommand(e.target.value)}
                      placeholder={t.inputPlaceholder}
                      className="flex-1 bg-transparent border-none outline-none py-3 px-2 text-xs font-mono text-emerald-100 placeholder:text-emerald-500/30"
                    />
                    <button 
                      type="submit"
                      disabled={isProcessing || !command.trim()}
                      className="px-6 py-3 bg-emerald-500/10 border-l border-emerald-500/30 text-emerald-500 font-mono text-[10px] font-bold uppercase hover:bg-emerald-500/20 disabled:opacity-50 transition-colors"
                    >
                      {isProcessing ? t.processing : t.execute}
                    </button>
                    <button 
                      type="button"
                      onClick={async () => {
                        const text = `${t.intelReportTitle}\n${alerts.slice(0, 3).map(a => `${lang === 'fa' ? (t.categories[a.type] || a.type) : a.type.toUpperCase()}: ${lang === 'fa' && a.summaryFa ? a.summaryFa : a.text}`).join('\n')}\n🔗 ${window.location.origin}\n${t.socialHashtags}`;
                        if (navigator.share) {
                          try {
                            await navigator.share({ title: 'SENTINEL_TACTICAL', text: text, url: window.location.origin });
                          } catch (err: any) {
                            if (err.name !== 'AbortError') {
                              console.error("Share failed:", err);
                            }
                          }
                        } else {
                          navigator.clipboard.writeText(text);
                          alert(t.reportCopied);
                        }
                      }}
                      className="px-4 py-3 bg-emerald-500/5 border-l border-emerald-500/30 text-emerald-500/50 hover:text-emerald-500 hover:bg-emerald-500/10 transition-colors"
                      title={t.shareSocial}
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              </div>

              {/* System Log Overlay */}
              <AnimatePresence>
                {showSystemLog && (
                  <motion.div 
                    initial={{ opacity: 0, x: lang === 'fa' ? 20 : -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: lang === 'fa' ? 20 : -20 }}
                    className={`absolute top-4 z-[1002] pointer-events-none hidden lg:block ${lang === 'fa' ? 'right-4' : 'left-4'}`}
                  >
                    <div className="bg-black/60 border border-emerald-500/20 p-2 rounded backdrop-blur-sm w-48 font-mono text-[8px] text-emerald-500/60 space-y-1">
                      <div className="border-b border-emerald-500/10 pb-1 mb-1 flex justify-between">
                        <span>{t.systemLog}</span>
                        <span className="animate-pulse">●</span>
                      </div>
                      {systemLogs.map((log, i) => (
                        <div key={i} className="flex gap-2">
                          <span className="opacity-30">[{log.time}]</span>
                          <span className="truncate">{log.msg}</span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </main>

        {/* User Profile Overlay */}
        <AnimatePresence>
          {showUserCard && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 10 }}
              className={`absolute bottom-20 ${lang === 'fa' ? 'right-4' : 'left-4'} z-[2000] w-64 bg-black/90 border border-emerald-500/30 rounded-xl p-4 backdrop-blur-xl shadow-2xl`}
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-full border-2 border-emerald-500/50 bg-emerald-500/10 flex items-center justify-center">
                  <User className="w-6 h-6 text-emerald-500" />
                </div>
                <div>
                  <div className="text-xs font-mono text-emerald-500 font-bold">OPERATOR_01</div>
                  <div className="text-[10px] font-mono text-emerald-500/50 uppercase">{t.classified}</div>
                </div>
              </div>
              <div className="space-y-2 border-t border-emerald-500/10 pt-3">
                <div className="flex justify-between text-[10px] font-mono">
                  <span className="text-emerald-500/50">UID:</span>
                  <span className="text-emerald-500">{auth.currentUser?.uid?.slice(0, 8)}...</span>
                </div>
                <div className="flex justify-between text-[10px] font-mono">
                  <span className="text-emerald-500/50">STATUS:</span>
                  <span className="text-emerald-400">{t.nominal}</span>
                </div>
              </div>
              <button 
                onClick={() => setShowUserCard(false)}
                className="w-full mt-4 py-2 border border-emerald-500/20 rounded bg-emerald-500/5 text-[10px] font-mono text-emerald-500 hover:bg-emerald-500/10 transition-colors"
              >
                {t.closeSession}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <footer className="h-8 border-t border-emerald-500/20 bg-black flex items-center px-4 md:px-6 justify-between text-[8px] md:text-[9px] font-mono text-emerald-500/30">
          <div className="flex gap-2 md:gap-4">
            <div>{t.encryption}: AES-256</div>
            <div className="hidden sm:block">{t.link}: {t.secure}</div>
          </div>
          <div className="flex gap-2 md:gap-4">
            <div>{t.latency}: 14ms</div>
            <div>{t.version}: 2.4.0-ALPHA</div>
          </div>
        </footer>
      </div>

      <AnimatePresence>
        {showAudioBriefing && (
          <AudioBriefing 
            items={filteredAlerts.slice(0, 5)} 
            lang={lang} 
            onClose={() => setShowAudioBriefing(false)} 
          />
        )}
      </AnimatePresence>

      <style dangerouslySetInnerHTML={{ __html: `
        .tactical-popup .leaflet-popup-content-wrapper { background: transparent; color: inherit; padding: 0; box-shadow: none; }
        .tactical-popup .leaflet-popup-tip { background: #10b981; }
      `}} />
    </div>
  );
}

function AlertPage({ lang }: { lang: Language }) {
  const t = translations[lang];
  const { alertId } = useParams();
  const [alert, setAlert] = useState<Alert | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!alertId) return;
    const q = query(collection(db, 'alerts'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const found = snapshot.docs.find(d => d.id === alertId);
      if (found) {
        setAlert({ id: found.id, ...found.data() } as Alert);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [alertId]);

  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    if (!alert) return;
    const reportText = `${lang === 'fa' ? (t.categories[alert.type] || alert.type) : (t.categories[alert.type] || alert.type).toUpperCase()}: ${lang === 'fa' && alert.summaryFa ? alert.summaryFa : alert.text}\n📍 ${alert.locations.map(l => l.name).join(', ')}\n🔗 ${window.location.href}\n${t.socialHashtags}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: `SENTINEL_TACTICAL: ${lang === 'fa' ? (t.categories[alert.type] || alert.type) : (alert.type.toUpperCase())}`,
          text: reportText,
          url: window.location.href
        });
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error("Share failed:", err);
        }
      }
    } else {
      navigator.clipboard.writeText(reportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) return <div className="h-screen bg-black flex items-center justify-center text-emerald-500 font-mono">{t.loadingIntel}</div>;
  if (!alert) return <div className="h-screen bg-black flex items-center justify-center text-red-500 font-mono">{t.alertNotFound}</div>;

  return (
    <div className={`h-screen bg-[#050505] flex flex-col p-8 font-mono text-emerald-500 ${lang === 'fa' ? 'rtl' : 'ltr'}`} dir={lang === 'fa' ? 'rtl' : 'ltr'}>
      <div className="max-w-4xl mx-auto w-full space-y-8">
        <div className="border-b border-emerald-500/30 pb-4 flex justify-between items-end">
          <div>
            <h1 className="text-4xl font-bold tracking-tighter">{t.eventReport}_{alert.id.slice(0, 8)}</h1>
            <p className="opacity-50 text-sm">{t.classified}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className={lang === 'fa' ? 'text-left' : 'text-right'}>
              <div className="text-xs">{t.timestamp}: {new Date(alert.timestamp?.seconds * 1000).toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-US')}</div>
              <div className="text-xs">{t.source}: {alert.source}</div>
            </div>
            <div className="flex gap-2">
              {alert.sourceUrl && (
                <a href={alert.sourceUrl} target="_blank" rel="noopener noreferrer" className="p-1.5 border border-emerald-500/30 rounded text-emerald-400 hover:bg-emerald-500/10 transition-all flex items-center gap-1 text-[10px]">
                  {t.openSource} <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <button 
                onClick={handleShare}
                className="p-1.5 border border-emerald-500/30 rounded text-emerald-500 hover:bg-emerald-500/10 transition-all flex items-center gap-1 text-[10px]"
              >
                {copied ? t.reportCopied : t.share} <Share2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div className="bg-emerald-500/5 border border-emerald-500/20 p-6 rounded-lg">
              <h3 className="text-xs font-bold mb-4 border-b border-emerald-500/20 pb-2">{t.rawData}</h3>
              <p className="text-lg leading-relaxed text-emerald-100">{lang === 'fa' && alert.summaryFa ? alert.summaryFa : alert.text}</p>
              {lang === 'fa' && alert.summaryFa && (
                <div className="mt-4 pt-4 border-t border-emerald-500/10">
                  <p className="text-[10px] opacity-50 mb-1">{t.originalText}:</p>
                  <p className="text-xs opacity-70">{alert.text}</p>
                </div>
              )}
            </div>
            <div className="bg-emerald-500/5 border border-emerald-500/20 p-6 rounded-lg">
              <h3 className="text-xs font-bold mb-4 border-b border-emerald-500/20 pb-2">{t.geospatialAnalysis}</h3>
              <div className="space-y-2">
                {alert.locations.map((loc, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span>{loc.name}</span>
                    <span className="opacity-50">{loc.lat.toFixed(4)}, {loc.lng.toFixed(4)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="h-[400px] border border-emerald-500/30 rounded-lg overflow-hidden">
            <TacticalMap alerts={[alert]} selectedAlertId={alert.id} lang={lang} showHUD={false} />
          </div>
        </div>
        <div className="pt-8 border-t border-emerald-500/30 text-center">
          <button onClick={() => window.location.href = '/'} className="px-8 py-2 border border-emerald-500 text-emerald-500 hover:bg-emerald-500 hover:text-black transition-all text-sm">{t.returnDashboard}</button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [lang, setLang] = useState<Language>('en');

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard lang={lang} setLang={setLang} />} />
        <Route path="/alert/:alertId" element={<AlertPage lang={lang} />} />
      </Routes>
    </BrowserRouter>
  );
}
