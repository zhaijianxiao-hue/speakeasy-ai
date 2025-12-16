import React from 'react';
import { Scenario } from '../types';
import { SCENARIOS } from '../constants';

interface ScenarioListProps {
  onSelect: (scenario: Scenario) => void;
}

export const ScenarioList: React.FC<ScenarioListProps> = ({ onSelect }) => {
  return (
    <div className="p-4 pb-24">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-white mb-1">Practice Scenarios</h2>
        <p className="text-gray-400 text-sm">Choose a real-world situation to master.</p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {SCENARIOS.map((scenario) => (
          <button
            key={scenario.id}
            onClick={() => onSelect(scenario)}
            className="bg-gray-800 rounded-xl p-4 flex items-start text-left hover:bg-gray-700 transition-colors border border-gray-700 shadow-lg group relative overflow-hidden"
          >
            {/* Context Image Placeholder / Gradient */}
            <div className="absolute top-0 right-0 w-24 h-full bg-gradient-to-l from-black/40 to-transparent"></div>
            
            <div className="w-12 h-12 rounded-lg bg-gray-700 flex items-center justify-center text-2xl mr-4 shrink-0 shadow-inner z-10 group-hover:scale-110 transition-transform">
              {scenario.icon}
            </div>
            
            <div className="flex-1 z-10">
              <div className="flex justify-between items-start">
                 <h3 className="font-semibold text-white text-lg">{scenario.title}</h3>
                 <span className={`text-xs px-2 py-0.5 rounded border ${
                    scenario.difficulty === 'Easy' ? 'border-green-500 text-green-400 bg-green-900/20' : 
                    scenario.difficulty === 'Medium' ? 'border-yellow-500 text-yellow-400 bg-yellow-900/20' : 
                    'border-red-500 text-red-400 bg-red-900/20'
                 }`}>
                   {scenario.difficulty}
                 </span>
              </div>
              <p className="text-gray-400 text-sm mt-1 line-clamp-2">{scenario.description}</p>
              <div className="mt-3 flex items-center text-xs text-gray-500">
                <span className="bg-gray-700/50 px-2 py-1 rounded mr-2">
                    Episode {Math.floor(Math.random() * 20) + 1}
                </span>
                <span>450k plays</span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
