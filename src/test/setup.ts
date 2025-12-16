// Test setup file for vitest
import { vi } from 'vitest';

// Mock Web APIs that are not available in jsdom
global.MediaRecorder = class MockMediaRecorder {
  start = vi.fn();
  stop = vi.fn();
  ondataavailable = null;
  onerror = null;
  state = 'inactive';
  
  constructor() {}
  
  static isTypeSupported = vi.fn(() => true);
};

global.AudioContext = class MockAudioContext {
  createMediaStreamSource = vi.fn(() => ({
    connect: vi.fn()
  }));
  
  createAnalyser = vi.fn(() => ({
    fftSize: 256,
    smoothingTimeConstant: 0.8,
    frequencyBinCount: 128,
    getByteFrequencyData: vi.fn(),
    connect: vi.fn()
  }));
  
  createBufferSource = vi.fn(() => {
    const source = {
      buffer: null,
      connect: vi.fn(),
      start: vi.fn(() => {
        // Immediately trigger onended to simulate audio completion
        setTimeout(() => {
          if (source.onended) source.onended();
        }, 0);
      }),
      onended: null,
      addEventListener: vi.fn()
    };
    return source;
  });
  
  decodeAudioData = vi.fn(() => Promise.resolve({}));
  close = vi.fn(() => Promise.resolve());
  destination = {};
  state = 'running';
  
  constructor() {}
};

// Also add webkitAudioContext for compatibility
(global as any).webkitAudioContext = global.AudioContext;

global.navigator = {
  ...global.navigator,
  mediaDevices: {
    getUserMedia: vi.fn(() => Promise.resolve({
      getTracks: vi.fn(() => [{ stop: vi.fn() }])
    }))
  }
};

// Mock requestAnimationFrame
global.requestAnimationFrame = vi.fn((cb) => setTimeout(cb, 16));