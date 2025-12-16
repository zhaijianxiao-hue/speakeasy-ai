import React, { useEffect, useState, useRef } from 'react';

interface AudioVisualizerProps {
  volume: number; // 0-100
  isActive: boolean;
  barCount?: number;
  height?: number;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({ 
  volume, 
  isActive, 
  barCount = 8, 
  height = 24 
}) => {
  const [bars, setBars] = useState<number[]>(new Array(barCount).fill(0));
  const animationRef = useRef<number>();
  const lastVolumeRef = useRef<number>(0);

  useEffect(() => {
    if (!isActive) {
      setBars(new Array(barCount).fill(0));
      return;
    }

    const updateBars = () => {
      setBars(prevBars => {
        const newBars = [...prevBars];
        
        // Create more realistic audio visualization
        const normalizedVolume = Math.max(0, Math.min(100, volume));
        const baseHeight = normalizedVolume / 100;
        
        // Add some randomness and frequency-like behavior
        for (let i = 0; i < barCount; i++) {
          const frequency = (i + 1) / barCount; // Higher frequencies for later bars
          const randomFactor = 0.3 + Math.random() * 0.7; // 0.3 to 1.0
          const frequencyResponse = Math.pow(baseHeight, 1 + frequency * 0.5);
          
          // Smooth transitions
          const targetHeight = frequencyResponse * randomFactor * 100;
          const currentHeight = prevBars[i];
          const smoothingFactor = 0.7;
          
          newBars[i] = currentHeight * smoothingFactor + targetHeight * (1 - smoothingFactor);
        }
        
        return newBars;
      });
      
      lastVolumeRef.current = volume;
      
      if (isActive) {
        animationRef.current = requestAnimationFrame(updateBars);
      }
    };

    updateBars();
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [volume, isActive, barCount]);

  return (
    <div className="flex gap-1 items-end justify-center" style={{ height: `${height}px` }}>
      {bars.map((barHeight, i) => (
        <div
          key={i}
          className={`w-1 rounded-full transition-all duration-100 ${
            isActive && volume > 1 ? 'bg-green-400' : 'bg-gray-600'
          }`}
          style={{
            height: `${Math.max(4, Math.min(height, barHeight))}px`,
            opacity: isActive ? (volume > 0.5 ? 1 : 0.6) : 0.3
          }}
        />
      ))}
    </div>
  );
};