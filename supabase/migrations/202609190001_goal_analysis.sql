-- Run once in Supabase SQL Editor as postgres.
-- All changes are transactional.

begin;

-- =========================================================
-- AMPLIAR ESTADÍSTICAS DE PARTIDO
-- =========================================================

alter table public.estadisticas_partido
  add column if not exists tiros_bloqueados_local integer;

alter table public.estadisticas_partido
  add column if not exists tiros_bloqueados_visitante integer;

alter table public.estadisticas_partido
  add column if not exists tiros_dentro_area_local integer;

alter table public.estadisticas_partido
  add column if not exists tiros_dentro_area_visitante integer;

alter table public.estadisticas_partido
  add column if not exists tiros_fuera_area_local integer;

alter table public.estadisticas_partido
  add column if not exists tiros_fuera_area_visitante integer;

alter table public.estadisticas_partido
  add column if not exists pases_local integer;

alter table public.estadisticas_partido
  add column if not exists pases_visitante integer;

alter table public.estadisticas_partido
  add column if not exists pases_correctos_local integer;

alter table public.estadisticas_partido
  add column if not exists pases_correctos_visitante integer;

alter table public.estadisticas_partido
  add column if not exists porcentaje_pases_local numeric;

alter table public.estadisticas_partido
  add column if not exists porcentaje_pases_visitante numeric;

alter table public.estadisticas_partido
  add column if not exists atajadas_local integer;

alter table public.estadisticas_partido
  add column if not exists atajadas_visitante integer;


-- =========================================================
-- CONTROL DE SINCRONIZACIÓN POR FUENTE
-- =========================================================

alter table public.partido_fuentes
  add column if not exists eventos_consultados_at timestamptz;

alter table public.partido_fuentes
  add column if not exists estadisticas_consultadas_at timestamptz;

alter table public.partido_fuentes
  add column if not exists firma_enriquecimiento text;


-- =========================================================
-- ÍNDICES / PROTECCIÓN CONTRA DUPLICADOS
-- =========================================================

-- Si ya existen duplicados, la transacción fallará y no se
-- modificará parcialmente la base de datos.

create unique index if not exists goal_fuente_external_uq
  on public.partido_fuentes(fuente_id, external_id);

create unique index if not exists goal_estadisticas_partido_uq
  on public.estadisticas_partido(partido_id);

create unique index if not exists goal_partido_identidad_uq
  on public.partidos(
    ((fecha at time zone 'UTC')::date),
    equipo_local_id,
    equipo_visitante_id,
    competicion_id
  );


-- =========================================================
-- CONTEXTO ACTUAL DEL MOTOR DE ANÁLISIS
-- =========================================================

create table if not exists public.analisis_actual (
  id boolean primary key default true check (id),

  equipo_id bigint not null
    references public.equipos,

  rival_id bigint not null
    references public.equipos,

  proximo_partido_id bigint not null
    references public.partidos,

  actualizado_at timestamptz not null default now()
);


create table if not exists public.analisis_partidos (
  contexto_id boolean not null default true
    references public.analisis_actual(id),

  rol text not null
    check (rol in ('barcelona', 'rival')),

  posicion integer not null
    check (posicion between 1 and 20),

  partido_id bigint not null
    references public.partidos,

  primary key (contexto_id, rol, posicion),

  unique (contexto_id, rol, partido_id)
);


-- =========================================================
-- SEGURIDAD
-- =========================================================

alter table public.analisis_actual enable row level security;
alter table public.analisis_partidos enable row level security;

revoke all
on public.analisis_actual, public.analisis_partidos
from anon, authenticated;

grant all
on public.analisis_actual, public.analisis_partidos
to service_role;


-- =========================================================
-- FUNCIÓN PARA RESOLVER / CREAR REFERENCIAS
-- =========================================================

create or replace function public.goal_reference(
  t text,
  n text,
  y integer default null
)
returns bigint
language plpgsql
set search_path = public
as $$
declare
  ids bigint[];
  result bigint;
