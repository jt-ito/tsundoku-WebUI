/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { StringParam, useQueryParam } from 'use-query-params';
import { useLingui } from '@lingui/react/macro';
import { CheckCircle2, ListOrdered } from 'lucide-react';
import { useAppTitle } from '@/features/navigation-bar/hooks/useAppTitle.ts';
import { SearchParam } from '@/base/Base.types.ts';
import { DownloadsTab } from '@/features/downloads/Downloads.types.ts';
import { DownloadQueue } from '@/features/downloads/screens/DownloadQueue.tsx';
import { DownloadedChapters } from '@/features/downloads/screens/DownloadedChapters.tsx';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { Pill, Segmented } from '@/ui/components/primitives.tsx';
import s from '@/ui/downloads/downloads.module.css';

export const Downloads = () => {
    const { t } = useLingui();
    useAppTitle(t`Downloads`);
    const [tabParam, setTabParam] = useQueryParam(SearchParam.TAB, StringParam, {});
    const tab = tabParam === DownloadsTab.DOWNLOADED ? DownloadsTab.DOWNLOADED : DownloadsTab.QUEUE;
    const queueCount = requestManager.useGetDownloadStatus().data?.downloadStatus.queue.length ?? 0;

    return (
        <>
            <div className={s.switch}>
                <Segmented<DownloadsTab>
                    label={t`Downloads`}
                    value={tab}
                    onChange={(value) => setTabParam(value, 'replaceIn')}
                    options={[
                        {
                            value: DownloadsTab.QUEUE,
                            label: (
                                <>
                                    {t`Queue`}
                                    {queueCount > 0 && (
                                        <Pill tone="accent" className="tsu-num">
                                            {queueCount}
                                        </Pill>
                                    )}
                                </>
                            ),
                            icon: <ListOrdered />,
                        },
                        { value: DownloadsTab.DOWNLOADED, label: t`Downloaded`, icon: <CheckCircle2 /> },
                    ]}
                />
            </div>
            {tab === DownloadsTab.QUEUE ? <DownloadQueue /> : <DownloadedChapters />}
        </>
    );
};
