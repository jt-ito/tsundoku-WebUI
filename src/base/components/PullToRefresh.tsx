/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { requestManager } from '@/lib/requests/RequestManager.ts';

// the screens that show data that changes on the server, and where a refresh by gesture is wanted
const PULL_ROUTES = ['/library', '/updates', '/history'];
const TRIGGER_DISTANCE = 64;
const MAX_DISTANCE = 96;
const MIN_REFRESH_TIME_MS = 600;

const isScrolledAway = (target: EventTarget | null): boolean => {
    let node = target instanceof Element ? target : null;
    while (node && node !== document.documentElement) {
        if (node.scrollTop > 0) {
            return true;
        }
        node = node.parentElement;
    }

    return window.scrollY > 0;
};

/**
 * Pull down from the top of the library, the updates or the history to ask for their data again. This matters most in
 * the installed app, which has no reload button. It only reacts to a downward pull that starts at the top of the page.
 */
export const PullToRefresh = () => {
    const { pathname } = useLocation();
    const isEnabled = PULL_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));

    const [pull, setPull] = useState(0);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const isRefreshingRef = useRef(false);

    useEffect(() => {
        if (!isEnabled) {
            return () => {};
        }

        // the browser's own pull to refresh (Android) would reload the whole page
        const root = document.documentElement;
        const originalOverscroll = root.style.overscrollBehaviorY;
        root.style.overscrollBehaviorY = 'contain';

        let start: { x: number; y: number } | null = null;
        let distance = 0;

        const onTouchStart = (e: TouchEvent) => {
            const isBlocked =
                e.touches.length !== 1 ||
                isRefreshingRef.current ||
                isScrolledAway(e.target) ||
                !!document.querySelector('[role="dialog"], [role="presentation"].MuiPopover-root');
            start = isBlocked ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
            distance = 0;
        };

        const onTouchMove = (e: TouchEvent) => {
            if (!start || e.touches.length !== 1) {
                return;
            }

            const dy = e.touches[0].clientY - start.y;
            const dx = e.touches[0].clientX - start.x;
            if (dy <= 0 || Math.abs(dx) > dy) {
                // not a pull down: a scroll up, or a sideways swipe
                start = null;
                distance = 0;
                setPull(0);
                return;
            }

            distance = Math.min(MAX_DISTANCE, dy * 0.5);
            setPull(distance);
        };

        const onTouchEnd = () => {
            const shouldRefresh = start !== null && distance >= TRIGGER_DISTANCE;
            start = null;
            distance = 0;
            setPull(0);
            if (!shouldRefresh) {
                return;
            }

            isRefreshingRef.current = true;
            setIsRefreshing(true);
            Promise.all([
                requestManager.refetchActiveQueries().catch(() => {}),
                new Promise((resolve) => {
                    setTimeout(resolve, MIN_REFRESH_TIME_MS);
                }),
            ]).finally(() => {
                isRefreshingRef.current = false;
                setIsRefreshing(false);
            });
        };

        window.addEventListener('touchstart', onTouchStart, { passive: true });
        window.addEventListener('touchmove', onTouchMove, { passive: true });
        window.addEventListener('touchend', onTouchEnd, { passive: true });
        window.addEventListener('touchcancel', onTouchEnd, { passive: true });

        return () => {
            root.style.overscrollBehaviorY = originalOverscroll;
            window.removeEventListener('touchstart', onTouchStart);
            window.removeEventListener('touchmove', onTouchMove);
            window.removeEventListener('touchend', onTouchEnd);
            window.removeEventListener('touchcancel', onTouchEnd);
            setPull(0);
        };
    }, [isEnabled]);

    if (!isEnabled || (pull === 0 && !isRefreshing)) {
        return null;
    }

    const offset = isRefreshing ? TRIGGER_DISTANCE : pull;

    return (
        <Box
            aria-hidden
            sx={(theme) => ({
                position: 'fixed',
                top: 'env(safe-area-inset-top)',
                left: '50%',
                zIndex: theme.zIndex.snackbar,
                width: 40,
                height: 40,
                ml: '-20px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'background.paper',
                color: 'primary.main',
                boxShadow: 3,
                pointerEvents: 'none',
                transform: `translateY(${offset - 24}px)`,
                opacity: isRefreshing ? 1 : Math.min(1, pull / TRIGGER_DISTANCE),
                transition: pull === 0 ? 'transform 0.2s ease, opacity 0.2s ease' : 'none',
            })}
        >
            <CircularProgress
                size={22}
                thickness={5}
                variant={isRefreshing ? 'indeterminate' : 'determinate'}
                value={Math.min(100, (pull / TRIGGER_DISTANCE) * 100)}
            />
        </Box>
    );
};
