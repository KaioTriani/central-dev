// Falha se alguma dependência (inclusive transitiva) tiver licença copyleft forte ou não comercial.
// ADR 0008: SaaS fechado não pode depender de AGPL/GPL/SSPL nem de licenças "non-commercial".
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const FORBIDDEN = [
  /AGPL/i,
  /(^|[^L])GPL/i,
  /SSPL/i,
  /BUSL/i,
  /Commons-Clause/i,
  /NC\b/,
  /non-?commercial/i,
];
// Exceções revisadas: nome do pacote -> motivo. Revisar a cada atualização.
const REVIEWED = {};

// LICENSES_JSON permite testar o verificador com uma lista falsa.
const json = process.env.LICENSES_JSON
  ? readFileSync(process.env.LICENSES_JSON, 'utf8')
  : execSync('pnpm licenses list --json', { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const byLicense = JSON.parse(json);

const report = [];
const violations = [];
for (const [license, pkgs] of Object.entries(byLicense)) {
  for (const pkg of pkgs) {
    const line = `${pkg.name}@${pkg.versions.join(',')}  ${license}`;
    report.push(line);
    const forbidden = FORBIDDEN.some((re) => re.test(license)) && !/LGPL/i.test(license);
    if ((forbidden || license === 'Unknown') && !(pkg.name in REVIEWED)) violations.push(line);
  }
}

writeFileSync('licenses-report.txt', report.sort().join('\n') + '\n');
console.warn(`${report.length} pacotes verificados (licenses-report.txt).`);
if (violations.length) {
  console.error('Licenças não permitidas ou desconhecidas:\n  ' + violations.join('\n  '));
  process.exit(1);
}
