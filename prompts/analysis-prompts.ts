import { RETROSPECTIVE_ANALYSIS_PROMPT } from './retrospective-summary.prompt';
import { CONCISE_RETROSPECTIVE_PROMPT } from './concise-retrospective.prompt';

export const ANALYSIS_PROMPTS: Record<string, string> = {
	default: RETROSPECTIVE_ANALYSIS_PROMPT,
	concise: CONCISE_RETROSPECTIVE_PROMPT,
};
