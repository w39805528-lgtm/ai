
import React, { useState } from 'react';
import { UserProfile } from '../types';

interface WelcomeScreenProps {
  onStart: (profile: UserProfile) => void;
}

const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onStart }) => {
  const [name, setName] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onStart({
        name: name.trim(),
        provider: 'guest'
      });
    }
  };

  const handleGoogleLogin = () => {
    setIsLoading(true);
    // Simulate Google OAuth Delay
    setTimeout(() => {
      onStart({
        name: "مستخدم جوجل",
        avatar: "https://ui-avatars.com/api/?name=Google+User&background=4285F4&color=fff",
        provider: 'google'
      });
      setIsLoading(false);
    }, 1500);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#f8fafc]">
      <div className="max-w-md w-full bg-white rounded-[3rem] p-10 shadow-[0_20px_50px_rgba(0,0,0,0.05)] border border-gray-50 transform transition-all duration-500">
        <div className="text-center mb-10">
          <div className="bg-indigo-600 w-20 h-20 rounded-[2rem] flex items-center justify-center mx-auto mb-6 shadow-xl shadow-indigo-100 animate-bounce duration-[3000ms]">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h1 className="text-3xl font-black text-gray-800 mb-3 tracking-tight">مرحباً بك!</h1>
          <p className="text-gray-500 font-medium">اختر طريقة الدخول لنبدأ الرحلة</p>
        </div>

        <div className="space-y-6">
          {/* Google Button */}
          <button
            onClick={handleGoogleLogin}
            disabled={isLoading}
            className={`w-full flex items-center justify-center gap-4 bg-white border-2 border-gray-100 hover:border-indigo-100 hover:bg-indigo-50/30 text-gray-700 font-bold py-4 rounded-2xl transition-all duration-300 shadow-sm active:scale-95 group ${isLoading ? 'opacity-50' : ''}`}
          >
            {isLoading ? (
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                <span>جاري الاتصال بجوجل...</span>
              </div>
            ) : (
              <>
                <svg className="w-6 h-6 group-hover:scale-110 transition-transform" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                <span>تسجيل الدخول عبر جوجل</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-4 py-2">
            <div className="flex-1 h-[2px] bg-gray-100"></div>
            <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">أو</span>
            <div className="flex-1 h-[2px] bg-gray-100"></div>
          </div>

          {/* Guest Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ادخل اسمك للمتابعة كضيف"
              className="w-full px-6 py-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-indigo-400 focus:bg-white focus:outline-none transition-all duration-300 text-lg text-gray-800 placeholder-gray-400"
              autoComplete="off"
            />
            <button
              type="submit"
              disabled={!name.trim() || isLoading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl transition-all duration-300 shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 text-lg active:scale-95 disabled:opacity-50 disabled:grayscale"
            >
              <span>دخول كضيف</span>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          </form>
        </div>
        
        <p className="mt-8 text-center text-[10px] text-gray-300 font-bold uppercase tracking-widest">
          أمان وخصوصية تامة لبياناتك
        </p>
      </div>
    </div>
  );
};

export default WelcomeScreen;
