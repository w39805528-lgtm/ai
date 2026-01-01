
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { AIService, ChatResponse, GroundingLink, decodeBase64, encodeBase64, decodeAudioData } from '../services/geminiService';
import { Message, CompanionSettings } from '../types';

interface ChatInterfaceProps {
  userName: string;
  userAvatar?: string;
  onLogout: () => void;
}

const STORAGE_KEY = 'gemini_arabic_companion_messages';
const SETTINGS_KEY = 'gemini_companion_settings';
const USER_PROFILE_KEY = 'gemini_user_profile_data';
const AVATAR_OPTIONS = ['🤖', '⭐', '🌈', '🎨', '🧠', '✨', '🌊', '🦁'];

interface ExtendedMessage extends Message {
  groundingLinks?: GroundingLink[];
}

const WelcomeBanner = ({ userName, aiName, aiAvatar }: { userName: string, aiName: string, aiAvatar: string }) => (
  <div className="bg-gradient-to-br from-white to-indigo-50/50 rounded-[2.5rem] p-8 mb-10 border border-white shadow-sm flex flex-col items-center text-center animate-in fade-in slide-in-from-top-4 duration-1000">
    <div className="bg-white w-20 h-20 rounded-[2rem] flex items-center justify-center text-4xl shadow-xl shadow-indigo-100/50 mb-6 transform hover:rotate-6 transition-transform cursor-default">
      {aiAvatar}
    </div>
    <h3 className="text-2xl font-black text-gray-800 mb-3">
      مرحباً بك يا <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">{userName}</span>!
    </h3>
    <p className="text-gray-600 leading-relaxed max-w-md font-medium">
      أنا <span className="text-indigo-600 font-bold">{aiName}</span>، رفيقك الذكي. يمكنني مساعدتك في البحث عبر الويب، استكشاف الأماكن، تعديل صورك، أو التحدث معي مباشرة.
    </p>
    <div className="mt-6 flex flex-wrap justify-center gap-2">
      <span className="px-3 py-1 bg-white rounded-full text-[10px] font-bold text-red-500 border border-red-100 shadow-sm flex items-center gap-1">
        <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-ping"></span>
        تحدث مباشر
      </span>
      <span className="px-3 py-1 bg-white rounded-full text-[10px] font-bold text-blue-500 border border-blue-100 shadow-sm flex items-center gap-1">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
        </svg>
        بحث ذكي
      </span>
      <span className="px-3 py-1 bg-white rounded-full text-[10px] font-bold text-green-500 border border-green-100 shadow-sm">خرائط حية</span>
      <span className="px-3 py-1 bg-white rounded-full text-[10px] font-bold text-indigo-500 border border-indigo-100 shadow-sm">تعديل صور</span>
    </div>
  </div>
);

