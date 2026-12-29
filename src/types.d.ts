export {
    ArpaElementConfigType,
    TemplateContentMode,
    TemplatesType,
    SetTemplateConfigType,
    ArpaElementTemplateType,
    ArpaElementContentType,
    ArpaElementAttributesType,
    ApplyTemplateConfigType,
    TemplateContainerConfigType,
    ArpaElementContentNodeType,
    ArpaElementNodeType
} from './components/core/arpaElement/arpaElement.types.js';

export * from './components/inputCombo/inputCombo.types.js';
export * from './components/pager/pager.types.js';
export * from './components/buttons/button/button.types.js';
export * from './components/buttons/iconButton/iconButton.types.js';
export * from './components/dialogs/dialog/dialog.types.js';
export * from './components/dropArea/dropArea.types.js';
export * from './components/image/image.types.js';
export * from './components/dialogs/dialog/dialog.types.js';
export * from './components/dialogs/confirmDialog/confirmDialog.types.js';
export * from './components/dialogs/deleteDialog/deleteDialog.types.js';
export * from './components/preloaders/circularSpinner/circularSpinner.types.js';
export * from './components/dropArea/dropArea.types.js';
export * from './components/truncateText/truncateText.types.js';
export * from './components/tooltip/tooltip.types.js';
declare global {
    interface Window {
        arpaSafeIDs: Record<string, boolean>;
    }
}
