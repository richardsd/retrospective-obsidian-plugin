import { DETAILED_RETROSPECTIVE_PROMPT } from './detailed-retrospective.prompt';
import { CONCISE_RETROSPECTIVE_PROMPT } from './concise-retrospective.prompt';

export const DEFAULT_ANALYSIS_PROMPTS: Record<string, string> = {
	detailed: DETAILED_RETROSPECTIVE_PROMPT,
	concise: CONCISE_RETROSPECTIVE_PROMPT,
};

// Kept for backwards compatibility
export const ANALYSIS_PROMPTS = DEFAULT_ANALYSIS_PROMPTS;
