/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { requestManager } from '@/lib/requests/RequestManager.ts';
import { LibraryShareStatus } from '@/lib/graphql/generated/graphql-base.types.ts';

/** How many requests and proposed changes of library shares are waiting for this account to answer. */
export const useWaitingShareCount = (): number => {
    const { data } = requestManager.useGetLibraryShares();
    const waiting = (data?.libraryShares ?? []).filter(
        (share) =>
            (share.incoming && share.status === LibraryShareStatus.Pending) ||
            (share.proposedSynced != null && !share.proposalIsMine),
    );

    // a change to both halves of a two way share is one thing to answer
    return new Set(
        waiting.map((share) =>
            share.proposedSynced != null ? Math.min(share.id, share.pairedWith ?? share.id) : share.id,
        ),
    ).size;
};
