import React, { useEffect, useRef } from 'react';

interface AudioVisualizerProps {
  level: number; // 0 to 1
  active: boolean;
}

const AudioVisualizer: React.FC<AudioVisualizerProps> = ({ level, active }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      if (!active) return;

      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      const maxRadius = Math.min(centerX, centerY) * 0.9;
      
      // Dynamic radius based on level
      // Smooth the level visually
      const visualLevel = Math.max(0.1, level);
      const radius = maxRadius * visualLevel;

      // Draw glow
      const gradient = ctx.createRadialGradient(centerX, centerY, radius * 0.2, centerX, centerY, radius);
      gradient.addColorStop(0, 'rgba(59, 130, 246, 0.8)'); // Blue core
      gradient.addColorStop(0.5, 'rgba(59, 130, 246, 0.4)');
      gradient.addColorStop(1, 'rgba(59, 130, 246, 0)');
      
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.fill();

      // Draw core ring
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      
      animationId = requestAnimationFrame(draw);
    };
    
    draw();
    
    return () => cancelAnimationFrame(animationId);
  }, [level, active]);

  return (
    <canvas 
      ref={canvasRef} 
      width={200} 
      height={200} 
      className="w-32 h-32 md:w-48 md:h-48"
    />
  );
};

export default AudioVisualizer;
