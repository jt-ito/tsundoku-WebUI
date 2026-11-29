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
import { Check, Download } from 'lucide-react';
import type { ChapterHistoryListFieldsFragment } from '@/lib/graphql/generated/graphql.ts';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { Chapters } from '@/features/chapter/services/Chapters.ts';
import { DownloadLocationLabels } from '@/features/downloads/components/DownloadLocationLabels.tsx';
import { ReaderService } from '@/features/reader/services/ReaderService.ts';
import { useIsChapterSaved } from '@/features/offline/OfflineStorage.ts';
import { Mangas } from '@/features/manga/services/Mangas.ts';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { makeToast } from '@/base/utils/Toast.ts';
import { getErrorMessage } from '@/lib/HelperFunctions.ts';
import { CoverImage } from '@/ui/components/CoverImage.tsx';
import { cx, IconButton } from '@/ui/components/primitives.tsx';
import s from '@/ui/downloads/downloads.module.css';

/** a downloaded chapter: tap reads it, ctrl/cmd/shift-click (or tap in selection mode) selects it */
export const DownloadedChapterCard = memo(
    ({
        chapter,
        selected,
        onSelect,
    }: {
        chapter: ChapterHistoryListFieldsFragment;
        selected: boolean | null;
        onSelect: (chapterId: number, selected: boolean, selectRange: boolean) => void;
    }) => {
        const { t } = useLingui();
        const { manga } = chapter;
        const isOnDevice = useIsChapterSaved(chapter.id);
        const queued = Chapters.useDownloadStatusFromCache(chapter.id);
        const canDownloadToServer = !chapter.isDownloaded && !queued;

        return (
            <Link
                to={AppRoutes.reader.path(manga.id, chapter.sourceOrder)}
                state={Chapters.getReaderOpenChapterLocationState(chapter)}
                className={cx(s.row, chapter.isRead && s.read, !!selected && s.rowSelected)}
                aria-selected={selected ?? undefined}
                onClick={(e) => {
                    e.preventDefault();
                    const isRange = e.shiftKey;
                    if (selected !== null || isRange || e.ctrlKey || e.metaKey) {
                        onSelect(chapter.id, isRange || !selected, isRange);
                        return;
                    }
                    ReaderService.openReader(chapter);
                }}
            >
                {selected !== null && (
                    <span className={cx(s.checkbox, selected && s.checkboxOn)} aria-hidden>
                        {selected && <Check />}
                    </span>
                )}
                <CoverImage src={Mangas.getThumbnailUrl(manga)} alt="" className={s.cover} />
                <span className={s.body}>
                    <span className={s.title}>{manga.title}</span>
                    <span className={s.detail}>
                        <span>{chapter.name}</span>
                        {chapter.scanlator && <span className={s.faint}>{chapter.scanlator}</span>}
                    </span>
                    <DownloadLocationLabels isOnServer={chapter.isDownloaded} isOnDevice={isOnDevice} />
                </span>
                {selected === null && canDownloadToServer && (
                    <IconButton
                        label={t`Download to the server`}
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            requestManager
                                .addChapterToDownloadQueue(chapter.id)
                                .response.catch((error) =>
                                    makeToast(t`Could not start the download`, 'error', getErrorMessage(error)),
                                );
                        }}
                    >
                        <Download />
                    </IconButton>
                )}
            </Link>
        );
    },
);
