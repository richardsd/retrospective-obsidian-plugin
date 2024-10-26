import { App, Modal, ButtonComponent } from 'obsidian';
import { SummaryAction } from '../utils/types';

export class RetrospectiveFileExistsModal extends Modal {
    onChoose: (action: SummaryAction) => void;

    constructor(app: App, onChoose: (action: SummaryAction) => void) {
        super(app);
        this.onChoose = onChoose;
    }

    display() {
        const { contentEl } = this;
        contentEl.empty();

        contentEl.createEl('h2', { text: 'Retrospective Insights File Exists' });
        contentEl.createEl('p', { text: 'The Retrospective Insights file already exists. Choose an action:' });

        const buttonContainer = contentEl.createDiv({ cls: 'button-container' });

        new ButtonComponent(buttonContainer)
            .setButtonText('Append')
            .setClass('mod-append')
            .onClick(() => {
                this.onChoose('append');
                this.close();
            });

        new ButtonComponent(buttonContainer)
            .setButtonText('Overwrite')
            .setClass('mod-overwrite')
            .onClick(() => {
                this.onChoose('overwrite');
                this.close();
            });

        new ButtonComponent(buttonContainer)
            .setButtonText('Cancel')
            .setClass('mod-cancel')
            .onClick(() => {
                this.onChoose('cancel');
                this.close();
            });
    }

    onOpen() {
        this.display();
    }

    onClose() {
        const { contentEl } = this;
        contentEl.empty();
    }
}
