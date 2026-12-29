/**
 * @typedef {import('./truncateText.types.js').TruncateTextConfigType } TruncateTextConfigType
 * @typedef {import('../buttons/button/button.js').default} ArpaButton
 * @typedef {import('../buttons/iconButton/iconButton.js').default} IconButton
 * @typedef {import('../core/arpaZone/arpaZone.js').default} ArpaZone
 */
import ArpaElement from '../core/arpaElement/arpaElement.js';
import { $attr, classNames, defineCustomElement } from '@arpadroid/tools';

const html = String.raw;
class TruncateText extends ArpaElement {
    /** @type {Node[]} */
    _childNodes = this._childNodes || [];
    /** @type {import('../core/arpaElement/arpaElement.types.js').ArpaElementContentNodeType | null} */
    contentNode = this.contentNode;
    /** @type {IconButton | undefined} */
    miniButton;

    /**
     * Returns the default component config.
     * @returns {TruncateTextConfigType}
     */
    getDefaultConfig() {
        if (this.hasAttribute('max-lines')) {
            this.setAttribute('is-clamped', '');
        }
        this.i18nKey = 'ui.truncateText';
        /** @type {TruncateTextConfigType} */
        const config = {
            className: 'truncateText',
            maxLength: 50,
            ellipsis: '...',
            icon: 'visibility',
            iconHide: 'visibility_off',
            lblShow: this.i18nText('lblReadMore'),
            lblHide: this.i18nText('lblReadLess'),
            buttonClasses: [],
            hasButton: true,
            isTruncated: true,
            reuseExistingNodes: false,
            inlineLayout: false
        };
        return super.getDefaultConfig(config);
    }

    ////////////////////////////
    // #region Rendering
    ////////////////////////////

    getTemplateVars() {
        return {
            ...super.getTemplateVars(),
            button: this.renderButton()
        };
    }

    canRenderButton() {
        return !this.hasProp('maxLines') && this.getProp('hasButton') && this.canTruncate();
    }

    renderButton() {
        return html`<arpa-node
            ${$attr({ readOnly: Boolean(this.closest('button')) })}
            name="button"
            tag="arpa-button"
            on-click="{toggleTruncate}"
            can-render="canRenderButton()"
            rhs-icon="{icon}"
            variant="minimal"
            button-class="${classNames(this.getProp('buttonClasses'))}"
        >
            ${this.getProp('lblShow')}
        </arpa-node>`;
    }

    renderMiniButton() {
        return html`
            <arpa-node
                name="miniButton"
                tag="icon-button"
                on-click="{toggleTruncate}"
                tooltip="${this.i18nText('lblReadMore')}"
                icon="{icon}"
                variant="mini"
            >
            </arpa-node>
        `;
    }

    $renderBlueprint() {
        return html`
            <arpa-node tag="span" name="ellipsis" can-render="ellipsis"></arpa-node>

            <arpa-node
                name="button"
                tag="arpa-button"
                ${$attr({ readOnly: Boolean(this.closest('button')) })}
                on-click="{toggleTruncate}"
                can-render="canRenderButton()"
                rhs-icon="{icon}"
                variant="minimal"
                button-class="${classNames(this.getProp('buttonClasses'))}"
            >
                ${this.getProp('lblShow')}
            </arpa-node>

            <arpa-node
                name="miniButton"
                tag="icon-button"
                on-click="{toggleTruncate}"
                tooltip="${this.i18nText('lblReadMore')}"
                icon="{icon}"
                variant="mini"
                can-render="getMaxLines()"
            ></arpa-node>
        `;
    }

    $renderTemplate() {
        const isInline = this.hasProp('inlineLayout');
        return html`
            <arpa-node tag="span" name="wrapper">
                <arpa-node tag="span" name="content" is-content>{miniButton}</arpa-node>
                {ellipsis} ${isInline ? '{button}' : ''}
            </arpa-node>
            ${!isInline ? '{button}' : ''}
        `;
    }

    // #endregion Rendering

    ////////////////////////////
    // #region Lifecycle
    ////////////////////////////

    static get observedAttributes() {
        return ['is-truncated'];
    }

    /**
     * Handles attribute changes for the component.
     * @param {string} name
     * @param {string} oldValue
     * @param {string} newValue
     */
    attributeChangedCallback(name, oldValue, newValue) {
        if (name === 'is-truncated') {
            newValue === null ? this.showFullContent() : this.truncateText();
        }
    }

    async $onContentSet() {
        await this.promise;

        const stagedNodes = [...(this._childNodes || [])];
        const liveNodes = [...(this.contentNode?.childNodes || [])];
        const childNodes = [...new Set([...stagedNodes, ...liveNodes])].filter(node => {
            if (!(node instanceof HTMLElement)) return true;
            return Boolean(!node.classList?.contains('iconButton'));
        });
        this._textContent = childNodes
            .map(node => node.textContent || '')
            .join('')
            .trim();
        this._childNodes = childNodes;
        if (this.canTruncate()) {
            this.reRender();
            return false;
        }
        this.nodes.button?.remove();
        this.ellipsisNode?.remove();
        this.removeAttribute('is-truncated');
    }

    async $initializeNodes() {
        await super.$initializeNodes();
        this.ellipsisNode = /** @type {HTMLElement} */ (this.nodes.ellipsis);
        this.ellipsisNode?.remove();
        await this.waitForArpaNodes(this.arpaNodes, { waitForDeferred: true });
        if (!this.canTruncate()) {
            const button = this.querySelector('.truncateText__button');
            button?.remove();
        }

        return true;
    }

