import { CircularSpinnerConfigType } from '../circularSpinner/circularSpinner.types.js';

export type LinearProgressConfigType = CircularSpinnerConfigType & {
    progress?: number;
};