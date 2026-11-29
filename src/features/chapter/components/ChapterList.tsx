/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { styled } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import type { ComponentProps } from 'react';
import { useCallback, useMemo, useRef, useState } from 'react';
import type { VirtuosoHandle } from 'react-virtuoso';
import TextField from '@mui/material/TextField';
import { useLingui } from '@lingui/react/macro';
import { plural } from '@lingui/core/macro';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { ResumeFab } from '@/features/manga/components/ResumeFAB.tsx';
import {
    filterAndSortChapters,
    updateChapterListOptions,
    useChapterListOptions,
} from '@/features/chapter/utils/ChapterList.util.tsx';
import { EmptyViewAbsoluteCentered } from '@/base/components/feedback/EmptyViewAbsoluteCentered.tsx';
import { ChaptersToolbarMenu } from '@/features/chapter/components/ChaptersToolbarMenu.tsx';
import { SelectionFAB } from '@/base/collection/components/SelectionFAB.tsx';
import { DEFAULT_FULL_FAB_HEIGHT } from '@/base/components/buttons/StyledFab.tsx';
import type {
    ChapterListFieldsFragment,
    GetChaptersMangaQuery,
    GetChaptersMangaQueryVariables,
    MangaScreenFieldsFragment,
} from '@/lib/graphql/generated/graphql.ts';
import { useSelectableCollection } from '@/base/collection/hooks/useSelectableCollection.ts';
import { SelectableCollectionSelectAll } from '@/base/collection/components/SelectableCollectionSelectAll.tsx';
import { Chapters } from '@/features/chapter/services/Chapters.ts';
import { ChapterActionMenuItems } from '@/features/chapter/components/actions/ChapterActionMenuItems.tsx';
import { defaultPromiseErrorHandler } from '@/lib/DefaultPromiseErrorHandler.ts';
import { LoadingPlaceholder } from '@/base/components/feedback/LoadingPlaceholder.tsx';
import { GET_CHAPTERS_MANGA } from '@/lib/graphql/chapter/ChapterQuery.ts';
import { useNavBarContext } from '@/features/navigation-bar/NavbarContext.tsx';
import { MediaQuery } from '@/base/utils/MediaQuery.tsx';
import { shouldForwardProp } from '@/base/utils/ShouldForwardProp.ts';
import { getErrorMessage } from '@/lib/HelperFunctions.ts';
import { makeToast } from '@/base/utils/Toast.ts';
import { ChapterListCard } from '@/features/chapter/components/cards/ChapterListCard.tsx';
import { VirtuosoPersisted } from '@/lib/virtuoso/Component/VirtuosoPersisted.tsx';
import { STABLE_EMPTY_ARRAY } from '@/base/Base.constants.ts';
import { useElementSize } from '@mantine/hooks';
import { VirtuosoUtil } from '@/lib/virtuoso/Virtuoso.util.tsx';

type ChapterListHeaderProps = {
    scrollbarWidth: number;
};
const ChapterListHeader = styled(Stack, {
    shouldForwardProp: shouldForwardProp<ChapterListHeaderProps>(['scrollbarWidth']),
})<ChapterListHeaderProps>(({ theme, scrollbarWidth }) => ({
    padding: theme.spacing(1),
    paddingRight: `calc(${scrollbarWidth}px + ${theme.spacing(1)})`,
    paddingBottom: 0,
    [theme.breakpoints.down('md')]: {
        paddingRight: theme.spacing(1),
    },
}));

type StyledVirtuosoProps = { topOffset: number };
const StyledVirtuoso = styled(VirtuosoPersisted, {
    shouldForwardProp: shouldForwardProp<StyledVirtuosoProps>(['topOffset']),
})<StyledVirtuosoProps>(({ theme, topOffset }) => ({
    listStyle: 'none',
    padding: 0,
    [theme.breakpoints.up('md')]: {
        height: `calc(100vh - ${topOffset}px)`,
        margin: 0,
    },
}));

const ChapterListFAB = ({
    selectedChapters,
    firstUnreadChapter,
    lastReadChapter,
    nextUnreadChapter,
    onFABMenuClose,
}: {
    selectedChapters: ChapterListFieldsFragment[];
    firstUnreadChapter: ComponentProps<typeof ResumeFab>['chapter'] | null | undefined;
    lastReadChapter: (ComponentProps<typeof ResumeFab>['chapter'] & { lastReadAt: string }) | null | undefined;
    /** the first unread chapter after the one read last */
    nextUnreadChapter: ComponentProps<typeof ResumeFab>['chapter'] | null | undefined;
    onFABMenuClose?: () => void;
}) => {
    if (selectedChapters.length) {
        return (
            <SelectionFAB title={plural(selectedChapters.length, { one: '# chapter', other: '# chapters' })}>
                {(handleClose) => (
                    <ChapterActionMenuItems
                        selectedChapters={selectedChapters}
                        onClose={() => {
                            onFABMenuClose?.();
                            handleClose();
                        }}
                    />
                )}
            </SelectionFAB>
        );
    }

    // reading was started: continue where it stopped (the chapter read last, if it is not finished, else the next
    // unread one after it; only when there is none the first unread chapter, so finishing chapter 457 does not jump to 1)
    const isStarted = !!lastReadChapter && Number(lastReadChapter.lastReadAt) > 0;
    const chapterToOpen =
        isStarted && lastReadChapter && !lastReadChapter.isRead
            ? lastReadChapter
            : (isStarted && nextUnreadChapter) || firstUnreadChapter;
    if (chapterToOpen) {
        return <ResumeFab chapter={chapterToOpen} isStarted={isStarted} />;
    }

    return null;
};

