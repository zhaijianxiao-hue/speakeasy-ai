import React, { useState } from 'react';
import { ApiKeyConfig } from './ApiKeyConfig';
import { Key, User, Info, ChevronRight, ArrowLeft } from 'lucide-react';

interface SettingsPageProps {
  onBack: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ onBack }) => {
  const [showApiKeyConfig, setShowApiKeyConfig] = useState(false);
  const [currentApiKey, setCurrentApiKey] = useState<string | null>(
    localStorage.getItem('DOUBAO_API_KEY')
  );

  const handleApiKeySet = (apiKey: string) => {
    setCurrentApiKey(apiKey);
  };

  const settingsItems = [
    {
      id: 'api-key',
      title: 'API Key Configuration',
      description: 'Configure your Doubao API key',
      icon: Key,
      action: () => setShowApiKeyConfig(true),
      status: currentApiKey ? 'Configured' : 'Not configured',
      statusColor: currentApiKey ? 'text-green-400' : 'text-red-400'
    },
    {
      id: 'profile',
      title: 'Profile Settings',
      description: 'Manage your profile and preferences',
      icon: User,
      action: () => alert('Profile settings coming soon!'),
      status: 'Available',
      statusColor: 'text-gray-400'
    },
    {
      id: 'about',
      title: 'About SpeakEasy',
      description: 'Version info and credits',
      icon: Info,
      action: () => alert('SpeakEasy AI v1.0\nBuilt with React & Doubao API'),
      status: 'v1.0',
      statusColor: 'text-gray-400'
    }
  ];

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-black/90 backdrop-blur-md border-b border-gray-800 px-4 py-3 flex items-center gap-3">
        <button onClick={onBack} className="text-white/80 hover:text-white">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="font-bold text-xl tracking-tight">Settings</h1>
      </header>

      {/* Settings List */}
      <div className="px-4 py-6">
        <div className="space-y-4">
          {settingsItems.map((item) => {
            const IconComponent = item.icon;
            return (
              <button
                key={item.id}
                onClick={item.action}
                className="w-full bg-gray-900 hover:bg-gray-800 border border-gray-800 rounded-xl p-4 transition-colors text-left"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center">
                      <IconComponent className="w-5 h-5 text-gray-300" />
                    </div>
                    <div>
                      <h3 className="font-medium text-white">{item.title}</h3>
                      <p className="text-sm text-gray-400">{item.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs ${item.statusColor}`}>
                      {item.status}
                    </span>
                    <ChevronRight className="w-5 h-5 text-gray-500" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Quick Status */}
        <div className="mt-8 bg-gray-900/50 rounded-xl p-4 border border-gray-800">
          <h3 className="font-medium text-white mb-3">Quick Status</h3>
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-400">API Key</span>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${currentApiKey ? 'bg-green-400' : 'bg-red-400'}`} />
                <span className={`text-xs ${currentApiKey ? 'text-green-400' : 'text-red-400'}`}>
                  {currentApiKey ? 'Ready' : 'Required'}
                </span>
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-400">App Version</span>
              <span className="text-xs text-gray-400">1.0.0</span>
            </div>
          </div>
        </div>
      </div>

      {/* API Key Configuration Modal */}
      {showApiKeyConfig && (
        <ApiKeyConfig 
          onApiKeySet={handleApiKeySet}
          onClose={() => setShowApiKeyConfig(false)}
        />
      )}
    </div>
  );
};