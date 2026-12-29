import { ArpaElementConfigType } from '../../core/arpaElement/arpaElement.types.js';
import Button from './button.js';

export type ButtonConfigType = ArpaElementConfigType & {
    buttonClass?: string;
    buttonZone?: string;
    buttonAttributes?: Record<string, string>;
    content?: string;
    disabled?: boolean;
    icon?: string;
    label?: string;
    rhsIcon?: string;
    tooltip?: string;
    onClick?: (event: Event, buttonInstance: Button) => void;
    tooltipPosition?: 'top' | 'bottom' | 'left' | 'right';
    type?: 'button' | 'submit' | 'reset';
    variant?:
        | 'default'
        | 'disabled'
        | 'primary'
        | 'primary-outlined'
        | 'secondary'
        | 'secondary-outlined'
        | 'tertiary'
        | 'tertiary-outlined'
        | 'delete'
        | 'delete-outlined'
        | 'submit'
        | 'submit-outlined'
        | 'highlight'
        | 'highlight-outlined'
        | 'minimal';
};
