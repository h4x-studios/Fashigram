"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";

interface CircleIconProps {
    animateOnHover?: boolean;
    size?: number;
    staticIcon?: boolean;
    className?: string; // Support className prop
}

export default function CircleIcon({ animateOnHover = false, size = 40, staticIcon = false, className }: CircleIconProps) {
    const filterId = useId();
    const reduceMotion = useReducedMotion();
    // If size is 0 or 'auto', use 100% to inherit from parent
    const isResponsive = size === 0;
    const actualSize = isResponsive ? '100%' : size;

    return (
        <motion.span
            className={className}
            aria-hidden="true"
            style={{
                width: actualSize,
                height: actualSize,
                color: className ? undefined : 'var(--primary-pink)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative'
            }}
            whileHover={animateOnHover && !reduceMotion && !staticIcon ? "hover" : undefined}
            initial="idle"
        >
            <svg
                width={actualSize}
                height={actualSize}
                viewBox="0 0 100 100"
                style={{ overflow: 'visible', transform: 'rotate(-90deg)' }} // Start at Top
            >
                <defs>
                    <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
                        <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="3" result="noise" />
                        <feDisplacementMap in="SourceGraphic" in2="noise" scale="6" />
                    </filter>
                </defs>

                {/* Brush ring */}
                <motion.circle
                    cx="50"
                    cy="50"
                    r="35"
                    stroke="currentColor"
                    strokeWidth="8" // Thick enough to be visible but "sketchy"
                    fill="none"
                    filter={"url(#" + filterId + ")"}
                    style={{ opacity: 1, strokeLinecap: 'round' }}
                />

                {/* Animation: Core Highlight */}
                <motion.circle
                    cx="50"
                    cy="50"
                    r="35"
                    stroke="#F8BBD0" // Lighter pink/white core for contrast
                    strokeWidth="3"
                    fill="none"
                    filter={"url(#" + filterId + ")"}
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    variants={{
                        hover: { pathLength: 1, opacity: 1 },
                        idle: { pathLength: 0, opacity: 0 }
                    }}
                    transition={{ duration: 0.8, ease: "easeInOut" }}
                />
            </svg>
        </motion.span>
    );
}
