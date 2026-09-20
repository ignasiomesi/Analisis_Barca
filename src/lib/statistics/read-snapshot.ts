import type { SupabaseClient } from '@supabase/supabase-js';
import type { Snapshot } from './core';

export async function readStatisticalSnapshot(
  db: SupabaseClient
): Promise<Snapshot> {
  const { data, error } =
    await db
      .from('analisis_actual')
      .select(`
        actualizado_at,

        equipo:equipos!analisis_actual_equipo_id_fkey(
          id,
          nombre
        ),

        rival:equipos!analisis_actual_rival_id_fkey(
          id,
          nombre
        ),

        proximo:partidos!analisis_actual_proximo_partido_id_fkey(
          id,
          fecha,
          estado,
          equipo_local_id,
          equipo_visitante_id,
          goles_local,
          goles_visitante,

          equipo_local:equipos!partidos_equipo_local_id_fkey(
            id,
            nombre
          ),

          equipo_visitante:equipos!partidos_equipo_visitante_id_fkey(
            id,
            nombre
          ),

          competicion:competiciones(
            id,
            nombre
          )
        ),

        ventanas:analisis_partidos(
          rol,
          posicion,

          partido:partidos(
            id,
            fecha,
            estado,
            equipo_local_id,
            equipo_visitante_id,
            goles_local,
            goles_visitante,

            equipo_local:equipos!partidos_equipo_local_id_fkey(
              id,
              nombre
            ),

            equipo_visitante:equipos!partidos_equipo_visitante_id_fkey(
              id,
              nombre
            ),

            competicion:competiciones(
              id,
              nombre
            ),

            estadisticas_partido(*)
          )
        )
      `)
      .eq('id', true)
      .maybeSingle();

  if (error) {
    throw new Error(
      `Lectura estadística: ${error.message}`
    );
  }

  if (!data) {
    throw new Error(
      'No hay ventana de análisis publicada'
    );
  }

  return data as unknown as Snapshot;
}