export const ChapterList = ({
    manga,
    isRefreshing,
}: {
    manga: Pick<
        MangaScreenFieldsFragment,
        'id' | 'firstUnreadChapter' | 'lastReadChapter' | 'chapters' | 'unreadCount' | 'downloadCount'
    >;
    isRefreshing: boolean;
}) => {
    const { t } = useLingui();
    const { appBarHeight } = useNavBarContext();
    const [virtuosoScrollElement, setVirtuosoScrollElement] = useState<HTMLElement | null | Window>(null);

    const isMobileWidth = MediaQuery.useIsBelowWidth('md');

    const virtuosoRef = useRef<VirtuosoHandle>(null);
    const [jumpTo, setJumpTo] = useState('');

    const { ref: chapterListHeaderRef, height: chapterListHeaderHeight } = useElementSize();

    const scrollbarYSize = MediaQuery.useGetScrollbarSize('Y', VirtuosoUtil.getScrollElement(virtuosoScrollElement));

    const options = useChapterListOptions(manga);
    const updateOption = updateChapterListOptions(manga, (e) =>
        makeToast(t`Failed to save changes`, 'error', getErrorMessage(e)),
    );
    const {
        data: chaptersData,
        loading: isLoading,
        error,
        refetch,
    } = requestManager.useGetMangaChapters<GetChaptersMangaQuery, GetChaptersMangaQueryVariables>(
        GET_CHAPTERS_MANGA,
        manga.id,
    );
    const chapters = chaptersData?.chapters.nodes ?? STABLE_EMPTY_ARRAY;

    const lastReadNumber = manga.lastReadChapter?.chapterNumber;
    const nextUnreadChapter = useMemo(
        () =>
            lastReadNumber === undefined
                ? null
                : chapters
                      .filter((chapter) => !chapter.isRead && chapter.chapterNumber > lastReadNumber)
                      .reduce<(typeof chapters)[number] | null>(
                          (next, chapter) => (!next || chapter.chapterNumber < next.chapterNumber ? chapter : next),
                          null,
                      ),
        [chapters, lastReadNumber],
    );

    const visibleChapters = useMemo(() => filterAndSortChapters(chapters, options), [chapters, options]);
    const visibleChapterIds = useMemo(() => Chapters.getIds(visibleChapters), [visibleChapters]);
    const missingChapterCount = useMemo(() => Chapters.getMissingCount(visibleChapters), [visibleChapters]);
    const hasChapterZero = useMemo(
        () => visibleChapters.some(({ chapterNumber }) => chapterNumber === 0),
        [visibleChapters],
    );
    const decimalChapterCount = useMemo(() => Chapters.getDecimalCount(visibleChapters), [visibleChapters]);
    const chapterCountNote = [
        hasChapterZero && t`+ chapter 0`,
        decimalChapterCount > 0 &&
            plural(decimalChapterCount, { one: 'incl. # decimal chapter', other: 'incl. # decimal chapters' }),
    ]
        .filter(Boolean)
        .join(' · ');

    // scrolls to the chapter with the typed number, or to the closest one when there is none with exactly that number
    const jumpToChapter = () => {
        const wanted = Number(jumpTo);
        if (jumpTo.trim() === '' || Number.isNaN(wanted) || !visibleChapters.length) {
            return;
        }

        const index = visibleChapters.reduce(
            (best, chapter, i) =>
                Math.abs(chapter.chapterNumber - wanted) < Math.abs(visibleChapters[best].chapterNumber - wanted)
                    ? i
                    : best,
            0,
        );
        virtuosoRef.current?.scrollToIndex({
            index,
            align: 'start',
            offset: isMobileWidth ? -(appBarHeight + chapterListHeaderHeight) : 0,
            behavior: 'smooth',
        });
    };

    const noChaptersFound = chapters.length === 0;
    const noChaptersMatchingFilter = !noChaptersFound && visibleChapters.length === 0;

    const {
        areNoItemsSelected,
        areAllItemsSelected,
        selectedItemIds,
        handleSelectAll,
        handleSelection,
        clearSelection,
    } = useSelectableCollection(visibleChapterIds.length, { itemIds: visibleChapterIds, currentKey: 'default' });

    const onSelect = useCallback(
        (id: number, selected: boolean, selectRange?: boolean) => handleSelection(id, selected, { selectRange }),
        [handleSelection],
    );

    if (isLoading || (noChaptersFound && isRefreshing)) {
        return (
            <Stack sx={{ justifyContent: 'center', alignItems: 'center', position: 'relative', flexGrow: 1 }}>
                <LoadingPlaceholder />
            </Stack>
        );
    }

    if (error) {
        return (
            <Stack sx={{ justifyContent: 'center', position: 'relative', flexGrow: 1 }}>
                <EmptyViewAbsoluteCentered
                    message={t`Unable to load data`}
                    messageExtra={getErrorMessage(error)}
                    retry={() => refetch().catch(defaultPromiseErrorHandler('ChapterList::refetch'))}
                />
            </Stack>
        );
    }

    return (
        <>
            <Stack direction="column" sx={{ position: 'relative', flexBasis: '60%' }}>
                <ChapterListHeader
                    ref={chapterListHeaderRef}
                    sx={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                    }}
                    scrollbarWidth={scrollbarYSize}
                >
                    <Stack>
                        <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1 }}>
                            <Typography variant="h5" component="h3">
                                {plural(Chapters.getUniqueCount(visibleChapters), {
                                    one: '# chapter',
                                    other: '# chapters',
                                })}
                            </Typography>
                            {!!chapterCountNote && (
                                <Typography variant="body2" color="text.secondary">
                                    {chapterCountNote}
                                </Typography>
                            )}
                        </Stack>
                        {!!missingChapterCount && (
                            <Typography variant="body2" color="warning">
                                {plural(missingChapterCount, {
                                    one: 'Missing # chapter',
                                    other: 'Missing # chapters',
                                })}
                            </Typography>
                        )}
                    </Stack>

                    <Stack direction="row" sx={{ alignItems: 'center' }}>
                        {areNoItemsSelected && visibleChapters.length > 30 && (
                            <TextField
                                type="number"
                                size="small"
                                value={jumpTo}
                                placeholder={t`Go to #`}
                                onChange={(e) => setJumpTo(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        jumpToChapter();
                                    }
                                }}
                                slotProps={{
                                    htmlInput: { 'aria-label': t`Go to chapter number`, inputMode: 'decimal' },
                                }}
                                sx={{ width: { xs: 84, md: 110 }, mr: 1 }}
                            />
                        )}
                        {areNoItemsSelected && (
                            <ChaptersToolbarMenu
                                mangaId={manga.id}
                                options={options}
                                updateOption={updateOption}
                                chapters={visibleChapters}
                                scanlators={Chapters.getScanlators(chapters)}
                                includedScanlators={options.includedScanlators}
                                excludedScanlators={options.excludedScanlators}
                            />
                        )}
                        {!!visibleChapterIds.length && (
                            <SelectableCollectionSelectAll
                                areAllItemsSelected={areAllItemsSelected}
                                areNoItemsSelected={areNoItemsSelected}
                                onChange={(checked) => handleSelectAll(checked, checked ? visibleChapterIds : [])}
                            />
                        )}
                    </Stack>
                </ChapterListHeader>

                {noChaptersFound && <EmptyViewAbsoluteCentered message={t`No chapters found`} />}
                {noChaptersMatchingFilter && <EmptyViewAbsoluteCentered message={t`No chapters matching filter`} />}

                <StyledVirtuoso
                    ref={virtuosoRef}
                    scrollerRef={setVirtuosoScrollElement}
                    persistKey={`manga-${manga.id}-chapter-list`}
                    topOffset={appBarHeight + chapterListHeaderHeight}
                    style={{
                        // override Virtuoso default values and set them with class
                        height: 'undefined',
                    }}
                    components={{ Footer: () => <Box sx={{ paddingBottom: DEFAULT_FULL_FAB_HEIGHT }} /> }}
                    totalCount={visibleChapters.length}
                    computeItemKey={(index) => visibleChapters[index].id}
                    itemContent={(index: number) => (
                        <ChapterListCard
                            index={index}
                            isSortDesc={options.reverse}
                            chapters={visibleChapters}
                            selected={!areNoItemsSelected ? selectedItemIds.includes(visibleChapters[index].id) : null}
                            showChapterNumber={options.showChapterNumber}
                            onSelect={onSelect}
                        />
                    )}
                    useWindowScroll={isMobileWidth}
                    overscan={window.innerHeight * 0.5}
                />
            </Stack>
            <ChapterListFAB
                selectedChapters={selectedItemIds
                    .map((id) => chapters.find((chapter) => chapter.id === id))
                    .filter((chapter) => chapter != null)}
                firstUnreadChapter={manga.firstUnreadChapter}
                lastReadChapter={manga.lastReadChapter}
                nextUnreadChapter={nextUnreadChapter}
                onFABMenuClose={clearSelection}
            />
        </>
    );
};
