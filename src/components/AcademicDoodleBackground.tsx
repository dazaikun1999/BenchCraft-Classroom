import React from 'react';

export const AcademicDoodleBackground: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none print:hidden no-print text-blue-700/[0.17] dark:text-slate-100/[0.14]"
    >
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern
            id="academic-doodles"
            width="420"
            height="420"
            patternUnits="userSpaceOnUse"
          >
            <g
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {/* 1. Open Book */}
              <g transform="translate(52 46) rotate(-12) scale(1.04) translate(-18 -14)">
                <path d="M4 6 C10 4, 15 6, 18 9 C21 6, 26 4, 32 6 V24 C26 22, 21 24, 18 27 C15 24, 10 22, 4 24 Z" />
                <line x1="18" y1="9" x2="18" y2="27" />
                <line x1="8" y1="11" x2="14" y2="12" />
                <line x1="8" y1="16" x2="14" y2="17" />
                <line x1="22" y1="12" x2="28" y2="11" />
                <line x1="22" y1="17" x2="28" y2="16" />
              </g>

              {/* 2. Stacked Books */}
              <g transform="translate(174 42) rotate(9) scale(0.96) translate(-18 -16)">
                <rect x="6" y="4" width="22" height="7" rx="1.5" />
                <rect x="4" y="13" width="24" height="7" rx="1.5" />
                <rect x="7" y="22" width="23" height="7" rx="1.5" />
                <line x1="11" y1="4" x2="11" y2="11" />
                <line x1="9" y1="13" x2="9" y2="20" />
                <line x1="12" y1="22" x2="12" y2="29" />
              </g>

              {/* 3. Wooden Ruler */}
              <g transform="translate(292 50) rotate(-16) scale(1.0) translate(-20 -8)">
                <rect x="2" y="2" width="36" height="12" rx="1.5" />
                <line x1="8" y1="2" x2="8" y2="7" />
                <line x1="14" y1="2" x2="14" y2="5.5" />
                <line x1="20" y1="2" x2="20" y2="8" />
                <line x1="26" y1="2" x2="26" y2="5.5" />
                <line x1="32" y1="2" x2="32" y2="7" />
              </g>

              {/* 4. Protractor */}
              <g transform="translate(378 68) rotate(14) scale(0.95) translate(-18 -12)">
                <path d="M3 21 A15 15 0 0 1 33 21 Z" />
                <path d="M10 21 A8 8 0 0 1 26 21" />
                <line x1="18" y1="6" x2="18" y2="10" />
                <line x1="9" y1="9" x2="12" y2="12" />
                <line x1="27" y1="9" x2="24" y2="12" />
              </g>

              {/* 5. Globe on Stand */}
              <g transform="translate(102 128) rotate(-8) scale(1.04) translate(-16 -18)">
                <circle cx="16" cy="14" r="10" />
                <ellipse cx="16" cy="14" rx="4.5" ry="10" />
                <line x1="6" y1="14" x2="26" y2="14" />
                <path d="M23 4 A13 13 0 0 1 23 24" />
                <line x1="16" y1="26" x2="16" y2="32" />
                <line x1="10" y1="32" x2="22" y2="32" />
              </g>

              {/* 6. Desk Lamp */}
              <g transform="translate(226 116) rotate(11) scale(0.98) translate(-16 -18)">
                <path d="M18 4 L27 11 L21 15 L14 9 Z" />
                <path d="M16 7 L9 17 L15 29" />
                <line x1="8" y1="30" x2="23" y2="30" />
                <path d="M24 14 L26 17" />
              </g>

              {/* 7. Sharpened Pencil */}
              <g transform="translate(342 138) rotate(-18) scale(1.02) translate(-18 -10)">
                <path d="M6 12 L24 4 L29 9 L11 17 Z" />
                <path d="M6 12 L3 19 L11 17" />
                <line x1="21" y1="6" x2="26" y2="11" />
                <line x1="4" y1="17" x2="6" y2="18.5" />
              </g>

              {/* 8. Graduation Cap */}
              <g transform="translate(46 208) rotate(13) scale(1.05) translate(-18 -14)">
                <polygon points="18,4 34,11 18,18 2,11" />
                <path d="M8 14 V22 C12 25, 24 25, 28 22 V14" />
                <path d="M31 12.5 V21" />
                <circle cx="31" cy="22.5" r="1.4" />
              </g>

              {/* 9. Lightbulb */}
              <g transform="translate(162 198) rotate(-10) scale(0.96) translate(-14 -17)">
                <path d="M9 21 C9 17, 5 15, 5 10.5 A9 9 0 0 1 23 10.5 C23 15, 19 17, 19 21 Z" />
                <line x1="10" y1="24.5" x2="18" y2="24.5" />
                <line x1="11.5" y1="28" x2="16.5" y2="28" />
                <path d="M11 10 L14 13 L17 10" />
              </g>

              {/* 10. Science Flask */}
              <g transform="translate(274 202) rotate(15) scale(1.02) translate(-15 -17)">
                <line x1="11" y1="4" x2="19" y2="4" />
                <path d="M12 4 V12 L5 26 C4.3 27.4, 5.3 29, 6.8 29 H23.2 C24.7 29, 25.7 27.4, 25 26 L18 12 V4" />
                <line x1="8" y1="22" x2="22" y2="22" />
                <circle cx="13" cy="25.5" r="1" />
                <circle cx="17.5" cy="25" r="0.8" />
              </g>

              {/* 11. Apple */}
              <g transform="translate(382 222) rotate(-11) scale(0.94) translate(-14 -16)">
                <path d="M14 9 C11 7, 6 9, 6 15 C6 22, 10 28, 13.5 28 C14.5 28, 14.5 27.2, 15.5 27.2 C16.5 27.2, 16.5 28, 17.5 28 C21 28, 25 22, 25 15 C25 9, 20 7, 17 9 C16 9.6, 15 9.6, 14 9 Z" />
                <path d="M15.5 9 C15.5 6, 17 4, 19.5 3.5" />
                <path d="M15.5 6.5 C13 4.5, 10.5 5, 10 7" />
              </g>

              {/* 12. Notebook Pad */}
              <g transform="translate(106 284) rotate(7) scale(1.0) translate(-15 -17)">
                <rect x="6" y="4" width="20" height="26" rx="2" />
                <line x1="4" y1="9" x2="8" y2="9" />
                <line x1="4" y1="14" x2="8" y2="14" />
                <line x1="4" y1="19" x2="8" y2="19" />
                <line x1="4" y1="24" x2="8" y2="24" />
                <line x1="12" y1="11" x2="21" y2="11" />
                <line x1="12" y1="16" x2="21" y2="16" />
                <line x1="12" y1="21" x2="18" y2="21" />
              </g>

              {/* 13. Magnifying Glass */}
              <g transform="translate(216 286) rotate(-15) scale(1.0) translate(-16 -16)">
                <circle cx="13" cy="13" r="8.5" />
                <path d="M9.5 10.5 A4.5 4.5 0 0 1 14 8" />
                <line x1="19.5" y1="19.5" x2="27" y2="27" />
              </g>

              {/* 14. Trophy Cup */}
              <g transform="translate(332 294) rotate(11) scale(0.98) translate(-16 -16)">
                <path d="M9 5 H23 V13 C23 17, 19.8 20, 16 20 C12.2 20, 9 17, 9 13 Z" />
                <path d="M9 7 H5.5 C4.5 7, 4 8, 4 9.5 C4 12, 6 14, 9 14" />
                <path d="M23 7 H26.5 C27.5 7, 28 8, 28 9.5 C28 12, 26 14, 23 14" />
                <line x1="16" y1="20" x2="16" y2="26" />
                <path d="M11 26 H21 L22 29 H10 Z" />
              </g>

              {/* 15. Coffee Mug */}
              <g transform="translate(50 364) rotate(-8) scale(0.96) translate(-16 -16)">
                <path d="M6 12 H21 V23 C21 26, 18.5 28, 15.5 28 H11.5 C8.5 28, 6 26, 6 23 Z" />
                <path d="M21 14 H24.5 C26.2 14, 27.5 15.3, 27.5 17 C27.5 18.7, 26.2 20, 24.5 20 H21" />
                <path d="M10 8 C10 6.5, 11.5 6.5, 11.5 5" />
                <path d="M15.5 8 C15.5 6.5, 17 6.5, 17 5" />
              </g>

              {/* 16. Eyeglasses */}
              <g transform="translate(168 372) rotate(14) scale(1.04) translate(-18 -10)">
                <circle cx="9" cy="12" r="6" />
                <circle cx="27" cy="12" r="6" />
                <path d="M15 11 C17 9, 19 9, 21 11" />
                <line x1="3" y1="11" x2="1" y2="7" />
                <line x1="33" y1="11" x2="35" y2="7" />
              </g>

              {/* 17. Speech Bubble */}
              <g transform="translate(282 374) rotate(-13) scale(0.98) translate(-16 -15)">
                <path d="M5 7 C5 5.3, 6.3 4, 8 4 H24 C25.7 4, 27 5.3, 27 7 V19 C27 20.7, 25.7 22, 24 22 H13 L7 27 V22 H8 C6.3 22, 5 20.7, 5 19 Z" />
                <line x1="10" y1="10" x2="22" y2="10" />
                <line x1="10" y1="15" x2="18" y2="15" />
              </g>

              {/* 18. Drafting Compass */}
              <g transform="translate(378 364) rotate(16) scale(0.95) translate(-14 -16)">
                <circle cx="14" cy="6" r="2.5" />
                <line x1="13" y1="8.5" x2="6" y2="28" />
                <line x1="15" y1="8.5" x2="22" y2="28" />
                <path d="M8 20 A11 11 0 0 0 20 20" />
              </g>

              {/* 19. Small Geometric Plus Accents */}
              <g transform="translate(126 74) rotate(10)">
                <line x1="-4" y1="0" x2="4" y2="0" />
                <line x1="0" y1="-4" x2="0" y2="4" />
              </g>
              <g transform="translate(394 148) rotate(-14)">
                <line x1="-4" y1="0" x2="4" y2="0" />
                <line x1="0" y1="-4" x2="0" y2="4" />
              </g>
              <g transform="translate(242 340) rotate(8)">
                <line x1="-3.5" y1="0" x2="3.5" y2="0" />
                <line x1="0" y1="-3.5" x2="0" y2="3.5" />
              </g>
              <g transform="translate(28 292) rotate(-12)">
                <line x1="-3.5" y1="0" x2="3.5" y2="0" />
                <line x1="0" y1="-3.5" x2="0" y2="3.5" />
              </g>

              {/* 20. Small Geometric Ring & Dot Accents */}
              <circle cx="238" cy="46" r="2.2" />
              <circle cx="34" cy="128" r="1.8" />
              <circle cx="330" cy="222" r="2.4" />
              <circle cx="114" cy="356" r="2" />
              <circle cx="218" cy="166" r="1.8" />
              <circle cx="386" cy="282" r="2" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#academic-doodles)" />
      </svg>
    </div>
  );
};
