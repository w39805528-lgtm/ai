export interface Message {
  id: string;
  role: 'user' | 'model';
  text?: string;
  imageUrl?: string;
  caption?: string;
  timestamp: Date;
}

export interface UserProfile {
  name: string;
  avatar?: string;
  provider: 'guest' | 'google';
}

export interface CompanionSettings {
  aiName: string;
  aiAvatar: string;
}