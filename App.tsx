
import React, { useState, useEffect } from 'react';
import WelcomeScreen from './components/WelcomeScreen';
import ChatInterface from './components/ChatInterface';
import WelcomeBackScreen from './components/WelcomeBackScreen';
import { UserProfile } from './types';

const USER_PROFILE_KEY = 'gemini_user_profile_data';

const App: React.FC = () => {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [savedProfile, setSavedProfile] = useState<UserProfile | null>(null);
  const [isReturning, setIsReturning] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(USER_PROFILE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setSavedProfile(parsed);
        setIsReturning(true);
      } catch (e) {
        localStorage.removeItem(USER_PROFILE_KEY);
      }
    }
  }, []);

  const handleStart = (profile: UserProfile) => {
    localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
    setUserProfile(profile);
    setIsReturning(false);
  };

  const handleConfirmSavedProfile = () => {
    if (savedProfile) {
      setUserProfile(savedProfile);
      setIsReturning(false);
    }
  };

  const handleChangeName = () => {
    setSavedProfile(null);
    setIsReturning(false);
  };

  const handleLogout = () => {
    localStorage.removeItem(USER_PROFILE_KEY);
    setUserProfile(null);
    setSavedProfile(null);
    setIsReturning(false);
  };

  return (
    <div className="antialiased font-arabic">
      {isReturning && savedProfile ? (
        <WelcomeBackScreen 
          profile={savedProfile} 
          onConfirm={handleConfirmSavedProfile} 
          onChange={handleChangeName} 
        />
      ) : !userProfile ? (
        <WelcomeScreen onStart={handleStart} />
      ) : (
        <ChatInterface 
          userName={userProfile.name} 
          userAvatar={userProfile.avatar} 
          onLogout={handleLogout}
        />
      )}
    </div>
  );
};

export default App;
