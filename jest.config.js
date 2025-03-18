// jest.config.js
/** @type {import('jest').Config} */
module.exports = {
	preset: 'ts-jest', // Tells Jest to use ts-jest for TS files
	testEnvironment: 'node', // Use Node test environment
	roots: ['<rootDir>/tests'], // Where your test files are located
	// or add other config as needed
};
