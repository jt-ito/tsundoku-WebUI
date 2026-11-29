/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { CSSProperties } from 'react';
import { memo } from 'react';
import { Link } from 'react-router-dom';
import { useLingui } from '@lingui/react/macro';
import {
    ArrowDownToLine,
    ArrowUpToLine,
    EllipsisVertical,
    GripVertical,
    ListEnd,
    ListStart,
    RotateCw,
    X,
} from 'lucide-react';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import type { ChapterDownloadStatus } from '@/features/chapter/Chapter.types.ts';
import { DownloadState } from '@/lib/graphql/generated/graphql-base.types.ts';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { makeToast } from '@/base/utils/Toast.ts';
import { getErrorMessage } from '@/lib/HelperFunctions.ts';
import { IconButton, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/ui/components/primitives.tsx';
import s from '@/ui/downloads/downloads.module.css';

interface ActionProps {
    reorderDownloads: (download: ChapterDownloadStatus, mode: 'top' | 'bottom', series?: boolean) => void;
    cancelDownloads: (download: ChapterDownloadStatus, series?: boolean) => void;
}

/** a chapter waiting in (or going through) the download queue; drag it by the handle to reorder */
export const DownloadQueueChapterCard = memo(
    ({ item, reorderDownloads, cancelDownloads }: { item: ChapterDownloadStatus } & ActionProps) => {
        const { t } = useLingui();
        const { chapter, manga, state, progress } = item;
        const isError = state === DownloadState.Error;
        const isDownloading = state === DownloadState.Downloading || progress >= 0.1;
        const pages = chapter.pageCount;

        let status: string | null = null;
        if (isError) {
            status = t`Failed`;
        } else if (isDownloading && pages) {
            status = `${Math.round(pages * progress)}/${pages}`;
        } else if (!isDownloading) {
            status = t`Waiting`;
        }

        return (
            <div className={s.row}>
                <GripVertical className={s.handle} aria-hidden />
                <Link
                    to={AppRoutes.manga.path(manga.id)}
                    className={s.body}
                    style={{ color: 'inherit', textDecoration: 'none' }}
                >
                    <span className={s.title}>{manga.title}</span>
                    <span className={s.detail}>
                        <span>{chapter.name}</span>
                        {chapter.scanlator && <span className={s.faint}>{chapter.scanlator}</span>}
                    </span>
                    <span className={s.progressRow}>
                        <span className={s.track}>
                            <span
                                className={s.fill}
                                data-error={isError || undefined}
                                style={{ '--p': `${Math.round((isError ? 1 : progress) * 100)}%` } as CSSProperties}
                            />
                        </span>
                        <span className={`${s.count} ${isError ? s.error : ''}`}>{status}</span>
                    </span>
                </Link>
                {isError && (
                    <IconButton
                        label={t`Retry`}
                        onClick={() =>
                            requestManager
                                .addChapterToDownloadQueue(chapter.id)
                                .response.catch((e) =>
                                    makeToast(t`Could not retry the download`, 'error', getErrorMessage(e)),
                                )
                        }
                    >
                        <RotateCw />
                    </IconButton>
                )}
                <Menu>
                    <MenuTrigger asChild>
                        <IconButton label={t`Queue actions for ${chapter.name}`} tooltip={false}>
                            <EllipsisVertical />
                        </IconButton>
                    </MenuTrigger>
                    <MenuContent>
                        <MenuItem icon={<ArrowUpToLine />} onSelect={() => reorderDownloads(item, 'top')}>
                            {t`Move to top`}
                        </MenuItem>
                        <MenuItem icon={<ListStart />} onSelect={() => reorderDownloads(item, 'top', true)}>
                            {t`Move series to top`}
                        </MenuItem>
                        <MenuItem icon={<ArrowDownToLine />} onSelect={() => reorderDownloads(item, 'bottom')}>
                            {t`Move to bottom`}
                        </MenuItem>
                        <MenuItem icon={<ListEnd />} onSelect={() => reorderDownloads(item, 'bottom', true)}>
                            {t`Move series to bottom`}
                        </MenuItem>
                        <MenuSeparator />
                        <MenuItem icon={<X />} danger onSelect={() => cancelDownloads(item)}>
                            {t`Cancel`}
                        </MenuItem>
                        <MenuItem icon={<X />} danger onSelect={() => cancelDownloads(item, true)}>
                            {t`Cancel all for this series`}
                        </MenuItem>
                    </MenuContent>
                </Menu>
            </div>
        );
    },
);