begin

  if t not in (
    'equipos',
    'competiciones',
    'temporadas',
    'fuentes_datos'
  ) then
    raise exception 'Tabla no permitida';
  end if;

  execute format(
    'select array_agg(id) from public.%I where nombre = $1',
    t
  )
  into ids
  using n;

  if cardinality(ids) > 1 then
    raise exception 'Referencia ambigua: %', n;
  end if;

  if cardinality(ids) = 1 then
    return ids[1];
  end if;

  if t = 'temporadas' then

    insert into public.temporadas(
      nombre,
      anio_inicio,
      anio_fin
    )
    values(
      n,
      y,
      y + 1
    )
    returning id into result;

  else

    execute format(
      'insert into public.%I(nombre) values($1) returning id',
      t
    )
    into result
    using n;

  end if;

  return result;

end;
$$;


revoke all
on function public.goal_reference(text, text, integer)
from public, anon, authenticated;

grant execute
on function public.goal_reference(text, text, integer)
to service_role;


-- =========================================================
-- IMPORTADOR DE VENTANA GOAL API
-- 20 BARCELONA + 20 RIVAL + PRÓXIMO PARTIDO
-- =========================================================

create or replace function public.import_goal_window(
  payload jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare

  f jsonb;
  e jsonb;

  role_name text;
  external text;

  ids bigint[];
  matched bigint;

  h bigint;
  a bigint;
  c bigint;

  season_id bigint;
  source_id bigint;
  eid bigint;

  source_match bigint;
  mid bigint;

  next_id bigint;
  barca_id bigint;
  rival_id bigint;

  source_map jsonb := '{}';

  position_n integer;

  s public.estadisticas_partido;

  inserted integer := 0;
  reused integer := 0;

begin

  -- Evita dos importaciones simultáneas.
  perform pg_advisory_xact_lock(81622026);


  -- Deben existir exactamente 20 partidos por equipo.
  if jsonb_array_length(payload->'barcelona') <> 20
     or jsonb_array_length(payload->'rival') <> 20 then

    raise exception 'Se requieren 20 partidos por ventana';

  end if;


  -- =======================================================
  -- FUENTE GOAL API
  -- =======================================================

  source_id :=
    public.goal_reference(
      'fuentes_datos',
      'GOAL API'
    );

  update public.fuentes_datos
  set base_url = 'https://api.goal-api.com/v1'
  where id = source_id;


  -- =======================================================
  -- IMPORTAR / REUTILIZAR FIXTURES
  -- =======================================================

  for f in
    select value
    from jsonb_array_elements(payload->'fixtures')
  loop

    h := public.goal_reference(
      'equipos',
      f->>'home'
    );

    a := public.goal_reference(
      'equipos',
      f->>'away'
    );

    c := public.goal_reference(
      'competiciones',
      f->>'competition'
    );

    season_id := public.goal_reference(
      'temporadas',
      f->>'season',
      (f->>'year')::integer
    );


    -- Buscar el partido mediante el ID externo de GOAL API.
    select partido_id
    into source_match
    from public.partido_fuentes
    where fuente_id = source_id
      and external_id = f->>'external';


    -- Buscar también por identidad del partido para poder
    -- reutilizar partidos importados previamente desde otra API.
    select array_agg(id)
    into ids
    from public.partidos
    where
      (fecha at time zone 'UTC')::date =
      (
        (f->>'date')::timestamptz
        at time zone 'UTC'
      )::date

      and equipo_local_id = h
      and equipo_visitante_id = a
      and competicion_id = c;


    -- La fecha se compara por día para tolerar diferencias
    -- pequeñas entre proveedores en el horario del kickoff.

    if cardinality(ids) > 1 then
      raise exception
        'Partido ambiguo: %',
        f->>'external';
    end if;


    matched := ids[1];


    if source_match is not null
       and matched is not null
       and source_match <> matched then

      raise exception
        'Fuente e identidad apuntan a partidos distintos';

    end if;


    mid := coalesce(
      source_match,
      matched
    );


    -- Si no existe, se crea.
    if mid is null then

      insert into public.partidos(
        temporada_id,
        competicion_id,
        equipo_local_id,
        equipo_visitante_id,
        fecha
      )
      values(
        season_id,
        c,
        h,
        a,
        (f->>'date')::timestamptz
      )
      returning id into mid;

      inserted := inserted + 1;

    else

      reused := reused + 1;

    end if;


    -- Actualizar datos básicos del partido.
    update public.partidos
    set
      temporada_id = season_id,
      competicion_id = c,
      equipo_local_id = h,
      equipo_visitante_id = a,

      fecha =
        (f->>'date')::timestamptz,

      goles_local =
        (f->>'homeScore')::integer,

      goles_visitante =
        (f->>'awayScore')::integer,

      estado =
        f->>'status',

      jornada =
        coalesce(
          f->>'round',
          jornada
        ),

      fase =
        coalesce(
          f->>'phase',
          fase
        ),

      estadio =
        coalesce(
          f->>'stadium',
          estadio
        ),

      arbitro =
        coalesce(
          f->>'referee',
          arbitro
        ),

      updated_at = now()

    where id = mid;


    -- =====================================================
    -- RELACIÓN PARTIDO ↔ GOAL API
    -- =====================================================

    insert into public.partido_fuentes(
      partido_id,
      fuente_id,
      external_id,
      last_synced_at
    )
    values(
      mid,
      source_id,
      f->>'external',
      now()
    )

    on conflict(fuente_id, external_id)
    do update set
      last_synced_at =
        excluded.last_synced_at;


    -- =====================================================
    -- ESTADÍSTICAS
    -- =====================================================

    if f ? 'statistics' then

      s :=
        jsonb_populate_record(
          null::public.estadisticas_partido,
          f->'statistics'
        );


      insert into public.estadisticas_partido(

        partido_id,

        corners_local,
        corners_visitante,

        posesion_local,
        posesion_visitante,

        tiros_local,
        tiros_visitante,

        tiros_arco_local,
        tiros_arco_visitante,

        faltas_local,
        faltas_visitante,

        offsides_local,
        offsides_visitante,

        amarillas_local,
        amarillas_visitante,

        rojas_local,
        rojas_visitante,

        tiros_bloqueados_local,
        tiros_bloqueados_visitante,

        tiros_dentro_area_local,
        tiros_dentro_area_visitante,

        tiros_fuera_area_local,
        tiros_fuera_area_visitante,

        pases_local,
        pases_visitante,

        pases_correctos_local,
        pases_correctos_visitante,

        porcentaje_pases_local,
        porcentaje_pases_visitante,

        atajadas_local,
        atajadas_visitante

      )

      values(

        mid,

        s.corners_local,
        s.corners_visitante,

        s.posesion_local,
        s.posesion_visitante,

        s.tiros_local,
        s.tiros_visitante,

        s.tiros_arco_local,
        s.tiros_arco_visitante,

        s.faltas_local,
        s.faltas_visitante,

        s.offsides_local,
        s.offsides_visitante,

        s.amarillas_local,
        s.amarillas_visitante,

        s.rojas_local,
        s.rojas_visitante,

        s.tiros_bloqueados_local,
        s.tiros_bloqueados_visitante,

        s.tiros_dentro_area_local,
        s.tiros_dentro_area_visitante,

        s.tiros_fuera_area_local,
        s.tiros_fuera_area_visitante,

        s.pases_local,
        s.pases_visitante,

        s.pases_correctos_local,
        s.pases_correctos_visitante,

        s.porcentaje_pases_local,
        s.porcentaje_pases_visitante,

        s.atajadas_local,
        s.atajadas_visitante

      )

      on conflict(partido_id)
      do update set

        corners_local =
          coalesce(
            excluded.corners_local,
            estadisticas_partido.corners_local
          ),

        corners_visitante =
          coalesce(
            excluded.corners_visitante,
            estadisticas_partido.corners_visitante
          ),

        posesion_local =
          coalesce(
            excluded.posesion_local,
            estadisticas_partido.posesion_local
          ),

        posesion_visitante =
          coalesce(
            excluded.posesion_visitante,
            estadisticas_partido.posesion_visitante
          ),

        tiros_local =
          coalesce(
            excluded.tiros_local,
            estadisticas_partido.tiros_local
          ),

        tiros_visitante =
          coalesce(
            excluded.tiros_visitante,
            estadisticas_partido.tiros_visitante
          ),

        tiros_arco_local =
          coalesce(
            excluded.tiros_arco_local,
            estadisticas_partido.tiros_arco_local
          ),

        tiros_arco_visitante =
          coalesce(
            excluded.tiros_arco_visitante,
            estadisticas_partido.tiros_arco_visitante
          ),

        faltas_local =
          coalesce(
            excluded.faltas_local,
            estadisticas_partido.faltas_local
          ),

        faltas_visitante =
          coalesce(
            excluded.faltas_visitante,
            estadisticas_partido.faltas_visitante
          ),

        offsides_local =
          coalesce(
            excluded.offsides_local,
            estadisticas_partido.offsides_local
          ),

        offsides_visitante =
          coalesce(
            excluded.offsides_visitante,
            estadisticas_partido.offsides_visitante
          ),

        amarillas_local =
          coalesce(
            excluded.amarillas_local,
            estadisticas_partido.amarillas_local
          ),

        amarillas_visitante =
          coalesce(
            excluded.amarillas_visitante,
            estadisticas_partido.amarillas_visitante
          ),

        rojas_local =
          coalesce(
            excluded.rojas_local,
            estadisticas_partido.rojas_local
          ),

        rojas_visitante =
          coalesce(
            excluded.rojas_visitante,
            estadisticas_partido.rojas_visitante
          ),

        tiros_bloqueados_local =
          coalesce(
            excluded.tiros_bloqueados_local,
            estadisticas_partido.tiros_bloqueados_local
          ),

        tiros_bloqueados_visitante =
          coalesce(
            excluded.tiros_bloqueados_visitante,
            estadisticas_partido.tiros_bloqueados_visitante
          ),

        tiros_dentro_area_local =
          coalesce(
            excluded.tiros_dentro_area_local,
            estadisticas_partido.tiros_dentro_area_local
          ),

        tiros_dentro_area_visitante =
          coalesce(
            excluded.tiros_dentro_area_visitante,
            estadisticas_partido.tiros_dentro_area_visitante
          ),

        tiros_fuera_area_local =
          coalesce(
            excluded.tiros_fuera_area_local,
            estadisticas_partido.tiros_fuera_area_local
          ),

        tiros_fuera_area_visitante =
          coalesce(
            excluded.tiros_fuera_area_visitante,
            estadisticas_partido.tiros_fuera_area_visitante
          ),

        pases_local =
          coalesce(
            excluded.pases_local,
            estadisticas_partido.pases_local
          ),

        pases_visitante =
          coalesce(
            excluded.pases_visitante,
            estadisticas_partido.pases_visitante
          ),

        pases_correctos_local =
          coalesce(
            excluded.pases_correctos_local,
            estadisticas_partido.pases_correctos_local
          ),

        pases_correctos_visitante =
          coalesce(
            excluded.pases_correctos_visitante,
            estadisticas_partido.pases_correctos_visitante
          ),

        porcentaje_pases_local =
          coalesce(
            excluded.porcentaje_pases_local,
            estadisticas_partido.porcentaje_pases_local
          ),

        porcentaje_pases_visitante =
          coalesce(
            excluded.porcentaje_pases_visitante,
            estadisticas_partido.porcentaje_pases_visitante
          ),

        atajadas_local =
          coalesce(
            excluded.atajadas_local,
            estadisticas_partido.atajadas_local
          ),

        atajadas_visitante =
          coalesce(
            excluded.atajadas_visitante,
            estadisticas_partido.atajadas_visitante
          ),

        updated_at = now();


      update public.partido_fuentes
      set estadisticas_consultadas_at = now()
      where partido_id = mid
        and fuente_id = source_id;

    end if;


    -- =====================================================
    -- EVENTOS
    -- =====================================================

    if f ? 'events' then

      -- Reemplaza solamente el snapshot de GOAL API.
      -- Los eventos de otras fuentes permanecen intactos.

      delete from public.eventos_partido
      where partido_id = mid
        and fuente_id = source_id;


      for e in
        select value
        from jsonb_array_elements(f->'events')
      loop

        eid :=
          case e->>'side'
            when 'home' then h
            when 'away' then a
            else null
          end;


        if not exists(
          select 1
          from public.eventos_partido
          where partido_id = mid

            and tipo =
              e->>'tipo'

            and minuto is not distinct from
              (e->>'minuto')::integer

            and minuto_extra is not distinct from
              (e->>'minuto_extra')::integer

            and equipo_id is not distinct from
              eid

            and jugador is not distinct from
              e->>'jugador'
        ) then

          insert into public.eventos_partido(
            partido_id,
            fuente_id,
            tipo,
            minuto,
            minuto_extra,
            equipo_id,
            jugador,
            asistente,
            detalle
          )

          values(
            mid,
            source_id,
            e->>'tipo',
            (e->>'minuto')::integer,
            (e->>'minuto_extra')::integer,
            eid,
            e->>'jugador',
            e->>'asistente',
            e->>'detalle'
          );

        end if;

      end loop;


      update public.partido_fuentes
      set eventos_consultados_at = now()
      where partido_id = mid
        and fuente_id = source_id;

    end if;


    -- =====================================================
    -- FIRMA DE ENRIQUECIMIENTO
    -- =====================================================

    if f ? 'signature' then

      update public.partido_fuentes
      set firma_enriquecimiento =
        f->>'signature'

      where partido_id = mid
        and fuente_id = source_id;

    end if;


    source_map :=
      source_map ||
      jsonb_build_object(
        f->>'external',
        mid
      );

  end loop;


  -- =======================================================
  -- PRÓXIMO PARTIDO
  -- =======================================================

  next_id :=
    (
      source_map->>(
        payload->>'next'
      )
    )::bigint;


  barca_id :=
    public.goal_reference(
      'equipos',
      payload->>'barcaName'
    );


  rival_id :=
    public.goal_reference(
      'equipos',
      payload->>'rivalName'
    );


  if not exists(

    select 1
    from public.partidos

    where id = next_id

      and estado = 'SCHEDULED'

      and fecha > now()

      and (

        (
          equipo_local_id = barca_id
          and equipo_visitante_id = rival_id
        )

        or

        (
          equipo_local_id = rival_id
          and equipo_visitante_id = barca_id
        )

      )

  ) then

    raise exception
      'Próximo encuentro inválido o ya iniciado';

  end if;


  -- =======================================================
  -- ACTUALIZAR CONTEXTO DE ANÁLISIS
  -- =======================================================

  insert into public.analisis_actual(
    id,
    equipo_id,
    rival_id,
    proximo_partido_id
  )

  values(
    true,
    barca_id,
    rival_id,
    next_id
  )

  on conflict(id)
  do update set

    equipo_id =
      excluded.equipo_id,

    rival_id =
      excluded.rival_id,

    proximo_partido_id =
      excluded.proximo_partido_id,

    actualizado_at =
      now();


  -- =======================================================
  -- REEMPLAZAR SOLO LAS VENTANAS DEL MOTOR DE ANÁLISIS
  -- NO SE BORRAN PARTIDOS HISTÓRICOS
  -- =======================================================

  delete from public.analisis_partidos
  where contexto_id = true;


  foreach role_name
  in array array[
    'barcelona',
    'rival'
  ]
  loop

    position_n := 0;


    for external in

      select jsonb_array_elements_text(
        payload->role_name
      )

    loop

      position_n :=
        position_n + 1;


      mid :=
        (
          source_map->>external
        )::bigint;


      if not exists(

        select 1
        from public.partidos

        where id = mid

          and estado in (
            'FINISHED',
            'AFTER_ET',
            'AFTER_PEN'
          )

          and fecha <= now()

          and (

            case

              when role_name = 'barcelona'
                then barca_id

              else rival_id

            end

          ) in (
            equipo_local_id,
            equipo_visitante_id
          )

      ) then

        raise exception
          'Partido inválido para ventana %',
          role_name;

      end if;


      insert into public.analisis_partidos(
        contexto_id,
        rol,
        posicion,
        partido_id
      )

      values(
        true,
        role_name,
        position_n,
        mid
      );

    end loop;

  end loop;


  -- =======================================================
  -- RESULTADO DEL IMPORTADOR
  -- =======================================================

  return jsonb_build_object(
    'inserted',
    inserted,

    'reused',
    reused,

    'nextId',
    next_id,

    'fixtures',
    source_map
  );

end;
$$;


-- =========================================================
-- PERMISOS FUNCIÓN IMPORTADORA
-- =========================================================

revoke all
on function public.import_goal_window(jsonb)
from public, anon, authenticated;

grant execute
on function public.import_goal_window(jsonb)
to service_role;


-- Recargar esquema PostgREST.
notify pgrst, 'reload schema';


commit;