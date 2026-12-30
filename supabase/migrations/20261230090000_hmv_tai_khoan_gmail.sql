-- Đăng nhập Gmail để đồng bộ (30/12/2026). CHỈ THÊM một bảng mới, không đụng bảng hmv_dong_bo và hai hàm đang chạy.
-- Mỗi tài khoản có đúng một dòng: mã ghép 26 ký tự của kho dữ liệu người đó.
-- LƯU Ý RIÊNG TƯ: mã ghép là chìa khóa mở kho. Người dùng chỉ đọc được dòng của mình, nhưng người quản trị Supabase
-- có thể đọc bảng này, nên kho gắn với Gmail không còn kín với người quản trị như kho chỉ ghép bằng mã.
-- Gỡ bỏ: drop table public.hmv_tai_khoan;  (dữ liệu trên các máy và kho đồng bộ vẫn còn)

create table if not exists public.hmv_tai_khoan (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  ma_kho text not null check (ma_kho ~ '^[A-Z2-7]{26}$'),
  tao_luc timestamptz not null default now()
);

alter table public.hmv_tai_khoan enable row level security;
revoke all on table public.hmv_tai_khoan from public, anon, authenticated;
grant select on table public.hmv_tai_khoan to authenticated;
grant insert (ma_kho) on table public.hmv_tai_khoan to authenticated;

create policy "Doc ma kho cua minh" on public.hmv_tai_khoan
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Tao ma kho cua minh" on public.hmv_tai_khoan
  for insert to authenticated with check (user_id = (select auth.uid()));
