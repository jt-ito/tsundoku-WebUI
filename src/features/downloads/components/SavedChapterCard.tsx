/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { memo } from 'react';
import { Link } from 'react-router-dom';
import { useLingui } from '@lingui/react/macro';
import { Check } from 'lucide-react';
import type { SavedChapter } from '@/features/offline/OfflineStorage.ts';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { DownloadLocationLabels } from '@/features/downloads/components/DownloadLocationLabels.tsx';
import { cx } from '@/ui/components/primitives.tsx';
import s from '@/ui/downloads/downloads.module.css';

/** a chapter saved only on this device (the server no longer lists it) */
export const SavedChapterCard = memo(
    ({
        saved,
        selected,
        onSelect,
    }: {
        saved: SavedChapter;
        selected: boolean | null;
        onSelect: (chapterId: number, selected: boolean, selectRange: boolean) => void;
    }) => {
        const { t } = useLingui();
        return (
            <Link
                to={AppRoutes.reader.path(saved.mangaId, saved.sourceOrder ?? 0)}
                className={cx(s.row, !!selected && s.rowSelected)}
                aria-selected={selected ?? undefined}
                onClick={(e) => {
                    const isRange = e.shiftKey;
                    const isSelectClick = selected !== null || isRange || e.ctrlKey || e.metaKey;
                    // without the chapter's position in the series it can't be opened, only selected
                    if (!isSelectClick && saved.sourceOrder !== undefined) {
                        return;
                    }
                    e.preventDefault();
                    if (isSelectClick) {
                        onSelect(saved.chapterId, isRange || !selected, isRange);
                    }
                }}
            >
                {selected !== null && (
                    <span className={cx(s.checkbox, selected && s.checkboxOn)} aria-hidden>
                        {selected && <Check />}
                    </span>
                )}
                <span className={s.body}>
                    <span className={s.title}>{saved.mangaTitle ?? t`Series ${saved.mangaId}`}</span>
                    <span className={s.detail}>
                        <span>{saved.chapterName ?? t`Chapter ${saved.chapterId}`}</span>
                    </span>
                    <DownloadLocationLabels isOnServer={false} isOnDevice />
                </span>
            </Link>
        );
    },
);
