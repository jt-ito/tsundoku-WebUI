/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { CSSProperties } from 'react';
import { useEffect, useState } from 'react';
import { useLingui } from '@lingui/react/macro';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useNavBarContext } from '@/features/navigation-bar/NavbarContext.tsx';
import { useMetadataServerSettings } from '@/features/settings/services/ServerSettingsMetadata.ts';
import { useToastBottomOffset } from '@/base/hooks/useToastBottomOffset.ts';
import { MediaQuery } from '@/base/utils/MediaQuery.tsx';
import { cx } from '@/ui/components/primitives.tsx';
import s from '@/ui/library/scroll.module.css';

type Target = 'top' | 'bottom' | null;

const AUTO_HIDE_MS = 1500;
const BUTTON = 40;
/** the selection button (legacy SelectionFAB): 48px tall, 28px from the bottom on desktop */
const SELECTION_FAB = 48;
const GAP = 16;

const getTarget = (): Target => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (max < window.innerHeight / 2) {
        return null; // the page barely scrolls
    }
    return window.scrollY > max / 2 ? 'top' : 'bottom';
};

const scrollTo = (target: 'top' | 'bottom') => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
        top: target === 'top' ? 0 : document.documentElement.scrollHeight,
        behavior: reduced ? 'auto' : 'smooth',
    });
};

/**
 * Jump to the top or bottom of the library. One button that points where there is more to go, or (setting "split
 * scroll buttons") a pill with both. Shown while scrolling, gone 1.5 s after, so it never sits on the covers.
 */
export const ScrollButtons = ({ contentKey, isRaised }: { contentKey: unknown; isRaised?: boolean }) => {
    const { t } = useLingui();
    const { bottomBarHeight } = useNavBarContext();
    const isPhone = MediaQuery.useIsBelowWidth('md');
    const {
        settings: { splitScrollButtons },
    } = useMetadataServerSettings();
    const [target, setTarget] = useState<Target>(null);
    const [edges, setEdges] = useState({ atTop: true, atBottom: false });
    const [isVisible, setIsVisible] = useState(true);

    useEffect(() => {
        const update = () => {
            setTarget(getTarget());
            const max = document.documentElement.scrollHeight - window.innerHeight;
            const atTop = window.scrollY <= 1;
            const atBottom = window.scrollY >= max - 1;
            setEdges((prev) => (prev.atTop === atTop && prev.atBottom === atBottom ? prev : { atTop, atBottom }));
        };
        let hideTimeout: ReturnType<typeof setTimeout>;
        const show = () => {
            setIsVisible(true);
            clearTimeout(hideTimeout);
            hideTimeout = setTimeout(() => setIsVisible(false), AUTO_HIDE_MS);
        };
        const onScroll = () => {
            update();
            show();
        };
        update();
        show();
        // again once the grid has laid out for the new category/filter
        const layoutTimeout = setTimeout(update, 500);
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', update);
        return () => {
            clearTimeout(layoutTimeout);
            clearTimeout(hideTimeout);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', update);
        };
    }, [contentKey]);

    const base = isPhone ? `${bottomBarHeight}px + env(safe-area-inset-bottom) + 16px` : '28px';
    const raise = isRaised ? SELECTION_FAB + GAP : 0;
    const height = splitScrollButtons ? BUTTON * 2 : BUTTON;

    // toasts share the corner: they move up only while the buttons are there
    const isShown = !!target && isVisible;
    useToastBottomOffset(
        isShown || isRaised ? `calc(${base} + ${raise + (isShown ? height + 12 : 0)}px + 12px)` : null,
    );

    if (!target) {
        return null;
    }

    const style = { '--scroll-bottom': `calc(${base} + ${raise}px)` } as CSSProperties;

    if (splitScrollButtons) {
        return (
            <div className={cx(s.pill, !isVisible && s.hidden)} style={style} role="group" aria-label={t`Scroll`}>
                <button
                    type="button"
                    className={s.half}
                    aria-label={t`Scroll to top`}
                    disabled={edges.atTop}
                    onClick={() => scrollTo('top')}
                >
                    <ArrowUp aria-hidden />
                </button>
                <button
                    type="button"
                    className={s.half}
                    aria-label={t`Scroll to bottom`}
                    disabled={edges.atBottom}
                    onClick={() => scrollTo('bottom')}
                >
                    <ArrowDown aria-hidden />
                </button>
            </div>
        );
    }

    return (
        <button
            type="button"
            className={cx(s.single, !isVisible && s.hidden)}
            style={style}
            aria-label={target === 'top' ? t`Scroll to top` : t`Scroll to bottom`}
            onClick={() => scrollTo(target)}
        >
            <ArrowUp aria-hidden className={cx(s.arrow, target === 'bottom' && s.flipped)} />
        </button>
    );
};
