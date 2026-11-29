/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import AlignHorizontalLeftIcon from '@mui/icons-material/AlignHorizontalLeft';
import AlignHorizontalRightIcon from '@mui/icons-material/AlignHorizontalRight';
import { useLingui } from '@lingui/react/macro';
import { msg } from '@lingui/core/macro';
import type { IReaderSettings } from '@/features/reader/Reader.types.ts';
import { ReaderNavBarSide } from '@/features/reader/Reader.types.ts';
import type { ValueToDisplayData } from '@/base/Base.types.ts';
import { ButtonSelectInput } from '@/base/components/inputs/ButtonSelectInput.tsx';

const VALUE_TO_DISPLAY_DATA: ValueToDisplayData<ReaderNavBarSide> = {
    [ReaderNavBarSide.LEFT]: {
        title: msg`Left`,
        icon: <AlignHorizontalLeftIcon />,
    },
    [ReaderNavBarSide.RIGHT]: {
        title: msg`Right`,
        icon: <AlignHorizontalRightIcon />,
    },
};

const NAV_BAR_SIDE_VALUES = Object.values(ReaderNavBarSide).filter((value) => typeof value === 'number');

export const ReaderSettingNavBarSide = ({
    navBarSide,
    setNavBarSide,
}: Pick<IReaderSettings, 'navBarSide'> & {
    setNavBarSide: (side: ReaderNavBarSide) => void;
}) => {
    const { t } = useLingui();

    return (
        <ButtonSelectInput
            label={t`Settings panel side (the pages open on the other side)`}
            value={navBarSide}
            values={NAV_BAR_SIDE_VALUES}
            setValue={setNavBarSide}
            valueToDisplayData={VALUE_TO_DISPLAY_DATA}
        />
    );
};
