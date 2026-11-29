/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { memo, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLingui } from '@lingui/react/macro';
import {
    Bookmark,
    BookmarkMinus,
    BookmarkPlus,
    Check,
    CheckCheck,
    CircleCheck,
    Download,
    EllipsisVertical,
    EyeOff,
    HardDrive,
    Layers,
    RotateCw,
    Smartphone,
    Trash2,
    X,
} from 'lucide-react';
import type { ChapterListFieldsFragment } from '@/lib/graphql/generated/graphql.ts';
import { DownloadState } from '@/lib/graphql/generated/graphql-base.types.ts';
import { Chapters } from '@/features/chapter/services/Chapters.ts';
import type { ChapterAction } from '@/features/chapter/Chapter.types.ts';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { getDateString } from '@/base/utils/DateHelper.ts';
import { usePress } from '@/base/hooks/usePress.ts';
import { makeToast } from '@/base/utils/Toast.ts';
import { getErrorMessage } from '@/lib/HelperFunctions.ts';
import {
    cx,
    IconButton,
    Menu,
    MenuContent,
    MenuItem,
    MenuLabel,
    MenuSeparator,
    MenuTrigger,
} from '@/ui/components/primitives.tsx';
import { OfflineStorage, useIsChapterSaved } from '@/features/offline/OfflineStorage.ts';
import { OfflineChapters } from '@/features/offline/OfflineChapters.ts';
import { t as translate } from '@lingui/core/macro';
import s from '@/ui/series/series.module.css';

export type SeriesChapter = ChapterListFieldsFragment;

type Props = {
    chapter: SeriesChapter;
    mangaId: number;
    showChapterNumber: boolean;
    isSelected: boolean;
    isSelectMode: boolean;
    onSelect: (id: number, selected: boolean, selectRange?: boolean) => void;
    onMarkPreviousRead: (chapter: SeriesChapter) => void;
};

const useRunAction = () => {
    const { t } = useLingui();
    return useCallback(
        (action: ChapterAction, chapter: SeriesChapter) => {
            const options =
                action === 'mark_as_read'
                    ? { wasManuallyMarkedAsRead: true, chapters: [chapter], trackProgressMangaId: chapter.mangaId }
                    : {};
            Chapters.performAction(action, [chapter.id], options as never).catch((e) =>
                makeToast(t`Could not change the chapter`, 'error', getErrorMessage(e)),
            );
        },
        [t],
    );
};

type Destination = 'device' | 'server' | 'both';

/** download one chapter to this device, the server, or both (both: the device copy is made from the server's) */
const onDownloadError = (e: unknown) => makeToast(translate`Could not start the download`, 'error', getErrorMessage(e));

const downloadTo = (chapter: SeriesChapter, destination: Destination) => {
    const toServer = destination !== 'device' && !chapter.isDownloaded;
    const toDevice = destination !== 'server' && !OfflineStorage.isChapterSaved(chapter.id);
    if (toServer) {
        Chapters.performAction('download', [chapter.id], {}).catch(onDownloadError);
    }
    if (!toDevice) {
        return;
    }
    if (destination === 'both' && !chapter.isDownloaded) {
        // asks the source only once: the server downloads it, then this device copies it from the server
        OfflineChapters.saveWhenDownloaded([chapter]).catch(onDownloadError);
        return;
    }
    OfflineChapters.save([chapter]).catch(onDownloadError);
};

export const useDownloadToMenuItems = (chapter: SeriesChapter) => {
    const { t } = useLingui();
    const isOnDevice = useIsChapterSaved(chapter.id);
    const canSaveOnDevice = OfflineStorage.isSupported();
    const items: { destination: Destination; label: string; icon: ReactNode; done: boolean; disabled?: boolean }[] = [
        {
            destination: 'device',
            label: t`This device`,
            icon: <Smartphone />,
            done: isOnDevice,
            disabled: !canSaveOnDevice,
        },
        { destination: 'server', label: t`Server`, icon: <HardDrive />, done: chapter.isDownloaded },
        {
            destination: 'both',
            label: t`Both`,
            icon: <Layers />,
            done: isOnDevice && chapter.isDownloaded,
            disabled: !canSaveOnDevice,
        },
    ];
    return items;
};

const DownloadToItems = ({ chapter }: { chapter: SeriesChapter }) => {
    const items = useDownloadToMenuItems(chapter);
    return (
        <>
            {items.map(({ destination, label, icon, done, disabled }) => (
                <MenuItem
                    key={destination}
                    icon={icon}
                    disabled={disabled || done}
                    end={done ? <Check className={s.menuCheck} /> : undefined}
                    onSelect={() => downloadTo(chapter, destination)}
                >
                    {label}
                </MenuItem>
            ))}
        </>
    );
};

