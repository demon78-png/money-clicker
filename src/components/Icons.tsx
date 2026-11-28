import React from 'react';
import type { BusinessId } from '../game/types';

export function EmpireCrownEmblem({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#132038" stroke="#FBBF24" strokeOpacity="0.45" strokeWidth="1.2" />
      <path
        d="M8 24.5L10 13.5L15 18L18 11L21 18L26 13.5L28 24.5H8Z"
        fill="#FBBF24"
        fillOpacity="0.18"
        stroke="#FBBF24"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <rect x="8.5" y="25.5" width="19" height="2.4" rx="1.2" fill="#FBBF24" />
      <circle cx="18" cy="9.5" r="1.5" fill="#FDE68A" />
      <circle cx="9.8" cy="12.2" r="1.2" fill="#FDE68A" />
      <circle cx="26.2" cy="12.2" r="1.2" fill="#FDE68A" />
    </svg>
  );
}

export function SkylineBackdropSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 520 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="skyGlow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.16" />
          <stop offset="55%" stopColor="#1E3A8A" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.18" />
        </linearGradient>
        <linearGradient id="towerGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="towerBlue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#0B1324" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <ellipse cx="370" cy="95" rx="165" ry="95" fill="url(#skyGlow)" />
      {/* Background skyline silhouettes */}
      <rect x="40" y="130" width="38" height="90" rx="2" fill="#0B1528" stroke="#1E293B" />
      <rect x="88" y="102" width="46" height="118" rx="2" fill="#0D1930" stroke="#1E293B" />
      <rect x="144" y="118" width="42" height="102" rx="2" fill="#0B1528" stroke="#1E293B" />
      <rect x="196" y="74" width="54" height="146" rx="2" fill="url(#towerBlue)" stroke="#38BDF8" strokeOpacity="0.28" />
      <rect x="262" y="96" width="48" height="124" rx="2" fill="#0F1C34" stroke="#334155" />
      {/* Flagship central tower */}
      <path d="M322 220V54L348 34L374 54V220H322Z" fill="url(#towerGold)" stroke="#FBBF24" strokeOpacity="0.45" />
      <line x1="348" y1="16" x2="348" y2="34" stroke="#FBBF24" strokeWidth="1.5" strokeOpacity="0.7" />
      <rect x="386" y="84" width="52" height="136" rx="2" fill="url(#towerBlue)" stroke="#38BDF8" strokeOpacity="0.28" />
      <rect x="448" y="116" width="44" height="104" rx="2" fill="#0B1528" stroke="#1E293B" />
      {/* Lit window grids */}
      <g fill="#FDE68A" fillOpacity="0.55">
        <rect x="334" y="68" width="5" height="6" rx="0.5" />
        <rect x="345" y="68" width="5" height="6" rx="0.5" />
        <rect x="356" y="68" width="5" height="6" rx="0.5" />
        <rect x="334" y="84" width="5" height="6" rx="0.5" />
        <rect x="356" y="84" width="5" height="6" rx="0.5" />
        <rect x="345" y="100" width="5" height="6" rx="0.5" />
        <rect x="334" y="116" width="5" height="6" rx="0.5" />
        <rect x="356" y="116" width="5" height="6" rx="0.5" />
      </g>
      <g fill="#7DD3FC" fillOpacity="0.45">
        <rect x="208" y="90" width="6" height="5" rx="0.5" />
        <rect x="220" y="90" width="6" height="5" rx="0.5" />
        <rect x="232" y="90" width="6" height="5" rx="0.5" />
        <rect x="208" y="104" width="6" height="5" rx="0.5" />
        <rect x="232" y="104" width="6" height="5" rx="0.5" />
        <rect x="398" y="98" width="6" height="5" rx="0.5" />
        <rect x="410" y="98" width="6" height="5" rx="0.5" />
        <rect x="422" y="98" width="6" height="5" rx="0.5" />
        <rect x="398" y="112" width="6" height="5" rx="0.5" />
        <rect x="410" y="112" width="6" height="5" rx="0.5" />
      </g>
      <line x1="0" y1="219" x2="520" y2="219" stroke="#38BDF8" strokeOpacity="0.22" />
    </svg>
  );
}

export function BusinessIcon({ id, className = 'w-5 h-5' }: { id: BusinessId; className?: string }) {
  switch (id) {
    case 'lemonade':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M7 9h10l-1.2 10.2A2 2 0 0 1 13.8 21h-3.6a2 2 0 0 1-2-1.8L7 9Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M5.5 9h13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M13.5 9l2-5.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="12" cy="14.5" r="2" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'newsstand':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="4" width="13" height="16" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M17 8h2a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2h-1" stroke="currentColor" strokeWidth="1.75" />
          <path d="M7.5 8.5h6M7.5 12h6M7.5 15.5h4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'carwash':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M5 14l1.6-4.5A2 2 0 0 1 8.5 8h7a2 2 0 0 1 1.9 1.5L19 14" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <rect x="3.5" y="14" width="17" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="7.5" cy="19" r="1.5" fill="currentColor" />
          <circle cx="16.5" cy="19" r="1.5" fill="currentColor" />
          <path d="M8 4v2M12 3v2.5M16 4v2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'pizza':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 3L4 19a15 15 0 0 0 16 0L12 3Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <circle cx="11" cy="12" r="1.2" fill="currentColor" />
          <circle cx="14.5" cy="15" r="1.2" fill="currentColor" />
          <circle cx="9.5" cy="16" r="1.1" fill="currentColor" />
        </svg>
      );
    case 'gym':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M6.5 9.5v5M17.5 9.5v5M4 10.5v3M20 10.5v3M6.5 12h11" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
        </svg>
      );
    case 'movie':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="5.5" width="17" height="13" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M10 9.5l5 2.5-5 2.5V9.5Z" fill="currentColor" />
        </svg>
      );
    case 'bank':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M3.5 9.5L12 4l8.5 5.5H3.5Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M6 10v7M10 10v7M14 10v7M18 10v7M3.5 19.5h17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'space':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 3c3.5 2.5 5 6.5 5 11l-5 3-5-3c0-4.5 1.5-8.5 5-11Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <circle cx="12" cy="10" r="1.75" stroke="currentColor" strokeWidth="1.5" />
          <path d="M9.5 17.5L8 21M14.5 17.5L16 21" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'ai':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="7" y="7" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <rect x="10" y="10" width="4" height="4" rx="0.75" fill="currentColor" />
          <path d="M9.5 4v3M14.5 4v3M9.5 17v3M14.5 17v3M4 9.5h3M4 14.5h3M17 9.5h3M17 14.5h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
  }
}
