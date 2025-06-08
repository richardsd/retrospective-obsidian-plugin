declare module 'simplemde' {
    export default class SimpleMDE {
        constructor(options?: unknown);
        value(): string;
        toTextArea(): void;
    }
}
