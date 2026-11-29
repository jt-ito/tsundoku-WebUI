/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useLingui } from '@lingui/react/macro';
import { HardDrive, Smartphone } from 'lucide-react';
import { Pill } from '@/ui/components/primitives.tsx';
import s from '@/ui/downloads/downloads.module.css';

/** where a downloaded chapter is: on the server, saved on this device, or both */
export const DownloadLocationLabels = ({ isOnServer, isOnDevice }: { isOnServer: boolean; isOnDevice: boolean }) => {
    const { t } = useLingui();
    return (
        <span className={s.labels}>
            {isOnServer && (
                <Pill tone="neutral">
                    <HardDrive aria-hidden />
                    {t`Server`}
                </Pill>
            )}
            {isOnDevice && (
                <Pill tone="accent">
                    <Smartphone aria-hidden />
                    {t`This device`}
                </Pill>
            )}
        </span>
    );
};
