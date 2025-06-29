/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-require-imports, @typescript-eslint/no-unused-vars */
import { jest } from '@jest/globals';

// Mock obsidian classes used in SummarizationFailedModal
jest.mock('obsidian', () => {
	const actual = jest.requireActual('./__mocks__/obsidian.ts');
	const buttonInstances: any[] = [];

	(global as any).__buttonInstances = buttonInstances;

	class TrackingButtonComponent {
		text = '';
		callback: () => void = () => {};
		constructor() {
			buttonInstances.push(this);
		}
		setButtonText(t: string) {
			this.text = t;
			return this;
		}
		setCta() {
			return this;
		}
		onClick(cb: () => void) {
			this.callback = cb;
			return this;
		}
		click() {
			this.callback();
		}
	}

	return { __esModule: true, ...actual, ButtonComponent: TrackingButtonComponent };
});
jest.mock('p-limit', () => () => (fn: (...args: unknown[]) => unknown) => fn);

const { SummarizationFailedModal } = require('../main');

describe('SummarizationFailedModal', () => {
	it('triggers callbacks when buttons are clicked', () => {
		const retry = jest.fn();
		const editKey = jest.fn();
		const cancel = jest.fn();

		const modal = new SummarizationFailedModal({} as any, 'err', retry, editKey, cancel);

		// open modal to build UI and register callbacks
		modal.open();

		const buttons = (global as any).__buttonInstances as any[];
		const [retryButton, editButton, cancelButton] = buttons;

		retryButton.click();
		expect(retry).toBeCalled();

		editButton.click();
		expect(editKey).toBeCalled();

		cancelButton.click();
		expect(cancel).toBeCalled();
	});
});
