
import React from 'react';
import { UserProfile } from '../types';

interface WelcomeBackScreenProps {
  profile: UserProfile;
  onConfirm: () => void;
  onChange: () => void;
}

const WelcomeBackScreen: React.FC<WelcomeBackScreenProps> = ({ profile, onConfirm, onChange }) => {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#f8fafc]">
      <div className="max-w-md w-full bg-white rounded-[3rem] p-10 shadow-[0_20px_50px_rgba(0,0,0,0.05)] border border-gray-50 text-center">
        <div className="relative mx-auto w-28 h-28 mb-8">
          <div className="absolute inset-0 bg-indigo-100 rounded-[2.5rem] rotate-6 animate-pulse"></div>
          {profile.avatar ? (
            <img 
              src={profile.avatar} 
              className="relative w-full h-full rounded-[2.5rem] object-cover shadow-xl border-4 border-white"
              alt={profile.name}
            />
          ) : (
            <div className="relative w-full h-full bg-indigo-600 rounded-[2.5rem] flex items-center justify-center text-4xl text-white font-black shadow-xl border-4 border-white">
              {profile.name.charAt(0).toUpperCase()}
            </div>
          )}
          {profile.provider === 'google' && (
            <div className="absolute -bottom-2 -right-2 bg-white p-1.5 rounded-full shadow-lg border border-gray-50">
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
            </div>
          )}
        </div>
        
        <h1 className="text-3xl font-black text-gray-800 mb-2">أهلاً بك مجدداً!</h1>
        <p className="text-gray-500 font-medium mb-10">
          سعيد برؤيتك مرة أخرى يا <span className="text-indigo-600 font-bold">{profile.name}</span>
        </p>

        <div className="space-y-4">
          <button
            onClick={onConfirm}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-5 rounded-[1.5rem] transition-all duration-300 shadow-xl shadow-indigo-100 flex items-center justify-center gap-3 text-lg active:scale-95"
          >
            <span>الاستمرار كـ {profile.name}</span>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </button>
          
          <button
            onClick={onChange}
            className="w-full bg-gray-50 hover:bg-gray-100 text-gray-500 font-bold py-4 rounded-[1.5rem] transition-all duration-300 active:scale-95"
          >
            تغيير الحساب
          </button>
        </div>
      </div>
    </div>
  );
};

export default WelcomeBackScreen;