    async $onComplete() {
        if (this.hasProp('isTruncated')) {
            this.setAttribute('is-truncated', '');
        } else {
            this.removeAttribute('is-truncated');
        }
        this.initializeClampBehavior();

        return true;
    }

    /**
     * Called when a zone is inserted into the element.
     * @param {ArpaZone} zone
     * @returns {Promise<boolean>}
     */
    async $onZoneInserted(zone) {
        // Zones can arrive mid-render, and contentNode is only set when the element had initial content.
        !this._hasRendered && (await this.promise);
        const contentNode = this.contentNode || (await this.getContentNodeAsync());
        if (contentNode instanceof HTMLElement) {
            this.contentNode = contentNode;
            contentNode.style.display = 'none';
            contentNode.append(...(zone.fragment?.childNodes || []));
        }
        this.$onContentSet();
        return false;
    }

    // #endregion LIFECYCLE

    //////////////////////////////
    // #region Truncation
    /////////////////////////////

    getMaxLength() {
        return parseFloat(this.getProp('maxLength'));
    }

    canTruncate() {
        const maxLength = this.getMaxLength();
        let content = (this._textContent || this.textContent || '').trim();
        if (!content) {
            content = this.contentNode?.textContent?.trim() || '';
        }
        return content.length > maxLength;
    }

    isTruncated() {
        return (
            this.truncatedNode?.isConnected ||
            this.classList.contains(this.getProp('className') + '--truncateLines')
        );
    }

    getMaxLines() {
        if (this.hasAttribute('truncate-content')) {
            return undefined;
        }
        const maxLines = this.getProp('maxLines');
        if (!maxLines) return undefined;
        return parseInt(maxLines, 10) || 1;
    }

    truncateText() {
        const maxLines = this.getMaxLines();
        if (maxLines) {
            this.classList.add(this.getProp('className') + '--truncateLines');
            this.style.setProperty('--max-lines', maxLines.toString());
            this.computeClampState();
        } else {
            const maxLength = this.getMaxLength();
            const text = this.contentNode?.textContent?.trim();
            if (!maxLength || !text?.length || text?.length <= maxLength) {
                this.removeAttribute('is-truncated');
                return;
            }
            if (!this.truncatedNode) {
                this.truncatedNode = this.contentNode?.cloneNode();
            }
            const content = text?.slice(0, maxLength);

            if (this.truncatedNode instanceof HTMLElement) {
                this.truncatedNode.textContent = content;
                this.contentNode?.replaceWith(this.truncatedNode);
                this.ellipsisNode && this.truncatedNode?.after(this.ellipsisNode);
            }
        }
        this.button = /** @type {ArpaButton} */ (this.nodes.button);
        this.button?.setLabel?.(this.getProp('lblShow'));
        this.button?.setProp?.('rhsIcon', this.getProp('icon'));
        this.miniButton = /** @type {IconButton | undefined} */ (this.nodes.miniButton);

        this.miniButton?.setTooltip(this.getProp('lblShow'));
        this.miniButton?.setIcon(this.getProp('icon'));
    }

    showFullContent() {
        const maxLines = this.getMaxLines();
        if (maxLines) {
            this.classList.remove(this.getProp('className') + '--truncateLines');
            this.style.setProperty('--max-lines', '10000000');
            this.computeClampState();
        } else {
            if (this.contentNode instanceof HTMLElement && this.truncatedNode instanceof HTMLElement) {
                this.truncatedNode?.replaceWith(this.contentNode);
            }
            this.ellipsisNode?.remove();
        }
        this.button?.setLabel(this.getProp('lblHide'));
        this.button?.setProp('rhsIcon', this.getProp('iconHide'));

        this.miniButton = /** @type {IconButton | undefined} */ (this.nodes.miniButton);
        this.miniButton?.setIcon(this.getProp('iconHide'));
        this.miniButton?.setTooltip(this.getProp('lblHide'));

        this.removeAttribute('is-truncated');
    }

    toggleTruncate() {
        this.isTruncated() ? this.removeAttribute('is-truncated') : this.setAttribute('is-truncated', '');
    }

    // #endregion Truncation

    ///////////////////
    // #region Clamp
    //////////////////

    async initializeClampBehavior() {
        this.miniButton = /** @type {IconButton} */ (this.nodes.miniButton) || this.miniButton;
        if (!this.miniButton) {
            return;
        }
        /** @type {ReturnType<typeof setTimeout> | undefined} */
        let resizeTimer;
        const observer = new ResizeObserver(() => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => this.computeClampState(), 200);
        });
        observer.observe(this);
        this.computeClampState();
    }

    async computeClampState() {
        await new Promise(resolve => setTimeout(resolve, 10));
        const node = /** @type {HTMLElement} */ (this.nodes.content);
        const clampedHeight = node.clientHeight;
        const inlinePadding = node.style.paddingRight;
        const inlineClamp = node.style.getPropertyValue('-webkit-line-clamp');
        const inlineStandardClamp = node.style.getPropertyValue('line-clamp');

        node.style.paddingRight = '0';
        node.style.setProperty('-webkit-line-clamp', 'unset');
        node.style.setProperty('line-clamp', 'unset');
        const isClamped = node.scrollHeight > clampedHeight;

        node.style.paddingRight = inlinePadding;
        node.style.setProperty('-webkit-line-clamp', inlineClamp);
        node.style.setProperty('line-clamp', inlineStandardClamp);

        if (isClamped) {
            this.setAttribute('is-clamped', '');
        } else {
            this.removeAttribute('is-clamped');
        }
    }

    // #endregion Clamp
}

defineCustomElement('truncate-text', TruncateText);

export default TruncateText;
