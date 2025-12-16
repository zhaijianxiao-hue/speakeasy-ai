// This service now orchestrates a STT -> DeepSeek -> TTS pipeline
// because DeepSeek is a text-based model, unlike Gemini Live's native audio support.

export class LiveClient {
  private apiKey: string;
  private onVolumeChange: (volume: number) => void;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private micStream: MediaStream | null = null;
  private recognition: any = null; // SpeechRecognition
  private synthesis: SpeechSynthesis = window.speechSynthesis;
  private messageHistory: Array<{ role: string; content: string }> = [];
  private isListening: boolean = false;
  private isProcessing: boolean = false; // True when waiting for AI or AI is speaking

  constructor(apiKey: string, onVolumeChange: (volume: number) => void) {
    this.apiKey = apiKey;
    this.onVolumeChange = onVolumeChange;
  }

  async connect(systemInstruction: string) {
    // 1. Setup Audio Visualization (Purely for UI effect now)
    try {
        this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const source = this.audioContext.createMediaStreamSource(this.micStream);
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 256;
        source.connect(this.analyser);
        this.startVisualizer();
    } catch (e) {
        console.error("Audio visualizer setup failed", e);
    }

    // 2. Initialize Conversation History
    this.messageHistory = [
        { role: 'system', content: systemInstruction }
    ];

    // 3. Setup Speech Recognition (STT)
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
        alert("Your browser does not support Web Speech API. Please use Chrome.");
        return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.continuous = false; // We process sentence by sentence
    this.recognition.lang = 'en-US';
    this.recognition.interimResults = false;
    this.recognition.maxAlternatives = 1;

    this.recognition.onstart = () => {
        this.isListening = true;
        console.log("Listening...");
    };

    this.recognition.onend = () => {
        this.isListening = false;
        // If we are not processing an AI response, restart listening (continuous effect)
        if (!this.isProcessing) {
             try { this.recognition.start(); } catch(e) {}
        }
    };

    this.recognition.onresult = async (event: any) => {
        const text = event.results[0][0].transcript;
        console.log("User said:", text);
        
        if (text.trim().length > 0) {
            await this.handleUserTurn(text);
        }
    };

    // Start listening
    this.recognition.start();
}

  async handleUserTurn(userText: string) {
    this.isProcessing = true;
    // Stop listening so we don't hear ourselves
    this.recognition.stop();

    // 1. Add to history
    this.messageHistory.push({ role: 'user', content: userText });

    try {
        // 2. Call DeepSeek API
        const response = await fetch('https://api.deepseek.com/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.apiKey}`
            },
            body: JSON.stringify({
                model: 'deepseek-chat',
                messages: this.messageHistory,
                stream: false,
                temperature: 1.0
            })
        });

        if (!response.ok) {
            throw new Error(`DeepSeek API Error: ${response.statusText}`);
        }

        const data = await response.json();
        const aiText = data.choices[0].message.content;
        
        console.log("AI said:", aiText);
        this.messageHistory.push({ role: 'assistant', content: aiText });

        // 3. Speak the response (TTS)
        await this.speak(aiText);

    } catch (error) {
        console.error("Conversation Error:", error);
        await this.speak("Sorry, I'm having trouble connecting to the brain.");
    } finally {
        this.isProcessing = false;
        // 4. Resume listening
        try { this.recognition.start(); } catch(e) {}
    }
  }

  speak(text: string): Promise<void> {
    return new Promise((resolve) => {
        // Cancel any current speech
        this.synthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-US';
        utterance.rate = 1.0;
        
        // Try to select a decent voice
        const voices = this.synthesis.getVoices();
        const femaleVoice = voices.find(v => v.name.includes('Google US English') || v.name.includes('Samantha') || v.name.includes('Female'));
        if (femaleVoice) utterance.voice = femaleVoice;

        utterance.onend = () => {
            resolve();
        };

        utterance.onerror = (e) => {
            console.error("TTS Error", e);
            resolve();
        };

        this.synthesis.speak(utterance);
    });
  }

  startVisualizer() {
    if (!this.analyser || !this.onVolumeChange) return;
    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
    
    const update = () => {
        if (!this.analyser) return;
        this.analyser.getByteFrequencyData(dataArray);
        
        // Calculate average volume
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
        }
        const average = sum / dataArray.length;
        
        // Normalize roughly to 0-100
        this.onVolumeChange(average * 2); 
        requestAnimationFrame(update);
    };
    update();
  }

  async disconnect() {
    if (this.recognition) {
        this.recognition.onend = null;
        this.recognition.stop();
        this.recognition = null;
    }
    
    if (this.synthesis) {
        this.synthesis.cancel();
    }

    if (this.micStream) {
        this.micStream.getTracks().forEach(track => track.stop());
    }

    if (this.audioContext) {
        await this.audioContext.close();
        this.audioContext = null;
    }
  }
}
