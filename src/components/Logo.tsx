import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
  src?: string | null;
}

export function Logo({ className = '', size = 32, src }: LogoProps) {
  if (src) {
    return (
      <img 
        src={src} 
        alt="Logo" 
        className={`object-contain ${className}`} 
        style={{ width: size, height: size, borderRadius: size / 4 }} 
      />
    );
  }

  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 100 100" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <rect width="100" height="100" rx="25" fill="url(#logo_grad)" />
      <defs>
        <linearGradient id="logo_grad" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4f46e5" />
          <stop offset="1" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      {/* Stylized 'E' or Shopping Bag */}
      <path 
        d="M30 35H70V55C70 66.0457 61.0457 75 50 75C38.9543 75 30 66.0457 30 55V35Z" 
        fill="white" 
        fillOpacity="0.2" 
      />
      <path 
        fillRule="evenodd" 
        clipRule="evenodd" 
        d="M38 35H62V45C62 51.6274 56.6274 57 50 57C43.3726 57 38 51.6274 38 45V35ZM42 35V45C42 49.4183 45.5817 53 50 53C54.4183 53 58 49.4183 58 45V35H42Z" 
        fill="white" 
      />
      <path 
        d="M25 60L40 75L75 30" 
        stroke="white" 
        strokeWidth="6" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
      />
    </svg>
  );
}