const DownloadControl = ({ chapter }: { chapter: SeriesChapter }) => {
    const { t } = useLingui();
    const run = useRunAction();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const download = Chapters.useDownloadStatusFromCache(chapter.id);
    const isOnDevice = useIsChapterSaved(chapter.id);
    const canSaveOnDevice = OfflineStorage.isSupported();

    let control: ReactNode;
    if (download) {
        const isError = download.state === DownloadState.Error;
        const progress = Math.round((download.progress ?? 0) * 100);
        control = (
            <IconButton
                label={isError ? t`Download failed, retry` : t`Downloading to the server, ${progress}%. Cancel`}
                className={cx(s.downloadButton, isError && s.downloadError)}
                onClick={(e) => {
                    e.preventDefault();
                    run(isError ? 'download' : 'download_cancel', chapter);
                }}
            >
                {isError ? (
                    <RotateCw />
                ) : (
                    <span
                        className={s.ring}
                        style={{ '--p': `${progress}%` } as CSSProperties}
                        data-queued={download.state === DownloadState.Queued || undefined}
                    >
                        <X />
                    </span>
                )}
            </IconButton>
        );
    } else if (isOnDevice || (!canSaveOnDevice && chapter.isDownloaded)) {
        const label = (() => {
            if (isOnDevice && chapter.isDownloaded) {
                return t`On this device and the server`;
            }
            return isOnDevice ? t`On this device` : t`On the server`;
        })();
        control = (
            <span className={s.downloaded} title={label} aria-label={label} role="img">
                {isOnDevice ? <Smartphone /> : <CircleCheck />}
                {isOnDevice && chapter.isDownloaded && <span className={s.serverDot} aria-hidden />}
            </span>
        );
    } else {
        // a click saves it here (the server if this browser can't keep chapters); right click picks where
        control = (
            <IconButton
                label={canSaveOnDevice ? t`Save on this device (right-click for more)` : t`Download to the server`}
                className={s.downloadButton}
                onClick={(e) => {
                    e.preventDefault();
                    downloadTo(chapter, canSaveOnDevice ? 'device' : 'server');
                }}
            >
                <Download />
                {chapter.isDownloaded && <span className={s.serverDot} aria-hidden />}
            </IconButton>
        );
    }

    // the menu is opened by right click with its trigger disabled, so close it ourselves on a press anywhere outside it
    useEffect(() => {
        if (!isMenuOpen) {
            return () => {};
        }
        const close = () => setIsMenuOpen(false);
        const onPointerDown = (event: PointerEvent) => {
            if (!(event.target as Element | null)?.closest?.('[data-radix-menu-content]')) {
                close();
            }
        };
        // after the right click that opened it
        const timeout = setTimeout(() => {
            document.addEventListener('pointerdown', onPointerDown, true);
            window.addEventListener('scroll', close, { passive: true, capture: true });
            window.addEventListener('blur', close);
        });
        return () => {
            clearTimeout(timeout);
            document.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('blur', close);
        };
    }, [isMenuOpen]);

    return (
        <Menu open={isMenuOpen} onOpenChange={setIsMenuOpen} modal={false}>
            {/* opens on right click only (disabled trigger); a click goes to the button inside, keyboard users have the
                same choices in the row's menu */}
            <MenuTrigger asChild disabled>
                <span
                    className={s.downloadControl}
                    role="group"
                    aria-label={t`Download`}
                    onContextMenu={(e) => {
                        e.preventDefault();
                        setIsMenuOpen(true);
                    }}
                >
                    {control}
                </span>
            </MenuTrigger>
            <MenuContent>
                <MenuLabel>{t`Download to`}</MenuLabel>
                <DownloadToItems chapter={chapter} />
            </MenuContent>
        </Menu>
    );
};

