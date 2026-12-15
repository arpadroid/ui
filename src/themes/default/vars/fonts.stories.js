/**
 * @typedef {import('@storybook/web-components-vite').Meta} Meta
 * @typedef {import('@storybook/web-components-vite').StoryObj} StoryObj
 * @typedef {{family: string, style: string, stretch: string, weight: string, source: string}} FontVariant
 * @typedef {{family: string, variable: string, variants: FontVariant[]}} FontDefinition
 */

const html = String.raw;
// @ts-expect-error Vite provides import.meta.glob at build time.
const fontAssetModules = import.meta.glob('../fonts/*.{ttf,otf,woff,woff2}', {
    eager: true,
    import: 'default'
});

/**
 * @param {string} family
 * @returns {string}
 */
const normalizeFamily = family =>
    family
        .trim()
        .replace(/^['"]|['"]$/g, '')
        .toLowerCase();

/**
 * @param {unknown} value
 * @returns {string}
 */
const escapeHtml = value =>
    String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;');

/** @returns {CSSStyleSheet | undefined} */
const getThemeSheet = () =>
    [...document.styleSheets].find(sheet => sheet.href?.includes('/themes/default/default.bundled'));

/**
 * @param {CSSRuleList} rules
 * @returns {CSSFontFaceRule[]}
 */
const getFontFaceRules = rules => {
    /** @type {CSSFontFaceRule[]} */
    const fontFaces = [];
    for (const rule of rules) {
        if (rule instanceof CSSFontFaceRule) {
            fontFaces.push(rule);
        }
        if ('cssRules' in rule) {
            fontFaces.push(...getFontFaceRules(/** @type {CSSGroupingRule} */ (rule).cssRules));
        }
    }
    return fontFaces;
};

/**
 * @param {CSSStyleSheet} sheet
 * @returns {Map<string, string>}
 */
const getFamilyVariables = sheet => {
    const variables = new Map();
    for (const rule of sheet.cssRules) {
        if (!(rule instanceof CSSStyleRule) || !rule.selectorText.includes(':root')) {
            continue;
        }
        for (const property of rule.style) {
            if (!property.startsWith('--font-')) {
                continue;
            }
            const family = rule.style.getPropertyValue(property).split(',')[0].trim();
            if (family && !family.startsWith('var(') && !family.endsWith('rem')) {
                variables.set(normalizeFamily(family), property);
            }
        }
    }
    return variables;
};

/**
 * @param {string} descriptor
 * @param {number} step
 * @returns {string[]}
 */
const expandRange = (descriptor, step) => {
    const values = descriptor.split(' ');
    if (values.length === 1) {
        return values;
    }

    const unit = values[0].endsWith('%') ? '%' : '';
    const start = Number.parseFloat(values[0]);
    const end = Number.parseFloat(values[1]);
    const points = [];
    for (let value = start; value <= end; value += step) {
        points.push(`${value}${unit}`);
    }
    if (Number.parseFloat(points.at(-1) || '') !== end) {
        points.push(`${end}${unit}`);
    }
    return points;
};

/**
 * @param {FontVariant[]} variants
 * @param {'style' | 'weight' | 'stretch'} axis
 * @returns {string[]}
 */
const getAxisValues = (variants, axis) => {
    if (axis === 'weight') {
        return [...new Set(variants.flatMap(variant => expandRange(variant.weight, 100)))];
    }
    if (axis === 'stretch') {
        return [...new Set(variants.flatMap(variant => expandRange(variant.stretch, 25)))];
    }
    return [...new Set(variants.map(variant => variant.style))];
};

/** @returns {{fonts: FontDefinition[], orphaned: string[]}} */
const discoverFonts = () => {
    const sheet = getThemeSheet();
    if (!sheet) {
        return { fonts: [], orphaned: Object.keys(fontAssetModules) };
    }

    const variables = getFamilyVariables(sheet);
    /** @type {Map<string, FontDefinition>} */
    const fonts = new Map();
    const referencedAssets = new Set();

    for (const rule of getFontFaceRules(sheet.cssRules)) {
        const family = rule.style.fontFamily.trim().replace(/^['"]|['"]$/g, '');
        const normalizedFamily = normalizeFamily(family);
        const cssSource = rule.style.getPropertyValue('src');
        const quotedPath = cssSource.match(/url\(\s*["']fonts\/(.+?)["']\s*\)/)?.[1];
        const unquotedPath = cssSource.match(/url\(\s*fonts\/([^)]+)\)/)?.[1];
        const source = decodeURIComponent(quotedPath || unquotedPath || cssSource);
        referencedAssets.add(source);
        const definition = fonts.get(normalizedFamily) || {
            family,
            variable: variables.get(normalizedFamily) || '',
            variants: []
        };
        definition.variants.push({
            family,
            style: rule.style.fontStyle || 'normal',
            stretch: rule.style.fontStretch || 'normal',
            weight: rule.style.fontWeight || '400',
            source
        });
        fonts.set(normalizedFamily, definition);
    }

    const orphaned = Object.keys(fontAssetModules)
        .map(path => path.split('/').at(-1) || path)
        .filter(filename => !referencedAssets.has(filename))
        .sort();

    return {
        fonts: [...fonts.values()].sort((first, second) => first.family.localeCompare(second.family)),
        orphaned
    };
};

class FontSpecimenGrid extends HTMLElement {
    static get observedAttributes() {
        return ['sample', 'size'];
    }

    connectedCallback() {
        this.addEventListener('click', this.handleClick);
        this.addEventListener('input', this.handleInput);
        this.render();
    }

    disconnectedCallback() {
        this.removeEventListener('click', this.handleClick);
        this.removeEventListener('input', this.handleInput);
    }

    attributeChangedCallback() {
        if (this.isConnected) {
            this.render();
        }
    }

    /** @param {Event} event */
    handleInput(event) {
        const input = event.target;
        if (!(input instanceof HTMLInputElement) || !input.matches('.font-filter__input')) {
            return;
        }

        const query = input.value.trim().toLowerCase();
        this.querySelectorAll('.font-card').forEach(card => {
            if (card instanceof HTMLElement) {
                card.hidden = !card.dataset.fontName?.toLowerCase().includes(query);
            }
        });
    }

    /** @param {Event} event */
    async handleClick(event) {
        const target = event.target;
        if (!(target instanceof Element)) {
            return;
        }

        const axisButton = target.closest('.font-card__axis-button');
        if (axisButton instanceof HTMLButtonElement) {
            const card = axisButton.closest('.font-card');
            const axis = axisButton.dataset.axis;
            if (!(card instanceof HTMLElement) || !axis) {
                return;
            }

            card.querySelectorAll(`.font-card__axis-button[data-axis="${axis}"]`).forEach(button =>
                button.setAttribute('aria-pressed', String(button === axisButton))
            );
            card.querySelectorAll('.font-card__sample, .font-card__alphabet').forEach(specimen => {
                if (!(specimen instanceof HTMLElement)) {
                    return;
                }
                if (axis === 'style') {
                    specimen.style.fontStyle = axisButton.dataset.value || 'normal';
                } else if (axis === 'weight') {
                    specimen.style.fontWeight = axisButton.dataset.value || '400';
                } else if (axis === 'stretch') {
                    specimen.style.fontStretch = axisButton.dataset.value || 'normal';
                }
            });
            return;
        }

        const button = target.closest('.font-card__copy');
        if (!(button instanceof HTMLButtonElement) || !button.dataset.variable) {
            return;
        }

        const card = button.closest('.font-card');
        const specimen = card?.querySelector('.font-card__sample');
        if (!(specimen instanceof HTMLElement)) {
            return;
        }

        const styles = getComputedStyle(specimen);
        const declaration = [
            `font-family: var(${button.dataset.variable});`,
            styles.fontWeight === '400' ? '' : `font-weight: ${styles.fontWeight};`,
            styles.fontStyle === 'normal' ? '' : `font-style: ${styles.fontStyle};`,
            styles.fontStretch === '100%' ? '' : `font-stretch: ${styles.fontStretch};`
        ]
            .filter(Boolean)
            .join('\n');

        try {
            await navigator.clipboard.writeText(declaration);
            button.classList.add('is-copied');
            button.setAttribute('aria-label', 'Font declaration copied');
            button.title = 'Copied';
            window.setTimeout(() => {
                button.classList.remove('is-copied');
                button.setAttribute('aria-label', `Copy font declaration for ${button.dataset.variable}`);
                button.title = `Copy font declaration for ${button.dataset.variable}`;
            }, 1400);
        } catch {
            button.setAttribute('aria-label', 'Unable to copy font declaration');
            button.title = 'Unable to copy';
        }
    }

    async render() {
        const sample = escapeHtml(this.getAttribute('sample') || 'Sphinx of black quartz, judge my vow.');
        const size = this.getAttribute('size') || '48';
        const { fonts, orphaned } = discoverFonts();
        const orphanNotice = orphaned.length
            ? html`<p class="font-orphans">
                  <strong>Unreferenced files:</strong> ${orphaned.map(escapeHtml).join(', ')}
              </p>`
            : '';

        this.innerHTML = html`
            ${orphanNotice}
            <section class="font-group" aria-labelledby="detected-font-families">
                <header class="font-group__header">
                    <div>
                        <p class="font-group__eyebrow">Auto-detected</p>
                        <h2 id="detected-font-families">${fonts.length} families</h2>
                    </div>
                    <label class="font-filter">
                        <span>Filter families</span>
                        <input
                            class="font-filter__input"
                            type="search"
                            placeholder="Search by font name"
                            autocomplete="off"
                        />
                    </label>
                </header>
                <div class="font-grid">
                    ${fonts
                        .map(font => {
                            const firstVariant = font.variants[0];
                            const familyStyle = font.variable ? `var(${font.variable})` : `'${font.family}'`;
                            const sourceNames = [
                                ...new Set(font.variants.map(variant => variant.source))
                            ].join(', ');
                            const styles = getAxisValues(font.variants, 'style');
                            const weights = getAxisValues(font.variants, 'weight');
                            const stretches = getAxisValues(font.variants, 'stretch');
                            const axisGroups = [
                                { axis: 'style', values: styles },
                                { axis: 'weight', values: weights },
                                { axis: 'stretch', values: stretches.filter(value => value !== 'normal') }
                            ].filter(group => group.values.length > 1 || group.axis === 'style');
                            return html`
                                <article class="font-card" data-font-name="${escapeHtml(font.family)}">
                                    <header class="font-card__header">
                                        <h3>${escapeHtml(font.family)}</h3>
                                        <div class="font-card__variable">
                                            <code>${escapeHtml(font.variable || familyStyle)}</code>
                                            ${font.variable
                                                ? html`<button
                                                      class="font-card__copy"
                                                      type="button"
                                                      data-variable="${escapeHtml(font.variable)}"
                                                      aria-label="Copy font declaration for ${escapeHtml(font.variable)}"
                                                      title="Copy font declaration for ${escapeHtml(font.variable)}"
                                                  >
                                                      <span
                                                          class="material-symbols-outlined"
                                                          aria-hidden="true"
                                                          >content_copy</span
                                                      >
                                                  </button>`
                                                : ''}
                                        </div>
                                    </header>
                                    <div class="font-card__meta">
                                        <span class="font-card__status" aria-live="polite">Checking</span>
                                    </div>
                                    <p
                                        class="font-card__sample"
                                        style="font-family: ${familyStyle}; font-size: ${size}px; font-weight: ${firstVariant.weight.split(
                                            ' '
                                        )[0]}; font-style: ${firstVariant.style}; font-stretch: ${firstVariant.stretch};"
                                    >
                                        ${sample}
                                    </p>
                                    <p
                                        class="font-card__alphabet"
                                        style="font-family: ${familyStyle}; font-weight: ${firstVariant.weight.split(
                                            ' '
                                        )[0]}; font-style: ${firstVariant.style}; font-stretch: ${firstVariant.stretch};"
                                    >
                                        Aa Bb Cc Dd Ee &nbsp; 0123456789
                                    </p>
                                    <div class="font-card__variants" aria-label="Font axes">
                                        ${axisGroups
                                            .map(
                                                group =>
                                                    html`<div class="font-card__axis">
                                                        <span class="font-card__axis-label"
                                                            >${group.axis}</span
                                                        >
                                                        <div class="font-card__axis-buttons">
                                                            ${group.values
                                                                .map(
                                                                    (value, index) =>
                                                                        html`<button
                                                                            class="font-card__axis-button"
                                                                            type="button"
                                                                            data-axis="${group.axis}"
                                                                            data-value="${escapeHtml(value)}"
                                                                            aria-pressed="${index === 0}"
                                                                            title="Apply ${group.axis} ${escapeHtml(
                                                                                value
                                                                            )}"
                                                                        >
                                                                            ${escapeHtml(value)}
                                                                        </button>`
                                                                )
                                                                .join('')}
                                                        </div>
                                                    </div>`
                                            )
                                            .join('')}
                                    </div>
                                    <p class="font-card__sources" title="${escapeHtml(sourceNames)}">
                                        ${font.variants.length} face${font.variants.length === 1 ? '' : 's'} /
                                        ${escapeHtml(sourceNames)}
                                    </p>
                                </article>
                            `;
                        })
                        .join('')}
                </div>
            </section>
        `;

        const cards = [...this.querySelectorAll('.font-card')];
        await Promise.all(
            cards.map(async (card, index) => {
                const font = fonts[index];
                const status = card.querySelector('.font-card__status');
                if (!font || !(status instanceof HTMLElement)) {
                    return;
                }
                const results = await Promise.allSettled(
                    font.variants.map(variant =>
                        document.fonts.load(
                            `${variant.style} ${variant.weight.split(' ')[0]} ${size}px "${font.family}"`,
                            sample
                        )
                    )
                );
                const loadedCount = results.filter(result => result.status === 'fulfilled').length;
                if (loadedCount === results.length) {
                    card.setAttribute('data-font-status', 'loaded');
                    status.textContent = 'Loaded';
                    status.title = `Loaded ${loadedCount} of ${results.length} font faces.`;
                } else {
                    card.setAttribute('data-font-status', 'failed');
                    status.textContent = 'File failed';
                    status.title = `Loaded ${loadedCount} of ${results.length} font faces; one or more files could not be decoded.`;
                }
            })
        );
    }
}

