import React, { useState } from 'react';
import { Scenario, AppState } from './types';
import { ScenarioList } from './components/ScenarioList';
import { PracticeSession } from './components/PracticeSession';
import { MonitoringDashboard } from './components/MonitoringDashboard';
import { PerformanceDashboard } from './components/PerformanceDashboard';
import { SettingsPage } from './components/SettingsPage';
import { Headphones, Activity, Zap } from 'lucide-react';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.MENU);
  const [selectedScenario, setSelectedScenario] = useState<Scenario | null>(null);
  const [showMonitoring, setShowMonitoring] = useState<boolean>(false);
  const [showPerformance, setShowPerformance] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);

  const handleScenarioSelect = (scenario: Scenario) => {
    setSelectedScenario(scenario);
    setAppState(AppState.PRACTICE);
  };

  const handleEndSession = () => {
    setAppState(AppState.MENU);
    setSelectedScenario(null);
  };

  return (
    <div className="min-h-screen bg-black text-white relative">
      
      {appState === AppState.MENU && (
        <>
          {/* Top Bar */}
          <header className="sticky top-0 z-30 bg-black/90 backdrop-blur-md border-b border-gray-800 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                    <Headphones className="w-5 h-5 text-white" />
                </div>
                <h1 className="font-bold text-xl tracking-tight">SpeakEasy</h1>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setShowMonitoring(true)}
                className="text-sm font-medium text-gray-400 hover:text-primary transition-colors flex items-center gap-1"
                title="API Monitoring"
              >
                <Activity className="w-4 h-4" />
                Monitor
              </button>
              <button 
                onClick={() => setShowPerformance(true)}
                className="text-sm font-medium text-gray-400 hover:text-primary transition-colors flex items-center gap-1"
                title="Performance Dashboard"
              >
                <Zap className="w-4 h-4" />
                Performance
              </button>
              <button className="text-sm font-medium text-primary hover:text-white transition-colors">
                Profile
              </button>
            </div>
          </header>

          {/* Search / Banner */}
          <div className="px-4 py-6">
             <div className="relative h-48 rounded-2xl overflow-hidden bg-gray-800 mb-6 group">
                <img 
                    src="https://picsum.photos/seed/learn/800/400" 
                    alt="Banner" 
                    className="w-full h-full object-cover opacity-60 group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 flex flex-col justify-end p-6 bg-gradient-to-t from-black to-transparent">
                    <span className="text-primary font-bold text-sm mb-1 uppercase tracking-wider">New Series</span>
                    <h2 className="text-2xl font-bold leading-tight">Master Coffee Shop Talk</h2>
                    <p className="text-gray-300 text-sm mt-1">20 min practice • Beginner friendly</p>
                </div>
             </div>
             
             {/* Search Bar mimic */}
             <div className="relative">
                <input 
                    type="text" 
                    placeholder="Search scenarios..." 
                    className="w-full bg-gray-900 border border-gray-800 rounded-xl py-3 px-4 pl-10 text-sm focus:outline-none focus:border-primary transition-colors"
                />
                <svg className="w-4 h-4 text-gray-500 absolute left-3.5 top-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
             </div>
          </div>

          <main className="max-w-md mx-auto w-full">
            <ScenarioList onSelect={handleScenarioSelect} />
          </main>
          
          {/* Bottom Nav */}
          <nav className="fixed bottom-0 w-full bg-black/95 border-t border-gray-800 pb-safe pt-2 px-6 flex justify-between items-center z-40 h-16">
            <button className="flex flex-col items-center text-primary gap-1">
                <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center">
                     <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" /></svg>
                </div>
                <span className="text-[10px] font-medium">Home</span>
            </button>
            <button className="flex flex-col items-center text-gray-500 gap-1 hover:text-gray-300">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                <span className="text-[10px] font-medium">Library</span>
            </button>
            <button 
              onClick={() => setShowSettings(true)}
              className="flex flex-col items-center text-gray-500 gap-1 hover:text-gray-300"
            >
                 <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                <span className="text-[10px] font-medium">Me</span>
            </button>
          </nav>
        </>
      )}

      {appState === AppState.PRACTICE && selectedScenario && (
        <PracticeSession 
          scenario={selectedScenario} 
          onEndSession={handleEndSession} 
        />
      )}

      {/* Settings Page */}
      {showSettings && (
        <SettingsPage onBack={() => setShowSettings(false)} />
      )}

      {/* Monitoring Dashboard */}
      <MonitoringDashboard 
        isVisible={showMonitoring}
        onClose={() => setShowMonitoring(false)}
      />

      {/* Performance Dashboard */}
      <PerformanceDashboard 
        isVisible={showPerformance}
        onClose={() => setShowPerformance(false)}
      />
    </div>
  );
};

export default App;
