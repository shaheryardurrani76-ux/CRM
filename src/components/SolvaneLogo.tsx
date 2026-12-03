"use client";

import React, { useId } from "react";

export function SolvaneLogo({ size = 36 }: { size?: number }) {
  const maskId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Solvane Technologies Logo"
      className="shrink-0"
    >
      <defs>
        <mask id={maskId}>
          <rect width="100" height="100" fill="white" />
          {/* Inner diamond cutout */}
          <polygon points="73.5,26.5 45.5,45.5 26.5,73.5 54.5,54.5" fill="black" />
        </mask>
      </defs>

      <g mask={`url(#${maskId})`} fill="#4f46e5">
        <circle cx="50" cy="50" r="34" />
        {/* Extending 45-degree compass spikes */}
        <polygon points="87.5,12.5 69.5,23.5 76.5,30.5" />
        <polygon points="12.5,87.5 30.5,76.5 23.5,69.5" />
      </g>
    </svg>
  );
}
