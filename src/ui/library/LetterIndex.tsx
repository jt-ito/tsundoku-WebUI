/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { CSSProperties, KeyboardEvent, PointerEvent, RefObject } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { VirtuosoGridHandle } from 'react-virtuoso';
import { useLingui } from '@lingui/react/macro';
import { useNavBarContext } from '@/features/navigation-bar/NavbarContext.tsx';
import { cx } from '@/ui/components/primitives.tsx';
import s from '@/ui/library/letters.module.css';

const MIN_TITLES = 20;
const OTHER = '#';
/** the bubble goes away this long after the last jump, even when the browser never reports the finger lifting */
const BUBBLE_HIDE_MS = 600;

const letterOf = (title: string): string => {
    const first = title.trim().normalize('NFD').replaceAll(/\p{M}/gu, '').charAt(0).toUpperCase();
    return /[A-Z]/.test(first) ? first : OTHER;
};

/** # then A–Z, each with the index where it starts (also in a Z–A library: it jumps to wherever the letter is) */
const letterStarts = (titles: string[]): [string, number][] => {
    const starts = new Map<string, number>();
    titles.forEach((title, index) => {
        const letter = letterOf(title);
        if (!starts.has(letter)) {
            starts.set(letter, index);
        }
    });
    const rank = (letter: string) => (letter === OTHER ? '' : letter);
    return [...starts.entries()].sort(([a], [b]) => rank(a).localeCompare(rank(b)));
};

export const LetterIndex = ({
    titles,
    gridHandleRef,
    topOffset = 0,
}: {
    titles: string[];
    gridHandleRef: RefObject<VirtuosoGridHandle | null>;
    /** space taken by sticky elements under the top bar */
    topOffset?: number;
}) => {
    const { t } = useLingui();
    const { appBarHeight } = useNavBarContext();
    const stripRef = useRef<HTMLDivElement>(null);
    const [active, setActive] = useState<{ letter: string; y: number } | null>(null);
    const [focusIndex, setFocusIndex] = useState(0);
    const lastJump = useRef<string | null>(null);
    const hideTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const letters = useMemo(() => letterStarts(titles), [titles]);

    useEffect(() => () => clearTimeout(hideTimeout.current), []);

    if (titles.length < MIN_TITLES || letters.length < 2) {
        return null;
    }

    const scrollToLetter = (letter: string) => {
        const index = letters.find(([l]) => l === letter)?.[1];
        if (index !== undefined) {
            gridHandleRef.current?.scrollToIndex({
                index,
                align: 'start',
                behavior: 'auto',
                offset: -(appBarHeight + topOffset + 12),
            });
        }
    };

    const hideSoon = () => {
        clearTimeout(hideTimeout.current);
        // touch browsers can lose the pointer-up when the list scrolls under the finger
        hideTimeout.current = setTimeout(() => {
            lastJump.current = null;
            setActive(null);
        }, BUBBLE_HIDE_MS);
    };

    const handlePointer = (event: PointerEvent) => {
        const rect = stripRef.current?.getBoundingClientRect();
        if (!rect || rect.height === 0) {
            return;
        }
        const ratio = Math.min(Math.max((event.clientY - rect.top) / rect.height, 0), 0.9999);
        const index = Math.floor(ratio * letters.length);
        const letter = letters[index]?.[0];
        if (!letter) {
            return;
        }
        hideSoon();
        // the bubble sits beside the strip at the picked letter, so the finger never hides it
        const y = rect.top + ((index + 0.5) / letters.length) * rect.height;
        setActive({ letter, y });
        if (lastJump.current !== letter) {
            lastJump.current = letter;
            scrollToLetter(letter);
        }
    };

    const finish = () => {
        clearTimeout(hideTimeout.current);
        lastJump.current = null;
        setActive(null);
    };

    const onKeyDown = (event: KeyboardEvent, index: number) => {
        const step = { ArrowDown: 1, ArrowUp: -1, Home: -Infinity, End: Infinity }[event.key];
        if (step === undefined) {
            return;
        }
        event.preventDefault();
        const next = Math.min(Math.max(index + step, 0), letters.length - 1);
        setFocusIndex(next);
        stripRef.current?.querySelectorAll('button')[next]?.focus();
        scrollToLetter(letters[next][0]);
    };

    return (
        <>
            {active && (
                <div className={s.bubble} style={{ '--y': `${active.y}px` } as CSSProperties} aria-hidden>
                    {active.letter}
                </div>
            )}
            <div
                ref={stripRef}
                className={cx(s.strip, !!active && s.dragging)}
                role="toolbar"
                aria-orientation="vertical"
                aria-label={t`Jump to letter`}
                onPointerDown={(event) => {
                    if (event.pointerType === 'mouse' && event.button !== 0) {
                        return;
                    }
                    event.currentTarget.setPointerCapture(event.pointerId);
                    handlePointer(event);
                }}
                onPointerMove={(event) => {
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                        handlePointer(event);
                    }
                }}
                onPointerUp={finish}
                onPointerCancel={finish}
                onLostPointerCapture={finish}
            >
                {letters.map(([letter], index) => (
                    <button
                        key={letter}
                        type="button"
                        tabIndex={index === focusIndex ? 0 : -1}
                        className={cx(s.letter, active?.letter === letter && s.letterActive)}
                        aria-label={
                            letter === OTHER ? t`Jump to titles starting with a number or symbol` : t`Jump to ${letter}`
                        }
                        onKeyDown={(event) => onKeyDown(event, index)}
                        onClick={(event) => {
                            // pointer clicks are handled by the strip; this is Enter / Space
                            if (event.detail === 0) {
                                scrollToLetter(letter);
                            }
                        }}
                        onFocus={() => setFocusIndex(index)}
                    >
                        {letter}
                    </button>
                ))}
            </div>
        </>
    );
};
