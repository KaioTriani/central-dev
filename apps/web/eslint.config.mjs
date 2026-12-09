import base from '@central/config/eslint';
export default [...base, { ignores: ['next-env.d.ts', 'public/sw.js'] }];
