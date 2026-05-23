import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
}

interface InteractiveProps {
  isDark?: boolean;
}

export const InteractiveBackground: React.FC<InteractiveProps> = ({ isDark = true }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouse = useRef({ x: -1000, y: -1000 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let particles: Particle[] = [];
    const particleCount = 320; 

    const darkColors = [
      'rgba(218, 165, 32, 0.6)', // Goldenrod (Vibrant)
      'rgba(184, 134, 11, 0.5)', // Dark Goldenrod
      'rgba(255, 215, 0, 0.4)',   // Bright Gold
      'rgba(145, 105, 9, 0.5)',  // Muted Gold
    ];

    const lightColors = [
      'rgba(139, 94, 26, 0.4)',  // Bronze Amber
      'rgba(189, 45, 45, 0.2)',  // Muted Cinnabar
      'rgba(77, 146, 131, 0.2)', // Muted Malachite
      'rgba(219, 129, 16, 0.3)', // Earthy Ochre
    ];

    const colors = isDark ? darkColors : lightColors;

    const init = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      particles = [];
      for (let i = 0; i < particleCount; i++) {
        particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.4,
          size: Math.random() * 2.2 + 0.6, // Slightly larger for visibility
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
    };

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.forEach((p) => {
        // More dynamic wind
        const windForce = 0.35;
        p.x += p.vx + windForce; 
        p.y += p.vy + Math.sin(p.x * 0.008 + Date.now() * 0.001) * 0.3;

        // Interaction with mouse (Subtle Flow)
        const dx = p.x - mouse.current.x;
        const dy = p.y - mouse.current.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < 200) {
          const force = (200 - distance) / 200;
          const angle = Math.atan2(dy, dx);
          p.x += Math.cos(angle + 1.5) * force * 3;
          p.y += Math.sin(angle + 1.5) * force * 3;
        }

        // Boundary wrapping
        if (p.x > canvas.width) p.x = 0;
        if (p.x < 0) p.x = canvas.width;
        if (p.y > canvas.height) p.y = 0;
        if (p.y < 0) p.y = canvas.height;

        // Particle drawing with enhanced bloom
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        
        // Glimmer effect (twinkling)
        const shimmer = Math.sin(Date.now() * 0.01 + p.x) * 0.3 + 0.7;
        ctx.globalAlpha = shimmer;
        ctx.fillStyle = p.color;
        
        ctx.shadowBlur = p.size * 2; // Subtle bloom for visibility
        ctx.shadowColor = p.color;
        
        ctx.fill();
        ctx.globalAlpha = 1.0;
        ctx.shadowBlur = 0;
      });

      // Silk Mesh Connections
      ctx.lineWidth = 1.2;
      particles.forEach((p1, i) => {
        if (i % 3 !== 0) return;
        for (let j = i + 1; j < particles.length; j++) {
          if (j % 5 !== 0) return;
          const p2 = particles[j];
          const dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
          const mouseDist = Math.sqrt(Math.pow(p1.x - mouse.current.x, 2) + Math.pow(p1.y - mouse.current.y, 2));

          if (dist < 100 && mouseDist < 150) {
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = `rgba(184, 134, 11, ${0.1 * (1 - dist / 100)})`;
            ctx.stroke();
          }
        }
      });

      animationFrameId = requestAnimationFrame(animate);
    };

    const handleMouseMove = (e: MouseEvent) => {
      mouse.current = { x: e.clientX, y: e.clientY };
    };

    const handleResize = () => {
      init();
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('resize', handleResize);
    init();
    animate();

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [isDark]);

  return (
    <canvas
      ref={canvasRef}
      className={`fixed inset-0 pointer-events-none z-0 transition-opacity duration-500 ${isDark ? 'opacity-85' : 'opacity-40'}`}
      style={{ 
        filter: isDark 
          ? 'contrast(1.1) brightness(1.2)' 
          : 'contrast(0.9) brightness(1)' 
      }}
    />
  );
};
