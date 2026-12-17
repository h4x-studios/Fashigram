interface CircleIconProps {
    size?: number;
    className?: string;
    withPlus?: boolean;
}

export default function CircleIcon({ size = 32, className, withPlus = false }: CircleIconProps) {
    return (
        <svg
            aria-hidden="true"
            width={size}
            height={size}
            viewBox="0 0 100 100"
            fill="currentColor"
            color="var(--primary-pink)"
            className={className}
            style={{ flex: 'none' }}
        >
            {/* The open brush silhouette carries the shape even when the fine ink gaps disappear. */}
            <path fillRule="evenodd" d="
                M78 13
                C70 6 56 2 43 4 C30 6 18 13 11 24
                L14 20 C6 29 3 41 4 53
                C5 66 11 77 20 84 L18 81
                C29 93 46 98 62 94
                C80 89 93 73 94 55
                C95 42 91 32 82 24
                C91 33 93 48 88 61
                C82 79 64 89 46 86
                C29 83 19 69 21 53
                C23 38 36 28 50 29
                Q57 29 64 34 L63 32
                L67 34 Q68 34 69 32 Q64 29 60 28
                Q66 29 70 32 L71 30 L73 30
                Q75 27 75 26 L72 24 L76 25
                L77 22 Q69 17 58 16 Q69 16 77 20
                L78 19 L76 17 L79 18 Q80 15 78 13 Z
                M52 9 Q63 8 74 15 Q62 10 52 9 Z
                M42 7 Q50 5 59 7 Q49 6 42 7 Z
                M52 24 Q62 22 70 27 Q61 23 52 24 Z
                M65 20 Q70 20 74 23 Q68 21 65 20 Z
                M53 18 Q57 17 62 18 Q57 17.6 53 18 Z
                M9 50 C9 31 23 14 41 10 C24 16 12 32 9 50 Z
                M15 39 C22 22 36 15 55 16 C36 17 25 24 15 39 Z
                M33 89 C51 96 71 90 83 75 C70 89 50 94 33 89 Z
                M68 87 C81 79 89 68 91 56 Q89 76 68 87 Z
            " />
            <path d="
                M4 39 C7 22 23 7 40 4 C22 9 10 22 4 39 Z
                M24 49 C28 34 45 26 59 34 C45 29 31 37 24 49 Z
                M40 96 C61 100 83 89 92 70 C80 89 60 98 40 96 Z
                M20 65 Q26 80 43 84 Q25 81 20 65 Z
                M86 70 Q94 60 95 49 Q95 62 86 70 Z
                M65 35 Q61 31 54 30 Q62 30 65 35 Z
                M58 5 Q70 7 77 12 Q69 6 58 5 Z
            " />
            {withPlus && (
                <path d="M42 56H70M56 42V70" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
            )}
        </svg>
    );
}
