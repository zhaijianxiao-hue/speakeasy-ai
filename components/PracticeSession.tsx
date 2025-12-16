import React, { useEffect, useRef, useState } from 'react';
import { Scenario, ConnectionStatus } from '../types';
import { AvatarGenerator } from './AvatarGenerator';
import { AudioVisualizer } from './AudioVisualizer';
import { DoubaoLiveClient } from '../services/doubaoLiveClient';
import { DoubaoError } from '../services/errorHandler';
import { TextFallbackService, TextMessage } from '../services/textFallbackService';
import { ApiKeyConfig } from './ApiKeyConfig';
import { Mic, MicOff, PhoneOff, Volume2, Wifi, WifiOff, AlertCircle, MessageSquare, Send, Settings } from 'lucide-react';

interface PracticeSessionProps {
  scenario: Scenario;
  onEndSession: () => void;
}

export const PracticeSession: React.FC<PracticeSessionProps> = ({ scenario, onEndSession }) => {
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(ConnectionStatus.DISCONNECTED);
  const [micMuted, setMicMuted] = useState(false);
  const [microphoneState, setMicrophoneState] = useState<'active' | 'muted' | 'disabled'>('disabled');
  const [volume, setVolume] = useState(0); // 0 to 100
  const [audioOutputActive, setAudioOutputActive] = useState(false);
  const [speakingIntensity, setSpeakingIntensity] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [textMessages, setTextMessages] = useState<TextMessage[]>([]);
  const [textInput, setTextInput] = useState('');
  const [isRetrying, setIsRetrying] = useState(false);
  const [showApiKeyConfig, setShowApiKeyConfig] = useState(false);
  const [currentApiKey, setCurrentApiKey] = useState<string | null>(null);
  const liveClientRef = useRef<DoubaoLiveClient | null>(null);
  const textFallbackRef = useRef<TextFallbackService | null>(null);

  useEffect(() => {
    // Check for Doubao API Key
    const apiKey = process.env.DOUBAO_API_KEY || localStorage.getItem('DOUBAO_API_KEY');
    if (!apiKey) {
      setError("Please configure your Doubao API key to continue.");
      setConnectionStatus(ConnectionStatus.ERROR);
      setShowApiKeyConfig(true);
      return;
    }
    
    setCurrentApiKey(apiKey);

    // Initialize DoubaoLiveClient
    liveClientRef.current = new DoubaoLiveClient(
      apiKey, 
      (vol) => {
        setVolume(vol);
      },
      (error: DoubaoError) => {
        console.error('Doubao API Error:', error);
        setError(error.userMessage);
        setConnectionStatus(ConnectionStatus.ERROR);
        setIsRetrying(false);
      },
      (fallbackService: TextFallbackService) => {
        // Handle fallback activation
        console.log('Text fallback mode activated');
        setFallbackMode(true);
        setError('Audio mode unavailable. Switched to text mode.');
        textFallbackRef.current = fallbackService;
        
        // Load initial messages
        const messages = fallbackService.getMessages();
        setTextMessages(messages);
        
        // Set up message listener
        fallbackService.setOnMessageReceived((message) => {
          setTextMessages(prev => [...prev, message]);
        });
      }
    );

    // Monitor connection status and microphone state changes
    const checkStatus = () => {
      if (liveClientRef.current) {
        const status = liveClientRef.current.getConnectionStatus();
        const micState = liveClientRef.current.getMicrophoneState();
        const isMuted = liveClientRef.current.isMicrophoneMuted();
        const audioActive = liveClientRef.current.isAudioOutputActive();
        const intensity = liveClientRef.current.getSpeakingIntensity();
        const inFallback = liveClientRef.current.isInFallbackMode();
        
        setConnectionStatus(status);
        setMicrophoneState(micState);
        setMicMuted(isMuted);
        setAudioOutputActive(audioActive);
        setSpeakingIntensity(intensity);
        setFallbackMode(inFallback);
        
        // Update text messages if in fallback mode
        if (inFallback && textFallbackRef.current) {
          const messages = textFallbackRef.current.getMessages();
          setTextMessages(messages);
        }
      }
    };

    // Check status periodically for real-time feedback
    const statusInterval = setInterval(checkStatus, 500);

    return () => {
      // Cleanup on unmount
      clearInterval(statusInterval);
      if (liveClientRef.current) {
        liveClientRef.current.disconnect();
      }
    };
  }, [currentApiKey]);

  const handleApiKeySet = (apiKey: string) => {
    setCurrentApiKey(apiKey);
    setError(null);
    setConnectionStatus(ConnectionStatus.DISCONNECTED);
    // The useEffect will reinitialize the client with the new API key
  };

  const handleStartCall = async () => {
    if (!liveClientRef.current) return;
    
    setError(null);
    setConnectionStatus(ConnectionStatus.CONNECTING);
    
    try {
        // Use the new scenario-based connect method
        await liveClientRef.current.connect(scenario);
        setConnectionStatus(ConnectionStatus.CONNECTED);
    } catch (e) {
        console.error("Failed to connect", e);
        const errorMessage = e instanceof Error ? e.message : "Failed to connect to AI Teacher";
        setError(errorMessage);
        setConnectionStatus(ConnectionStatus.ERROR);
    }
  };

  const handleEndCall = async () => {
    if (liveClientRef.current) {
        await liveClientRef.current.disconnect();
    }
    setConnectionStatus(ConnectionStatus.DISCONNECTED);
    onEndSession();
  };

  const handleRetryConnection = async () => {
    if (!liveClientRef.current) return;
    
    setIsRetrying(true);
    setError(null);
    
    try {
      if (fallbackMode) {
        // Try to return to audio mode from fallback
        await liveClientRef.current.retryConnection();
        setFallbackMode(false);
        setTextMessages([]);
        textFallbackRef.current = null;
      } else {
        // Regular retry
        await handleStartCall();
      }
    } catch (error) {
      console.error('Retry failed:', error);
      // Error will be handled by the error callback
    } finally {
      setIsRetrying(false);
    }
  };

  const handleSendTextMessage = async () => {
    if (!textInput.trim() || !liveClientRef.current || !fallbackMode) return;
    
    try {
      const message = textInput.trim();
      setTextInput('');
      
      // Send message through fallback service
      await liveClientRef.current.sendTextMessage(message);
      
    } catch (error) {
      console.error('Failed to send text message:', error);
      setError('Failed to send message. Please try again.');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendTextMessage();
    }
  };

  return (
    <div className="h-full flex flex-col bg-gray-900 relative overflow-hidden">
      {/* Header */}
      <div className="absolute top-0 w-full p-4 z-20 flex justify-between items-center bg-gradient-to-b from-black/80 to-transparent">
        <button onClick={onEndSession} className="text-white/80 hover:text-white">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <h1 className="text-lg font-bold text-white">{scenario.title}</h1>
        <button 
          onClick={() => setShowApiKeyConfig(true)} 
          className="text-white/80 hover:text-white"
          title="API Settings"
        >
          <Settings className="w-6 h-6" />
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col items-center justify-center relative z-10 px-6">
        
        {/* Scenario Context Badge */}
        <div className="mb-4 px-4 py-1.5 rounded-full bg-gray-800/80 border border-gray-700 text-xs text-gray-300 backdrop-blur-sm">
            Topic: {scenario.category}
        </div>

        {/* Dynamic Avatar */}
        <AvatarGenerator 
            scenario={scenario} 
            isSpeaking={audioOutputActive || (connectionStatus === ConnectionStatus.CONNECTED && speakingIntensity > 5)}
            speakingIntensity={Math.max(volume, speakingIntensity)} // Use the higher of input volume or AI speaking intensity
            audioOutputActive={audioOutputActive}
        />

        {/* Status Text and Connection Indicator */}
        <div className="mt-8 text-center h-20">
            {connectionStatus === ConnectionStatus.DISCONNECTED && (
                <div className="flex flex-col items-center gap-2">
                    <WifiOff className="w-6 h-6 text-gray-500" />
                    <p className="text-gray-400">Ready to practice?</p>
                </div>
            )}
            
            {connectionStatus === ConnectionStatus.CONNECTING && (
                <div className="flex flex-col items-center gap-2">
                    <Wifi className="w-6 h-6 text-yellow-400 animate-pulse" />
                    <p className="text-yellow-400 animate-pulse">Connecting to AI Teacher...</p>
                </div>
            )}
            
            {connectionStatus === ConnectionStatus.CONNECTED && (
                <div className="flex flex-col items-center gap-2">
                    <div className="flex items-center gap-2">
                        <Wifi className="w-5 h-5 text-green-400" />
                        <span className="text-green-400 font-medium tracking-wide text-sm uppercase">Live Session</span>
                    </div>
                    {/* Audio Visualizer Bar */}
                    <AudioVisualizer volume={volume} isActive={connectionStatus === ConnectionStatus.CONNECTED} />
                </div>
            )}
            
            {connectionStatus === ConnectionStatus.ERROR && (
                <div className="flex flex-col items-center gap-2">
                    <AlertCircle className="w-6 h-6 text-red-400" />
                    <p className="text-red-400 text-sm">{error || "Connection failed"}</p>
                    <div className="flex gap-2">
                      {currentApiKey ? (
                        <button 
                            onClick={handleRetryConnection}
                            disabled={isRetrying}
                            className="text-xs text-blue-400 hover:text-blue-300 underline disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isRetrying ? 'Retrying...' : fallbackMode ? 'Try Audio Mode' : 'Retry Connection'}
                        </button>
                      ) : (
                        <button 
                            onClick={() => setShowApiKeyConfig(true)}
                            className="text-xs text-blue-400 hover:text-blue-300 underline"
                        >
                            Configure API Key
                        </button>
                      )}
                    </div>
                </div>
            )}
        </div>
      </div>

      {/* Text Fallback Mode UI */}
      {fallbackMode && (
        <div className="absolute inset-x-4 bottom-32 top-32 bg-gray-800/95 backdrop-blur-sm rounded-lg border border-gray-700 flex flex-col z-30">
          <div className="p-4 border-b border-gray-700 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-blue-400" />
            <span className="text-blue-400 font-medium">Text Mode</span>
            <span className="text-xs text-gray-400 ml-auto">Audio unavailable</span>
          </div>
          
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {textMessages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] p-3 rounded-lg ${
                    message.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-700 text-gray-100'
                  }`}
                >
                  <p className="text-sm">{message.content}</p>
                  <span className="text-xs opacity-70 mt-1 block">
                    {new Date(message.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
          
          {/* Text Input */}
          <div className="p-4 border-t border-gray-700">
            <div className="flex gap-2">
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Type your message..."
                className="flex-1 bg-gray-700 text-white px-3 py-2 rounded-lg border border-gray-600 focus:border-blue-500 focus:outline-none text-sm"
              />
              <button
                onClick={handleSendTextMessage}
                disabled={!textInput.trim()}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="p-8 pb-12 w-full bg-gradient-to-t from-black via-gray-900 to-transparent z-20">
        {connectionStatus === ConnectionStatus.DISCONNECTED || connectionStatus === ConnectionStatus.ERROR ? (
            <button 
                onClick={handleStartCall}
                disabled={connectionStatus === ConnectionStatus.CONNECTING}
                className="w-full bg-green-600 hover:bg-green-500 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-4 px-6 rounded-2xl shadow-lg shadow-green-900/50 transform transition active:scale-95 flex items-center justify-center gap-2"
            >
                <Mic className="w-6 h-6" />
                {connectionStatus === ConnectionStatus.ERROR ? 'Retry Connection' : 'Start Conversation'}
            </button>
        ) : connectionStatus === ConnectionStatus.CONNECTING ? (
            <button 
                disabled
                className="w-full bg-yellow-600 text-white font-bold py-4 px-6 rounded-2xl shadow-lg flex items-center justify-center gap-2 cursor-not-allowed"
            >
                <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Connecting...
            </button>
        ) : (
            <>
              <div className="flex items-center justify-center gap-6">
                  <button 
                      onClick={async () => {
                        const newMutedState = !micMuted;
                        if (liveClientRef.current) {
                          if (newMutedState) {
                            liveClientRef.current.mute();
                          } else {
                            try {
                              await liveClientRef.current.unmute();
                            } catch (error) {
                              console.error('Failed to unmute:', error);
                              setError('Failed to unmute microphone. Please check permissions.');
                            }
                          }
                        }
                      }}
                      className={`p-4 rounded-full transition-all relative ${
                        microphoneState === 'muted' 
                          ? 'bg-red-500 text-white shadow-lg shadow-red-900/50' 
                          : microphoneState === 'active'
                          ? 'bg-green-600 text-white shadow-lg shadow-green-900/50'
                          : 'bg-gray-800 text-white border border-gray-700 hover:bg-gray-700'
                      }`}
                      title={
                        microphoneState === 'muted' 
                          ? 'Unmute microphone' 
                          : microphoneState === 'active'
                          ? 'Mute microphone'
                          : 'Microphone disabled'
                      }
                      disabled={microphoneState === 'disabled'}
                  >
                      {microphoneState === 'muted' ? (
                        <MicOff className="w-6 h-6" />
                      ) : microphoneState === 'active' ? (
                        <Mic className="w-6 h-6" />
                      ) : (
                        <MicOff className="w-6 h-6 opacity-50" />
                      )}
                      
                      {/* Real-time activity indicator */}
                      {microphoneState === 'active' && volume > 10 && (
                        <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
                      )}
                  </button>

                  <button 
                      onClick={handleEndCall}
                      className="p-6 bg-red-600 rounded-full text-white shadow-lg shadow-red-900/50 hover:bg-red-500 transform transition active:scale-95"
                      title="End conversation"
                  >
                      <PhoneOff className="w-8 h-8" />
                  </button>
                  
                  {/* Volume indicator - shows current volume level */}
                  <div className="p-4 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center" title={`Volume: ${Math.round(volume)}%`}>
                      <Volume2 className={`w-6 h-6 ${volume > 10 ? 'text-green-400' : 'text-gray-400'}`} />
                  </div>
              </div>
              
              {/* Microphone status feedback */}
              <div className="mt-4 text-center">
                <div className="text-xs text-gray-400">
                  {microphoneState === 'active' && (
                    <span className="text-green-400 flex items-center justify-center gap-1">
                      <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                      Microphone Active {volume > 10 && `• ${Math.round(volume)}% input`}
                    </span>
                  )}
                  {microphoneState === 'muted' && (
                    <span className="text-red-400 flex items-center justify-center gap-1">
                      <MicOff className="w-3 h-3" />
                      Microphone Muted
                    </span>
                  )}
                  {microphoneState === 'disabled' && (
                    <span className="text-gray-500">Microphone Disabled</span>
                  )}
                </div>
              </div>
            </>
        )}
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
