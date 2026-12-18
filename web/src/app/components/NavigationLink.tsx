"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentPropsWithoutRef } from 'react';
import { isPostPath } from '../paths';

type Props = ComponentPropsWithoutRef<'a'> & { href: string };

// A client transition can stall after a look loads in production. Keep browser
// navigation on those pages while preserving in-app navigation elsewhere.
export default function NavigationLink(props: Props) {
    const pathname = usePathname();
    return isPostPath(pathname) ? <a {...props} /> : <Link {...props} />;
}
