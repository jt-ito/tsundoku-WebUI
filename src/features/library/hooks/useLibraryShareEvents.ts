/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useLingui } from '@lingui/react/macro';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { makeToast } from '@/base/utils/Toast.ts';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { ReactRouter } from '@/lib/react-router/ReactRouter.ts';
import { defaultPromiseErrorHandler } from '@/lib/DefaultPromiseErrorHandler.ts';
import { HOME_PATH } from '@/ui/shell/navItems.tsx';
import { LibraryShareEventKind } from '@/lib/graphql/generated/graphql-base.types.ts';
import type { LibraryShareSubscription } from '@/lib/graphql/generated/graphql.ts';

type ShareEvent = LibraryShareSubscription['libraryShareChanged'];

/** after these, manga or categories of this account can be different */
const LIBRARY_CHANGING = [
    LibraryShareEventKind.Accepted,
    LibraryShareEventKind.EditAccepted,
    LibraryShareEventKind.Synced,
];

const isReader = (pathname: string) => pathname.includes('/chapter/');
/** throwing the cached library away under these would blank what is being looked at */
const showsLibrary = (pathname: string) =>
    isReader(pathname) || pathname === HOME_PATH || pathname === AppRoutes.library.path().split('?')[0];

/**
 * Follows what happens to the library shares of this account: keeps the shares and the library up to date and tells
 * about what the other account did.
 */
export const useLibraryShareEvents = (skip: boolean): void => {
    const { t } = useLingui();
    const { pathname } = useLocation();
    const [isLibraryStale, setIsLibraryStale] = useState(false);

    useEffect(() => {
        if (isLibraryStale && !showsLibrary(pathname)) {
            requestManager.evictCachedLibrary();
            setIsLibraryStale(false);
        }
    }, [isLibraryStale, pathname]);

    const describe = (event: ShareEvent, isIncoming: boolean): string | undefined => {
        const { username: name, addedMangas: added, removedMangas: removed } = event;

        switch (event.kind) {
            case LibraryShareEventKind.Requested:
                return t`${name} wants to share their library with you`;
            case LibraryShareEventKind.Accepted:
                return t`${name} accepted your library share`;
            case LibraryShareEventKind.Declined:
                return t`${name} declined your library share`;
            case LibraryShareEventKind.Cancelled:
                return t`${name} withdrew their library share request`;
            case LibraryShareEventKind.Stopped:
                return t`${name} stopped syncing a library share with you`;
            case LibraryShareEventKind.Removed:
                return t`${name} removed a library share`;
            case LibraryShareEventKind.EditProposed:
                return t`${name} proposed a change to a library share`;
            case LibraryShareEventKind.EditAccepted:
                return t`${name} accepted your change to a library share`;
            case LibraryShareEventKind.EditDeclined:
                return t`${name} declined your change to a library share`;
            case LibraryShareEventKind.Synced:
                // only the receiving side has something new to see
                return isIncoming && (added || removed)
                    ? t`Library synced with ${name}: ${added} added, ${removed} removed`
                    : undefined;
            default:
                return undefined;
        }
    };

    requestManager.useLibraryShareSubscription({
        skip,
        onData: ({ data }) => {
            const event = data.data?.libraryShareChanged;
            if (!event) {
                return;
            }

            if (LIBRARY_CHANGING.includes(event.kind)) {
                setIsLibraryStale(true);
                // a page that moves under the reader is worse than one that is a bit old
                if (!isReader(pathname)) {
                    requestManager.refetchActiveQueries().catch(() => {});
                }
            }

            requestManager
                .refreshLibraryShares()
                .then((shares) => {
                    if (event.own) {
                        return;
                    }

                    const isIncoming = !!shares?.libraryShares.find(({ id }) => id === event.shareId)?.incoming;
                    const message = describe(event, isIncoming);
                    if (message) {
                        // both halves of a two way share report the same thing
                        makeToast(message, { variant: 'info', preventDuplicate: true }, undefined, () =>
                            ReactRouter.navigate(AppRoutes.settings.children.library.children.share.path),
                        );
                    }
                })
                .catch(defaultPromiseErrorHandler('useLibraryShareEvents'));
        },
    });
};