export const ChapterRow = memo(
    ({ chapter, mangaId, showChapterNumber, isSelected, isSelectMode, onSelect, onMarkPreviousRead }: Props) => {
        const { t } = useLingui();
        const run = useRunAction();
        const { isRead, isBookmarked, isDownloaded, lastPageRead, pageCount, chapterNumber, name, scanlator } = chapter;
        const title = showChapterNumber && chapterNumber >= 0 ? t`Chapter ${chapterNumber.toLocaleString()}` : name;
        const inProgress = !isRead && lastPageRead > 0;
        const uploadDate = Number(chapter.uploadDate);

        const press = usePress({
            onPress: useCallback(
                (event: MouseEvent | React.TouchEvent) => {
                    const { ctrlKey, metaKey, shiftKey } = event as MouseEvent;
                    // Ctrl/⌘-click toggles and Shift-click selects a range, without opening the chapter
                    if (!isSelectMode && !ctrlKey && !metaKey && !shiftKey) {
                        return;
                    }
                    event.preventDefault();
                    onSelect(chapter.id, shiftKey || !isSelected, shiftKey);
                },
                [isSelectMode, isSelected, chapter.id, onSelect],
            ),
            onLongPress: useCallback(
                (event: { preventDefault?: () => void }) => {
                    event.preventDefault?.();
                    onSelect(chapter.id, true);
                },
                [chapter.id, onSelect],
            ),
        });

        return (
            <div
                className={cx(s.row, isRead && s.read, isSelected && s.rowSelected)}
                aria-selected={isSelectMode ? isSelected : undefined}
            >
                <Link
                    to={`${AppRoutes.manga.path(mangaId)}/chapter/${chapter.sourceOrder}`}
                    state={Chapters.getReaderOpenChapterLocationState(chapter)}
                    className={s.rowLink}
                    {...press}
                    onContextMenu={(e) => {
                        e.preventDefault();
                        onSelect(chapter.id, e.shiftKey || !isSelected, e.shiftKey);
                    }}
                >
                    <span className={s.rowMarker} aria-hidden>
                        {isSelectMode ? (
                            <span className={cx(s.checkbox, isSelected && s.checkboxOn)}>
                                {isSelected && <Check />}
                            </span>
                        ) : (
                            !isRead && <span className={s.unreadDot} />
                        )}
                    </span>
                    <span className={s.rowBody}>
                        <span className={s.rowTitle}>
                            {isBookmarked && <Bookmark className={s.bookmark} aria-label={t`Bookmarked`} />}
                            <span className={s.rowTitleText}>{title}</span>
                        </span>
                        <span className={s.rowMeta}>
                            {inProgress && (
                                <span className={s.rowProgress}>
                                    {pageCount
                                        ? t`Page ${lastPageRead + 1} of ${pageCount}`
                                        : t`Page ${lastPageRead + 1}`}
                                </span>
                            )}
                            {uploadDate > 0 && <span>{getDateString(uploadDate)}</span>}
                            {scanlator && <span className={s.scanlator}>{scanlator}</span>}
                            {showChapterNumber && name && !name.includes(String(chapterNumber)) && (
                                <span className={s.scanlator}>{name}</span>
                            )}
                        </span>
                    </span>
                </Link>

                {!isSelectMode && (
                    <span className={s.rowActions}>
                        <DownloadControl chapter={chapter} />
                        <Menu>
                            <MenuTrigger asChild>
                                <IconButton label={t`More for ${title}`} tooltip={false} className={s.moreButton}>
                                    <EllipsisVertical />
                                </IconButton>
                            </MenuTrigger>
                            <MenuContent>
                                {isRead ? (
                                    <MenuItem icon={<EyeOff />} onSelect={() => run('mark_as_unread', chapter)}>
                                        {t`Mark as unread`}
                                    </MenuItem>
                                ) : (
                                    <MenuItem icon={<Check />} onSelect={() => run('mark_as_read', chapter)}>
                                        {t`Mark as read`}
                                    </MenuItem>
                                )}
                                <MenuItem icon={<CheckCheck />} onSelect={() => onMarkPreviousRead(chapter)}>
                                    {t`Mark previous as read`}
                                </MenuItem>
                                {isBookmarked ? (
                                    <MenuItem icon={<BookmarkMinus />} onSelect={() => run('unbookmark', chapter)}>
                                        {t`Remove bookmark`}
                                    </MenuItem>
                                ) : (
                                    <MenuItem icon={<BookmarkPlus />} onSelect={() => run('bookmark', chapter)}>
                                        {t`Bookmark`}
                                    </MenuItem>
                                )}
                                <MenuSeparator />
                                <MenuLabel>{t`Download to`}</MenuLabel>
                                <DownloadToItems chapter={chapter} />
                                {isDownloaded && (
                                    <>
                                        <MenuSeparator />
                                        <MenuItem icon={<Trash2 />} danger onSelect={() => run('delete', chapter)}>
                                            {t`Delete download`}
                                        </MenuItem>
                                    </>
                                )}
                                <MenuSeparator />
                                <MenuItem icon={<Check />} onSelect={() => onSelect(chapter.id, true)}>
                                    {t`Select`}
                                </MenuItem>
                            </MenuContent>
                        </Menu>
                    </span>
                )}
            </div>
        );
    },
);
