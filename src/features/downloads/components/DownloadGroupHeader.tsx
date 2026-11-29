/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { Ref } from 'react';
import { GripVertical } from 'lucide-react';
import s from '@/ui/downloads/downloads.module.css';

/** a series in the queue: its name, how many chapters are waiting, and the handle to drag the whole series */
export const DownloadGroupHeader = ({
    ref,
    title,
    language,
    itemCount,
}: {
    ref?: Ref<HTMLDivElement>;
    sourceIndex: number;
    title: string;
    language: string | undefined;
    itemCount: number;
}) => (
    <div ref={ref} className={s.groupHeader}>
        <div>
            <h2 className={s.groupTitle}>
                {title}
                <span className={s.groupCount}>{itemCount}</span>
            </h2>
            {!!language && <span className={s.groupLanguage}>{language}</span>}
        </div>
        <GripVertical className={s.handle} aria-hidden />
    </div>
);
