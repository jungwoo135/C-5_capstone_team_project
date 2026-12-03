-- ============================================================
-- 신중 DB 마이그레이션 v4 → v5 (기존 데이터를 지우지 않습니다)
--
-- 실행: mysql -h <RDS주소> -u admin -p --ssl-ca=$HOME/global-bundle.pem --ssl-verify-server-cert < backend/backend/migration-v5.sql
-- 두 번 실행해도 안전합니다 (IF NOT EXISTS).
--
-- 추가되는 것: users.email — 로그인 ID로 쓰는 이메일 (소문자로 저장, 중복 불가)
--   기존 계정은 이메일이 없으므로 NULL 허용. (UNIQUE는 NULL을 여러 개 허용하므로 기존 행끼리 충돌하지 않음)
--   기존 계정은 닉네임으로 계속 로그인할 수 있고, 새 계정은 이메일로 로그인합니다.
-- ============================================================
USE shinjung;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255) NULL COMMENT '이메일 (로그인 ID, 소문자 저장). v5 이전 계정은 NULL' AFTER nickname;
ALTER TABLE users ADD CONSTRAINT uk_users_email UNIQUE KEY IF NOT EXISTS (email);
