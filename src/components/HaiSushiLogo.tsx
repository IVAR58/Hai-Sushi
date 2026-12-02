import React from "react";

interface HaiSushiLogoProps {
  theme?: "dark" | "light";
  className?: string;
  compact?: boolean;
}

/**
 * Vector faithful recreation of the supplied HAI SUSHI brand mark:
 * - Bold geometric 'hai' on top, 'Sushi' underneath
 * - White-ringed red circular dots on both 'i's
 * - Stylized white & red nigiri sushi held between two diagonal crimson chopsticks
 */
export function HaiSushiLogo({
  theme = "dark",
  className = "",
  compact = false,
}: HaiSushiLogoProps) {
  const textFill = theme === "dark" ? "#FFFFFF" : "#202020";
  const ringFill = theme === "dark" ? "#FFFFFF" : "#202020";
  const ringInnerBg = theme === "dark" ? "#202020" : "#FFFFFF";
  const red = "#D92826";

  return (
    <div
      className={`inline-flex items-center select-none ${className}`}
      aria-label="HAI SUSHI"
    >
      <svg
        viewBox="0 0 310 155"
        className={compact ? "h-10 w-auto" : "h-12 sm:h-14 w-auto"}
        role="img"
        aria-hidden="true"
      >
        {/* Top word: h a i */}
        <text
          x="10"
          y="74"
          fill={textFill}
          fontFamily="var(--font-sans), sans-serif"
          fontWeight="800"
          fontSize="68"
          letterSpacing="-2"
        >
          ha
        </text>
        {/* Stem of 'i' in hai */}
        <rect x="103" y="38" width="13" height="36" rx="1" fill={textFill} />
        {/* Ringed red dot of 'i' in hai */}
        <circle cx="109.5" cy="23" r="11.5" fill={ringFill} />
        <circle cx="109.5" cy="23" r="8.2" fill={ringInnerBg} />
        <circle cx="109.5" cy="23" r="6.5" fill={red} />

        {/* Nigiri + Chopsticks illustration */}
        <g transform="translate(132, 6)">
          {/* Upper chopstick (back segment) */}
          <line
            x1="8"
            y1="56"
            x2="145"
            y2="4"
            stroke={red}
            strokeWidth="9"
            strokeLinecap="round"
          />
          {/* Sushi rice base */}
          <path
            d="M36 56 C38 45, 98 42, 106 54 C108 63, 94 69, 68 69 C45 69, 34 64, 36 56 Z"
            fill="#FFFFFF"
            stroke="#202020"
            strokeWidth="2"
          />
          {/* Red fish / filling accent */}
          <path
            d="M32 48 C42 34, 92 32, 104 45 C92 52, 48 54, 32 48 Z"
            fill={red}
          />
          {/* White shrimp/topping segmented dome */}
          <path
            d="M26 44 C30 22, 86 18, 102 36 C86 34, 46 37, 26 44 Z"
            fill="#FFFFFF"
            stroke="#202020"
            strokeWidth="2"
          />
          {/* Sushi stripes */}
          <path
            d="M44 26 L49 38 M61 23 L64 36 M78 24 L79 35"
            stroke="#202020"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Lower chopstick (front, holding sushi) */}
          <line
            x1="16"
            y1="72"
            x2="156"
            y2="24"
            stroke={red}
            strokeWidth="9.5"
            strokeLinecap="round"
          />
        </g>

        {/* Bottom word: S u s h i */}
        <text
          x="14"
          y="140"
          fill={textFill}
          fontFamily="var(--font-sans), sans-serif"
          fontWeight="800"
          fontSize="68"
          letterSpacing="-1.5"
        >
          Sush
        </text>
        {/* Stem of 'i' in Sushi */}
        <rect x="211" y="104" width="13" height="36" rx="1" fill={textFill} />
        {/* Ringed red dot of 'i' in Sushi */}
        <circle cx="217.5" cy="89" r="11.5" fill={ringFill} />
        <circle cx="217.5" cy="89" r="8.2" fill={ringInnerBg} />
        <circle cx="217.5" cy="89" r="6.5" fill={red} />
      </svg>
    </div>
  );
}
