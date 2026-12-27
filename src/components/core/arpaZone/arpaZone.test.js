import ArpaZone from './arpaZone';

describe('ArpaZone', () => {
    test('waits for an unupgraded custom zone target to finish rendering', async () => {
        const template = document.createElement('template');
        template.innerHTML = '<test-zone-render-target></test-zone-render-target>';
        const fragment = document.createDocumentFragment();
        fragment.append(...template.content.childNodes);
        const target = fragment.firstElementChild;
        let finishRender = () => {};
        const promise = new Promise(resolve => {
            finishRender = () => resolve(true);
        });
        class ZoneRenderTarget extends HTMLElement {
            constructor() {
                super();
                this.promise = promise;
            }
        }
        customElements.define('test-zone-render-target', ZoneRenderTarget);
        const zone = /** @type {ArpaZone} */ (/** @type {unknown} */ ({
            getAttribute: () => 'test',
            selectZoneElement: () => target,
            getZoneTarget: () => null,
            apply: jest.fn()
        }));

        const ready = ArpaZone.prototype.onRenderReady.call(zone);
        expect(target).toBeInstanceOf(ZoneRenderTarget);
        expect(zone.apply).not.toHaveBeenCalled();
        finishRender();
        await ready;
        expect(zone.apply).toHaveBeenCalledWith(target);
    });
});
