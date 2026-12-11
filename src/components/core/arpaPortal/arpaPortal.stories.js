/**
 * @typedef {import('./arpaPortal.types').ArpaPortalConfigType} ArpaPortalConfigType
 * @typedef {import('@storybook/web-components-vite').Meta<ArpaPortalConfigType>} Meta
 * @typedef {import('@storybook/web-components-vite').StoryObj<ArpaPortalConfigType>} Story
 */
import { expect, waitFor } from 'storybook/test';

const html = String.raw;

/** @type {Meta} */
const ArpaPortalStory = {
    title: 'UI/Core/ArpaPortal',
    component: 'arpa-portal',
    render: () => html`
        <style>
            .portal-demo {
                box-sizing: border-box;
                display: grid;
                width: min(42rem, calc(100vw - 2rem));
                aspect-ratio: 1;
                grid-template: repeat(3, minmax(0, 1fr)) / repeat(3, minmax(0, 1fr));
                gap: 0.5rem;
                margin: 1rem auto;
                color: #172126;
                font-family: Georgia, 'Times New Roman', serif;
            }

            .portal-demo__position {
                position: relative;
                display: grid;
                min-width: 0;
                min-height: 0;
                place-items: center;
                border: 1px dashed #8b9a9d;
                border-radius: 0.5rem;
                background: #f6f3eb;
            }

            .portal-demo__position > strong {
                position: absolute;
                top: 0.65rem;
                left: 0.75rem;
                color: #536267;
                font-family: ui-monospace, monospace;
                font-size: 0.75rem;
                font-weight: 600;
                letter-spacing: 0;
                text-transform: uppercase;
            }

            .portal-demo__position--top {
                grid-area: 1 / 2;
            }

            .portal-demo__position--right {
                grid-area: 2 / 3;
            }

            .portal-demo__position--bottom {
                grid-area: 3 / 2;
            }

            .portal-demo__position--left {
                grid-area: 2 / 1;
            }

            .portal-demo__position--center {
                grid-area: 2 / 2;
                border-style: solid;
                border-color: #172126;
                background: #e5eee9;
            }

            .portal-demo__position arpa-portal,
            .portal-demo__origin {
                position: absolute;
                inset: 2rem 0.5rem 0.5rem;
                display: flex;
                align-items: center;
                justify-content: center;
            }

            .portal-demo__payload {
                display: grid;
                width: 5rem;
                aspect-ratio: 1;
                place-items: center;
                border-radius: 0.35rem;
                background: #e45d3f;
                box-shadow: 0 0.45rem 1rem rgb(23 33 38 / 20%);
                color: #fffaf2;
                font:
                    700 0.9rem ui-monospace,
                    monospace;
                text-align: center;
                transition: transform 160ms ease;
            }
        </style>

        <main class="portal-demo" aria-label="Five responsive portal positions">
            <section class="portal-demo__position portal-demo__position--top" data-position="top">
                <strong>Top &middot; <=480</strong>
                <arpa-portal name="responsive-square" max-width="480" data-testid="top-portal"></arpa-portal>
            </section>

            <section class="portal-demo__position portal-demo__position--right" data-position="right">
                <strong>Right &middot; 481-720</strong>
                <arpa-portal
                    name="responsive-square"
                    min-width="481"
                    max-width="720"
                    data-testid="right-portal"
                ></arpa-portal>
            </section>

            <section class="portal-demo__position portal-demo__position--bottom" data-position="bottom">
                <strong>Bottom &middot; 721-960</strong>
                <arpa-portal
                    name="responsive-square"
                    min-width="721"
                    max-width="960"
                    data-testid="bottom-portal"
                ></arpa-portal>
            </section>

            <section class="portal-demo__position portal-demo__position--left" data-position="left">
                <strong>Left &middot; 961-1100</strong>
                <arpa-portal
                    name="responsive-square"
                    min-width="961"
                    max-width="1100"
                    data-testid="left-portal"
                ></arpa-portal>
            </section>

            <section
                data-testid="center-container"
                class="portal-demo__position portal-demo__position--center"
                data-position="center"
            >
                <strong>Center &middot; default</strong>
                <div class="portal-demo__origin" data-testid="center-origin">
                    <div class="portal-demo__payload" portal="responsive-square" data-testid="portal-payload">
                        Move<br />me
                    </div>
                </div>
            </section>
        </main>
    `
};

/** @type {Story} */
export const TestCenter = {
    globals: {
        viewport: { value: 'desktop' }
    },
    play: async ({ canvas }) => {
        const payload = canvas.getByTestId('portal-payload');
        expect(payload).toBeInTheDocument();

        await waitFor(() => {
            expect(canvas.getByTestId('center-container')).toContainElement(payload);
        });
    }
};

export default ArpaPortalStory;

/** @type {Story} */
export const TestTop = {
    globals: {
        viewport: { value: 'mobile' }
    },
    play: async ({ canvas, step }) => {
        const payload = canvas.getByTestId('portal-payload');
        await step('Verifies payload is at the top', async () => {
            await waitFor(() => {
                expect(canvas.getByTestId('top-portal')).toContainElement(payload);
            });
        });
    }
};

/** @type {Story} */
export const TestRight = {
    globals: {
        viewport: { value: 'mobileLarge' }
    },
    play: async ({ canvas, step }) => {
        const payload = canvas.getByTestId('portal-payload');
        await step('Verifies payload is at the right', async () => {
            await waitFor(() => {
                expect(canvas.getByTestId('right-portal')).toContainElement(payload);
            });
        });
    }
};

/** @type {Story} */
export const TestBottom = {
    globals: {
        viewport: { value: 'tablet' }
    },
    play: async ({ canvas, step }) => {
        const payload = canvas.getByTestId('portal-payload');
        await step('Verifies payload is at the bottom', async () => {
            await waitFor(() => {
                expect(payload).toHaveTextContent('Move');
                expect(payload).toBeInTheDocument();
                expect(canvas.getByTestId('bottom-portal')).toContainElement(payload);
            });
        });
    }
};

/** @type {Story} */
export const TestLeft = {
    globals: {
        viewport: { value: 'tabletMedium' }
    },
    play: async ({ canvas, step }) => {
        const payload = canvas.getByTestId('portal-payload');
        await step('Verifies payload is at the left', async () => {
            await waitFor(() => {
                expect(canvas.getByTestId('left-portal')).toContainElement(payload);
            });
        });
    }
};
