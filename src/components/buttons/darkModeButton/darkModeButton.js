/**
 * @typedef {import('./darkModeButton.types.js').DarkModeButtonConfigType} DarkModeButtonConfigType
 */
import { defineCustomElement, mergeObjects } from '@arpadroid/tools';
import IconButton from '../iconButton/iconButton.js';
class DarkModeButton extends IconButton {
    /** @type {DarkModeButtonConfigType} */
    _config = this._config;

    /**
     * Returns the default configuration.
     * @returns {DarkModeButtonConfigType}
     */
    getDefaultConfig() {
        this.i18nKey = 'ui.darkModeButton';
        /** @type {DarkModeButtonConfigType} */
        const config = {
            icon: 'dark_mode',
            iconLight: 'light_mode',
            tooltip: '{lblDarkMode}',
            nodesConfig: {
                content: { canRender: false }
            }
        };
        return mergeObjects(super.getDefaultConfig(), config);
    }

    /**
     * Toggles Dark Mode styles and updates the icon and label when the button is clicked.
     * @param {Event} event
     */
    onClick(event) {
        this.originalIcon = this.originalIcon || this.getProp('icon');
        super.onClick(event);
        const styleNode = document.getElementById('dark-styles');
        if (!(styleNode instanceof HTMLLinkElement)) {
            console.error('Dark mode styles not found.');
            return;
        }
        if (styleNode.disabled) {
            styleNode.removeAttribute('disabled');
            this.setIcon(this.getProp('iconLight'));
            this.setTooltip(this.getProp('lblLightMode'));
        } else {
            styleNode.disabled = true;
            this.setIcon(this.originalIcon);
            this.setTooltip(this.getProp('lblDarkMode').toString());
        }
    }
}

defineCustomElement('dark-mode-button', DarkModeButton);

export default DarkModeButton;
