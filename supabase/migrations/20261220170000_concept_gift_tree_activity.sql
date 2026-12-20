-- Concept by Lily: isolated public Christmas tree activity.
-- Uses its own activity tables and RPCs. Does not depend on Omnira multi-business tables.

create table if not exists public.concept_activities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  activity_type text not null default 'seasonal',
  status text not null default 'active' check (status in ('draft','active','paused')),
  archived_at timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  timezone text not null default 'America/Managua',
  cover_image_url text,
  public_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.concept_activity_participants (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.concept_activities(id) on delete cascade,
  parent_participant_id uuid references public.concept_activity_participants(id) on delete set null,
  display_name text not null,
  share_token text not null unique,
  owner_edit_token_hash text,
  tree_customization jsonb not null default
    '{"tree_color":"#2F6B4F","ornament_color":"#D94F4F","lights_color":"#F6D36B","background_color":"#F7F0E5","decoration":"classic","topper":"star","light_mode":"multicolor","light_shape":"round"}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.concept_activity_gifts (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.concept_activities(id) on delete cascade,
  recipient_participant_id uuid not null references public.concept_activity_participants(id) on delete cascade,
  sender_participant_id uuid references public.concept_activity_participants(id) on delete set null,
  sender_name text not null,
  message text not null,
  gift_type text not null default 'virtual' check (gift_type in ('virtual','product')),
  product_id uuid references public.products(id) on delete set null,
  status text not null default 'visible' check (status in ('visible','hidden')),
  created_at timestamptz not null default now(),
  constraint concept_activity_gift_product_type_check
    check ((gift_type='virtual' and product_id is null) or (gift_type='product' and product_id is not null))
);

