import { cp } from 'node:fs/promises';
await cp('src/component/fonts', 'dist/component/fonts', { recursive: true });
