import React, { useEffect, useRef } from 'react';
import { LogMessage } from '../types';

interface TranscriptProps {
  logs: LogMessage[];
}

const Transcript: React.FC<TranscriptProps> = ({ logs }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  return (
    <div className="flex-1 overflow-y-auto bg-brand-gray/30 rounded-lg p-4 font-mono text-sm border border-white/10 shadow-inner h-full min-h-[200px]">
      {logs.length === 0 && (
        <div className="text-gray-500 text-center italic mt-10">
          System ready. Initialize connection to begin logging.
        </div>
      )}
      {logs.map((log, index) => (
        <div key={index} className={`mb-3 ${log.role === 'system' ? 'opacity-50 text-xs' : ''}`}>
          <div className="flex items-baseline mb-1">
            <span className={`uppercase font-bold text-xs mr-2 px-2 py-0.5 rounded ${
              log.role === 'assistant' ? 'bg-brand-primary text-white' :
              log.role === 'user' ? 'bg-brand-accent text-brand-black' :
              'bg-gray-700 text-gray-300'
            }`}>
              {log.role}
            </span>
            <span className="text-xs text-gray-500">
              {log.timestamp.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          </div>
          <p className={`${
            log.role === 'system' ? 'text-gray-400' : 'text-gray-100'
          }`}>
            {log.text}
          </p>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
};

export default Transcript;
