/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { cx } from '@/ui/components/primitives.tsx';
import s from '@/ui/components/CoverImage.module.css';

type State = 'idle' | 'loading' | 'loaded' | 'error';

/**
 * A cover only starts loading after it has been near the viewport this long, so covers that are scrolled past (dragging
 * the letter index, a fling) never start a request that is cancelled a moment later.
 */
const LOAD_DELAY_MS = 120;

/**
 * Cover art. Images need the login header when auth is on, so they go through requestManager.requestImage (fetch with
 * the token, cache, concurrency queue) instead of a plain <img src>. Loads when it comes near the viewport and cancels
 * when it scrolls away before finishing.
 */
export const CoverImage = ({
    src,
    alt,
    className,
    aspect,
}: {
    src: string;
    alt: string;
    className?: string;
    /** defaults to a 2:3 cover; e.g. "1" for source and extension icons */
    aspect?: string;
}) => {
    const ref = useRef<HTMLDivElement>(null);
    const [isNear, setIsNear] = useState(false);
    const [state, setState] = useState<State>('idle');
    // which cover the shown picture is of: a new src (refetched thumbnail) is loaded while the old picture stays
    const [image, setImage] = useState<{ src: string; url: string }>();
    const [retryKey, setRetryKey] = useState(0);

    useEffect(() => {
        const element = ref.current;
        if (!element) {
            return () => {};
        }
        const observer = new IntersectionObserver(([entry]) => setIsNear(entry.isIntersecting), {
            rootMargin: '400px 0px',
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!isNear || !src || image?.src === src) {
            return () => {};
        }
        let isCancelled = false;
        let cleanup = () => {};
        let abort = (_reason?: unknown) => {};
        const timeout = setTimeout(() => {
            setState('loading');
            requestManager
                .requestImage(src, { shouldDecode: true })
                .then(async (request) => {
                    ({ cleanup, abortRequest: abort } = request);
                    if (isCancelled) {
                        abort(new Error('Component was unmounted'));
                        return;
                    }
                    const objectUrl = await request.response;
                    if (!isCancelled) {
                        setImage({ src, url: objectUrl });
                        setState('loaded');
                    }
                })
                .catch(() => !isCancelled && setState('error'));
        }, LOAD_DELAY_MS);
        return () => {
            isCancelled = true;
            clearTimeout(timeout);
            abort(new Error('Component was unmounted'));
            cleanup();
        };
    }, [isNear, src, retryKey]);

    return (
        <div
            ref={ref}
            className={cx(s.frame, className)}
            data-state={state}
            style={aspect ? { aspectRatio: aspect } : undefined}
        >
            {image && <img src={image.url} alt={alt} className={s.img} draggable={false} />}
            {state === 'error' && (
                <button
                    type="button"
                    className={s.error}
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setRetryKey((key) => key + 1);
                    }}
                    aria-label={`Retry loading the cover of ${alt}`}
                >
                    <ImageOff aria-hidden />
                </button>
            )}
        </div>
    );
};
