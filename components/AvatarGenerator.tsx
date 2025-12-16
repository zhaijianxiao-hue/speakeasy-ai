import React, { useEffect, useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Scenario } from '../types';

interface AvatarGeneratorProps {
  scenario: Scenario;
  isSpeaking: boolean;
  speakingIntensity?: number; // 0-100, intensity of speaking for more precise animation
  audioOutputActive?: boolean; // Whether Doubao API is actively outputting audio
}

export const AvatarGenerator: React.FC<AvatarGeneratorProps> = ({ 
  scenario, 
  isSpeaking, 
  speakingIntensity = 0,
  audioOutputActive = false 
}) => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [animationState, setAnimationState] = useState<'idle' | 'speaking' | 'listening'>('idle');

  useEffect(() => {
    const generateAvatar = async () => {
      try {
        setLoading(true);
        if (!process.env.API_KEY) {
             throw new Error("No API Key");
        }
        
        // Try to generate using Google GenAI
        // NOTE: If the user provides a DeepSeek key, this WILL fail.
        // We catch the error and fallback to a static image immediately.
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        
        const prompt = `A sweet, friendly, photorealistic portrait of a female English teacher acting as a ${scenario.id === 'starbucks' ? 'barista with a green apron' : scenario.id === 'gym' ? 'fitness trainer in sportswear' : 'professional helpful person'} in a ${scenario.title} setting. High quality, soft lighting, looking at camera, smiling.`;

        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: {
             parts: [{ text: prompt }]
          }
        });

        let foundImage = null;
        if (response.candidates?.[0]?.content?.parts) {
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData && part.inlineData.mimeType.startsWith('image')) {
                    foundImage = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
                    break;
                }
            }
        }

        if (foundImage) {
            setImageUrl(foundImage);
        } else {
            throw new Error("No image data found");
        }

      } catch (error) {
        // Silent fail for avatar generation - fallback to Lorem Picsum
        // This is expected if the user is using a DeepSeek Key
        console.warn("Avatar generation skipped (likely non-Google key or error):", error);
        setImageUrl(`https://picsum.photos/seed/${scenario.id}v2/400/400`);
      } finally {
        setLoading(false);
      }
    };

    generateAvatar();
  }, [scenario]);

  // Update animation state based on speaking status and audio output
  useEffect(() => {
    if (audioOutputActive || isSpeaking) {
      setAnimationState('speaking');
    } else if (speakingIntensity > 5) {
      setAnimationState('listening');
    } else {
      setAnimationState('idle');
    }
  }, [isSpeaking, speakingIntensity, audioOutputActive]);

  // Calculate animation intensity based on speaking intensity
  const getAnimationIntensity = () => {
    if (animationState === 'speaking') {
      return Math.max(0.5, speakingIntensity / 100);
    } else if (animationState === 'listening') {
      return Math.max(0.3, speakingIntensity / 200);
    }
    return 0;
  };

  const animationIntensity = getAnimationIntensity();

  return (
    <div className="relative w-64 h-64 mx-auto mt-8 mb-4">
      {/* Dynamic Background Glow */}
      <div className={`absolute -inset-4 blur-xl rounded-full transition-all duration-300 ${
        animationState === 'speaking' 
          ? 'bg-green-400 opacity-40 scale-115' 
          : animationState === 'listening'
          ? 'bg-blue-400 opacity-30 scale-105'
          : 'bg-primary opacity-20 scale-100'
      }`}></div>
      
      {/* Pulsing ring for speaking */}
      {animationState === 'speaking' && (
        <div className="absolute -inset-2 rounded-full border-2 border-green-400 opacity-60 animate-pulse"></div>
      )}
      
      <div className={`relative w-full h-full rounded-full overflow-hidden border-4 shadow-2xl transition-all duration-200 ${
        animationState === 'speaking' 
          ? 'border-green-400 scale-105' 
          : animationState === 'listening'
          ? 'border-blue-400 scale-102'
          : 'border-gray-800 scale-100'
      }`} style={{
        transform: animationState === 'speaking' 
          ? `scale(${1.05 + animationIntensity * 0.05})` 
          : animationState === 'listening'
          ? `scale(${1.02 + animationIntensity * 0.02})`
          : 'scale(1)'
      }}>
        {loading ? (
          <div className="w-full h-full bg-gray-800 flex items-center justify-center animate-pulse">
            <span className="text-gray-500 text-sm">Loading Teacher...</span>
          </div>
        ) : (
          <img 
            src={imageUrl || ''} 
            alt="AI Teacher" 
            className="w-full h-full object-cover"
          />
        )}
        
        {/* Overlay for speaking effect */}
        {animationState === 'speaking' && (
          <div className="absolute inset-0 bg-green-400 opacity-10 animate-pulse"></div>
        )}
      </div>
      
      {/* Enhanced Status Indicators */}
      <div className="absolute bottom-2 right-6">
        {animationState === 'speaking' && (
          <div className="flex items-center gap-1">
            <span className="flex h-4 w-4">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-4 w-4 bg-green-500 border-2 border-gray-900"></span>
            </span>
            {/* Speaking intensity bars */}
            <div className="flex gap-0.5 ml-1">
              {[1, 2, 3].map((bar) => (
                <div
                  key={bar}
                  className={`w-1 bg-green-400 rounded-full transition-all duration-150 ${
                    speakingIntensity > bar * 25 ? 'h-3 opacity-100' : 'h-1 opacity-30'
                  }`}
                />
              ))}
            </div>
          </div>
        )}
        
        {animationState === 'listening' && (
          <span className="flex h-4 w-4">
            <span className="animate-pulse absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-50"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-blue-500 border-2 border-gray-900"></span>
          </span>
        )}
      </div>
      
      {/* Animation state label for debugging */}
      <div className="absolute top-2 left-2 text-xs text-gray-400 bg-black/50 px-2 py-1 rounded">
        {animationState} {speakingIntensity > 0 && `(${Math.round(speakingIntensity)}%)`}
      </div>
    </div>
  );
};
