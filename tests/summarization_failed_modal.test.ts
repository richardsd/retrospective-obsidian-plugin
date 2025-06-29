/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-require-imports, @typescript-eslint/no-unused-vars */
import { jest } from '@jest/globals';

// Mock obsidian classes used in SummarizationFailedModal
jest.mock(
	'obsidian',
	() => {
		const buttonInstances: any[] = [];

		// expose for tests
		(global as any).__buttonInstances = buttonInstances;

		class Modal {
			app: any;
			contentEl: any;
			titleEl: any;
			constructor(app: any) {
				this.app = app;
				this.contentEl = {
					empty: jest.fn(),
					createEl: jest.fn().mockReturnValue({}),
					createDiv: jest.fn().mockReturnValue({}),
				};
				this.titleEl = {};
			}
			open() {
				this.onOpen();
			}
			close() {
				this.onClose();
			}
			onOpen() {}
			onClose() {}
			setTitle(_t: string) {
				return this;
			}
			setContent(_c: string | DocumentFragment) {
				return this;
			}
		}

		class ButtonComponent {
			text: string = '';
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

		return { Modal, ButtonComponent, App: class {} };
	},
	{ virtual: true }
);

const { SummarizationFailedModal } = require('../src/modals/SummarizationFailedModal');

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
