import { Plugin, Notice } from 'obsidian';
import { Logger } from '../utils/logger';

export class RibbonButton {
    private button: HTMLElement;

    constructor(
        private plugin: Plugin,
        private icon: string,
        private title: string,
        private onClick: () => void
    ) {
        this.createButton();
    }

    private createButton() {
        this.button = this.plugin.addRibbonIcon(this.icon, this.title, () => {
            this.onClick();
        });

        if (this.button) {
            this.button.setAttribute('role', 'button');
            this.button.setAttribute('tabindex', '0');
            this.button.setAttribute('aria-label', this.title);
            this.button.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    this.button?.click();
                }
            });
        } else {
            Logger.error('Failed to create ribbon button.');
            new Notice('Unable to create ribbon button.');
        }
    }

    /**
     * Toggles the button state to indicate progress.
     * @param isInProgress - Whether a request is in progress.
     */
    toggleButtonState(isInProgress: boolean) {
        if (!this.button) return;
        if (isInProgress) {
            this.button.classList.add("in-progress");
            this.button.setAttribute("aria-label", "Click to Cancel Current Request");
            this.addSpinner();
        } else {
            this.button.classList.remove("in-progress");
            this.button.setAttribute("aria-label", this.title);
            this.removeSpinner();
        }
    }

    private addSpinner() {
        const spinner = document.createElement("div");
        spinner.className = "spinner";
        this.button?.appendChild(spinner);
    }

    private removeSpinner() {
        const spinner = this.button?.querySelector(".spinner");
        if (spinner) this.button.removeChild(spinner);
    }
}