if (!customElements.get('font-specimen-grid')) {
    customElements.define('font-specimen-grid', FontSpecimenGrid);
}

/** @type {Meta} */
const FontsStory = {
    title: 'UI/Design/Fonts',
    tags: [],
    parameters: {
        layout: 'fullscreen'
    },
    argTypes: {
        sample: {
            control: 'text',
            description: 'Text rendered by every type specimen.'
        },
        size: {
            control: { type: 'range', min: 28, max: 72, step: 1 },
            description: 'Specimen display size.'
        }
    },
    args: {
        sample: 'Sphinx of black quartz, judge my vow.',
        size: 48
    },
    render: ({ sample, size }) => html`
        <style>
            :root {
                color-scheme: light;
            }

            .font-showcase {
                box-sizing: border-box;
                min-height: 100vh;
                padding: 4rem clamp(1rem, 4vw, 4rem) 6rem;
                background:
                    linear-gradient(rgb(255 255 255 / 82%), rgb(255 255 255 / 82%)),
                    repeating-linear-gradient(90deg, #172126 0 1px, transparent 1px 4rem);
                color: #172126;
            }

            .font-showcase__masthead {
                display: grid;
                max-width: 90rem;
                grid-template-columns: minmax(0, 1fr) minmax(16rem, 30rem);
                gap: 2rem;
                align-items: end;
                margin: 0 auto 5rem;
                padding-bottom: 2rem;
                border-bottom: 1px solid #172126;
            }

            .font-showcase__masthead h1 {
                max-width: 12ch;
                margin: 0;
                font-family: var(--font-avant-garde-gothic);
                font-size: 4.75rem;
                font-weight: 700;
                line-height: 0.92;
            }

            .font-showcase__masthead p {
                max-width: 34rem;
                margin: 0;
                color: #526064;
                font-family: var(--font-archivo-narrow);
                font-size: 1.15rem;
                line-height: 1.5;
            }

            .font-showcase__kicker {
                display: block;
                margin-bottom: 1rem;
                color: #c34e31;
                font-family: var(--font-jost);
                font-size: 0.72rem;
                font-weight: 700;
                text-transform: uppercase;
            }

            .font-group {
                max-width: 90rem;
                margin: 0 auto 5rem;
                scroll-margin-top: 2rem;
            }

            .font-group__header {
                display: grid;
                grid-template-columns: minmax(15rem, 0.75fr) minmax(18rem, 1fr);
                gap: 2rem;
                align-items: end;
                margin-bottom: 1.25rem;
                padding: 0 0 1rem;
                border-bottom: 3px solid #172126;
            }

            .font-group__header h2 {
                margin: 0;
                font-family: var(--font-avant-garde-lt);
                font-size: 2rem;
                line-height: 1;
            }

            .font-filter {
                display: grid;
                gap: 0.35rem;
                width: 100%;
                max-width: 28rem;
                justify-self: end;
                color: #526064;
                font-family: var(--font-open-sans);
                font-size: 0.7rem;
                font-weight: 700;
            }

            .font-filter__input {
                box-sizing: border-box;
                width: 100%;
                min-height: 2.5rem;
                padding: 0.55rem 0.7rem;
                border: 1px solid #aeb8b4;
                border-radius: 0.25rem;
                background: #fff;
                color: #172126;
                font: 400 0.9rem var(--font-open-sans);
            }

            .font-filter__input:focus-visible {
                outline: 2px solid #172126;
                outline-offset: 2px;
                border-color: #172126;
            }

            .font-group__eyebrow {
                margin: 0 0 0.45rem;
                color: #c34e31;
                font-family: var(--font-jost);
                font-size: 0.68rem;
                font-weight: 700;
                text-transform: uppercase;
            }

            .font-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                border-left: 1px solid #b9c0bc;
            }

            .font-card {
                box-sizing: border-box;
                min-width: 0;
                padding: 1.5rem;
                overflow: hidden;
                border-right: 1px solid #b9c0bc;
                border-bottom: 1px solid #b9c0bc;
                background: rgb(250 249 245 / 92%);
            }

            .font-card:nth-child(4n + 2),
            .font-card:nth-child(4n + 3) {
                background: rgb(232 238 232 / 92%);
            }

            .font-card__header {
                display: flex;
                gap: 1rem;
                align-items: baseline;
                justify-content: space-between;
            }

            .font-card__header h3 {
                margin: 0;
                font-family: var(--font-jost);
                font-size: 0.9rem;
                font-weight: 700;
                line-height: 1.25;
            }

            .font-card__variable {
                display: flex;
                min-width: 0;
                gap: 0.35rem;
                align-items: center;
                justify-content: flex-end;
            }

            .font-card__header code {
                color: #657277;
                font-family: var(--font-jetbrains-mono, ui-monospace, monospace);
                font-size: 0.82rem;
                text-align: right;
                overflow-wrap: anywhere;
            }

            .font-card__copy {
                display: inline-grid;
                width: 1.65rem;
                height: 1.65rem;
                flex: 0 0 auto;
                padding: 0;
                place-items: center;
                border: 1px solid #aeb8b4;
                border-radius: 0.25rem;
                background: transparent;
                color: #526064;
                cursor: pointer;
            }

            .font-card__copy:hover,
            .font-card__copy:focus-visible {
                border-color: #172126;
                color: #172126;
            }

            .font-card__copy.is-copied {
                border-color: #315744;
                background: #315744;
                color: #fff;
            }

            .font-card__copy .material-symbols-outlined {
                font-size: 0.95rem;
            }

            .font-card__meta {
                display: flex;
                justify-content: flex-end;
                margin: 0.35rem 0 0.75rem;
            }

            .font-card__status {
                flex: 0 0 auto;
                padding: 0.2rem 0.4rem;
                border: 1px solid #aeb8b4;
                color: #526064;
                font-family: var(--font-open-sans);
                font-size: 0.6rem;
                font-weight: 700;
                text-transform: uppercase;
            }

            [data-font-status='loaded'] .font-card__status {
                border-color: #4c7561;
                color: #315744;
            }

            [data-font-status='failed'] {
                box-shadow: inset 4px 0 #c34e31;
            }

            [data-font-status='failed'] .font-card__status {
                border-color: #c34e31;
                background: #c34e31;
                color: #fff;
            }

            .font-card__variants {
                display: grid;
                gap: 0.35rem;
                margin-top: 1rem;
            }

            .font-card__axis {
                display: grid;
                grid-template-columns: 3rem minmax(0, 1fr);
                gap: 0.35rem;
                align-items: center;
            }

            .font-card__axis-label {
                color: #657277;
                font-family: var(--font-open-sans);
                font-size: 0.65rem;
                font-weight: 700;
                text-transform: uppercase;
            }

            .font-card__axis-buttons {
                display: flex;
                flex-wrap: wrap;
                gap: 0.2rem;
            }

            .font-card__axis-button {
                min-width: 1.5rem;
                min-height: 1.5rem;
                padding: 0.08rem 0.3rem;
                border: 1px solid #aeb8b4;
                border-radius: 0.2rem;
                background: transparent;
                color: #526064;
                font-size: 0.68rem;
                cursor: pointer;
            }

            .font-card__axis-button:hover {
                border-color: #172126;
                color: #172126;
            }

            .font-card__axis-button:focus-visible {
                outline: 2px solid #172126;
                outline-offset: 2px;
                border-color: #172126;
                color: #172126;
            }

            .font-card__axis-button[aria-pressed='true'] {
                border-color: #6e8d7f;
                background: #dce8e2;
                color: #274638;
            }

            .font-card__sample {
                min-height: 2.4em;
                margin: 0;
                overflow-wrap: anywhere;
                line-height: 1.05;
            }

            .font-card__alphabet {
                margin: 1.5rem 0 0;
                padding-top: 0.75rem;
                border-top: 1px solid #d2d7d3;
                color: #526064;
                font-size: 1rem;
                line-height: 1.5;
            }

            .font-card__sources,
            .font-orphans {
                margin: 1rem 0 0;
                color: #657277;
                font-family: var(--font-open-sans);
                font-size: 0.68rem;
                line-height: 1.5;
            }

            .font-card__sources {
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .font-orphans {
                max-width: 90rem;
                margin: 0 auto 2rem;
                padding: 0.75rem 1rem;
                border-left: 4px solid #c34e31;
                background: #fff2ed;
                color: #7b2f1d;
            }

            @media (max-width: 760px) {
                .font-showcase {
                    padding: 2rem 1rem 4rem;
                }

                .font-showcase__masthead,
                .font-group__header {
                    grid-template-columns: 1fr;
                }

                .font-showcase__masthead h1 {
                    font-size: 3.25rem;
                }

                .font-grid {
                    grid-template-columns: 1fr;
                }
            }
        </style>
        <main class="font-showcase">
            <header class="font-showcase__masthead">
                <div>
                    <span class="font-showcase__kicker">Arpadroid type library</span>
                    <h1>Letters with a point of view.</h1>
                </div>
                <p>
                    Every font shipped with the default UI theme, detected from the active stylesheet. Add a
                    CSS font face or font file and the specimen refreshes automatically.
                </p>
            </header>
            <font-specimen-grid
                sample="${escapeHtml(sample)}"
                size="${escapeHtml(size)}"
            ></font-specimen-grid>
        </main>
    `
};

/** @type {StoryObj} */
export const Default = {
    name: 'Showcase',
    parameters: {}
};

export default FontsStory;
