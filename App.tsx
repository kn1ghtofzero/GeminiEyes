import React, { useState, useEffect, useRef } from 'react';
import { geminiLiveService } from './services/geminiLiveService';
import { LogMessage, AppState } from './types';
import AudioVisualizer from './components/AudioVisualizer';
import Transcript from './components/Transcript';
import { 
  EyeIcon, 
  MicrophoneIcon, 
  StopIcon, 
  VideoCameraIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/solid';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [logs, setLogs] = useState<LogMessage[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  
  // Initialize logs on mount
  useEffect(() => {
    addLog('system', 'GeminiEyes System v1.0 Loaded');
    
    // Bind service callbacks
    geminiLiveService.onLog = (role, text) => addLog(role, text);
    geminiLiveService.onAudioActivity = (level) => setAudioLevel(level);

    // Setup Camera
    setupCamera();

    return () => {
      geminiLiveService.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addLog = (role: LogMessage['role'], text: string) => {
    setLogs(prev => [...prev, { role, text, timestamp: new Date() }]);
  };

  const setupCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: 'environment', // Rear camera preferred on mobile
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      addLog('system', `Camera Error: ${err}`);
    }
  };

  const handleStart = async () => {
    if (!videoRef.current) return;
    setAppState(AppState.CONNECTING);
    try {
      await geminiLiveService.connect(videoRef.current);
      setAppState(AppState.ACTIVE);
    } catch (e) {
      setAppState(AppState.ERROR);
      setTimeout(() => setAppState(AppState.IDLE), 3000);
    }
  };

  const handleStop = () => {
    geminiLiveService.disconnect();
    setAppState(AppState.IDLE);
    setAudioLevel(0);
  };

  return (
    <div className="flex flex-col h-screen bg-brand-black text-white font-sans overflow-hidden">
      
      {/* Header */}
      <header className="flex items-center justify-between p-4 border-b border-white/10 bg-brand-dark/50 backdrop-blur">
        <div className="flex items-center space-x-2">
          <div className="text-brand-primary">
            <EyeIcon className="h-8 w-8" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">GeminiEyes</h1>
            <p className="text-xs text-gray-500 font-mono">VISION ASSISTANT // LIVE</p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
           <div className={`h-2 w-2 rounded-full ${appState === AppState.ACTIVE ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
           <span className="text-xs font-mono text-gray-400">{appState}</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col md:flex-row p-4 gap-4 overflow-hidden">
        
        {/* Left Panel: Camera & Visualizer */}
        <div className="flex flex-col flex-1 gap-4 relative">
          
          {/* Camera Viewport (Simulated HUD) */}
          <div className="relative flex-1 bg-black rounded-xl overflow-hidden border border-white/10 shadow-2xl group">
             <video 
              ref={videoRef}
              autoPlay 
              playsInline 
              muted 
              className="w-full h-full object-cover opacity-80"
            />
            
            {/* HUD Overlays */}
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute top-4 left-4 p-2 bg-black/60 backdrop-blur rounded text-xs font-mono text-brand-primary border border-brand-primary/30">
                CAM_FEED_01 // ACTIVE
              </div>
              <div className="absolute bottom-4 right-4 p-2 bg-black/60 backdrop-blur rounded text-xs font-mono text-gray-300">
                1280x720 // 30FPS
              </div>
              
              {/* Center Target Reticle */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-30">
                <svg width="200" height="200" viewBox="0 0 100 100" fill="none" stroke="currentColor" className="text-white">
                  <path d="M10 10 L30 10 M10 10 L10 30" strokeWidth="1" />
                  <path d="M90 10 L70 10 M90 10 L90 30" strokeWidth="1" />
                  <path d="M10 90 L30 90 M10 90 L10 70" strokeWidth="1" />
                  <path d="M90 90 L70 90 M90 90 L90 70" strokeWidth="1" />
                  <circle cx="50" cy="50" r="2" fill="currentColor" />
                </svg>
              </div>
            </div>

            {/* Audio Visualizer Overlay */}
            {appState === AppState.ACTIVE && (
              <div className="absolute bottom-10 left-1/2 -translate-x-1/2">
                <AudioVisualizer level={audioLevel} active={true} />
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Controls & Logs */}
        <div className="flex flex-col w-full md:w-96 gap-4">
          
          {/* Action Area */}
          <div className="bg-brand-gray/20 p-6 rounded-xl border border-white/5 flex flex-col items-center justify-center gap-6">
            
            {appState === AppState.IDLE || appState === AppState.ERROR ? (
              <button 
                onClick={handleStart}
                disabled={appState === AppState.CONNECTING}
                className="group relative flex items-center justify-center w-24 h-24 rounded-full bg-brand-primary hover:bg-blue-600 transition-all shadow-[0_0_40px_rgba(59,130,246,0.5)] hover:shadow-[0_0_60px_rgba(59,130,246,0.7)]"
              >
                {appState === AppState.CONNECTING ? (
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white" />
                ) : (
                  <MicrophoneIcon className="h-10 w-10 text-white" />
                )}
                <span className="absolute -bottom-10 text-sm font-bold tracking-wider text-blue-400">
                  {appState === AppState.CONNECTING ? 'INITIALIZING...' : 'START ASSISTANT'}
                </span>
              </button>
            ) : (
               <button 
                onClick={handleStop}
                className="group relative flex items-center justify-center w-24 h-24 rounded-full bg-brand-danger hover:bg-red-600 transition-all shadow-[0_0_40px_rgba(239,68,68,0.5)]"
              >
                <StopIcon className="h-10 w-10 text-white" />
                <span className="absolute -bottom-10 text-sm font-bold tracking-wider text-red-400">STOP SESSION</span>
              </button>
            )}

            <div className="text-center space-y-2 mt-4">
              <p className="text-gray-400 text-sm">
                Point camera at surroundings and speak naturally.
              </p>
              <div className="flex gap-2 justify-center text-xs font-mono text-gray-500">
                <span className="bg-white/5 px-2 py-1 rounded">GEMINI 3 PRO</span>
                <span className="bg-white/5 px-2 py-1 rounded">LIVE API</span>
              </div>
            </div>
          </div>

          {/* Transcript Log */}
          <div className="flex-1 min-h-0 flex flex-col">
            <h3 className="text-sm font-bold text-gray-400 mb-2 uppercase tracking-wider flex items-center gap-2">
              <VideoCameraIcon className="w-4 h-4" /> System Log
            </h3>
            <Transcript logs={logs} />
          </div>

        </div>
      </main>
      
      {/* API Key Warning for Demo */}
      {!process.env.API_KEY && (
        <div className="absolute inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
          <div className="bg-brand-gray p-8 rounded-2xl max-w-md text-center border border-red-500/50">
            <ExclamationTriangleIcon className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">Missing API Key</h2>
            <p className="text-gray-400 mb-6">
              This application requires a Gemini API Key to function. 
              The key is retrieved from <code>process.env.API_KEY</code>.
            </p>
            <div className="text-sm bg-black/50 p-4 rounded text-left font-mono text-yellow-500">
              Error: API_KEY environment variable not found.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
