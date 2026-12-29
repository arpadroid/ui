import { ArpaElementConfigType } from '../core/arpaElement/arpaElement.js';

export type DropAreaConfigType = ArpaElementConfigType & {
    fileInput?: HTMLInputElement;
    onDrop?: (files: FileList) => void;
};
