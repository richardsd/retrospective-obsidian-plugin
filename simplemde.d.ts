declare module 'simplemde' {
	export default class SimpleMDE {
		constructor(options?: unknown);
		/**
		 * Get or set the editor value.
		 * @param val new value when provided
		 */
		value(val?: string): string;
		codemirror: {
			refresh?: () => void;
			focus?: () => void;
		};
		toTextArea(): void;
	}
}