create table if not exists public.concept_activity_events (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.concept_activities(id) on delete cascade,
  participant_id uuid references public.concept_activity_participants(id) on delete set null,
  visitor_key text not null,
  event_type text not null check (event_type in ('participant_created','gift_sent','tree_customize','page_view','share','product_impression','product_click')),
  product_id uuid references public.products(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists concept_activity_participants_activity_idx
  on public.concept_activity_participants(activity_id, created_at desc);
create index if not exists concept_activity_gifts_recipient_idx
  on public.concept_activity_gifts(recipient_participant_id, created_at desc)
  where status='visible';
create index if not exists concept_activity_events_rate_idx
  on public.concept_activity_events(activity_id, visitor_key, event_type, created_at desc);

alter table public.concept_activities enable row level security;
alter table public.concept_activity_participants enable row level security;
alter table public.concept_activity_gifts enable row level security;
alter table public.concept_activity_events enable row level security;

revoke all on public.concept_activities, public.concept_activity_participants,
  public.concept_activity_gifts, public.concept_activity_events from anon, authenticated, public;

insert into public.concept_activities(slug,title,activity_type,status,timezone,public_config)
values (
 'pon-un-regalo-al-arbolito',
 'Pon un regalo al arbolito',
 'seasonal',
 'active',
 'America/Managua',
 jsonb_build_object(
   'experience_mode','gift_tree',
   'headline','Llena de alegría nuestro arbolito',
   'subtitle','Crea tu arbolito, decóralo y recibe regalos y mensajes de las personas que quieres.',
   'tree_title','Mi arbolito',
   'tree_description','Personaliza tu árbol y compártelo para recibir regalos.',
   'gift_prompt','Déjale un regalo y un mensaje.',
   'gift_success_message','¡Tu regalo fue enviado! Gracias por compartir la magia.',
   'invitation_prompt','Crea tu propio arbolito y compártelo con tus contactos.',
   'product_headline','Regalos especiales de Concept by Lily',
   'product_subtitle','También puedes dedicar un producto de nuestro catálogo como regalo.',
   'show_products_after_gift',true,
   'show_products_after_create',true,
   'promoted_product_ids',coalesce((
      select jsonb_agg(p.id::text order by p.created_at desc)
      from public.products p
      join public.stores s on s.id=p.store_id
      where p.is_active is true and coalesce(p.is_archived,false) is false
        and s.is_active is true and s.catalog_enabled is true
   ),'[]'::jsonb)
 )
)
on conflict (slug) do update set
 title=excluded.title,
 activity_type=excluded.activity_type,
 status='active',
 archived_at=null,
 timezone=excluded.timezone,
 public_config=excluded.public_config;

create or replace function public.get_public_business_activities(p_business_id uuid)
returns table(
 slug text,title text,activity_type text,description text,
 public_headline text,public_subtitle text,
 starts_at timestamptz,ends_at timestamptz,timezone text,cover_image_url text
)
language sql stable security definer set search_path=''
as $function$
 select a.slug,a.title,a.activity_type,null::text,
   nullif(btrim(a.public_config->>'headline'),''),
   nullif(btrim(a.public_config->>'subtitle'),''),
   a.starts_at,a.ends_at,a.timezone,a.cover_image_url
 from public.concept_activities a
 where p_business_id='00000000-0000-4000-8000-000000000001'::uuid
   and a.status='active' and a.archived_at is null
   and (a.starts_at is null or a.starts_at<=now())
   and (a.ends_at is null or a.ends_at>now())
 order by a.created_at desc limit 20;
$function$;

create or replace function public.get_public_activity_detail(p_business_id uuid,p_activity_slug text)
returns jsonb
language sql stable security definer set search_path=''
as $function$
 select jsonb_build_object(
  'id',a.id,'slug',a.slug,'title',a.title,'activity_type',a.activity_type,
  'headline',coalesce(nullif(btrim(a.public_config->>'headline'),''),a.title),
  'subtitle',coalesce(nullif(btrim(a.public_config->>'subtitle'),''),'Participa y comparte'),
  'cover_image_url',a.cover_image_url,'starts_at',a.starts_at,'ends_at',a.ends_at,
  'timezone',coalesce(nullif(a.timezone,''),'America/Managua'),
  'config',jsonb_build_object(
   'experience_mode',coalesce(a.public_config->>'experience_mode','information'),
   'tree_title',coalesce(nullif(a.public_config->>'tree_title',''),'Mi arbolito'),
   'tree_description',coalesce(nullif(a.public_config->>'tree_description',''),'Comparte tu arbolito y recibe regalos.'),
   'gift_prompt',coalesce(nullif(a.public_config->>'gift_prompt',''),'Déjale un regalo y un mensaje.'),
   'gift_success_message',coalesce(nullif(a.public_config->>'gift_success_message',''),'Tu regalo fue enviado.'),
   'invitation_prompt',coalesce(nullif(a.public_config->>'invitation_prompt',''),'Crea tu propio arbolito y compártelo.'),
   'product_headline',coalesce(nullif(a.public_config->>'product_headline',''),'Descubre las novedades de la tienda'),
   'product_subtitle',coalesce(nullif(a.public_config->>'product_subtitle',''),'Productos seleccionados para ti.'),
   'show_products_after_gift',coalesce((a.public_config->>'show_products_after_gift')::boolean,true),
   'show_products_after_create',coalesce((a.public_config->>'show_products_after_create')::boolean,true),
   'promoted_product_ids',coalesce(a.public_config->'promoted_product_ids','[]'::jsonb)
  ),
  'products',coalesce((
   select jsonb_agg(jsonb_build_object(
    'id',p.id,'name',p.name,'description',left(coalesce(p.description,''),220),
    'price',p.price,'currency',p.currency,'store_slug',s.slug,'store_name',s.name,
    'image_path',(select pi.image_path from public.product_images pi
      where pi.product_id=p.id and pi.is_active is true
      order by pi.is_primary desc,pi.sort_order asc,pi.created_at asc limit 1)
   ) order by p.created_at desc)
   from public.products p join public.stores s on s.id=p.store_id
   where p.id::text in (select jsonb_array_elements_text(coalesce(a.public_config->'promoted_product_ids','[]'::jsonb)))
    and s.is_active is true and s.catalog_enabled is true
    and p.is_active is true and coalesce(p.is_archived,false) is false
  ),'[]'::jsonb)
 )
 from public.concept_activities a
 where p_business_id='00000000-0000-4000-8000-000000000001'::uuid
  and a.slug=lower(trim(coalesce(p_activity_slug,'')))
  and a.status='active' and a.archived_at is null
  and (a.starts_at is null or a.starts_at<=now())
  and (a.ends_at is null or a.ends_at>now())
 limit 1;
$function$;

create or replace function public.create_business_activity_participant_v2(
 p_business_id uuid,p_activity_slug text,p_display_name text,
 p_parent_token text default null,p_visitor_key text default null
)
returns table(participant_token text,participant_name text,parent_name text,edit_token text)
language plpgsql security definer set search_path=''
as $function$
declare
 v_activity public.concept_activities%rowtype;
 v_parent public.concept_activity_participants%rowtype;
 v_participant public.concept_activity_participants%rowtype;
 v_name text:=btrim(coalesce(p_display_name,''));
 v_visitor text:=btrim(coalesce(p_visitor_key,''));
 v_edit_token text:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
begin
 if p_business_id is distinct from '00000000-0000-4000-8000-000000000001'::uuid then raise exception 'Actividad no disponible.'; end if;
 if length(v_name)<2 or length(v_name)>80 then raise exception 'Escribe un nombre de entre 2 y 80 caracteres.'; end if;
 if length(v_visitor)<16 or length(v_visitor)>96 then raise exception 'No se pudo validar esta sesión. Recarga la página e inténtalo de nuevo.'; end if;
 select * into v_activity from public.concept_activities
 where slug=lower(trim(coalesce(p_activity_slug,''))) and status='active' and archived_at is null
  and public_config->>'experience_mode'='gift_tree'
  and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()) limit 1;
 if not found then raise exception 'Esta actividad no está disponible.'; end if;
 if (select count(*) from public.concept_activity_events
   where activity_id=v_activity.id and visitor_key=v_visitor and event_type='participant_created'
    and created_at>now()-interval '24 hours')>=4 then raise exception 'Has creado varios arbolitos recientemente. Inténtalo más tarde.'; end if;
 if nullif(trim(coalesce(p_parent_token,'')),'') is not null then
  select * into v_parent from public.concept_activity_participants
   where activity_id=v_activity.id and share_token=p_parent_token and is_active is true limit 1;
  if not found then raise exception 'El enlace de invitación ya no está disponible.'; end if;
 end if;
 insert into public.concept_activity_participants(activity_id,parent_participant_id,display_name,share_token,owner_edit_token_hash)
 values(v_activity.id,case when v_parent.id is null then null else v_parent.id end,v_name,
  replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-',''),
  encode(extensions.digest(convert_to(v_edit_token,'UTF8'),'sha256'),'hex'))
 returning * into v_participant;
 insert into public.concept_activity_events(activity_id,participant_id,visitor_key,event_type)
 values(v_activity.id,v_participant.id,v_visitor,'participant_created');
 return query select v_participant.share_token,v_participant.display_name,
  case when v_parent.id is null then null else v_parent.display_name end,v_edit_token;
end;
$function$;

create or replace function public.get_business_activity_tree(p_business_id uuid,p_activity_slug text,p_participant_token text)
returns jsonb language sql stable security definer set search_path=''
as $function$
 select jsonb_build_object(
  'participant',jsonb_build_object('name',p.display_name,'token',p.share_token,'created_at',p.created_at),
  'customization',coalesce(p.tree_customization,'{}'::jsonb),
  'gift_count',(select count(*) from public.concept_activity_gifts g where g.recipient_participant_id=p.id and g.status='visible'),
  'gifts',coalesce((
   select jsonb_agg(jsonb_build_object(
    'id',recent.id,'sender_name',recent.sender_name,'message',recent.message,'created_at',recent.created_at,
    'gift_type',recent.gift_type,'product_id',recent.product_id,'product_name',recent.product_name,
    'product_price',recent.product_price,'product_currency',recent.product_currency,'product_image_path',recent.product_image_path
   ) order by recent.created_at desc)
   from (
    select g.id,g.sender_name,g.message,g.created_at,g.gift_type,g.product_id,
     pr.name product_name,pr.price product_price,pr.currency product_currency,
     (select pi.image_path from public.product_images pi where pi.product_id=pr.id and pi.is_active is true
      order by pi.is_primary desc,pi.sort_order asc,pi.created_at asc limit 1) product_image_path
    from public.concept_activity_gifts g left join public.products pr on pr.id=g.product_id
    where g.recipient_participant_id=p.id and g.status='visible'
    order by g.created_at desc limit 100
   ) recent
  ),'[]'::jsonb)
 )
 from public.concept_activity_participants p
 join public.concept_activities a on a.id=p.activity_id
 where p_business_id='00000000-0000-4000-8000-000000000001'::uuid
  and a.slug=lower(trim(coalesce(p_activity_slug,''))) and a.status='active'
  and a.archived_at is null and a.public_config->>'experience_mode'='gift_tree'
  and (a.starts_at is null or a.starts_at<=now()) and (a.ends_at is null or a.ends_at>now())
  and p.share_token=p_participant_token and p.is_active is true limit 1;
$function$;

create or replace function public.update_business_activity_tree(
 p_business_id uuid,p_activity_slug text,p_participant_token text,p_edit_token text,
 p_display_name text,p_customization jsonb,p_visitor_key text
)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
 v_activity public.concept_activities%rowtype;
 v_participant public.concept_activity_participants%rowtype;
 v_name text:=btrim(coalesce(p_display_name,''));
 v_visitor text:=btrim(coalesce(p_visitor_key,''));
 v_input jsonb:=coalesce(p_customization,'{}'::jsonb);
 v_tree text:=coalesce(v_input->>'tree_color','#2F6B4F');
 v_ornament text:=coalesce(v_input->>'ornament_color','#D94F4F');
 v_lights text:=coalesce(v_input->>'lights_color','#F6D36B');
 v_background text:=coalesce(v_input->>'background_color','#F7F0E5');
 v_decoration text:=coalesce(v_input->>'decoration','classic');
 v_topper text:=coalesce(v_input->>'topper','star');
 v_light_mode text:=coalesce(v_input->>'light_mode','multicolor');
 v_light_shape text:=coalesce(v_input->>'light_shape','round');
 v_clean jsonb;
begin
 if p_business_id is distinct from '00000000-0000-4000-8000-000000000001'::uuid then raise exception 'No tienes permiso para editar este arbolito.'; end if;
 if length(v_name)<2 or length(v_name)>80 then raise exception 'El nombre debe tener entre 2 y 80 caracteres.'; end if;
 if length(v_visitor)<16 or length(v_visitor)>96 then raise exception 'No se pudo validar esta sesión.'; end if;
 if length(coalesce(p_edit_token,''))<32 or length(p_edit_token)>128 then raise exception 'No tienes permiso para editar este arbolito.'; end if;
 if v_tree !~ '^#[0-9A-Fa-f]{6}$' or v_ornament !~ '^#[0-9A-Fa-f]{6}$'
  or v_lights !~ '^#[0-9A-Fa-f]{6}$' or v_background !~ '^#[0-9A-Fa-f]{6}$' then
  raise exception 'Uno de los colores seleccionados no es válido.';
 end if;
 if v_decoration not in ('classic','minimal','festive') then raise exception 'La decoración seleccionada no es válida.'; end if;
 if v_topper not in ('star','bow','snowflake') then raise exception 'El adorno superior no es válido.'; end if;
 if v_light_mode not in ('multicolor','warm','cool','rainbow','single') then raise exception 'La combinación de luces no es válida.'; end if;
 if v_light_shape not in ('round','star','diamond') then raise exception 'La forma de las luces no es válida.'; end if;
 select * into v_activity from public.concept_activities
  where slug=lower(trim(coalesce(p_activity_slug,''))) and status='active' and archived_at is null
   and public_config->>'experience_mode'='gift_tree' limit 1;
 if not found then raise exception 'Esta actividad no está disponible.'; end if;
 if (select count(*) from public.concept_activity_events where activity_id=v_activity.id
  and visitor_key=v_visitor and event_type='tree_customize' and created_at>now()-interval '1 hour')>=30
 then raise exception 'Has realizado demasiados cambios. Inténtalo más tarde.'; end if;
 select * into v_participant from public.concept_activity_participants
  where activity_id=v_activity.id and share_token=p_participant_token and is_active is true
   and owner_edit_token_hash=encode(extensions.digest(convert_to(p_edit_token,'UTF8'),'sha256'),'hex') limit 1;
 if not found then raise exception 'No tienes permiso para editar este arbolito. Abre el enlace desde el dispositivo donde lo creaste.'; end if;
 v_clean:=jsonb_build_object('tree_color',v_tree,'ornament_color',v_ornament,'lights_color',v_lights,
  'background_color',v_background,'decoration',v_decoration,'topper',v_topper,
  'light_mode',v_light_mode,'light_shape',v_light_shape);
 update public.concept_activity_participants set display_name=v_name,tree_customization=v_clean where id=v_participant.id;
 insert into public.concept_activity_events(activity_id,participant_id,visitor_key,event_type)
 values(v_activity.id,v_participant.id,v_visitor,'tree_customize');
 return jsonb_build_object('success',true,'name',v_name,'customization',v_clean);
end;
$function$;

create or replace function public.submit_business_activity_gift_v2(
 p_business_id uuid,p_activity_slug text,p_recipient_token text,p_sender_name text,
 p_message text,p_sender_token text,p_visitor_key text,p_gift_type text,p_product_id uuid default null
)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare
 v_activity public.concept_activities%rowtype;
 v_recipient public.concept_activity_participants%rowtype;
 v_sender public.concept_activity_participants%rowtype;
 v_product public.products%rowtype;
 v_gift_id uuid;
 v_name text:=btrim(coalesce(p_sender_name,''));
 v_message text:=btrim(coalesce(p_message,''));
 v_visitor text:=btrim(coalesce(p_visitor_key,''));
 v_type text:=lower(btrim(coalesce(p_gift_type,'virtual')));
begin
 if p_business_id is distinct from '00000000-0000-4000-8000-000000000001'::uuid then raise exception 'Actividad no disponible.'; end if;
 if length(v_name)<2 or length(v_name)>80 then raise exception 'Escribe tu nombre (2 a 80 caracteres).'; end if;
 if length(v_message)<1 or length(v_message)>500 then raise exception 'El mensaje debe tener entre 1 y 500 caracteres.'; end if;
 if length(v_visitor)<16 or length(v_visitor)>96 then raise exception 'No se pudo validar esta sesión. Recarga la página e inténtalo de nuevo.'; end if;
 if v_type not in ('virtual','product') then raise exception 'Selecciona un tipo de regalo válido.'; end if;
 if v_type='product' and p_product_id is null then raise exception 'Selecciona un producto para regalar.'; end if;
 if v_type='virtual' and p_product_id is not null then raise exception 'El regalo virtual no debe incluir un producto.'; end if;
 select * into v_activity from public.concept_activities
  where slug=lower(trim(coalesce(p_activity_slug,''))) and status='active' and archived_at is null
   and public_config->>'experience_mode'='gift_tree'
   and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()) limit 1;
 if not found then raise exception 'Esta actividad no está disponible.'; end if;
 if (select count(*) from public.concept_activity_events where activity_id=v_activity.id
  and visitor_key=v_visitor and event_type='gift_sent' and created_at>now()-interval '1 hour')>=12
 then raise exception 'Has enviado varios regalos recientemente. Inténtalo más tarde.'; end if;
 if v_type='product' then
  select p.* into v_product from public.products p join public.stores s on s.id=p.store_id
  where p.id=p_product_id and s.is_active is true and s.catalog_enabled is true
   and p.is_active is true and coalesce(p.is_archived,false) is false
   and p.id::text in (select jsonb_array_elements_text(coalesce(v_activity.public_config->'promoted_product_ids','[]'::jsonb))) limit 1;
  if not found then raise exception 'Este producto ya no está disponible para regalar.'; end if;
 end if;
 select * into v_recipient from public.concept_activity_participants
  where activity_id=v_activity.id and share_token=p_recipient_token and is_active is true limit 1;
 if not found then raise exception 'No encontramos este arbolito.'; end if;
 if nullif(trim(coalesce(p_sender_token,'')),'') is not null then
  select * into v_sender from public.concept_activity_participants
   where activity_id=v_activity.id and share_token=p_sender_token and is_active is true limit 1;
  if found and v_sender.id=v_recipient.id then raise exception 'No puedes dejarte un regalo a tu propio arbolito.'; end if;
 end if;
 insert into public.concept_activity_gifts(activity_id,recipient_participant_id,sender_participant_id,sender_name,message,gift_type,product_id)
 values(v_activity.id,v_recipient.id,case when v_sender.id is null then null else v_sender.id end,
  v_name,v_message,v_type,case when v_type='product' then v_product.id else null end)
 returning id into v_gift_id;
 insert into public.concept_activity_events(activity_id,participant_id,visitor_key,event_type)
 values(v_activity.id,v_recipient.id,v_visitor,'gift_sent');
 return v_gift_id;
