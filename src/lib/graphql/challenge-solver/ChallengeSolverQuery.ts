/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import gql from 'graphql-tag';

export const CHALLENGE_SOLVER_STATUS = gql`
    fragment CHALLENGE_SOLVER_STATUS on ChallengeSolverStatusType {
        solver
        phase
        progress
        message
        installedVersion
        latestVersion
        isUpdateAvailable
        isManaged
        isWorking
        updateCheckFailed
    }
`;

export const GET_CHALLENGE_SOLVER_STATUS = gql`
    ${CHALLENGE_SOLVER_STATUS}
    query GET_CHALLENGE_SOLVER_STATUS {
        challengeSolverStatus {
            ...CHALLENGE_SOLVER_STATUS
        }
    }
`;
