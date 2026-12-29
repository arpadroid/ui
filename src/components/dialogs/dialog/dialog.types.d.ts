import { ArpaElementConfigType } from '../../core/arpaElement/arpaElement.js';

export type DialogConfigType = ArpaElementConfigType & {
    canClose?: boolean;
    content?: string;
    container?: HTMLElement | string | Document;
    dialogsId?: string;
    footer?: string;
    icon?: string;
    id?: string;
    open?: boolean;
    persist?: boolean;
    promise?: Promise<unknown>;
    title?: string;
    variant?: 'primary' | 'secondary' | 'tertiary' | 'minimal' | 'delete' | 'default';
    onOpen?: (dialogInstance: unknown) => void;
    onClose?: (dialogInstance: unknown) => void;
};