end;
$function$;

create or replace function public.track_business_activity_event(
 p_business_id uuid,p_activity_slug text,p_event_type text,p_visitor_key text,
 p_participant_token text default null,p_product_id uuid default null
)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare v_activity_id uuid; v_participant_id uuid;
begin
 if p_business_id is distinct from '00000000-0000-4000-8000-000000000001'::uuid then return false; end if;
 if p_event_type not in ('page_view','share','product_impression','product_click') then raise exception 'Tipo de evento no permitido.'; end if;
 if length(btrim(coalesce(p_visitor_key,'')))<16 or length(btrim(coalesce(p_visitor_key,'')))>96 then raise exception 'Sesión no válida.'; end if;
 select id into v_activity_id from public.concept_activities
  where slug=lower(trim(coalesce(p_activity_slug,''))) and status='active' and archived_at is null
   and public_config->>'experience_mode'='gift_tree'
   and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()) limit 1;
 if v_activity_id is null then return false; end if;
 if nullif(trim(coalesce(p_participant_token,'')),'') is not null then
  select id into v_participant_id from public.concept_activity_participants
   where activity_id=v_activity_id and share_token=p_participant_token and is_active is true limit 1;
 end if;
 if p_event_type in ('product_impression','product_click') and
  (p_product_id is null or not exists(
   select 1 from public.concept_activities a join public.products p on p.id=p_product_id
   join public.stores s on s.id=p.store_id
   where a.id=v_activity_id and p.is_active is true and coalesce(p.is_archived,false) is false
    and s.is_active is true and s.catalog_enabled is true
    and p.id::text in (select jsonb_array_elements_text(coalesce(a.public_config->'promoted_product_ids','[]'::jsonb)))
  )) then return false; end if;
 if exists(select 1 from public.concept_activity_events e where e.activity_id=v_activity_id
  and e.visitor_key=p_visitor_key and e.event_type=p_event_type
  and e.product_id is not distinct from p_product_id and e.created_at>now()-interval '30 minutes') then return true; end if;
 insert into public.concept_activity_events(activity_id,participant_id,visitor_key,event_type,product_id)
 values(v_activity_id,v_participant_id,p_visitor_key,p_event_type,p_product_id);
 return true;
