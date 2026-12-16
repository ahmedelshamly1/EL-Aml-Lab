import React from 'react';

export default function LabLogo({ size = 48 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="shifaGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0b5ed7" />
          <stop offset="100%" stopColor="#148f5c" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#shifaGrad)" />
      <path
        d="M25 16H39M28 16V27L19.5 42.5C18.2 44.8 19.9 48 22.6 48H41.4C44.1 48 45.8 44.8 44.5 42.5L36 27V16"
        stroke="white"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M23 39H41" stroke="#a7f3d0" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="32" cy="33" r="2.5" fill="white" />
    </svg>
  );
}
