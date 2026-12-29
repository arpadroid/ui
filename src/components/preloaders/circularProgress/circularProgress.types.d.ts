import { CircularSpinnerConfigType } from '../circularSpinner/circularSpinner.types.js';

export type CircularProgressConfigType = CircularSpinnerConfigType & {
    progress?: number;
};
