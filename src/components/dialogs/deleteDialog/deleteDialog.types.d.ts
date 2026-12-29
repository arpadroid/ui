
import { ConfirmDialogConfigType } from "../confirmDialog/confirmDialog.types.js";

export type DeleteDialogConfigType = ConfirmDialogConfigType & {
    onDelete?: () => void;
};
