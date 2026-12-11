#!/usr/bin/env node
// Paso "Ignored Build Step" de Vercel para la rama demo-validation (ver vercel.json).
// Vercel: salida 0 = NO construir; salida 1 = construir.
// Construye solo si la rama es demo-validation y el proyecto no tiene variables de Supabase,
// es decir, solo en el proyecto FieldLab Demo. En el proyecto de producción (que sí tiene
// variables de Supabase) esta rama se omite, así que no genera Previews normales.
const ref = process.env.VERCEL_GIT_COMMIT_REF || '';
const supabaseVars = Object.keys(process.env).filter(k => /SUPABASE/i.test(k));
if (ref !== 'demo-validation') {
  console.log(`Rama ${ref || '(desconocida)'}: este vercel.json solo publica demo-validation. Se omite.`);
  process.exit(0);
}
if (supabaseVars.length > 0) {
  console.log(`Proyecto con ${supabaseVars.length} variable(s) de Supabase: no es el proyecto demo. Se omite.`);
  process.exit(0);
}
console.log('demo-validation en un proyecto sin variables de Supabase: se construye la demo.');
process.exit(1);
