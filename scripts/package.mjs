import { execSync } from 'child_process';
import { readFileSync, existsSync, mkdirSync } from 'fs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));

// ensure dist directory exists
if (!existsSync('dist')) {
	mkdirSync('dist');
}

// build the plugin
execSync('npm run build', { stdio: 'inherit' });

const zipName = `dist/retrospective-plugin-${version}.zip`;
execSync(`zip -j ${zipName} manifest.json main.js styles.css`, { stdio: 'inherit' });

console.log(`Created ${zipName}`);
