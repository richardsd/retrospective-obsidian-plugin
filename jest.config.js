// jest.config.js
/* eslint-env node */
/* global module */
/** @type {import('jest').Config} */
module.exports = {
	preset: 'ts-jest', // Tells Jest to use ts-jest for TS files
	testEnvironment: 'jsdom', // Use jsdom for DOM APIs
	roots: ['<rootDir>/tests'], // Where your test files are located
	moduleNameMapper: {
		'^prompts/(.*)$': '<rootDir>/src/prompts/$1',
	},
};
