/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import gql from 'graphql-tag';
import { CHALLENGE_SOLVER_STATUS } from '@/lib/graphql/challenge-solver/ChallengeSolverQuery.ts';

export const UPDATE_CHALLENGE_SOLVER = gql`
    ${CHALLENGE_SOLVER_STATUS}
    mutation UPDATE_CHALLENGE_SOLVER($input: ChallengeSolverInput = {}) {
        updateChallengeSolver(input: $input) {
            status {
                ...CHALLENGE_SOLVER_STATUS
            }
        }
    }
`;

export const CHECK_CHALLENGE_SOLVER_UPDATE = gql`
    ${CHALLENGE_SOLVER_STATUS}
    mutation CHECK_CHALLENGE_SOLVER_UPDATE($input: ChallengeSolverInput = {}) {
        checkChallengeSolverUpdate(input: $input) {
            status {
                ...CHALLENGE_SOLVER_STATUS
            }
        }
    }
`;
