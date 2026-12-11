#!/usr/bin/env node
// Guardia previa al build de la demo en Vercel. Falla (y no se publica nada) si el entorno
// no es el de la demo: variables de Supabase o de bases de datos presentes, o una rama
// distinta de demo-validation. No imprime valores, solo nombres.
const env = process.env;
const problems = [];
const sensitive = Object.keys(env).filter(k => /SUPABASE|SERVICE_ROLE|DATABASE_URL|POSTGRES|PGPASSWORD/i.test(k));
if (sensitive.length) problems.push(`variables no permitidas en la demo: ${sensitive.join(', ')}`);
if (env.VERCEL && env.VERCEL_GIT_COMMIT_REF !== 'demo-validation') {
  problems.push(`rama ${env.VERCEL_GIT_COMMIT_REF || '(desconocida)'}: solo se publica demo-validation`);
}
if (problems.length) {
  problems.forEach(p => console.error(`GUARDIA DEMO: ${p}`));
  process.exit(1);
}
console.log('Guardia demo: OK (sin variables de Supabase, rama demo-validation)');
