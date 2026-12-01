import React from 'react';
import { MarkStatus } from '../types';

interface RedPenMarkProps {
  mark: MarkStatus;
  size?: number;
}

export const RedPenMark: React.FC<RedPenMarkProps> = ({ mark, size = 44 }) => {
  if (mark === '○') {
    return (
      <svg width={size} height={size} viewBox="0 0 60 60" className="shrink-0">
        <path
          d="M 32 9 C 46 8, 53 20, 51 33 C 49 46, 37 53, 25 51 C 12 49, 7 36, 10 23 C 13 12, 23 9, 34 11"
          fill="none"
          stroke="#E63946"
          strokeWidth="4.5"
          strokeLinecap="round"
          className="red-pen-stroke"
          style={{ '--dash-len': 160 } as React.CSSProperties}
        />
      </svg>
    );
  }

  if (mark === '△') {
    return (
      <svg width={size} height={size} viewBox="0 0 60 60" className="shrink-0">
        <path
          d="M 30 10 L 50 47 L 10 47 Z"
          fill="none"
          stroke="#F59E0B"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="red-pen-stroke"
          style={{ '--dash-len': 150 } as React.CSSProperties}
        />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 60 60" className="shrink-0">
      <path
        d="M 14 14 L 46 46"
        fill="none"
        stroke="#E63946"
        strokeWidth="4.5"
        strokeLinecap="round"
        className="red-pen-stroke"
        style={{ '--dash-len': 60 } as React.CSSProperties}
      />
      <path
        d="M 46 14 L 14 46"
        fill="none"
        stroke="#E63946"
        strokeWidth="4.5"
        strokeLinecap="round"
        className="red-pen-stroke-delay"
        style={{ '--dash-len': 60 } as React.CSSProperties}
      />
    </svg>
  );
};

export const HanamaruStamp: React.FC<{ size?: number }> = ({ size = 96 }) => {
  return (
    <div className="hanamaru-badge inline-flex flex-col items-center justify-center select-none">
      <svg width={size} height={size} viewBox="0 0 120 120">
        {/* 外側の花びらぐるぐる */}
        <path
          d="M60 12 C72 6, 86 16, 84 28 C98 24, 108 38, 100 50 C114 56, 112 74, 98 78 C106 92, 92 106, 78 98 C74 112, 56 114, 50 100 C38 108, 24 98, 28 84 C16 86, 6 72, 12 60 C6 48, 16 34, 28 36 C24 22, 38 12, 50 20 C54 10, 58 10, 60 12 Z"
          fill="rgba(251, 146, 60, 0.12)"
          stroke="#E63946"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="red-pen-stroke"
          style={{ '--dash-len': 420 } as React.CSSProperties}
        />
        {/* 中のうずまき二重丸 */}
        <path
          d="M 60 32 C 76 32, 88 44, 88 60 C 88 76, 76 88, 60 88 C 44 88, 32 76, 32 60 C 32 46, 44 36, 58 36 C 70 36, 78 46, 78 58 C 78 70, 68 78, 58 78 C 48 78, 42 70, 44 60"
          fill="none"
          stroke="#F59E0B"
          strokeWidth="3.5"
          strokeLinecap="round"
          className="red-pen-stroke-delay"
          style={{ '--dash-len': 340 } as React.CSSProperties}
        />
      </svg>
      <span className="font-handwriting text-xs font-bold text-[#E63946] -mt-2">
        よくできました！花まる
      </span>
    </div>
  );
};
