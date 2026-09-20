import 'server-only';
import { supabase } from '@/lib/supabase';
import { analyzeSnapshot } from './statistics/core';
import { readStatisticalSnapshot } from './statistics/read-snapshot';

export async function getStatisticalAnalysis() {
  if (!supabase) throw new Error('Supabase no está configurado');
  return analyzeSnapshot(await readStatisticalSnapshot(supabase));
}
