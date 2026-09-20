import 'server-only';
import { supabase } from '@/lib/supabase';

/** Read the published snapshot in one database statement; never call GOAL API from the browser. */
export async function getAnalysisWindow() {
  if (!supabase) return null;
  const { data, error } = await supabase.from('analisis_actual').select(`
    actualizado_at,
    equipo:equipos!analisis_actual_equipo_id_fkey(id,nombre),
    rival:equipos!analisis_actual_rival_id_fkey(id,nombre),
    proximo:partidos!analisis_actual_proximo_partido_id_fkey(*),
    ventanas:analisis_partidos(rol,posicion,partido:partidos(*,estadisticas_partido(*),eventos_partido(*)))
  `).eq('id', true).maybeSingle();
  if (error || !data) return null;
  return { ...data, ventanas: [...data.ventanas].sort((a, b) => a.rol.localeCompare(b.rol) || a.posicion - b.posicion) };
}
