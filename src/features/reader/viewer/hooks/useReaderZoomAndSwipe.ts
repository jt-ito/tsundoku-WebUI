/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { MutableRefObject } from 'react';
import { useEffect, useRef } from 'react';
import { ReadingMode } from '@/features/reader/Reader.types.ts';
import { ReaderControls } from '@/features/reader/services/ReaderControls.ts';
import { getReaderSettingsStore } from '@/features/reader/stores/ReaderStore.ts';

const MAX_SCALE = 5;
const WHEEL_ZOOM_SPEED = 0.01;
const SWIPE_MIN_DISTANCE = 50;
const SWIPE_MAX_DURATION_MS = 600;
/** how close (px) to an edge of the zoomed view counts as being at it */
const EDGE_TOLERANCE = 2;

type Point = { x: number; y: number };

const distance = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
const middle = (a: Touch, b: Touch): Point => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });

/**
 * Zoom and pan for the reader: pinch on touch screens, Ctrl + wheel (also what a trackpad pinch sends) and a drag with
 * the mouse or one finger while zoomed in, double click / Ctrl + 0 to go back. The scroll element is scaled with a CSS
 * transform, so nothing in it changes; what a pan can not reach with the transform (the part past the edge of the
 * zoomed view) is scrolled in the element itself.
 *
 * It also turns the page on a swipe in the paged reading modes. While zoomed in, only a swipe that starts with the
 * view already at that edge and pushes further past it turns the page (and ends the zoom); any other drag just pans.
 *
 * Returns a function that tells whether the view is zoomed: the tap zones and the page tracking by scroll position do
 * not work with a scaled element and stay off while it is.
 */