end;
$function$;

create or replace function public.claim_business_activity_tree_edit(
 p_business_id uuid,p_activity_slug text,p_participant_token text,p_visitor_key text
)
returns text language plpgsql security definer set search_path=''
as $function$
declare v_activity_id uuid; v_participant public.concept_activity_participants%rowtype;
 v_edit_token text:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
begin
 if p_business_id is distinct from '00000000-0000-4000-8000-000000000001'::uuid then return null; end if;
 if length(btrim(coalesce(p_visitor_key,'')))<16 or length(btrim(coalesce(p_visitor_key,'')))>96 then return null; end if;
 select id into v_activity_id from public.concept_activities
  where slug=lower(trim(coalesce(p_activity_slug,''))) and status='active' and archived_at is null
   and public_config->>'experience_mode'='gift_tree' limit 1;
 if v_activity_id is null then return null; end if;
 if (select count(*) from public.concept_activity_events where activity_id=v_activity_id
  and visitor_key=p_visitor_key and event_type='participant_created' and created_at>now()-interval '24 hours')>4 then return null; end if;
 select * into v_participant from public.concept_activity_participants p
  where p.activity_id=v_activity_id and p.share_token=p_participant_token and p.is_active is true
   and p.owner_edit_token_hash is null
   and exists(select 1 from public.concept_activity_events e where e.participant_id=p.id
    and e.activity_id=v_activity_id and e.event_type='participant_created' and e.visitor_key=p_visitor_key)
  for update;
 if not found then return null; end if;
 update public.concept_activity_participants
  set owner_edit_token_hash=encode(extensions.digest(convert_to(v_edit_token,'UTF8'),'sha256'),'hex')
  where id=v_participant.id and owner_edit_token_hash is null;
 if not found then return null; end if;
 return v_edit_token;
