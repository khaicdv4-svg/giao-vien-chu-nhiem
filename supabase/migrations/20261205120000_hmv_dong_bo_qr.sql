-- Đồng bộ máy tính – điện thoại bằng mã QR (05/12/2026).
-- Máy chủ chỉ giữ một khối dữ liệu ĐÃ MÃ HÓA trên máy người dùng (AES-GCM). Chìa khóa nằm trong mã QR,
-- không bao giờ gửi lên đây. Mã kho (id) được tính từ chìa khóa bằng SHA-256, nên biết id không mở được dữ liệu.
-- Bảng không cho đọc/ghi trực tiếp; chỉ đi qua hai hàm dưới đây, và phải biết đúng id 128 bit.

create table if not exists public.hmv_dong_bo (
  id text primary key check (id ~ '^[0-9a-f]{32}$'),
  rev bigint not null default 1,
  du_lieu text not null check (length(du_lieu) <= 8000000),
  cap_nhat timestamptz not null default now(),
  tao_luc timestamptz not null default now()
);

alter table public.hmv_dong_bo enable row level security;
revoke all on table public.hmv_dong_bo from anon, authenticated;

-- Đọc kho. Nếu máy đã có đúng phiên bản (p_rev) thì không trả lại dữ liệu cho đỡ tốn mạng.
create or replace function public.hmv_dong_bo_doc(p_id text, p_rev bigint default 0)
returns table (rev bigint, du_lieu text, cap_nhat timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select d.rev,
         case when d.rev = p_rev then null else d.du_lieu end,
         d.cap_nhat
  from public.hmv_dong_bo d
  where d.id = p_id;
$$;

-- Ghi kho có kiểm tra phiên bản: p_rev = 0 để tạo kho mới; p_rev = phiên bản đang có để ghi đè.
-- Trả về phiên bản mới, hoặc -1 nếu có máy khác vừa ghi trước (máy gọi phải đọc lại, gộp rồi ghi lại).
create or replace function public.hmv_dong_bo_ghi(p_id text, p_rev bigint, p_du_lieu text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v bigint;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{32}$' then
    raise exception 'Mã kho không hợp lệ';
  end if;
  if p_du_lieu is null or length(p_du_lieu) > 8000000 or left(p_du_lieu, 3) <> 'v1:' then
    raise exception 'Dữ liệu không hợp lệ hoặc quá lớn';
  end if;
  if p_rev = 0 then
    insert into public.hmv_dong_bo (id, du_lieu) values (p_id, p_du_lieu)
    on conflict (id) do nothing
    returning hmv_dong_bo.rev into v;
  else
    update public.hmv_dong_bo d
       set rev = d.rev + 1, du_lieu = p_du_lieu, cap_nhat = now()
     where d.id = p_id and d.rev = p_rev
    returning d.rev into v;
  end if;
  return coalesce(v, -1);
end;
$$;

revoke all on function public.hmv_dong_bo_doc(text, bigint) from public;
revoke all on function public.hmv_dong_bo_ghi(text, bigint, text) from public;
grant execute on function public.hmv_dong_bo_doc(text, bigint) to anon, authenticated;
grant execute on function public.hmv_dong_bo_ghi(text, bigint, text) to anon, authenticated;
