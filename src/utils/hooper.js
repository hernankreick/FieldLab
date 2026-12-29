// Índice Hooper (4–28, más alto = peor).
// El sueño se guarda como 7 = excelente, por eso se invierte.
// No usar la columna wellness.composite: suma el sueño sin invertir.
export function hooperIndex({ sleep, stress, fatigue, muscle_pain }) {
  return (8 - sleep) + stress + fatigue + muscle_pain;
}