end;
$function$;

revoke execute on function public.get_public_business_activities(uuid) from public,authenticated;
revoke execute on function public.get_public_activity_detail(uuid,text) from public,authenticated;
revoke execute on function public.create_business_activity_participant_v2(uuid,text,text,text,text) from public,authenticated;
revoke execute on function public.get_business_activity_tree(uuid,text,text) from public,authenticated;
revoke execute on function public.update_business_activity_tree(uuid,text,text,text,text,jsonb,text) from public,authenticated;
revoke execute on function public.submit_business_activity_gift_v2(uuid,text,text,text,text,text,text,text,uuid) from public,authenticated;
revoke execute on function public.track_business_activity_event(uuid,text,text,text,text,uuid) from public,authenticated;
revoke execute on function public.claim_business_activity_tree_edit(uuid,text,text,text) from public,authenticated;

grant execute on function public.get_public_business_activities(uuid) to anon;
grant execute on function public.get_public_activity_detail(uuid,text) to anon;
grant execute on function public.create_business_activity_participant_v2(uuid,text,text,text,text) to anon;
grant execute on function public.get_business_activity_tree(uuid,text,text) to anon;
grant execute on function public.update_business_activity_tree(uuid,text,text,text,text,jsonb,text) to anon;
grant execute on function public.submit_business_activity_gift_v2(uuid,text,text,text,text,text,text,text,uuid) to anon;
grant execute on function public.track_business_activity_event(uuid,text,text,text,text,uuid) to anon;
grant execute on function public.claim_business_activity_tree_edit(uuid,text,text,text) to anon;