const ChatInterface: React.FC<ChatInterfaceProps> = ({ userName: initialUserName, userAvatar, onLogout }) => {
  const [userName, setUserName] = useState(initialUserName);
  const [messages, setMessages] = useState<ExtendedMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [selectedImage, setSelectedImage] = useState<{ data: string; mimeType: string } | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [userLocation, setUserLocation] = useState<{ latitude: number, longitude: number } | null>(null);
  
  // Swipe handling
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  // Live API States
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState({ user: '', model: '' });
  const [liveStatus, setLiveStatus] = useState<'connecting' | 'active' | 'closed'>('closed');

  const [companionSettings, setCompanionSettings] = useState<CompanionSettings>(() => {
    const saved = localStorage.getItem(SETTINGS_KEY);
    return saved ? JSON.parse(saved) : { aiName: 'رفيقك الذكي', aiAvatar: '🤖' };
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const aiServiceRef = useRef<AIService | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Audio Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const liveSessionRef = useRef<any>(null);

  const galleryImages = useMemo(() => {
    return messages
      .filter(m => m.imageUrl)
      .map(m => ({ id: m.id, url: m.imageUrl!, timestamp: m.timestamp, caption: m.caption || '' }))
      .reverse();
  }, [messages]);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => setUserLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
        (error) => console.warn("Location access denied", error)
      );
    }

    aiServiceRef.current = new AIService(userName, companionSettings.aiName);
    
    const savedMessages = localStorage.getItem(`${STORAGE_KEY}_${userName}`);
    if (savedMessages) {
      try {
        const parsed = JSON.parse(savedMessages);
        const mappedMessages = parsed.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) }));
        setMessages(mappedMessages);
        aiServiceRef.current.setHistory(mappedMessages);
      } catch (e) {
        console.error("Failed to parse saved messages", e);
      }
    } else {
      const startChat = async () => {
        setIsTyping(true);
        try {
          const response = await aiServiceRef.current?.sendMessage(
            `أهلاً، لقد بدأت جلسة جديدة. رحب بي كـ "${userName}"، واسألني بوضوح إذا كنت أود الاستمرار بهذا الاسم أم أنني أفضل تغييره لشيء آخر قبل أن نبدأ جولتنا.`
          );
          if (response) {
            handleChatResponse(response);
          }
        } catch (error) {
          handleApiError(error);
        }
        setIsTyping(false);
      };
      startChat();
    }

    return () => {
      stopLiveMode();
    };
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem(`${STORAGE_KEY}_${userName}`, JSON.stringify(messages));
    }
  }, [messages, userName]);

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(companionSettings));
    if (aiServiceRef.current) {
      aiServiceRef.current.updateCompanionSettings(companionSettings.aiName);
    }
  }, [companionSettings]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping, selectedImage, isLiveActive, liveTranscript]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleChatResponse = (response: ChatResponse) => {
    addMessage('model', response.text, response.imageUrl, response.groundingLinks);
    if (response.updatedName) {
      setUserName(response.updatedName);
      const profileStr = localStorage.getItem(USER_PROFILE_KEY);
      if (profileStr) {
        const profile = JSON.parse(profileStr);
        profile.name = response.updatedName;
        localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
      }
    }
  };

  const addMessage = (role: 'user' | 'model', text?: string, imageUrl?: string, groundingLinks?: GroundingLink[]) => {
    const newMessage: ExtendedMessage = {
      id: Date.now().toString(),
      role,
      text,
      imageUrl,
      groundingLinks,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, newMessage]);
  };

  const updateMessageCaption = (id: string, caption: string) => {
    setMessages(prev => prev.map(m => m.id === id ? { ...m, caption } : m));
  };

  const handleDownload = (url: string, id: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = `gemini-image-${id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Improved Sharing Functionality
  const handleShare = async (url: string, id: string, caption: string) => {
    if (!navigator.share) {
      alert('عذراً، ميزة المشاركة غير مدعومة في متصفحك الحالي. يرجى استخدام زر التحميل ثم المشاركة يدوياً.');
      return;
    }

    try {
      // Convert data URL to File object for sharing
      const response = await fetch(url);
      const blob = await response.blob();
      const file = new File([blob], `companion-image-${id}.png`, { type: 'image/png' });

      const shareData = {
        title: 'صورة من رفيقي الذكي',
        text: caption || 'انظر ماذا صنع لي رفيقي الذكي!',
        files: [file],
      };

      if (navigator.canShare && navigator.canShare(shareData)) {
        await navigator.share(shareData);
      } else {
        // Fallback for browsers that support sharing text but not files
        await navigator.share({
          title: 'صورة من رفيقي الذكي',
          text: (caption || 'انظر ماذا صنع لي رفيقي الذكي!') + "\n\nتم إنشاؤها بواسطة رفيقي الذكي.",
        });
      }
    } catch (error) {
      console.error('Error sharing image:', error);
      // Only alert if it's not a user cancellation
      if ((error as any).name !== 'AbortError') {
        alert('حدث خطأ أثناء محاولة المشاركة.');
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        const base64String = result.split(',')[1];
        setSelectedImage({ data: base64String, mimeType: file.type });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleApiError = async (error: any) => {
    const errorStr = JSON.stringify(error);
    if (errorStr.includes("404") || errorStr.includes("NOT_FOUND")) {
      addMessage('model', "عذراً، يبدو أن هناك مشكلة في الوصول إلى الخدمة المطلوبة. يرجى التأكد من إعدادات مفتاح API الخاص بك.");
    } else {
      addMessage('model', "عذراً، حدث خطأ أثناء الاتصال بالذكاء الاصطناعي. يرجى المحاولة لاحقاً.");
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!inputValue.trim() && !selectedImage) || isTyping) return;

    const userText = inputValue;
    const userImage = selectedImage;
    
    setInputValue('');
    setSelectedImage(null);
    
    const userAssetUrl = userImage ? `data:${userImage.mimeType};base64,${userImage.data}` : undefined;
    addMessage('user', userText, userAssetUrl);
    setIsTyping(true);

    if (aiServiceRef.current) {
      try {
        const response: ChatResponse = await aiServiceRef.current.sendMessage(
          userText, 
          userImage || undefined,
          userLocation || undefined
        );
        handleChatResponse(response);
      } catch (error) {
        await handleApiError(error);
      }
    }
    
    setIsTyping(false);
  };

  const nextGalleryItem = () => {
    if (galleryImages.length > 0) {
      setGalleryIndex((prev) => (prev + 1) % galleryImages.length);
    }
  };

  const prevGalleryItem = () => {
    if (galleryImages.length > 0) {
      setGalleryIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
    }
  };

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.targetTouches[0].clientX;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const onTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const diff = touchStartX.current - touchEndX.current;
    if (diff > 50) nextGalleryItem();
    if (diff < -50) prevGalleryItem();
    touchStartX.current = null;
    touchEndX.current = null;
  };

  const startLiveMode = async () => {
    if (!aiServiceRef.current) return;
    stopLiveMode();
    setIsLiveActive(true);
    setLiveStatus('connecting');
    setLiveTranscript({ user: '', model: '' });

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      const sessionPromise = aiServiceRef.current.connectLive({
        onopen: () => {
          setLiveStatus('active');
          if (audioContextRef.current) {
            const source = audioContextRef.current.createMediaStreamSource(stream);
            const scriptProcessor = audioContextRef.current.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const l = inputData.length;
              const int16 = new Int16Array(l);
              for (let i = 0; i < l; i++) int16[i] = inputData[i] * 32768;
              const pcmBlob = {
                data: encodeBase64(new Uint8Array(int16.buffer)),
                mimeType: 'audio/pcm;rate=16000',
              };
              sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(audioContextRef.current.destination);
          }
        },
        onmessage: async (msg) => {
          if (msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data && outputAudioContextRef.current) {
            const audioData = decodeBase64(msg.serverContent.modelTurn.parts[0].inlineData.data);
            const buffer = await decodeAudioData(audioData, outputAudioContextRef.current, 24000, 1);
            const source = outputAudioContextRef.current.createBufferSource();
            source.buffer = buffer;
            source.connect(outputAudioContextRef.current.destination);
            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputAudioContextRef.current.currentTime);
            source.start(nextStartTimeRef.current);
            nextStartTimeRef.current += buffer.duration;
            sourcesRef.current.add(source);
            source.onended = () => sourcesRef.current.delete(source);
          }
          if (msg.serverContent?.interrupted) {
            sourcesRef.current.forEach(s => {
              try { s.stop(); } catch(e) {}
            });
            sourcesRef.current.clear();
            nextStartTimeRef.current = 0;
          }
          if (msg.serverContent?.inputAudioTranscription) {
            setLiveTranscript(prev => ({ ...prev, user: prev.user + msg.serverContent.inputAudioTranscription.text }));
          }
          if (msg.serverContent?.outputAudioTranscription) {
            setLiveTranscript(prev => ({ ...prev, model: prev.model + msg.serverContent.outputAudioTranscription.text }));
          }
          if (msg.serverContent?.turnComplete) {
            setLiveTranscript({ user: '', model: '' });
          }
        },
        onerror: (e) => console.error("Live Error:", e),
        onclose: () => stopLiveMode(),
      });
      liveSessionRef.current = sessionPromise;
    } catch (err) {
      console.error("Mic access failed:", err);
      stopLiveMode();
    }
  };

  const stopLiveMode = () => {
    setIsLiveActive(false);
    setLiveStatus('closed');
    if (liveSessionRef.current) {
      liveSessionRef.current.then((s: any) => {
        try { s.close(); } catch(e) {}
      });
      liveSessionRef.current = null;
    }
    if (audioContextRef.current) {
      if (audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(console.error);
      }
      audioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
      if (outputAudioContextRef.current.state !== 'closed') {
        outputAudioContextRef.current.close().catch(console.error);
      }
      outputAudioContextRef.current = null;
    }
    sourcesRef.current.forEach(s => {
      try { s.stop(); } catch(e) {}
    });
    sourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  };

  const clearChat = () => {
    if (window.confirm("هل أنت متأكد من مسح تاريخ المحادثة؟")) {
      setMessages([]);
      localStorage.removeItem(`${STORAGE_KEY}_${userName}`);
      window.location.reload();
    }
  };

  const currentGalleryItem = galleryImages[galleryIndex];

  return (
    <div className="flex flex-col h-screen bg-[#f1f5f9] overflow-hidden font-arabic relative">
      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden p-8 animate-in zoom-in-95 duration-300">
            <div className="flex justify-between items-center mb-8">
              <h3 className="text-2xl font-black text-gray-800">إعدادات الرفيق</h3>
              <button onClick={() => setShowSettings(false)} className="p-2 hover:bg-gray-100 rounded-full transition-colors active:scale-90">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="space-y-8">
              <div>
                <label className="block text-sm font-bold text-gray-500 mb-3 uppercase tracking-wider">اسم الرفيق</label>
                <input 
                  type="text" 
                  value={companionSettings.aiName}
                  onChange={(e) => setCompanionSettings({...companionSettings, aiName: e.target.value})}
                  className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl px-6 py-4 focus:border-indigo-400 focus:outline-none transition-all font-bold text-gray-800"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-500 mb-3 uppercase tracking-wider">الأفاتار</label>
                <div className="grid grid-cols-4 gap-4">
                  {AVATAR_OPTIONS.map((avatar) => (
                    <button key={avatar} onClick={() => setCompanionSettings({...companionSettings, aiAvatar: avatar})} className={`text-3xl p-4 rounded-2xl transition-all active:scale-90 ${companionSettings.aiAvatar === avatar ? 'bg-indigo-600 scale-110 shadow-lg' : 'bg-gray-50'}`}>
                      {avatar}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={onLogout} className="w-full bg-red-50 text-red-600 font-bold py-4 rounded-2xl">تسجيل الخروج</button>
              <button onClick={() => setShowSettings(false)} className="w-full bg-indigo-600 text-white font-black py-5 rounded-2xl shadow-xl">إغلاق</button>
            </div>
          </div>
        </div>
      )}

      {/* Gallery Carousel Modal */}
      {showGallery && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl z-50 flex flex-col p-4 md:p-8 animate-in fade-in duration-500 overflow-hidden">
          <div className="flex justify-between items-center mb-6 max-w-7xl w-full mx-auto relative z-10">
            <div className="flex items-center gap-4">
              <h2 className="text-2xl font-black text-white">معرض الرفيق</h2>
              {galleryImages.length > 0 && (
                <span className="px-3 py-1 bg-white/10 rounded-full text-white/70 text-xs font-bold">
                  {galleryIndex + 1} من {galleryImages.length}
                </span>
              )}
            </div>
            <button 
              onClick={() => setShowGallery(false)} 
              className="p-3 bg-white/10 hover:bg-white/20 text-white rounded-2xl transition-all active:scale-90"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center relative max-w-7xl w-full mx-auto">
            {galleryImages.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-white/50 space-y-4">
                <div className="text-8xl animate-pulse">🎨</div>
                <p className="text-xl font-bold">لا توجد صور في المعرض بعد</p>
                <button onClick={() => setShowGallery(false)} className="text-indigo-400 font-bold hover:underline">عد للدردشة لإنشاء صور</button>
              </div>
            ) : (
              <div className="w-full h-full flex flex-col lg:flex-row gap-8 items-center lg:items-stretch overflow-hidden">
                <div 
                  className="flex-1 w-full relative group flex items-center justify-center"
                  onTouchStart={onTouchStart}
                  onTouchMove={onTouchMove}
                  onTouchEnd={onTouchEnd}
                >
                  <button 
                    onClick={prevGalleryItem}
                    className="absolute left-4 z-20 p-4 bg-white/10 hover:bg-white/30 text-white rounded-full transition-all opacity-0 group-hover:opacity-100 hidden md:block"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>

                  <div className="w-full h-full flex items-center justify-center relative">
                    <img 
                      key={currentGalleryItem.id}
                      src={currentGalleryItem.url} 
                      className="max-w-full max-h-full object-contain rounded-3xl shadow-2xl animate-in fade-in zoom-in-95 duration-500 border border-white/10"
                      alt="Current"
                    />
                  </div>

                  <button 
                    onClick={nextGalleryItem}
                    className="absolute right-4 z-20 p-4 bg-white/10 hover:bg-white/30 text-white rounded-full transition-all opacity-0 group-hover:opacity-100 hidden md:block"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>

                <div className="w-full lg:w-96 flex flex-col gap-6 p-4">
                  <div className="bg-white/5 border border-white/10 rounded-[2.5rem] p-6 space-y-6 overflow-y-auto">
                    <div className="space-y-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="text-white font-black text-lg">تحرير الصورة</h4>
                          <p className="text-white/40 text-xs font-bold uppercase tracking-wider mt-1">
                            {currentGalleryItem.timestamp.toLocaleDateString('ar-EG', { dateStyle: 'full' })}
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-3 pt-2">
                        <button 
                          onClick={() => handleDownload(currentGalleryItem.url, currentGalleryItem.id)}
                          className="flex-1 p-4 bg-white/10 hover:bg-white/20 text-white rounded-2xl border border-white/10 transition-all active:scale-95 flex items-center justify-center gap-2"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                          <span className="font-bold text-sm">تحميل</span>
                        </button>
                        <button 
                          onClick={() => handleShare(currentGalleryItem.url, currentGalleryItem.id, currentGalleryItem.caption)}
                          className="flex-1 p-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl shadow-xl shadow-indigo-900/40 transition-all active:scale-95 flex items-center justify-center gap-2"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                          </svg>
                          <span className="font-black text-sm">مشاركة</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <label className="block text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em]">وصف الصورة</label>
                      <textarea
                        value={currentGalleryItem.caption}
                        onChange={(e) => updateMessageCaption(currentGalleryItem.id, e.target.value)}
                        placeholder="أضف وصفاً إبداعياً لهذه الصورة..."
                        className="w-full bg-black/30 border border-white/10 rounded-3xl p-5 text-white text-sm focus:outline-none focus:border-indigo-500 focus:bg-black/50 transition-all min-h-[160px] resize-none leading-relaxed"
                      />
                    </div>

                    <div className="pt-4 border-t border-white/5">
                       <label className="block text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-4">التنقل السريع</label>
                       <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar no-scrollbar">
                         {galleryImages.map((img, idx) => (
                           <button 
                             key={img.id} 
                             onClick={() => setGalleryIndex(idx)}
                             className={`flex-shrink-0 w-16 h-16 rounded-xl overflow-hidden border-2 transition-all ${idx === galleryIndex ? 'border-indigo-500 scale-105 shadow-lg shadow-indigo-500/30' : 'border-transparent opacity-40 hover:opacity-100'}`}
                           >
                             <img src={img.url} className="w-full h-full object-cover" alt="thumb" />
                           </button>
                         ))}
                       </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm z-20">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-tr from-indigo-600 to-purple-500 w-11 h-11 rounded-2xl flex items-center justify-center text-white text-2xl font-black shadow-lg">
            {companionSettings.aiAvatar}
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-800">{companionSettings.aiName}</h2>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full animate-pulse ${userLocation ? 'bg-green-500' : 'bg-orange-400'}`}></span>
              <span className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">نشط الآن</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {userAvatar && <img src={userAvatar} className="w-9 h-9 rounded-xl object-cover border-2 border-white shadow-md ml-2" alt={userName} />}
          <button 
            onClick={() => { setGalleryIndex(0); setShowGallery(true); }}
            className="p-2.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
            title="معرض الصور"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </button>
          <button 
            onClick={() => isLiveActive ? stopLiveMode() : startLiveMode()} 
            className={`p-2.5 rounded-xl transition-all flex items-center gap-2 ${isLiveActive ? 'bg-red-500 text-white animate-pulse shadow-lg shadow-red-200' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'}`}
            title="وضع المحادثة المباشرة"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
            <span className="text-xs font-bold hidden md:inline">{isLiveActive ? 'إنهاء المباشر' : 'محادثة صوتية'}</span>
          </button>
          <button onClick={() => setShowSettings(true)} className="p-2.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            </svg>
          </button>
          <button onClick={clearChat} className="p-2.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </header>

      {/* Messages Area */}
      <main className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8">
        <div className="max-w-4xl mx-auto w-full">
          <WelcomeBanner userName={userName} aiName={companionSettings.aiName} aiAvatar={companionSettings.aiAvatar} />

          <div className="space-y-8">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-start' : 'justify-end'} animate-in fade-in slide-in-from-bottom-4 duration-500`}>
                <div className={`max-w-[88%] md:max-w-[75%] rounded-[2rem] p-5 shadow-sm overflow-hidden relative group ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white text-gray-800 border border-gray-200 rounded-tl-none'}`}>
                  {msg.imageUrl && (
                    <div className="mb-4 rounded-2xl overflow-hidden shadow-md border border-gray-100 bg-gray-50 relative group/img">
                      <img src={msg.imageUrl} alt="AI Content" className="w-full h-auto object-contain max-h-[450px] cursor-pointer" onClick={() => {
                        const index = galleryImages.findIndex(img => img.id === msg.id);
                        if (index !== -1) {
                          setGalleryIndex(index);
                          setShowGallery(true);
                        }
                      }} />
                      <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover/img:opacity-100 transition-opacity">
                        <button 
                          onClick={() => handleDownload(msg.imageUrl!, msg.id)}
                          className="p-2 bg-white/20 backdrop-blur-md text-white rounded-xl hover:bg-white/40 transition-all"
                          title="تحميل الصورة"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                        </button>
                        <button 
                          onClick={() => handleShare(msg.imageUrl!, msg.id, msg.caption || '')}
                          className="p-2 bg-white/20 backdrop-blur-md text-white rounded-xl hover:bg-white/40 transition-all"
                          title="مشاركة الصورة"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                          </svg>
                        </button>
                      </div>
                      {msg.caption && (
                        <div className="p-4 bg-indigo-50/50 text-indigo-800 text-sm font-bold border-t border-indigo-100 italic">
                          "{msg.caption}"
                        </div>
                      )}
                    </div>
                  )}
                  {msg.text && (
                    <div className="text-[16px] leading-relaxed whitespace-pre-wrap font-medium">
                      {msg.text}
                    </div>
                  )}
                  {msg.groundingLinks && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {msg.groundingLinks.map((link, idx) => (
                        <a 
                          key={idx} 
                          href={link.uri} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
                            link.source === 'search' 
                              ? 'bg-blue-50 text-blue-700 border-blue-100 hover:bg-blue-100' 
                              : 'bg-green-50 text-green-700 border-green-100 hover:bg-green-100'
                          }`}
                        >
                          {link.source === 'search' && (
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                              <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                            </svg>
                          )}
                          {link.title}
                        </a>
                      ))}
                    </div>
                  )}
                  <div className={`flex items-center gap-2 mt-3 font-bold uppercase tracking-widest opacity-60 text-[10px] ${msg.role === 'user' ? 'text-indigo-100 flex-row' : 'text-gray-400 flex-row-reverse'}`}>
                    <span>{msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <span className="opacity-40">•</span>
                    <span>{msg.role === 'user' ? userName : companionSettings.aiName}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {isLiveActive && (
            <div className="fixed inset-x-0 top-20 flex flex-col items-center justify-center p-8 z-40 bg-white/30 backdrop-blur-xl pointer-events-none">
              <div className="bg-white rounded-[3rem] p-10 shadow-2xl border border-indigo-50 flex flex-col items-center max-w-lg w-full pointer-events-auto">
                <div className="relative mb-8">
                  <div className={`w-24 h-24 rounded-full flex items-center justify-center text-4xl bg-indigo-600 text-white shadow-xl ${liveStatus === 'active' ? 'animate-pulse scale-110' : ''}`}>
                    {companionSettings.aiAvatar}
                  </div>
                  {liveStatus === 'connecting' && (
                    <div className="absolute inset-0 border-4 border-indigo-400 border-t-transparent rounded-full animate-spin"></div>
                  )}
                </div>
                
                <h4 className="text-xl font-black text-gray-800 mb-6">
                  {liveStatus === 'connecting' ? 'جاري الاتصال...' : 'تحدث معي الآن'}
                </h4>

                <div className="w-full space-y-4">
                  {liveTranscript.user && (
                    <div className="bg-indigo-50 p-4 rounded-2xl rounded-tr-none text-indigo-800 font-bold text-sm text-right animate-in slide-in-from-left-4">
                      <span className="opacity-50 text-[10px] block mb-1">أنت</span>
                      {liveTranscript.user}
                    </div>
                  )}
                  {liveTranscript.model && (
                    <div className="bg-white border border-gray-100 p-4 rounded-2xl rounded-tl-none text-gray-700 font-bold text-sm text-right animate-in slide-in-from-right-4">
                      <span className="opacity-50 text-[10px] block mb-1">{companionSettings.aiName}</span>
                      {liveTranscript.model}
                    </div>
                  )}
                </div>

                <button 
                  onClick={stopLiveMode}
                  className="mt-8 bg-red-500 hover:bg-red-600 text-white font-bold py-3 px-8 rounded-full shadow-lg shadow-red-200 transition-all active:scale-95"
                >
                  إنهاء المكالمة
                </button>
              </div>
            </div>
          )}

          {isTyping && !isLiveActive && (
            <div className="flex justify-end animate-pulse mt-8">
              <div className="bg-white border border-gray-100 rounded-3xl rounded-tl-none p-5 shadow-sm flex items-center gap-3">
                <div className="flex gap-1.5">
                  <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '200ms' }}></div>
                  <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '400ms' }}></div>
                </div>
                <span className="text-xs text-gray-500 font-bold">
                  {`${companionSettings.aiName} يفكّر ويحلّل...`}
                </span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </main>

      <footer className="bg-white border-t border-gray-100 p-5 sticky bottom-0 z-30 shadow-[0_-10px_25px_-10px_rgba(0,0,0,0.05)]">
        <div className="max-w-4xl mx-auto space-y-4">
          {selectedImage && (
            <div className="flex items-center gap-4 p-4 bg-indigo-50/70 backdrop-blur-md border border-indigo-100/50 rounded-3xl animate-in slide-in-from-bottom-6 duration-500 shadow-lg relative">
              <div className="relative w-24 h-24 rounded-2xl overflow-hidden border-4 border-white shadow-xl">
                <img src={`data:${selectedImage.mimeType};base64,${selectedImage.data}`} className="w-full h-full object-cover" alt="Preview" />
                <button onClick={() => setSelectedImage(null)} className="absolute top-1.5 right-1.5 bg-red-500 text-white p-1.5 rounded-xl shadow-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
              <div className="flex-1">
                <p className="text-base font-black text-indigo-800">صورة للتعديل</p>
                <p className="text-sm text-indigo-700/60 font-medium">أخبرني ما الذي ترغب في تغييره أو إضافته لهذه الصورة.</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSend} className="relative flex items-center gap-3">
            <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => fileInputRef.current?.click()} className="p-4 rounded-2xl bg-gray-100 text-gray-500 hover:bg-indigo-50 hover:text-indigo-600 transition-all shadow-sm" title="إرفاق صورة">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </button>
            </div>
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={selectedImage ? "صف التعديلات المطلوبة..." : "دردش، ابحث عبر الويب، أو اطلب تعديل صورة..."}
              className="flex-1 border-2 rounded-2xl px-6 py-4 focus:ring-4 transition-all outline-none font-bold text-lg shadow-inner bg-gray-50 border-gray-100 focus:border-indigo-400 focus:bg-white placeholder-gray-400"
              disabled={isTyping}
            />
            <button type="submit" disabled={(!inputValue.trim() && !selectedImage) || isTyping} className={`p-4 rounded-2xl transition-all shadow-xl flex items-center justify-center ${ (inputValue.trim() || selectedImage) && !isTyping ? 'bg-gradient-to-tr from-indigo-600 to-purple-600 text-white hover:scale-110 active:scale-95' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 transform rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </form>
          <p className="text-[10px] text-center text-gray-400 font-bold uppercase tracking-[0.2em] pt-1">
            رفيقك الذكي يدعم الآن البحث المباشر والتحدث وتعديل الصور
          </p>
        </div>
      </footer>
    </div>
  );
};

export default ChatInterface;
