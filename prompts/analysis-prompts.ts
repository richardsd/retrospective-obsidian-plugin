import { DETAILED_RETROSPECTIVE_PROMPT } from './detailed-retrospective.prompt';
import { CONCISE_RETROSPECTIVE_PROMPT } from './concise-retrospective.prompt';

export const ANALYSIS_PROMPTS: Record<string, string> = {
        default: DETAILED_RETROSPECTIVE_PROMPT,
        concise: CONCISE_RETROSPECTIVE_PROMPT,
};
