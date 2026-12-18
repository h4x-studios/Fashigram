import NavigationLink from './NavigationLink';

interface LogoProps {
    variant?: 'full' | 'icon';
    size?: number;
    clickable?: boolean;
    color?: string;
}

export default function Logo({ variant = 'full', size = 32, clickable = true, color = 'var(--primary-pink)' }: LogoProps) {
    const content = (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minHeight: 44 }}>
            <span aria-hidden="true" style={{
                width: size, height: size, flex: 'none', backgroundColor: color,
                mask: 'url(/logo/compact-mask.svg) center / contain no-repeat'
            }} />
            {variant === 'full' && (
                <span style={{
                    fontWeight: 900,
                    fontSize: Math.max(22, size * 0.625),
                    letterSpacing: '-0.05em',
                    lineHeight: 1.2,
                    color,
                }}>
                    Fashigram
                </span>
            )}
        </span>
    );

    return clickable ? <NavigationLink href="/" aria-label="Fashigram home">{content}</NavigationLink> : content;
}
