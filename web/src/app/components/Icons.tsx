import type { ReactNode } from 'react';

type IconProps = { className?: string; filled?: boolean };

function Glyph({ className, filled, children }: IconProps & { children: ReactNode }) {
    return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"
        fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" className={className}>{children}</svg>;
}

export const MenuIcon = (props: IconProps) => (
    <Glyph {...props}><path d="M3 6h18M3 12h18M3 18h12"/></Glyph>
);
export const SearchIcon = (props: IconProps) => (
    <Glyph {...props}><circle cx="10" cy="10" r="7"/><path d="m15.3 15.3 5.2 5.2"/></Glyph>
);
export const HomeIcon = (props: IconProps) => (
    <Glyph {...props}><path d="M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></Glyph>
);
export const UserIcon = (props: IconProps) => (
    <Glyph {...props}><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 7 0 0 1 16 0v1"/></Glyph>
);
export const StarIcon = (props: IconProps) => (
    <Glyph {...props}><path d="M12 2q1 9 10 10-9 1-10 10Q11 13 2 12q9-1 10-10Z"/></Glyph>
);
export const GlobeIcon = (props: IconProps) => (
    <Glyph {...props}><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></Glyph>
);
export const PlusIcon = (props: IconProps) => (
    <Glyph {...props}><path d="M5 12h14M12 5v14"/></Glyph>
);
export const ChevronDownIcon = (props: IconProps) => (
    <Glyph {...props}><path d="m6 9 6 6 6-6"/></Glyph>
);
export const ChevronRightIcon = (props: IconProps) => (
    <Glyph {...props}><path d="m9 5 7 7-7 7"/></Glyph>
);
export const ArrowLeftIcon = (props: IconProps) => (
    <Glyph {...props}><path d="M21 12H3m7-7-7 7 7 7"/></Glyph>
);
export const StackIcon = (props: IconProps) => (
    <Glyph {...props}><rect x="7" y="3" width="14" height="14" rx="2"/><path d="M3 7v12q0 2 2 2h12"/></Glyph>
);
export const CameraIcon = (props: IconProps) => (
    <Glyph {...props}><rect x="2" y="6" width="20" height="15" rx="3"/><path d="m7 6 2-3h6l2 3"/><circle cx="12" cy="13" r="4"/></Glyph>
);
export const HangerIcon = (props: IconProps) => (
    <Glyph {...props}><path d="M9 7a3 3 0 1 1 3 3v2L2 18q-1 2 1 2h18q2 0 1-2l-10-6"/></Glyph>
);
export const CheckIcon = (props: IconProps) => (
    <Glyph {...props}><path d="m4 12 5 5L20 6"/></Glyph>
);
export const HelpIcon = (props: IconProps) => (
    <Glyph {...props}><circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.7 2.7 0 1 1 4.6 2c-1.4 1.2-1.9 1.1-1.9 3M12 17h.01"/></Glyph>
);
export const PinIcon = (props: IconProps) => (
    <Glyph {...props}><path d="M12 22s-8-8-8-13a8 8 0 1 1 16 0c0 5-8 13-8 13Z"/><circle cx="12" cy="9" r="2.7"/></Glyph>
);
export const LockIcon = (props: IconProps) => (
    <Glyph {...props}><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></Glyph>
);

export const SettingsIcon = ({ className }: { className?: string }) => (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <circle cx="12" cy="12" r="3"></circle>
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
    </svg>
);
export const TrashIcon = ({ className }: { className?: string }) => (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <polyline points="3 6 5 6 21 6"></polyline>
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        <line x1="10" y1="11" x2="10" y2="17"></line>
        <line x1="14" y1="11" x2="14" y2="17"></line>
    </svg>
);
