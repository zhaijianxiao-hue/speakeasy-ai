import React, { useState, useEffect } from 'react';
import { Key, Save, Eye, EyeOff } from 'lucide-react';

interface ApiKeyConfigProps {
  onApiKeySet: (apiKey: string) => void;
  onClose: () => void;
}

export const ApiKeyConfig: React.FC<ApiKeyConfigProps> = ({ onApiKeySet, onClose }) => {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isValid, setIsValid] = useState(false);

  useEffect(() => {
    // Load existing API key from localStorage
    const existingKey = localStorage.getItem('DOUBAO_API_KEY');
    if (existingKey) {
      setApiKey(existingKey);
      setIsValid(true);
    }
  }, []);

  const handleSave = () => {
    if (apiKey.trim()) {
      localStorage.setItem('DOUBAO_API_KEY', apiKey.trim());
      onApiKeySet(apiKey.trim());
      onClose();
    }
  };

  const handleClear = () => {
    localStorage.removeItem('DOUBAO_API_KEY');
    setApiKey('');
    setIsValid(false);
  };

  useEffect(() => {
    // Simple validation - check if key looks like a valid API key
    setIsValid(apiKey.trim().length > 10);
  }, [apiKey]);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-gray-900 rounded-2xl border border-gray-700 w-full max-w-md p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
            <Key className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">API Key Configuration</h2>
            <p className="text-gray-400 text-sm">Configure your Doubao API key</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Doubao API Key
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Enter your Doubao API key..."
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-4 py-3 pr-12 text-white placeholder-gray-400 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-300"
              >
                {showKey ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {apiKey && (
              <div className="mt-2 flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${isValid ? 'bg-green-400' : 'bg-red-400'}`} />
                <span className={`text-xs ${isValid ? 'text-green-400' : 'text-red-400'}`}>
                  {isValid ? 'API key format looks valid' : 'API key too short'}
                </span>
              </div>
            )}
          </div>

          <div className="bg-gray-800/50 rounded-lg p-4">
            <h3 className="text-sm font-medium text-gray-300 mb-2">How to get your API key:</h3>
            <ol className="text-xs text-gray-400 space-y-1">
              <li>1. Visit the Doubao API console</li>
              <li>2. Create or select your project</li>
              <li>3. Generate an API key</li>
              <li>4. Copy and paste it above</li>
            </ol>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-3 px-4 rounded-lg transition-colors"
          >
            Cancel
          </button>
          {apiKey && (
            <button
              onClick={handleClear}
              className="px-4 py-3 bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors"
            >
              Clear
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={!isValid}
            className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-600 disabled:cursor-not-allowed text-white py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            <Save className="w-4 h-4" />
            Save
          </button>
        </div>
      </div>
    </div>
  );
};