export const useReaderZoomAndSwipe = (ref: MutableRefObject<HTMLElement | null>): (() => boolean) => {
    const scaleRef = useRef(1);
    const isZoomed = useRef(() => scaleRef.current > 1).current;

    useEffect(() => {
        const element = ref.current;
        const container = element?.parentElement;
        if (!element || !container) {
            return () => {};
        }

        let scale = 1;
        let tx = 0;
        let ty = 0;

        const apply = () => {
            scaleRef.current = scale;
            // the zoomed view must not make the page of the reader scroll
            container.style.overflow = scale > 1 ? 'hidden' : '';
            element.style.transformOrigin = '0 0';
            element.style.transform = scale > 1 ? `translate(${tx}px, ${ty}px) scale(${scale})` : '';
            element.style.touchAction = scale > 1 ? 'none' : 'pan-x pan-y';
        };

        const clamp = () => {
            tx = Math.min(0, Math.max(element.offsetWidth * (1 - scale), tx));
            ty = Math.min(0, Math.max(element.offsetHeight * (1 - scale), ty));
        };

        const reset = () => {
            scale = 1;
            tx = 0;
            ty = 0;
            apply();
        };

        // zooms by `factor` keeping the content under (clientX, clientY) where it is
        const zoomAt = (factor: number, clientX: number, clientY: number) => {
            const rect = container.getBoundingClientRect();
            const px = clientX - rect.left;
            const py = clientY - rect.top;
            const newScale = Math.min(MAX_SCALE, Math.max(1, scale * factor));
            tx = px - ((px - tx) * newScale) / scale;
            ty = py - ((py - ty) * newScale) / scale;
            scale = newScale;
            if (scale === 1) {
                reset();
                return;
            }
            clamp();
            apply();
        };

        // moves the view; what the transform can not move any further scrolls the content of the element
        const pan = (dx: number, dy: number) => {
            tx += dx;
            ty += dy;
            const beforeX = tx;
            const beforeY = ty;
            clamp();
            element.scrollLeft -= (beforeX - tx) / scale;
            element.scrollTop -= (beforeY - ty) / scale;
            apply();
        };

        // wheel: Ctrl + wheel zooms (a trackpad pinch is sent as Ctrl + wheel too)
        const onWheel = (e: WheelEvent) => {
            if (!e.ctrlKey) {
                return;
            }
            e.preventDefault();
            zoomAt(Math.exp(-e.deltaY * WHEEL_ZOOM_SPEED), e.clientX, e.clientY);
        };

        const onDoubleClick = () => {
            if (scale > 1) {
                reset();
            }
        };

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey && e.key === '0' && scale > 1) {
                e.preventDefault();
                reset();
            }
        };

        // mouse: drag to move the view while zoomed (the drag scrolling of the element is not given the event)
        let mouseStart: Point | null = null;
        const onMouseDown = (e: MouseEvent) => {
            if (scale <= 1 || e.button !== 0) {
                return;
            }
            e.stopPropagation();
            mouseStart = { x: e.clientX, y: e.clientY };
        };
        const onMouseMove = (e: MouseEvent) => {
            if (!mouseStart) {
                return;
            }
            pan(e.clientX - mouseStart.x, e.clientY - mouseStart.y);
            mouseStart = { x: e.clientX, y: e.clientY };
        };
        const onMouseUp = () => {
            mouseStart = null;
        };

        // whether neither the zoom nor the scrolling of the element can move the view further to the left / right
        const getEdges = () => {
            if (scale === 1) {
                return { isAtLeft: true, isAtRight: true };
            }
            const max = element.scrollWidth - element.clientWidth;
            // right to left content counts its scroll position down from 0
            const isRtl = getComputedStyle(element).direction === 'rtl';
            const scrolled = isRtl ? max + element.scrollLeft : element.scrollLeft;
            return {
                isAtLeft: tx >= -EDGE_TOLERANCE && scrolled <= EDGE_TOLERANCE,
                isAtRight: tx <= element.offsetWidth * (1 - scale) + EDGE_TOLERANCE && scrolled >= max - EDGE_TOLERANCE,
            };
        };

        // touch: pinch to zoom, one finger moves the view while zoomed, and a swipe turns the page (see above)
        let pinch: { distance: number; middle: Point } | null = null;
        let lastTouch: Point | null = null;
        let swipeStart: (Point & { time: number } & ReturnType<typeof getEdges>) | null = null;
        let isMultiTouch = false;

        const onTouchStart = (e: TouchEvent) => {
            if (e.touches.length >= 2) {
                isMultiTouch = true;
                swipeStart = null;
                pinch = { distance: distance(e.touches[0], e.touches[1]), middle: middle(e.touches[0], e.touches[1]) };
                return;
            }
            isMultiTouch = false;
            const [touch] = e.touches;
            lastTouch = { x: touch.clientX, y: touch.clientY };
            swipeStart = { ...lastTouch, ...getEdges(), time: Date.now() };
        };

        const onTouchMove = (e: TouchEvent) => {
            if (e.touches.length >= 2 && pinch) {
                if (e.cancelable) {
                    e.preventDefault();
                }
                const nextMiddle = middle(e.touches[0], e.touches[1]);
                const nextDistance = distance(e.touches[0], e.touches[1]);
                zoomAt(nextDistance / pinch.distance, nextMiddle.x, nextMiddle.y);
                if (scale > 1) {
                    pan(nextMiddle.x - pinch.middle.x, nextMiddle.y - pinch.middle.y);
                }
                pinch = { distance: nextDistance, middle: nextMiddle };
                return;
            }

            if (scale > 1 && e.touches.length === 1 && lastTouch && !isMultiTouch) {
                if (e.cancelable) {
                    e.preventDefault();
                }
                const [touch] = e.touches;
                pan(touch.clientX - lastTouch.x, touch.clientY - lastTouch.y);
                lastTouch = { x: touch.clientX, y: touch.clientY };
            }
        };

        const onTouchEnd = (e: TouchEvent) => {
            if (e.touches.length < 2) {
                pinch = null;
            }
            if (e.touches.length === 1) {
                // one finger is left after a pinch: carry on moving the view from where it is
                lastTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
                return;
            }
            if (e.touches.length > 0) {
                return;
            }

            const start = swipeStart;
            swipeStart = null;
            lastTouch = null;
            const wasMultiTouch = isMultiTouch;
            isMultiTouch = false;
            if (!start || wasMultiTouch || !e.changedTouches.length) {
                return;
            }

            const { readingMode } = getReaderSettingsStore();
            if (readingMode.value !== ReadingMode.SINGLE_PAGE && readingMode.value !== ReadingMode.DOUBLE_PAGE) {
                return;
            }

            const dx = e.changedTouches[0].clientX - start.x;
            const dy = e.changedTouches[0].clientY - start.y;
            const isSwipe =
                Math.abs(dx) >= SWIPE_MIN_DISTANCE &&
                Math.abs(dx) > Math.abs(dy) * 1.5 &&
                Date.now() - start.time <= SWIPE_MAX_DURATION_MS;
            if (isSwipe && (dx > 0 ? start.isAtLeft : start.isAtRight)) {
                reset();
                // the page that lies in the direction the finger came from; the reading direction is applied by `openPage`
                ReaderControls.openPage(dx > 0 ? 'previous' : 'next');
            }
        };

        element.addEventListener('wheel', onWheel, { passive: false });
        element.addEventListener('dblclick', onDoubleClick);
        element.addEventListener('mousedown', onMouseDown, { capture: true });
        element.addEventListener('touchstart', onTouchStart, { passive: true });
        element.addEventListener('touchmove', onTouchMove, { passive: false });
        element.addEventListener('touchend', onTouchEnd, { passive: true });
        element.addEventListener('touchcancel', onTouchEnd, { passive: true });
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
        window.addEventListener('keydown', onKeyDown);
        apply();

        return () => {
            element.removeEventListener('wheel', onWheel);
            element.removeEventListener('dblclick', onDoubleClick);
            element.removeEventListener('mousedown', onMouseDown, { capture: true });
            element.removeEventListener('touchstart', onTouchStart);
            element.removeEventListener('touchmove', onTouchMove);
            element.removeEventListener('touchend', onTouchEnd);
            element.removeEventListener('touchcancel', onTouchEnd);
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
            window.removeEventListener('keydown', onKeyDown);
            reset();
            element.style.touchAction = '';
            element.style.transformOrigin = '';
        };
    }, [ref, isZoomed]);

    return isZoomed;
};
