/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useLocation, useNavigate } from 'react-router-dom';
import { useCallback } from 'react';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { useAppPageHistoryContext } from '@/base/contexts/AppPageHistoryContext.tsx';

export const READER_REGEX = /\/manga\/[0-9]+\/chapter\/[0-9]+/g;
const PAGES_TO_IGNORE: readonly RegExp[] = [READER_REGEX];

// the history entries contain the search params (e.g. "?tab=migrate"), the location's pathname does not
const getPathname = (page: string) => page.split('?')[0];

export const useBackButton = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { history, onBack } = useAppPageHistoryContext();

    return useCallback(async () => {
        const getDelta = (historyToCheck: string[] = history, delta: number = 0) => {
            const isHistoryEmpty = !historyToCheck.length;
            if (isHistoryEmpty) {
                return 0;
            }

            const isLastPageInHistoryCurrentPage =
                historyToCheck.length === 1 && getPathname(historyToCheck[0]) === location.pathname;
            if (isLastPageInHistoryCurrentPage) {
                return 0;
            }

            const [previousPage] = historyToCheck.slice(-2);

            const isPreviousPageCurrentPage = getPathname(previousPage) === location.pathname;
            const ignorePreviousPage = PAGES_TO_IGNORE.some((page) => !!previousPage.match(page));

            const skipPreviousPage = isPreviousPageCurrentPage || ignorePreviousPage;
            if (!skipPreviousPage) {
                return delta - 1;
            }

            return getDelta(historyToCheck.slice(0, -1), delta - 1);
        };

        const isAllowedToGoBack = await onBack();
        if (!isAllowedToGoBack) {
            return;
        }

        const backDelta = getDelta();

        const canNavigateBack = backDelta < 0;
        if (!canNavigateBack) {
            // The page list above may know nothing about this page, but the browser can still have the page the user came
            // from: react-router numbers the entries of a session, 0 being the first. Only when nothing lies before
            // this page does back lead to the library.
            const entryIndex: unknown = window.history.state?.idx;
            if (typeof entryIndex === 'number' && entryIndex > 0) {
                navigate(-1);
                return;
            }

            navigate(AppRoutes.library.path());
            return;
        }

        navigate(backDelta);
    }, [history, onBack, location.pathname]);
};
